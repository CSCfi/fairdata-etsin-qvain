import { isEqual } from 'lodash-es'
import { action, actionBound, computed, observable, runInAction, toJS } from 'mobx'

import type Auth from '@/stores/domain/auth'
import type Env from '@/stores/domain/env'
import AbortClient, { ignoreAbort, isAbort } from '@/utils/AbortClient'
import queryParamEnabled from '@/utils/queryParamEnabled'
import remapActorIdentifiers from '@/utils/remapActorIdentifiers'
import removeEmpty from '@/utils/removeEmpty'
import safeValidateSync from '@/utils/safeValidateSync'
import urls from '@/utils/urls'
import {
  ACCESS_TYPE_URL,
  CUMULATIVE_STATE,
  DATA_CATALOG_IDENTIFIER,
  FILES_DATA_CATALOGS,
  REMOTE_RESOURCES_DATA_CATALOGS,
  type CumulativeState,
} from '../../../utils/constants'
import type Locale from '../locale'
import Adapter from './qvain.adapter'
import QvainAdminOrg from './qvain.adminOrg'
import { cumulativeStateSchema } from './qvain.dataCatalog.schemas'
import createQvainFilesStore from './qvain.files'
import Lock from './qvain.lock'
import type OrgReferences from './qvain.orgReferences.v3'
import ReferenceData from './qvain.referenceData'
import REMSApplications from './qvain.remsApplications'
import Resources from './qvain.resources'
import {
  dataCatalogSchema,
  originalDatasetSchema,
  remsApplicationCountsSchema,
  type ApplicationCounts,
  type DataCatalog,
  type GeneratePidOnPublish,
  type OriginalDataset,
} from './qvain.schemas'
import Sections from './qvain.sections'
import Submit from './qvain.submit'
import SubmitV3 from './qvain.submit.v3'
import Modals from './structural/qvain.modal.v3'
import track, { touch } from './track'

interface HasIdentifier {
  identifier: string
}

type PromptFunc = (resolve: any) => void

class Qvain extends Resources {
  Auth: Auth
  Locale: Locale
  ReferenceData: ReferenceData
  SubmitV2: Submit
  SubmitV3: SubmitV3
  Sections: Sections
  Files: ReturnType<typeof createQvainFilesStore>
  Adapter: Adapter
  Lock: Lock
  Modals: Modals
  AdminOrg: QvainAdminOrg
  REMSApplications: REMSApplications

  constructor(Env: Env, Auth: Auth, Locale: Locale, OrgReferences: OrgReferences) {
    super(Env, OrgReferences)
    this.Auth = Auth
    this.Locale = Locale
    this.ReferenceData = new ReferenceData(this)
    this.SubmitV2 = new Submit(this)
    this.SubmitV3 = new SubmitV3(this)
    this.Sections = new Sections({ parent: this })
    this.Files = createQvainFilesStore(this, Auth)
    this.Adapter = new Adapter(this.Auth)
    this.resetQvainStore()
    this.Lock = new Lock(this, Auth)
    this.Modals = new Modals()
    this.AdminOrg = new QvainAdminOrg(this.Env, this.Auth, this.Locale, this)
    this.REMSApplications = new REMSApplications(this.Env)
  }

  @computed get Submit() {
    if (this.Env.Flags.flagEnabled('QVAIN.METAX_V3.FRONTEND')) {
      return this.SubmitV3
    }
    return this.SubmitV2
  }

  cumulativeStateSchema = cumulativeStateSchema

  @observable accessor original: OriginalDataset | undefined = undefined // used if editing, otherwise undefined

  @observable accessor draftOfDataset = undefined // published revision of draft dataset

  @observable accessor changed = false // has dataset been changed

  @observable accessor deprecated = false

  @observable accessor unsupported = null

  @observable accessor dataCatalogConfigs: Record<string, DataCatalog> = {} // maps catalog ids to catalog objects

  @observable accessor basicDataCatalogsError: any = undefined

  @observable accessor editorInitialized = false

  @observable accessor hasUnpublishedChanges = false

  @observable accessor isPasDraft = false

  @observable accessor pasValidationError: any = undefined

  @actionBound setHasUnpublishedChanges(value: boolean) {
    this.hasUnpublishedChanges = value
  }

  @action
  resetQvainStore = () => {
    this.client.abort()
    this.original = undefined
    this.draftOfDataset = undefined
    this.unsupported = null
    this.editorInitialized = false
    this.basicDataCatalogsError = undefined
    this.hasUnpublishedChanges = false
    // Reset Files/Directories related data
    this.Files.reset()
    this.dataCatalog = undefined // catalog id
    this.cumulativeState = CUMULATIVE_STATE.NO
    this.newCumulativeState = this.cumulativeState
    this.inEdit = undefined
    this.AdminOrg?.reset?.()

    this.metadataModalFile = undefined
    this.clearMetadataModalFile = undefined
    this.showFileMetadata = false

    this.ExternalResources.reset()
    this.resources.forEach(r => {
      if (r.controller?.reset) {
        r.controller.reset()
      } else {
        r.reset?.()
      }
    })

    this.generatePidOnPublish = undefined
    this.pidPriority = ['DOI', 'URN']

    this.changed = false
    this.deprecated = false

    this.Submit.reset()
    this.Sections.collapseAll()

    this.remsApplicationCounts = undefined

    if (this.AdminOrg) {
      this.AdminOrg.reset()
    }

    this.isPasDraft = false
    this.pasValidationError = undefined
  }

  @actionBound setEditorInitialized(val: boolean) {
    this.editorInitialized = val
  }

  @action
  setChanged = (changed: boolean) => {
    this.changed = changed
    if (changed) {
      this.Submit.prevalidate()
    }
  }

  // FILE PICKER STATE MANAGEMENT

  @observable accessor dataCatalog: string | undefined = undefined

  @observable accessor generatePidOnPublish: GeneratePidOnPublish | undefined

  @observable accessor pidPriority: GeneratePidOnPublish[] = []

  @observable accessor cumulativeState: CumulativeState = CUMULATIVE_STATE.NO

  // Used for updating cumulative state separately from rest of dataset in v2
  @observable accessor newCumulativeState: CumulativeState = CUMULATIVE_STATE.NO

  @observable accessor inEdit = undefined

  @observable accessor metadataModalFile = undefined

  @observable accessor clearMetadataModalFile = undefined

  @observable accessor promptLooseActors: PromptFunc | undefined = undefined

  @observable accessor promptLooseProvenances: PromptFunc | undefined = undefined

  @observable accessor provenancesWithNonExistingActors = []

  @observable accessor remsApplicationCounts: ApplicationCounts | undefined = undefined

  client = new AbortClient()

  @observable accessor datasetLoading = false

  @observable accessor datasetError = null

  @observable accessor showFileMetadata = false

  @actionBound setDatasetLoading(value: boolean) {
    this.datasetLoading = value
  }

  @actionBound setDatasetError(value: any) {
    this.datasetError = value
  }

  @actionBound
  async fetchDataset(
    identifier: string,
    { isTemplate = false, draftOf = undefined, loading = true } = {}
  ): Promise<void> {
    this.client.abort()
    const { metaxUrls } = this.Env
    this.datasetLoading = loading
    this.datasetError = null
    let _draftOf = draftOf

    try {
      let result
      let nextDraftIdentifier, draftOfIdentifier
      if (this.Env.Flags.flagEnabled('QVAIN.METAX_V3.FRONTEND')) {
        const url = metaxUrls.dataset(identifier)
        result = await this.client.get(url, {
          params: {
            expand_catalog: true,
            expand_user: true,
            include_user_roles: true,
            include_allowed_actions: true,
          },
        })
        nextDraftIdentifier = result.data.next_draft?.id
        draftOfIdentifier = result.data.draft_of?.id

        // We need some fields that are not included in draft_of field so
        // we fetch the full draft_of dataset if available.
        if (draftOfIdentifier && !_draftOf) {
          const draftOfUrl = metaxUrls.dataset(draftOfIdentifier)
          const draftOfResult = await this.client.get(draftOfUrl, {
            params: { fields: 'id,title,fileset,deprecated,access_rights,metadata_owner' },
          })
          _draftOf = draftOfResult.data
        }
        // Store catalog object for later use
        const catalog = result.data.data_catalog
        if (catalog) {
          runInAction(() => {
            this.dataCatalogConfigs[catalog.id] = safeValidateSync(dataCatalogSchema, catalog)
          })
        }
      } else {
        const url = urls.qvain.dataset(identifier)
        result = await this.client.get(url)
        nextDraftIdentifier = result.data.next_draft?.identifier
      }
      this.resetQvainStore()

      // Open draft instead if it exists, pass the published revision as draftOf
      if (nextDraftIdentifier && !isTemplate) {
        return this.fetchDataset(nextDraftIdentifier, { draftOf: result.data })
      }

      if (isTemplate) {
        this.resetWithTemplate(result.data)
      } else {
        ignoreAbort(() => this.editDataset(result.data, { draftOf: _draftOf }))
      }
      this.setDatasetError(null)
    } catch (e) {
      this.handleFetchDatasetError(e)
    } finally {
      this.setDatasetLoading(false)
    }
  }

  handleFetchDatasetError(e: any) {
    if (isAbort(e)) {
      return
    }
    const status = e.response.status

    let errorTitle, errorDetails
    if (status === 401 || status === 403) {
      errorTitle = 'qvain.error.permission'
    } else if (status === 404) {
      errorTitle = 'qvain.error.missing'
    } else {
      errorTitle = 'qvain.error.default'
    }

    if (typeof e.response.data === 'object') {
      const values = Object.values(e.response.data)
      if (values.length === 1) {
        errorDetails = values[0]
      } else {
        errorDetails = JSON.stringify(e.response.data, null, 2)
      }
    } else {
      errorDetails = e.response.data
    }
    if (!errorDetails) {
      errorDetails = e.message
    }

    this.setDatasetError({
      title: errorTitle,
      details: errorDetails,
    })
  }

  @actionBound resetGeneratePidOnPublish() {
    if (this.dataCatalog) {
      // Use first PID type that matches an allowed value
      const config = this.dataCatalogConfigs[this.dataCatalog]
      const allowedPidTypes = new Set(config.allowed_pid_types)
      for (const pidType of this.pidPriority) {
        if (allowedPidTypes.has(pidType)) {
          this.setGeneratePidOnPublish(pidType)
          return
        }
      }
    }

    this.setGeneratePidOnPublish(undefined)
  }

  @actionBound setDataCatalog(selectedDataCatalog?: string) {
    this.dataCatalog = selectedDataCatalog
    this.setChanged(true)
    this.resetGeneratePidOnPublish()

    if (!FILES_DATA_CATALOGS.includes(selectedDataCatalog as any)) {
      this.Files.reset()
    }

    if (!REMOTE_RESOURCES_DATA_CATALOGS.includes(selectedDataCatalog as any)) {
      this.ExternalResources.reset()
    }
  }

  @computed get dataCatalogConfig() {
    return this.dataCatalogConfigs[this.dataCatalog as any] || {}
  }

  @actionBound async loadCatalog(id: string) {
    const data = (await this.client.get(this.Env.metaxUrls.dataCatalog(id))).data
    runInAction(() => {
      this.dataCatalogConfigs[id] = data
    })
  }

  @actionBound async ensureBasicDataCatalogs() {
    try {
      // Ensures IDA, ATT and DaaS catalogs have been loaded to dataCatalogConfigs
      if (!this.Env.Flags.flagEnabled('QVAIN.METAX_V3.FRONTEND')) {
        return
      }
      const promises = []
      const catalogIds = [
        DATA_CATALOG_IDENTIFIER.IDA,
        DATA_CATALOG_IDENTIFIER.ATT,
        DATA_CATALOG_IDENTIFIER.DAAS,
      ]
      for (const catalogId of catalogIds) {
        if (!this.dataCatalogConfigs[catalogId]) {
          promises.push(this.loadCatalog(catalogId))
        }
      }

      await Promise.all(promises)
    } catch (error) {
      console.error(`Error loading data catalogs:`, error)
      runInAction(() => {
        this.basicDataCatalogsError = error
      })
    }
  }

  @actionBound
  setGeneratePidOnPublish(pidType: GeneratePidOnPublish | undefined) {
    this.generatePidOnPublish = pidType
  }

  @action
  setPidPriority = (priority: GeneratePidOnPublish[]) => {
    this.pidPriority = priority
  }

  @action
  setCumulativeState = (selectedCumulativeState: CumulativeState) => {
    this.cumulativeState = selectedCumulativeState
    this.changed = true
  }

  @action
  setNewCumulativeState = (selectedCumulativeState: CumulativeState) => {
    this.newCumulativeState = selectedCumulativeState
    this.changed = true
  }

  @action
  setShowFileMetadata = (selectedShowFileMetadata: boolean) => {
    this.showFileMetadata = selectedShowFileMetadata
  }

  // Create new array by joining two arrays. If some objects have duplicate identifiers, use the object from the first array.
  mergeArraysByIdentifier = (a: HasIdentifier[], b: HasIdentifier[]) => {
    const result = [...a]
    b.forEach(item => {
      if (!result.some(other => other.identifier === item.identifier)) {
        result.push(item)
      }
    })
    return result
  }

  @computed get datasetIdentifier() {
    return this.original?.identifier
  }

  @computed get persistentIdentifier(): string | undefined {
    if (this.isNewVersion) {
      return undefined
    }
    return this.original?.research_dataset?.preferred_identifier || undefined
  }

  @computed get isNewDataset() {
    return this.original == null
  }

  @action setClearMetadataModalFile = (file: any) => {
    this.clearMetadataModalFile = file
  }

  @action setMetadataModalFile = (file: any) => {
    this.metadataModalFile = file
  }

  @computed
  get getInEdit() {
    return this.inEdit
  }

  // Dataset related
  // perform schema transformation METAX JSON -> etsin backend / internal schema
  @action loadBasicFields = (dataset: OriginalDataset) => {
    const [researchDataset, tracker] = track(toJS(dataset.research_dataset))
    // avoid reporting fields as unsupported when they are automatically defined by metax
    touch(
      researchDataset.metadata_version_identifier,
      researchDataset.preferred_identifier,
      researchDataset.total_files_byte_size
    )
    this.resources.forEach(r => {
      if (r.adapter?.fromMetaxV3) {
        r.adapter.fromMetaxV3(researchDataset[r.adapter.V3FieldName])
      } else {
        r.fromBackend!(researchDataset, this)
      }
    })

    this.unsupported = tracker.getUnused({ deep: true })
  }

  // load fields that won't be duplicated by template copy
  @action loadStatusAndFileFields = async (dataset: OriginalDataset) => {
    this.deprecated = dataset.deprecated

    // Load data catalog
    this.dataCatalog = dataset.data_catalog?.identifier

    const researchDataset = dataset.research_dataset

    // New version should leave some fields with default values
    if (this.isNewVersion) {
      this.deprecated = false
    }

    // Load cumulative state
    this.cumulativeState =
      dataset.cumulative_state === CUMULATIVE_STATE.YES ? CUMULATIVE_STATE.YES : CUMULATIVE_STATE.NO
    this.newCumulativeState = this.cumulativeState

    // Ready for PAS
    let pasValidationPromise: Promise<void> = Promise.resolve()
    if (dataset.ready_for_pas?.draft_for_pas || dataset.ready_for_pas?.approved) {
      this.setIsPasDraft(true)
      if (!dataset.ready_for_pas?.approved) {
        pasValidationPromise = this.fetchPasValidation()
      }
    }

    // Load PID generation parameters
    const originalPid = researchDataset?.preferred_identifier
    if (originalPid && originalPid.startsWith('urn')) {
      this.pidPriority = ['URN', 'DOI']
    }
    if (originalPid && !this.isNewVersion) {
      this.generatePidOnPublish = undefined // keep existing generate_pid_on_publish value
    } else if (dataset.generate_pid_on_publish) {
      this.generatePidOnPublish = dataset.generate_pid_on_publish
    } else {
      this.resetGeneratePidOnPublish()
    }

    // Load files
    await Promise.all([
      this.Files.openDataset(dataset),
      this.fetchREMSApplicationCounts(),
      pasValidationPromise,
    ])
  }

  @computed get publishedDataset() {
    if (this.original?.state === 'published') {
      return this.original
    } else if (this.original?.draft_of?.research_dataset) {
      return this.original.draft_of
    }
    return undefined
  }

  @actionBound async fetchREMSApplicationCounts() {
    // Fetch REMS application counts when dataset has been published with "permit" access type
    const publishedDataset = this.publishedDataset
    const accessRights = publishedDataset?.research_dataset?.access_rights
    if (
      !(
        this.isREMSAllowed &&
        accessRights?.access_type?.identifier == ACCESS_TYPE_URL.PERMIT &&
        accessRights?.rems_approval_type != null
      )
    ) {
      return
    }

    const url = this.Env.metaxUrls.datasetREMSApplicationCounts(publishedDataset.id)
    try {
      const res = await this.client.get(url)
      runInAction(() => {
        this.remsApplicationCounts = safeValidateSync(remsApplicationCountsSchema, res.data)
      })
    } catch (err: any) {
      // When an admin changes the admin organization and
      // loses write access to dataset, we should not throw an error here
      if (err.response?.status !== 403) {
        throw err
      }
    }
  }

  @computed get publishWillChangeREMSLicenses() {
    const publishedDataset = this.publishedDataset
    if (!publishedDataset) {
      return false
    }

    // Check if new access type is not "permit"
    if (this.AccessType.value?.url != ACCESS_TYPE_URL.PERMIT) {
      return true
    }

    // Check if terms have changed
    const normalize = (val: any) => (val ? removeEmpty(toJS(val)) : null)
    const rights = normalize(publishedDataset.research_dataset.access_rights)

    if (!isEqual(normalize(this.DataAccess.terms.value) || {}, rights.data_access_terms || {})) {
      return true
    }

    // Check if licenses have changed
    // Currently checks only urls, not additional fields not supported by Qvain
    const oldLicenses = rights.license?.map((l: any) => l.license || l.identifier) || []
    oldLicenses.sort()
    const newLicenses = this.Licenses.storage.map((l: any) => l.otherLicenseUrl || l.identifier)
    newLicenses.sort()
    if (!isEqual(newLicenses, oldLicenses)) {
      return true
    }

    return false
  }

  @computed get hasApprovedREMSApplications() {
    if (!this.remsApplicationCounts) {
      return false
    }
    return this.remsApplicationCounts.approved > 0
  }

  @action editDataset = async (dataset: any, { draftOf = undefined } = {}) => {
    this.resetQvainStore()
    this.Submit.reset()
    let v2Dataset = dataset
    if (this.Env.Flags.flagEnabled('QVAIN.METAX_V3.FRONTEND')) {
      v2Dataset = this.Adapter.convertV3ToV2(dataset)
      this.showFileMetadata =
        dataset.access_rights?.show_file_metadata != null
          ? dataset.access_rights?.show_file_metadata
          : false

      // Assign draftOf dataset to dataset.draft_of
      if (draftOf) {
        v2Dataset.draft_of = this.Adapter.convertV3ToV2(draftOf)
        this.draftOfDataset = v2Dataset.draft_of
      }
    }
    this.setChanged(false)
    this.original = safeValidateSync(originalDatasetSchema, {
      ...v2Dataset,
    })
    this.AdminOrg.selectDefaultAdminOrg()
    this.loadBasicFields(v2Dataset)
    await this.loadStatusAndFileFields(v2Dataset)
    this.Sections.expandPopulatedSections(v2Dataset.research_dataset)
  }

  @actionBound resetWithTemplate(dataset: any) {
    this.resetQvainStore()
    let v2Dataset = dataset
    if (this.Env.Flags.flagEnabled('QVAIN.METAX_V3.FRONTEND')) {
      remapActorIdentifiers(dataset) // can't reuse actor ids in new dataset
      v2Dataset = this.Adapter.convertV3ToV2(dataset)
      this.showFileMetadata =
        dataset.access_rights?.show_file_metadata != null
          ? dataset.access_rights?.show_file_metadata
          : false
    }
    this.AdminOrg.selectDefaultAdminOrg()
    this.loadBasicFields(v2Dataset)
    this.OtherIdentifiers.reset()
    this.ExternalResources.reset()
    this.setChanged(true)

    if (v2Dataset.ready_for_pas?.draft_for_pas) {
      this.setIsPasDraft(true)
    }
    this.dataCatalog = v2Dataset.data_catalog?.identifier
    this.resetGeneratePidOnPublish()
  }

  @computed get isReadyForPas(): boolean {
    return !!this.original?.ready_for_pas?.approved
  }

  @computed get isValidForPas(): boolean {
    return this.pasValidationError === null
  }

  @actionBound async fetchPasValidation() {
    const id = this.original?.identifier
    if (!id) {
      return undefined
    }
    const url = this.Env.metaxUrls.datasetCheckReadyForPas(id)
    try {
      await this.client.get(url)
      void this.Submit.prevalidate()
      this.pasValidationError = null
    } catch (err: any) {
      runInAction(() => {
        this.pasValidationError = err
      })
      const data = err?.response?.data
      this.Files.parseFileErrors(data)
    }
  }

  @actionBound setIsPasDraft(val: boolean) {
    this.isPasDraft = val
  }

  @actionBound async initPasDraft() {
    this.resetQvainStore()
    try {
      this.setDatasetLoading(true)
      await this.loadCatalog(DATA_CATALOG_IDENTIFIER.IDA)
      this.setDataCatalog(DATA_CATALOG_IDENTIFIER.IDA)
      this.setIsPasDraft(true)
    } finally {
      this.setDatasetLoading(false)
    }
  }

  @action setOriginal = (newOriginal: any) => {
    this.original = newOriginal
  }

  // PAS

  @computed
  get isPreserved() {
    return !!this.original?.preservation_pas_package_created
  }

  @computed
  get isPas() {
    return !!(
      this.dataCatalog === DATA_CATALOG_IDENTIFIER.PAS ||
      this.original?.preservation_pas_process_running ||
      this.original?.preservation_pas_package_created
    )
  }

  @computed
  get isPasRunning() {
    return !!this.original?.preservation_pas_process_running
  }

  @computed
  get isNewVersion() {
    return queryParamEnabled(this.Env.history.location, 'new_version')
  }

  @computed
  get canSelectFiles() {
    if (this.readonly || this.isPas || this.deprecated || !this.Files.userHasRightsToEditProject) {
      return false
    }

    if (this.hasBeenPublished && !this.isNewVersion) {
      const hasNoPublishedFiles =
        this.Files.hasPublishedFiles === false || // V3
        !this.Files.projectLocked ||
        this.Files.draftOfHasProject === false // V2
      if (hasNoPublishedFiles) {
        return true // for published noncumulative datasets, allow adding files only if none exist yet
      }
      return this.isCumulative
    }

    return true
  }

  @computed
  get canRemoveFiles() {
    return (
      this.canSelectFiles && (!this.hasBeenPublished || !this.isCumulative || this.isNewVersion)
    )
  }

  @computed
  get isCumulative() {
    return this.cumulativeState === CUMULATIVE_STATE.YES && this.hasBeenPublished
  }

  @computed
  get hasBeenPublished() {
    return !!(this.original && (this.original.state === 'published' || this.original.draft_of))
  }

  @computed
  get hasBeenPublishedWithDoi() {
    const hasDoi = this.original?.research_dataset?.preferred_identifier?.startsWith('doi')
    const draftOfHasDoi = this.original?.draft_of?.preferred_identifier?.startsWith('doi')
    return !!(this.hasBeenPublished && (hasDoi || draftOfHasDoi))
  }

  @computed get hasSelectedFiles() {
    return this.Files.hasSelectedItems
  }

  @computed get hasExternalResources() {
    return !!this.ExternalResources?.storage?.length
  }

  @computed
  get originalHasInfrastructures() {
    return (this.original?.research_dataset?.infrastructure || []).length > 0
  }

  @computed
  get isDataCatalogDecided() {
    if (this.isPasDraft) {
      return true
    }
    const isDataCatalogNotDecided =
      !this.original?.data_catalog ||
      this.original?.data_catalog?.identifier === DATA_CATALOG_IDENTIFIER.DFT
    return (
      this.hasSelectedFiles || this.hasExternalResources || !isDataCatalogNotDecided || this.isPas
    )
  }

  @computed
  get isREMSAllowed() {
    if (!this.Env?.Flags.flagEnabled('QVAIN.REMS')) {
      return false
    }
    return !!this.dataCatalogConfig?.rems_enabled
  }

  @computed
  get isManualREMSApprovalAllowed() {
    return !!this.AdminOrg.selectedAdminOrg?.allowManualREMSApproval
  }

  @computed get isFairdataCatalog() {
    return (
      this.dataCatalog === DATA_CATALOG_IDENTIFIER.IDA ||
      this.dataCatalog === DATA_CATALOG_IDENTIFIER.PAS
    )
  }

  @computed
  get readonly() {
    if (this.isNewDataset) {
      return false
    }
    if (this.Env?.Flags.flagEnabled('PERMISSIONS.WRITE_LOCK') && this.Lock?.enabled) {
      if (this.original && !this.Lock?.haveLock) {
        return true
      }
    }
    return !this.original!.allowed_actions?.update
  }

  @computed
  get userIsQvainAdmin() {
    return this.Auth.user.adminOrganizations?.some(
      org => org === this.original?.metadata_owner_admin_org
    )
  }

  // these two are self-removing-resolve-functions
  // You can call this.promptLooseActors(true/false)
  // and it will resolve promise and then delete resolver from this.promptLooseActors.
  // useful when the User confirm needed from dialog. Otherwise removing this.promptLooseActors should
  // be removed in every .then/ after await.
  createLooseActorPromise = () =>
    new Promise(res => {
      this.promptLooseActors = resolve => {
        this.promptLooseActors = undefined
        res(resolve)
      }
    })

  createLooseProvenancePromise = () =>
    new Promise(res => {
      this.promptLooseProvenances = resolve => {
        this.promptLooseProvenances = undefined
        res(resolve)
      }
    })
}

export default Qvain
