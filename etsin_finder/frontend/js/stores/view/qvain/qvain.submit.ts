import * as yup from 'yup'
import { observable, action, actionBound, computed } from 'mobx'
import axios from 'axios'
import { ValidationError } from 'yup'
import { debounce } from 'lodash-es'
import handleSubmitToBackend from '../../../components/qvain/utils/handleSubmit'
import { qvainFormSchema, qvainFormDraftSchema } from './qvain.submit.schemas'
import { DATA_CATALOG_IDENTIFIER, DATASET_STATE, CUMULATIVE_STATE } from '../../../utils/constants'
import urls from '../../../utils/urls'
import { getResponseError } from '../../../components/qvain/utils/responseError'
import type Qvain from '.'

// helper functions
const isActionsEmpty = (actions: any) =>
  actions.files.length === 0 && actions.directories.length === 0

export type SubmitCallback = (data: { identifier: string; isNew: boolean }) => void

export type SubmitFunction = (dataset: any) => any

export type SubmitConfig = { draftFunction?: SubmitFunction; publishFunction: SubmitFunction }

class Submit {
  Qvain: Qvain

  constructor(Qvain: Qvain) {
    this.Qvain = Qvain
  }

  qvainFormDraftSchema = qvainFormDraftSchema

  @observable accessor isLoading = false

  @observable accessor error = undefined

  @observable accessor draftValidationError: any = []

  @observable accessor publishValidationError: any = []

  @observable accessor response: any = null

  @observable accessor prevalidationDone = false

  @actionBound reset() {
    this.prevalidationDone = false
    this.draftValidationError = []
    this.publishValidationError = []
    this.error = undefined
    this.response = null
  }

  @actionBound setPrevalidationDone(val: boolean) {
    this.prevalidationDone = val
  }

  @action setLoading = (state: boolean) => {
    this.isLoading = state
  }

  @action setError = (error: any) => {
    this.error = error
  }

  @actionBound clearError() {
    this.error = undefined
  }

  @action setResponse = (response: any) => {
    this.response = response
  }

  @actionBound clearResponse() {
    this.response = null
  }

  getResponseIdentifier() {
    return this.response?.identifier
  }

  @computed get submitType() {
    const { original } = this.Qvain
    if (!original) {
      return DATASET_STATE.NEW
    }

    if (original.state === 'draft') {
      if (original.draft_of) return DATASET_STATE.UNPUBLISHED_DRAFT

      return DATASET_STATE.DRAFT
    }

    // new versions are initially created as drafts
    if (this.Qvain.isNewVersion) {
      return DATASET_STATE.DRAFT
    }

    return DATASET_STATE.PUBLISHED
  }

  @computed get isDraftButtonDisabled() {
    if (!this.prevalidationDone) return true
    if (!this.draftValidationError) return false
    if (this.draftValidationError.length === 0) return false
    return true
  }

  @computed get isPublishButtonDisabled() {
    if (!this.prevalidationDone) return true
    if (!this.publishValidationError) return false
    if (this.publishValidationError.length === 0) return false
    return true
  }

  submitDraft = async (cb?: SubmitCallback) => {
    switch (this.submitType) {
      case DATASET_STATE.NEW:
        await this.exec(this.createNewDraft, qvainFormDraftSchema)
        break
      case DATASET_STATE.DRAFT:
      case DATASET_STATE.UNPUBLISHED_DRAFT:
        await this.exec(this.updateDataset, qvainFormDraftSchema)
        break
      case DATASET_STATE.PUBLISHED:
        await this.exec(this.savePublishedAsDraft, qvainFormDraftSchema)
        break
      default:
        throw new Error(`Unknown submit status ${this.submitType}`)
    }
    const identifier = this.getResponseIdentifier()
    if (cb && identifier) {
      // Wait a bit so setChanged(false) has time to propagated to the Prompt component.
      // Fixes bug where redirect after publication prompts about unsaved changes.
      await Promise.delay(0)
      cb({ identifier, isNew: false })
    }
  }

  submitPublish = async (cb: SubmitCallback) => {
    let isNew = false
    switch (this.submitType) {
      case DATASET_STATE.NEW:
        await this.exec(this.publishNewDataset)
        isNew = true
        break
      case DATASET_STATE.DRAFT:
        await this.exec(this.publishDraft)
        break
      case DATASET_STATE.UNPUBLISHED_DRAFT:
        await this.exec(this.mergeDraft)
        break
      case DATASET_STATE.PUBLISHED:
        await this.exec(this.republish)
        break
      default:
        throw new Error(`Unknown submit status ${this.submitType}`)
    }
    const identifier = this.getResponseIdentifier()
    if (cb && identifier) {
      // Wait a bit so setChanged(false) has time to propagated to the Prompt component.
      // Fixes bug where redirect after publication prompts about unsaved changes.
      await Promise.delay(0)
      cb({ identifier, isNew })
    }
  }

  createNewVersion = async (dataset: any) => {
    const { identifier } = dataset.original
    const resp = await axios.post(urls.rpc.createNewVersion(), null, {
      params: { identifier },
    })
    const newVersionUrl = urls.qvain.dataset(resp.data.identifier)
    const { data } = await axios.get(newVersionUrl)
    return data
  }

  @actionBound async exec(
    submitFunction: SubmitFunction | SubmitConfig,
    schema: yup.Schema = qvainFormSchema
  ) {
    const {
      OtherIdentifiers: { cleanupBeforeBackend },
      editDataset,
      setChanged,
      Lock,
      original,
    } = this.Qvain
    this.response = undefined
    this.error = undefined
    const isNew = !!original

    if (this.isLoading) {
      return
    }

    try {
      this.setLoading(true)
      if (Lock) {
        await Lock.request()
      }

      let draftFunction
      let publishFunction
      if (typeof submitFunction !== 'function') {
        draftFunction = submitFunction.draftFunction
        publishFunction = submitFunction.publishFunction
      } else {
        draftFunction = submitFunction
      }

      if (!cleanupBeforeBackend()) return
      if (!(await this.promptProvenances())) return

      let dataset = this.prepareDataset()
      const { fileActions, metadataActions, newCumulativeState } = this.prepareActions()

      try {
        await schema.validate(dataset, { strict: true, context: { Qvain: this.Qvain } })
        await this.checkDoiCompatibility(dataset)
      } catch (error) {
        this.setError(error)
        if (error instanceof ValidationError) {
          return
        }
        console.error(error)
        throw error
      }

      try {
        this.setLoading(true)
        if (this.Qvain.isNewVersion) {
          const newVersion = await this.createNewVersion(dataset)
          dataset = {
            ...dataset,
            cumulative_state: newVersion.cumulative_state,
            original: newVersion,
          }
        }

        if (draftFunction) {
          const updatedOriginal = await draftFunction(dataset)
          dataset = {
            ...dataset,
            original: updatedOriginal,
          }
        }
        await this.updateFiles(dataset.original.identifier, fileActions, metadataActions)

        if (this.Qvain.original) {
          await this.updateCumulativeState(dataset.original.identifier, newCumulativeState)
        }
        setChanged(false)

        if (publishFunction) {
          const updatedOriginal = await publishFunction(dataset)
          dataset = {
            ...dataset,
            original: updatedOriginal,
          }
        }
        if (fileActions || metadataActions || newCumulativeState != null) {
          // Files changed, get updated dataset
          const url = urls.qvain.dataset(dataset.original.identifier)
          const updatedResponse = await axios.get(url)
          dataset.original = updatedResponse.data
        }
        this.Qvain.setOriginal(dataset.original)
        await editDataset(dataset.original)
        this.setResponse({ ...dataset.original, is_new: isNew })
        this.clearError()
      } catch (error) {
        this.setError(getResponseError(error))
        throw error
      }
    } finally {
      this.setLoading(false)
    }
  }

  createNewDraft = async (dataset: any) => {
    const datasetsUrl = urls.qvain.datasets()
    const { data } = await axios.post(datasetsUrl, dataset, { params: { draft: true } })
    return data
  }

  updateDataset = async (dataset: any) => {
    const url = urls.qvain.dataset(dataset.original.identifier)
    const { data } = await axios.patch(url, dataset)
    return data
  }

  savePublishedAsDraft = async (dataset: any) => {
    const { identifier } = dataset.original
    const res = await axios.post(urls.rpc.createDraft(), null, { params: { identifier } })
    const newIdentifier = res.data.identifier

    const draftUrl = urls.qvain.dataset(newIdentifier)
    const draftResponse = await axios.get(draftUrl)
    const draft = draftResponse.data

    const data = await this.updateDataset({ ...dataset, original: draft })
    return data
  }

  publishWithoutUpdating = async (dataset: any) => {
    const url = urls.rpc.publishDataset()
    const { identifier } = dataset.original
    const { data } = await axios.post(url, null, { params: { identifier } })
    return { ...dataset.original, ...data }
  }

  mergeDraftWithoutUpdating = async (dataset: any) => {
    const { original } = dataset
    const identifier = original?.identifier
    const url = urls.rpc.mergeDraft()
    await axios.post(url, null, { params: { identifier } })

    const draftOf = original?.draft_of?.identifier
    const editUrl = urls.qvain.dataset(draftOf)
    const { data } = await axios.get(editUrl)
    return data
  }

  publishNewDataset: SubmitConfig = {
    // Publishes a new dataset by creating a draft and publishing it
    draftFunction: this.createNewDraft,
    publishFunction: this.publishWithoutUpdating,
  }

  publishDraft: SubmitConfig = {
    // Updates and publishes a draft
    draftFunction: this.updateDataset,
    publishFunction: this.publishWithoutUpdating,
  }

  mergeDraft: SubmitConfig = {
    // Updates draft and merges it to the published dataset
    draftFunction: this.updateDataset,
    publishFunction: this.mergeDraftWithoutUpdating,
  }

  republish: SubmitConfig = {
    // Saves changes as a draft and merges it to the published dataset
    draftFunction: this.savePublishedAsDraft,
    publishFunction: this.mergeDraftWithoutUpdating,
  }

  @action promptProvenances = async () => {
    const isProvenanceActorsOk = await this.Qvain.Actors.checkProvenanceActors()
    if (!isProvenanceActorsOk) {
      return false
    }
    return true
  }

  @actionBound prepareDataset() {
    return handleSubmitToBackend(this.Qvain)
  }

  @actionBound prepareActions() {
    const {
      original,
      Files,
      canRemoveFiles,
      canSelectFiles,
      newCumulativeState,
      cumulativeState,
      isNewVersion,
    } = this.Qvain

    const values: any = {}
    const fileActions: any = Files.actionsToMetax()
    const metadataActions: any = Files.metadataToMetax()

    const filesChanged = fileActions.files.length > 0 || fileActions.directories.length > 0
    const filesRemoved =
      fileActions.files.some((v: any) => v.exclude) ||
      fileActions.directories.some((v: any) => v.exclude)

    if (original && (original.state === 'published' || original.draft_of)) {
      if (filesRemoved && !canRemoveFiles) {
        throw new Error('A new dataset version is needed for removing files')
      }
      if (filesChanged && !canSelectFiles) {
        throw new Error('A new dataset version or a cumulative dataset is needed for adding files')
      }
    }

    if (!isActionsEmpty(fileActions)) {
      values.fileActions = fileActions
    }

    if (!isActionsEmpty(metadataActions)) {
      values.metadataActions = metadataActions
    }

    const cumulativeStateChanged =
      newCumulativeState !== undefined && newCumulativeState !== cumulativeState
    const isDefaultCumulativeState = newCumulativeState === CUMULATIVE_STATE.NO
    if (cumulativeStateChanged || (isNewVersion && !isDefaultCumulativeState)) {
      values.newCumulativeState = newCumulativeState
    }
    return values
  }

  updateFiles = async (identifier: string, fileActions: any, metadataActions: any) => {
    if (fileActions) {
      await axios.post(urls.qvain.datasetFiles(identifier), fileActions)
    }
    if (metadataActions) {
      await axios.put(urls.common.datasetUserMetadata(identifier), metadataActions)
    }
  }

  updateCumulativeState = async (identifier: string, newCumulativeState: any) => {
    if (newCumulativeState != null) {
      const obj = {
        identifier,
        cumulative_state: newCumulativeState,
      }
      const url = urls.rpc.changeCumulativeState()
      await axios.post(url, obj)
    }
  }

  checkDoiCompatibility = (payload: any) =>
    new Promise<void>((res, rej) => {
      const pid = payload.original?.research_dataset?.preferred_identifier
      const isNewDraft = !payload.original?.draft_of
      const hasPid = pid && !pid.startsWith('draft:')
      if (isNewDraft && !hasPid) {
        if (!payload.use_doi) res()
        if (payload.use_doi && payload.data_catalog === DATA_CATALOG_IDENTIFIER.ATT) {
          rej(new ValidationError('DOI can be used only with IDA datasets.'))
        }
      }
      res()
    })

  // validation
  @action setDraftValidationError = (error: any) => {
    this.draftValidationError = error
  }

  @action setPublishValidationError = (error: any) => {
    this.publishValidationError = error
  }

  getFormSchema(): yup.Schema {
    return qvainFormSchema
  }

  @action prevalidate = debounce(async () => {
    this.setPrevalidationDone(false)
    this.setPublishValidationError([])
    this.setDraftValidationError([])
    const dataset = this.prepareDataset()

    try {
      try {
        await this.getFormSchema().validate(dataset, {
          abortEarly: false,
          strict: true,
          context: { Qvain: this.Qvain },
        })
        if (!this.Qvain.AdminOrg.confirmationSelected) {
          throw new ValidationError(
            this.Qvain.Locale.translate('qvain.validationMessages.adminOrg.confirmationRequired')
          )
        }
        if (
          this.Qvain.AdminOrg.selectedAdminOrg?.value === 'not-selected' &&
          this.Qvain.isFairdataCatalog
        ) {
          throw new ValidationError(
            this.Qvain.Locale.translate('qvain.validationMessages.adminOrg.adminOrgRequired')
          )
        }
      } catch (error) {
        this.setPublishValidationError(error)
      }

      try {
        await this.qvainFormDraftSchema.validate(dataset, {
          abortEarly: false,
          strict: true,
          context: { Qvain: this.Qvain },
        })

        const publishedDataset = this.Qvain.publishedDataset
        if (
          publishedDataset &&
          publishedDataset.metadata_owner_admin_org !== this.Qvain.AdminOrg.selectedAdminOrg?.value
        ) {
          throw new ValidationError(
            this.Qvain.Locale.translate(
              'qvain.validationMessages.adminOrg.cannotSaveDraftWithDifferentAdminOrg'
            )
          )
        }

        if (!this.Qvain.AdminOrg.confirmationSelected) {
          throw new ValidationError(
            this.Qvain.Locale.translate('qvain.validationMessages.adminOrg.confirmationRequired')
          )
        }
        if (
          this.Qvain.AdminOrg.selectedAdminOrg?.value === 'not-selected' &&
          this.Qvain.isFairdataCatalog
        ) {
          throw new ValidationError(
            this.Qvain.Locale.translate('qvain.validationMessages.adminOrg.adminOrgRequired')
          )
        }
      } catch (error) {
        this.setDraftValidationError(error)
      }
    } finally {
      this.setPrevalidationDone(true)
    }
  }, 200)
}

export default Submit
