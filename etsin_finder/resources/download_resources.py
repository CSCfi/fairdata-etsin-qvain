"""Common download functionalities. Metax access defined by child classes."""

from etsin_finder.utils.flags import flag_enabled
from flask import current_app, request
from flask.views import MethodView
from flask_mail import Message
from flask_wtf import csrf
from webargs import fields, validate

from etsin_finder.log import log
from etsin_finder.services.download_service import DownloadAPIService
from etsin_finder.services.metax_v3_service import MetaxV3APIService
from etsin_finder.utils.abort import abort
from etsin_finder.utils.constants import PACKAGE_SIZE_LIMIT
from etsin_finder.utils.localization import default_language, get_language, translate
from etsin_finder.utils.log_utils import log_request
from etsin_finder.utils.parser import parser


def send_email(language, cr_id, scope, email, pref_id):
    """Send package notification email."""
    if not scope:
        scope = ["/"]
    with current_app.mail.record_messages() as outbox:
        try:
            log.info(f"Sending notification mail for dataset {cr_id}")
            sender = current_app.config.get("MAIL_DEFAULT_SENDER")
            domain = current_app.config.get("SERVER_ETSIN_DOMAIN_NAME")
            data_url = f"https://{domain}/dataset/{cr_id}/data?show={scope[0]}"
            recipients = [email]
            context = {"folder": scope[0], "pref_id": pref_id, "data_url": data_url}
            subject = translate(
                language, "etsin.download.notification.subject", context
            )
            if scope == ["/"]:
                body = translate(
                    language, "etsin.download.notification.body.full", context
                )
            else:
                body = translate(
                    language, "etsin.download.notification.body.partial", context
                )
            msg = Message(
                recipients=recipients,
                sender=sender,
                reply_to=sender,
                subject=subject,
                body=body,
            )
            current_app.mail.send(msg)
            if len(outbox) != 1:
                raise Exception
        except Exception as e:
            log.error(f"Failed to send notification email: {e!r}")
            return abort(500, message=repr(e))


def package_already_created(error):
    """Check if error is due to package being already created."""
    if not isinstance(error, dict):
        return False

    status_conflict = error.get("name") == "Conflict"
    status_success = "SUCCESS" in error.get("error", "")
    return status_conflict and status_success


class DownloadView(MethodView):
    """Base class for download views."""

    def check_permission(self, cr_id):
        """Abort if request user is not allowed to download files from a V3 dataset."""
        metax_service = MetaxV3APIService()
        dataset = metax_service.get_dataset(cr_id)
        if not dataset:
            abort(404)
        if not dataset["allowed_actions"]["download"]:
            abort(403, message="Not authorized")
        return True

    def check_challenge(self, payload: dict | None):
        """Abort if challenge payload is not valid."""
        # For now, make anonymous request so CSRF is not needed
        if not payload:
            abort(403, message="Missing challenge payload")
        metax_service = MetaxV3APIService(anonymous=True)
        if not metax_service.verify_challenge(payload):
            abort(403, message="Challenge verification failed")


class PackageRequests(DownloadView):
    """Parent view for generating requests for getting and creating packages. Child classes direct queries to correct Metax."""

    def get_package_byte_size(self, cr_id, path):
        """Check package byte size before generating the package."""
        metax_service = MetaxV3APIService()
        directory_details, status = metax_service.get_directory(cr_id, path)
        if status != 200:
            abort(
                status,
                message="Error occured when Etsin tried to fetch package details from Metax.",
            )
        byte_size = (
            directory_details.get("results", {})
            .get("directory", None)
            .get("size", None)
        )
        return byte_size

    @log_request
    def get(self):
        """Get download package requests.

        Args:
            cr_id (str): Dataset identifier.

        Returns:
            Response from download service.

        """
        args = parser.parse(
            {"cr_id": fields.Str(required=True, validate=validate.Length(min=1))},
            request,
        )
        cr_id = args.get("cr_id")
        self.check_permission(cr_id)
        download_service = DownloadAPIService(current_app)
        return download_service.get_requests(cr_id)

    @log_request
    def post(self):
        """Create download package request.

        Args:
            cr_id (str): Dataset identifier.
            scope (list of str): Paths to be included (if not defined, include all files).
            challenge (dict): Solved proof-of-work challenge

        Returns:
            Response from download service.

        """
        args = parser.parse(
            {
                "cr_id": fields.Str(required=True, validate=validate.Length(min=1)),
                "scope": fields.List(fields.Str()),
                "challenge": fields.Dict(required=False),
            },
            request,
        )

        cr_id = args.get("cr_id")
        path = args.get("scope")
        challenge = args.get("challenge", None)

        # For frontend testing, check provided challenges even when challenges are not required
        if flag_enabled("DOWNLOAD_CHALLENGES") or challenge:
            self.check_challenge(challenge)
        self.check_permission(cr_id)

        byte_size = self.get_package_byte_size(cr_id, path)

        if byte_size > PACKAGE_SIZE_LIMIT:
            abort(400, message="Package is too large.")

        download_service = DownloadAPIService(current_app)
        return download_service.post_request(cr_id, path)


class Authorize(DownloadView):
    """Parent view for generating a download url. Child classes direct queries to correct Metax."""

    @log_request
    def post(self):
        """
        Authorize file or package for download.

        Args:
            cr_id (str): Dataset identifier
            file (str): File path
            package (str): Package name
            challenge (dict): Solved proof-of-work challenge

        Returns:
            Object with the dowload URL, or error from download service.

        """
        args = parser.parse(
            {
                "cr_id": fields.Str(required=True, validate=validate.Length(min=1)),
                "file": fields.Str(),
                "package": fields.Str(),
                "challenge": fields.Dict(required=False),
            },
            request,
        )

        file = args.get("file")
        package = args.get("package")

        if not (file or package):
            abort(
                400,
                message="Either 'file' or 'package' json_or_query parameter required",
            )
        if file and package:
            abort(400, message="Specify either 'file' or 'package', not both")

        cr_id = args.get("cr_id")
        challenge = args.get("challenge", None)

        # For frontend testing, check provided challenges even when challenges are not required
        if flag_enabled("DOWNLOAD_CHALLENGES") or challenge:
            self.check_challenge(challenge)
        self.check_permission(cr_id)

        download_service = DownloadAPIService(current_app)
        resp, status = download_service.authorize(cr_id, file=file, package=package)
        if status != 200:
            return resp, status

        token = resp.get("token")
        if not token:
            abort(500, message="Token missing from response")

        return {"url": download_service.get_download_url(token)}


class EmailView(DownloadView):
    """Base class for email views."""

    def get_pid_for_email(self, cr_id):
        """Get dataset PID for email"""
        try:
            metax_service = MetaxV3APIService()
            dataset = metax_service.get_dataset(cr_id)
            if not dataset:
                log.warning(f"Notifications: Catalog record {cr_id} not found.")
                abort(404, message="Catalog record not found")
            pref_id = dataset["persistent_identifier"]
        except Exception as e:
            log.error(e)
            abort(500, message=repr(e))
        return pref_id


class Subscriptions(EmailView):
    """Parent view for subscribing to package ready -notifications. Child classes direct queries to correct Metax."""

    @log_request
    def post(self):
        """Subscribe to package ready notification.

        Args:
            cr_id (str): Dataset identifier.
            scope (list of str): Paths to be included (optional).
            email (str): Notification email address.

        Returns:
            Empty response, or error if unsuccessful.

        """
        args = parser.parse(
            {
                "cr_id": fields.Str(required=True, validate=validate.Length(min=1)),
                "scope": fields.List(fields.Str()),
                "email": fields.Email(required=True),
            },
            request,
        )
        cr_id = args.get("cr_id")
        self.check_permission(cr_id)

        scope = args.get("scope")
        email = args.get("email")
        language = get_language()

        download_service = DownloadAPIService(current_app)

        try:
            payload = download_service.encode_notification(
                {
                    "cr_id": cr_id,
                    "scope": scope,
                    "email": email,
                    "language": language,
                }
            )
        except Exception as e:
            log.warning(f"Notifications: Encoding payload failed, {e}")
            abort(500, message="Encoding payload failed")

        resp, status = download_service.subscribe(cr_id, scope, payload)
        if status == 200 or status == 201:
            return "", status

        # Error due to package being already created, send mail immediately
        if package_already_created(resp):
            pid = self.get_pid_for_email(cr_id)
            send_email(language, cr_id, scope, email, pid)
            return "", 200
        return resp, status


class Notifications(EmailView):
    """Parent view for sending a package notification. Child classes direct queries to correct Metax."""

    @log_request
    def post(self):
        """Send an email notification for a package ready for download.

        Args:
            subscriptionData (str): Encrypted payload as created by Subscriptions.post().

        Returns:
            Empty response, or error if unsuccessful.

        """
        args = parser.parse(
            {
                "subscriptionData": fields.Str(required=True),
            },
            request,
        )
        payload_encoded = args.get("subscriptionData")
        try:
            download_service = DownloadAPIService(current_app)
            payload = download_service.decode_notification(payload_encoded)
        except Exception as e:
            log.warning(f"Notifications: Decoding payload failed, {e}")
            abort(400, message="Decoding payload failed")

        cr_id = payload.get("cr_id")
        scope = payload.get("scope") or ["/"]
        email = payload["email"]
        language = payload.get("language", default_language)
        pid = self.get_pid_for_email(cr_id)
        send_email(language, cr_id, scope, email, pid)

        return "", 200


class Status(MethodView):
    """Class for checking download service status."""

    @log_request
    def get(self):
        """Request status of download service

        Returns:
            Status text. Status code is 200 if downloads are available.

        """
        download_service = DownloadAPIService(current_app)

        _, status = download_service.status()
        if status != 200:
            return "Downloads are not currently available.", 503
        return "Downloads are available.", 200
