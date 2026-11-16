# This file is part of the Etsin service
#
# Copyright 2017-2021 Ministry of Education and Culture, Finland
#
# :author: CSC - IT Center for Science Ltd., Espoo Finland <servicedesk@csc.fi>
# :license: MIT

"""
Test Download endpoints

Uses the requests_mock fixture provided by the requests-mock
library for mocking the Download API endpoints.
"""

from etsin_finder.services.download_service import DownloadAPIService
import json
import pytest
import requests

from etsin_finder.utils.flags import get_flags, set_flags

from .basetest import BaseTest

fakePackage = {
    "package": "x.zip",
    "status": "SUCCESS",
}

fakeByteSizeCheck = {"results": {"byte_size": 4000000}}

fakeNoActiveTasks = {
    "error": "no active package generation tasks",
}

fakeNoDataset = {
    "error": "dataset not found in metax",
}

fakeToken = {
    "token": "abcdf00f",
}

fakePackageDownloadUrl = {
    "url": f"https://mock-download-public:2/download?token={fakeToken['token']}",
}

fakeFileDownloadUrl = {
    "url": f"https://mock-download-public:2/download?token={fakeToken['token']}",
}


def match_dataset(dataset):
    """Matcher that requires supplied dataset parameter to match."""

    def matcher(request):
        return request.json().get("dataset") == str(dataset)

    return matcher


class RequestMocks(BaseTest):
    """Request mocks test suite."""

    @pytest.fixture
    def mock_requests(self, requests_mock):
        """Make basic mocks for requests."""
        requests_mock.get(
            "https://mock-download:1/requests?dataset=1",
            json=fakePackage,
            status_code=200,
        )
        requests_mock.post(
            "https://mock-download:1/requests", json=fakePackage, status_code=200
        )

    @pytest.fixture
    def dataset_download_allowed(self, requests_mock):
        requests_mock.get(
            "https://fake-metax-v3:443/v3/datasets/1",
            json={
                "allowed_actions": {"download": True},
                "persistent_identifier": "doi:somedataset",
            },
            status_code=200,
        )
        requests_mock.get(
            "https://fake-metax-v3:443/v3/datasets/1/directories",
            json={"results": {"directory": {"size": 4000000}}},
            status_code=200,
        )

    @pytest.fixture
    def dataset_download_denied(self, requests_mock):
        requests_mock.get(
            "https://fake-metax-v3:443/v3/datasets/1",
            json={
                "allowed_actions": {"download": False},
                "persistent_identifier": "doi:somedataset",
            },
            status_code=200,
        )
        requests_mock.get(
            "https://fake-metax-v3:443/v3/datasets/1/directories",
            json={"results": {"directory": {"size": 4000000}}},
            status_code=200,
        )

    @pytest.fixture
    def mock_byte_size_root(self, requests_mock):
        """Mock byte size check when using root directory."""
        requests_mock.get(
            "https://fake-metax-v3:443/directories/files?cr_identifier=1&project=project_x&path=%2F&include_parent&pagination&limit=1",
            json=fakeByteSizeCheck,
            status_code=200,
        )

    @pytest.fixture
    def mock_byte_size_scope(self, requests_mock):
        """Mock byte size check when using 'hei' directory."""
        requests_mock.get(
            "https://fake-metax-v3:443/directories/files?cr_identifier=1&project=project_x&path=%2Fhei&include_parent&pagination&limit=1",
            json=fakeByteSizeCheck,
            status_code=200,
        )


class TestDownloadResourcesRequests(RequestMocks):
    """Test Download API /requests endpoint."""

    # GET requests
    def test_requests_get_ok(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        requests_mock,
        mock_byte_size_root,
    ):
        """Successful GET."""
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")

        assert r.status_code == 200
        assert r.json == fakePackage

    def test_requests_get_missing_param(self, unauthd_client):
        """Failed GET, missing parameter"""
        r = unauthd_client.get("/api/v3/download/requests")
        assert r.status_code == 400

    def test_requests_get_invalid_param(
        self, unauthd_client, dataset_download_allowed, requests_mock
    ):
        """Failed GET, unknown parameter"""
        r = unauthd_client.get(
            "/api/v3/download/requests?cr_id=1&unknown_parameter=217"
        )
        assert r.status_code == 400

    def test_requests_get_forbidden(self, unauthd_client, dataset_download_denied):
        """Failed GET, dataset download not allowed."""
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")
        assert r.status_code == 403

    def test_requests_get_requests_not_found(
        self, unauthd_client, dataset_download_allowed, requests_mock
    ):
        """Failed GET, no packages exist for dataset"""
        requests_mock.get(
            "https://mock-download:1/requests?dataset=1",
            json=fakeNoActiveTasks,
            status_code=404,
        )
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")
        assert r.status_code == 200
        assert r.json == {}

    def test_requests_get_dataset_not_found(self, unauthd_client, requests_mock):
        """Failed GET, dataset is not found"""
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")
        assert r.status_code == 404

    def test_requests_get_dataset_not_visible_for_dl_service(
        self, unauthd_client, requests_mock, dataset_download_allowed
    ):
        """Failed GET, download service cannot see dataset for some reason"""
        requests_mock.get(
            "https://mock-download:1/requests?dataset=1",
            json=fakeNoDataset,
            status_code=404,
        )
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")
        assert r.status_code == 404
        assert r.json == fakeNoDataset

    def test_requests_get_error(
        self, unauthd_client, dataset_download_allowed, requests_mock
    ):
        """Failed GET, connection timeout"""
        requests_mock.get(
            "https://mock-download:1/requests?dataset=1",
            exc=requests.exceptions.ConnectTimeout,
        )
        r = unauthd_client.get("/api/v3/download/requests?cr_id=1")
        assert r.status_code == 503

    # POST requests

    def test_requests_post_ok(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
    ):
        """Successful POST."""
        r = unauthd_client.post("/api/v3/download/requests", json={"cr_id": "1"})

        assert r.status_code == 200
        assert r.json == fakePackage

    def test_requests_post_challenge(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
    ):
        """Test successful challenge for package generation."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)
        requests_mock.post(
            "https://fake-metax-v3:443/v3/download/challenges/verify",
            text="ok",
            status_code=200,
        )

        r = unauthd_client.post(
            "/api/v3/download/requests",
            json={"cr_id": "1", "challenge": {"something": "here"}},
        )
        assert r.status_code == 200
        assert r.json == fakePackage

    def test_requests_post_challenge_missing_payload(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
    ):
        """Test missing challenge for package generation."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)

        r = unauthd_client.post(
            "/api/v3/download/requests",
            json={"cr_id": "1"},
        )
        assert r.status_code == 403
        assert r.json["message"] == "Missing challenge payload"

    def test_requests_post_challenge_invalid_payload(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
    ):
        """Test invalid challenge for package generation."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)

        requests_mock.post(
            "https://fake-metax-v3:443/v3/download/challenges/verify",
            text="not ok",
            status_code=400,
        )
        r = unauthd_client.post(
            "/api/v3/download/requests",
            json={"cr_id": "1", "challenge": {"something": "here"}},
        )
        assert r.status_code == 403
        assert r.json["message"] == "Challenge verification failed"

    def test_requests_post_scope_ok(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        mock_byte_size_scope,
    ):
        """Successful POST with scope."""
        r = unauthd_client.post(
            "/api/v3/download/requests", json={"cr_id": "1", "scope": ["/hei", "/moro"]}
        )
        assert r.status_code == 200
        assert r.json == fakePackage

    def test_requests_post_invalid_cr_type(
        self, unauthd_client, dataset_download_allowed
    ):
        """Failed POST with unknown parameter"""
        r = unauthd_client.post(
            "/api/v3/download/requests", json={"cr_id": "1", "sadness": True}
        )
        assert r.status_code == 400

    def test_requests_post_invalid_param(
        self, unauthd_client, dataset_download_allowed
    ):
        """Failed POST with unknown parameter"""
        r = unauthd_client.post(
            "/api/v3/download/requests", json={"cr_id": "1", "sadness": True}
        )
        assert r.status_code == 400

    def test_requests_post_forbidden(self, unauthd_client, dataset_download_denied):
        """Failed POST, download not allowed"""
        r = unauthd_client.post("/api/v3/download/requests", json={"cr_id": "1"})
        assert r.status_code == 403

    def test_requests_post_not_found(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        requests_mock,
        mock_byte_size_root,
    ):
        """Failed POST, dataset not found"""
        requests_mock.post("https://mock-download:1/requests", status_code=404)
        r = unauthd_client.post("/api/v3/download/requests", json={"cr_id": "1"})
        assert r.status_code == 404

    def test_requests_post_error(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        requests_mock,
        mock_byte_size_root,
    ):
        """Failed POST, connection timeout"""
        requests_mock.post(
            "https://mock-download:1/requests", exc=requests.exceptions.ConnectTimeout
        )
        r = unauthd_client.post("/api/v3/download/requests", json={"cr_id": "1"})
        assert r.status_code == 503


class TestDownloadResourcesAuthorize(RequestMocks):
    """Test Download API /authorize endpoint"""

    @pytest.fixture
    def authorize_mock(self, requests_mock):
        """Helper fixture for mocking authorization endpoint"""
        requests_mock.post(
            "https://mock-download:1/authorize",
            additional_matcher=match_dataset(1),
            json=fakeToken,
            status_code=200,
        )

    def test_authorize_file_ok(
        self, unauthd_client, dataset_download_allowed, authorize_mock
    ):
        """Authorize file"""
        r = unauthd_client.post(
            "/api/v3/download/authorize",
            json={"cr_id": "1", "file": "/folder/filename.gif"},
        )
        assert r.status_code == 200
        assert r.json == fakeFileDownloadUrl

    def test_authorize_package_ok(
        self, unauthd_client, dataset_download_allowed, authorize_mock
    ):
        """Authorize package"""
        r = unauthd_client.post(
            "/api/v3/download/authorize", json={"cr_id": "1", "package": "x.zip"}
        )
        assert r.status_code == 200
        assert r.json == fakePackageDownloadUrl

    def test_authorize_challenge(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
        authorize_mock,
    ):
        """Test successful challenge for authorizing package."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)
        requests_mock.post(
            "https://fake-metax-v3:443/v3/download/challenges/verify",
            text="ok",
            status_code=200,
        )

        r = unauthd_client.post(
            "/api/v3/download/authorize",
            json={"cr_id": "1", "package": "x.zip", "challenge": {"some": "stuff"}},
        )
        assert r.status_code == 200
        assert r.json == fakePackageDownloadUrl

    def test_authorize_challenge_missing_payload(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
        authorize_mock,
    ):
        """Test missing challenge for authorizing package."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)

        r = unauthd_client.post(
            "/api/v3/download/authorize", json={"cr_id": "1", "package": "x.zip"}
        )
        assert r.status_code == 403
        assert r.json["message"] == "Missing challenge payload"

    def test_authorize_challenge_invalid_payload(
        self,
        unauthd_client,
        dataset_download_allowed,
        mock_requests,
        app,
        requests_mock,
        authorize_mock,
    ):
        """Test invalid challenge for authorizing package."""
        flags = get_flags(app)
        set_flags({**flags, "DOWNLOAD_CHALLENGES": True}, app=app)

        requests_mock.post(
            "https://fake-metax-v3:443/v3/download/challenges/verify",
            text="not ok",
            status_code=400,
        )
        r = unauthd_client.post(
            "/api/v3/download/requests",
            json={"cr_id": "1", "challenge": {"something": "here"}},
        )
        assert r.status_code == 403
        assert r.json["message"] == "Challenge verification failed"

    def test_authorize_with_csrf(
        self, app, unauthd_client, dataset_download_allowed, authorize_mock
    ):
        """Authorize package"""
        app.config["WTF_CSRF_ENABLED"] = True
        with app.test_request_context():
            # No token in request
            r = unauthd_client.post(
                "/api/v3/download/authorize", json={"cr_id": "1", "package": "x.zip"}
            )
            assert r.status_code == 400

            # No token exists in session
            r = unauthd_client.post(
                "/api/v3/download/authorize",
                json={"cr_id": "1", "package": "x.zip"},
                headers={"X-CSRFToken": "---wrongtoken---"},
            )
            assert r.status_code == 400
            assert "CSRF session token is missing" in str(r.data)

            # Get token from app_config,
            # which also generates the token since it does not yet exist
            r = unauthd_client.get("/api/app_config")
            token = r.json["ETSIN_CSRF_TOKEN"]

            # Wrong token
            r = unauthd_client.post(
                "/api/v3/download/authorize",
                json={"cr_id": "1", "package": "x.zip"},
                headers={"X-CSRFToken": "---wrongtoken---"},
            )
            assert r.status_code == 400
            assert "CSRF token is invalid" in str(r.data)

            # Correct token
            r = unauthd_client.post(
                "/api/v3/download/authorize",
                json={"cr_id": "1", "package": "x.zip"},
                headers={"X-CSRFToken": token},
            )
            assert r.status_code == 200, r.data

    def test_authorize_package_invalid_param(
        self, unauthd_client, dataset_download_allowed
    ):
        """Fail due to unknown parameter"""
        r = unauthd_client.post(
            "/api/v3/download/authorize",
            json={"cr_id": "1", "package": "x.zip", "extra": True},
        )
        assert r.status_code == 400

    def test_authorize_package_conflicting_params(
        self, unauthd_client, dataset_download_allowed
    ):
        """Fail due to mutually exclusive parameters"""
        r = unauthd_client.post(
            "/api/v3/download/authorize",
            json={"cr_id": "1", "file": "/folder/filename.gif", "package": "x.zip"},
        )
        assert r.status_code == 400

    def test_authorize_forbidden(self, unauthd_client, dataset_download_denied):
        """Require login"""
        r = unauthd_client.post(
            "/api/v3/download/authorize",
            json={"cr_id": "1", "file": "/folder/filename.gif"},
        )
        assert r.status_code == 403

    def test_authorize_error(
        self, unauthd_client, dataset_download_allowed, requests_mock
    ):
        """Connection timeout"""
        requests_mock.post(
            "https://mock-download:1/authorize", exc=requests.exceptions.ConnectTimeout
        )
        r = unauthd_client.post(
            "/api/v3/download/authorize", json={"cr_id": "1", "package": "x.zip"}
        )
        assert r.status_code == 503


class TestDownloadResourcesStatus(RequestMocks):
    """Test Download API /status endpoint"""

    def test_status_ok(self, unauthd_client, requests_mock):
        """Test ok status"""
        mock = requests_mock.get(
            "https://mock-download:1/status", json="", status_code=200
        )
        r = unauthd_client.get("/api/v3/download/status")
        assert r.status_code == 200
        assert mock.call_count == 1

    def test_status_fail(self, unauthd_client, requests_mock):
        """Teste fail status"""
        mock = requests_mock.get(
            "https://mock-download:1/status", json="", status_code=500
        )
        r = unauthd_client.get("/api/v3/download/status")
        assert r.status_code == 503
        assert mock.call_count == 1


class TestDownloadResourcesSubscriptions(RequestMocks):
    """Test Download API /subscriptions endpoint"""

    @pytest.fixture
    def subscribe_mock(self, requests_mock):
        """Helper fixture for mocking subscribe endpoint"""
        return requests_mock.post("https://mock-download:1/subscribe", status_code=200)

    def test_subscribe(self, authd_client, dataset_download_allowed, subscribe_mock):
        """Subscribe to email notification"""
        r = authd_client.post(
            "/api/v3/download/subscriptions",
            json={"email": "email@example.com", "cr_id": "1"},
        )
        assert r.status_code == 200
        assert subscribe_mock.called

    def test_subscribe_scope(
        self, authd_client, dataset_download_allowed, subscribe_mock
    ):
        """Subscribe to email notification with scope"""
        r = authd_client.post(
            "/api/v3/download/subscriptions",
            json={"email": "email@example.com", "cr_id": "1", "scope": ["/path"]},
        )
        assert r.status_code == 200
        assert subscribe_mock.called

    def test_subscribe_no_email(
        self, authd_client, dataset_download_allowed, subscribe_mock
    ):
        """Fail to subscribe to email notification, missing email"""
        r = authd_client.post("/api/v3/download/subscriptions", json={"cr_id": "1"})
        assert r.status_code == 400

    def test_subscribe_no_cr(self, authd_client, subscribe_mock):
        """Fail to subscribe to email notification, missing dataset"""
        r = authd_client.post(
            "/api/v3/download/subscriptions", json={"email": "email@example.com"}
        )
        assert r.status_code == 400


class TestDownloadResourcesNotifications(RequestMocks):
    """Test Download API /notifications endpoint"""

    @pytest.fixture
    def subscribe_mock(self, requests_mock):
        """Helper fixture for mocking subscribe endpoint"""
        return requests_mock.post("https://mock-download:1/subscribe", status_code=200)

    def test_notify(
        self, app, authd_client, dataset_download_allowed, subscribe_mock, capture_mail
    ):
        """Send email notification"""
        app.config["WTF_CSRF_ENABLED"] = True
        r = authd_client.get("/api/app_config")
        token = r.json["ETSIN_CSRF_TOKEN"]

        r = authd_client.post(
            "/api/v3/download/subscriptions",
            json={"email": "email@example.com", "cr_id": "1"},
            headers={"X-CSRFToken": token},
        )
        assert r.status_code == 200, r.text

        req_json = subscribe_mock.request_history[0].json()
        notification = {"subscriptionData": req_json["subscriptionData"]}

        r = authd_client.post("/api/v3/download/notifications", json=notification)
        assert r.status_code == 200, r.text
        assert len(capture_mail) == 1

    def test_notify_fail(
        self, app, authd_client, dataset_download_allowed, subscribe_mock, capture_mail
    ):
        """Fail to send email notification, invalid subscriptionData"""
        app.config["WTF_CSRF_ENABLED"] = True
        r = authd_client.get("/api/app_config")
        token = r.json["ETSIN_CSRF_TOKEN"]

        resp = authd_client.post(
            "/api/v3/download/subscriptions",
            json={"email": "email@example.com", "cr_id": "1"},
            headers={"X-CSRFToken": token},
        )
        assert resp.status_code == 200, resp.text
        req_json = subscribe_mock.request_history[0].json()

        assert len(capture_mail) == 0
        notification = {"subscriptionData": "foof" + req_json["subscriptionData"][4:]}
        r = authd_client.post("/api/v3/download/notifications", json=notification)
        assert r.status_code == 400
        assert len(capture_mail) == 0


class TestAuthToken(BaseTest):
    """Test AUTH_TOKEN"""

    def test_args_without_token(self, app):
        """Given no AUTH_TOKEN, request should not have Authorization header"""
        del app.config["DOWNLOAD_API"]["AUTH_TOKEN"]
        service = DownloadAPIService(app)
        args = service._get_args()
        assert "Authorization" not in args["headers"]

    def test_args_with_token(self, app):
        """Given AUTH_TOKEN, request should have Authorization header"""
        service = DownloadAPIService(app)
        args = service._get_args()
        assert args["headers"].get("Authorization") == "Bearer testtoken"
