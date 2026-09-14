import * as yup from 'yup'
import { actionBound } from 'mobx'
import axios from 'axios'
import { ValidationError } from 'yup'
import { qvainFormPasDraftSchema, qvainFormSchemaV3 } from './qvain.submit.schemas'
import { getResponseError } from '../../../components/qvain/utils/responseError'
import Submit, { type SubmitCallback, type SubmitConfig, type SubmitFunction } from './qvain.submit'
import remapActorIdentifiers from '@/utils/remapActorIdentifiers'
import { ACCESS_TYPE_URL, DATASET_STATE } from '@/utils/constants'
import type Qvain from '.'

type ReferenceDataUrl = {
  url: string
}

export type FileActionType = 'add' | 'remove' | 'update'

export type FileActionMetadata = {
  title: string | undefined
  description: string | undefined
  file_type: ReferenceDataUrl | undefined
  use_category: ReferenceDataUrl | undefined
}

export type FileAction = {
  action: FileActionType
  id: string
  dataset_metadata?: FileActionMetadata | null
}

export type DirectoryActionMetadata = {
  title: string | undefined
  description: string | undefined
  use_category: ReferenceDataUrl | undefined
}

export type DirectoryAction = {
  action: FileActionType
  pathname: string
  dataset_metadata?: DirectoryActionMetadata | null
}

export type Actions = {
  directory_actions: DirectoryAction[]
  file_actions: FileAction[]
  storage_service: string
  csc_project: string
}
class SubmitV3 extends Submit {
  constructor(Qvain: Qvain) {
    super(Qvain)
  }

  qvainFormSchema = qvainFormSchemaV3

  getResponseIdentifier() {
    return this.response?.id
  }

  getFormSchema() {
    if (this.Qvain.isPasDraft) {
      return qvainFormPasDraftSchema
    }
    return this.qvainFormSchema
  }

  submitPublish = async (cb: SubmitCallback) => {
    let isNew = false
    switch (this.submitType) {
      case DATASET_STATE.NEW:
        await this.exec(this.publishNewDataset)
        isNew = true
        break
      case DATASET_STATE.DRAFT:
        if (this.Qvain.isPasDraft) {
          await this.exec(this.approveForPas)
        } else {
          await this.exec(this.publishDraft)
        }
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

  @actionBound async exec(
    submitFunction: SubmitFunction | SubmitConfig,
    schema: yup.Schema = qvainFormSchemaV3
  ) {
    const {
      OtherIdentifiers: { cleanupBeforeBackend },
      editDataset,
      Lock,
      Adapter: { convertQvainV2ToV3 },
      original,
      Files,
      isNewVersion,
    } = this.Qvain

    const isNew = !original

    this.response = undefined
    this.error = undefined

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

      const dataset = this.prepareDataset()
      try {
        schema.validateSync(dataset, { strict: true, context: { Qvain: this.Qvain } })
        await this.checkDoiCompatibility(dataset)
        if (!this.Qvain.AdminOrg.confirmationSelected) {
          throw new ValidationError(
            this.Qvain.Locale.translate('qvain.validationMessages.adminOrg.confirmationRequired')
          )
        }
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
        dataset.fileset = Files.actionsToMetax() as Actions
        let v3Dataset = convertQvainV2ToV3(dataset, { isNewVersion })

        // TODO: Add correct typings so "v3Dataset as any" is no longer needed
        if (this.Qvain.AccessType.value.url !== ACCESS_TYPE_URL.OPEN) {
          ;(v3Dataset.access_rights as any).show_file_metadata = this.Qvain.showFileMetadata
        } else {
          ;(v3Dataset.access_rights as any).show_file_metadata = true
        }

        const original = this.Qvain.original
        ;(v3Dataset as any).metadata_owner = {
          user: original?.metadata_provider_user || this.Qvain.Auth.userName,
          organization: original?.metadata_owner_org || this.Qvain.Auth.user.homeOrganizationId,
          admin_organization:
            this.Qvain.AdminOrg?.selectedAdminOrg?.value === 'not-selected'
              ? null
              : this.Qvain.AdminOrg?.selectedAdminOrg?.value,
        }

        if (this.Qvain.isNewVersion) {
          v3Dataset = await this.createNewVersion(v3Dataset)
        }

        if (draftFunction) {
          v3Dataset = await draftFunction(v3Dataset)
        }

        if (publishFunction) {
          v3Dataset = await publishFunction(v3Dataset)
          await editDataset(v3Dataset)
        } else {
          await this.Qvain.fetchDataset(v3Dataset.id, { loading: false })
        }

        this.setResponse({ ...v3Dataset, is_new: isNew })
        this.clearError()
      } catch (error) {
        console.error(error)
        this.setError(getResponseError(error))
        throw error
      }
    } finally {
      this.setLoading(false)
    }
  }

  createNewPublished = async (dataset: any) => {
    const url = this.Qvain.Env.metaxUrls.datasets()
    const { data } = await axios.post(url, { ...dataset, state: 'published' })
    return data
  }

  createNewDraft = async (dataset: any) => {
    const url = this.Qvain.Env.metaxUrls.datasets()
    let { data } = await axios.post(url, dataset)

    if (this.Qvain.isPasDraft) {
      // Ensure dataset is marked as PAS draft
      const draftForPasEnabled = data.ready_for_pas?.draft_for_pas
      if (!draftForPasEnabled) {
        data = await this.updateReadyForPas(data)
      }
    }

    return data
  }

  createNewVersion = async (dataset: any) => {
    // Creates new version but does not update it.
    // Would be better if this was turned into a draftFunction
    // that also updates the new version but that needs more refactoring.
    const url = this.Qvain.Env.metaxUrls.datasetNewVersion(dataset.id)
    const { data } = await axios.post(url)

    remapActorIdentifiers(dataset)
    return {
      ...dataset,
      id: data.id,
    }
  }

  updateDataset = async (dataset: any) => {
    const url = this.Qvain.Env.metaxUrls.dataset(dataset.id)

    let data = dataset
    if (this.Qvain.isPasDraft) {
      // Ensure dataset is marked as PAS draft
      const draftForPasEnabled = !data.ready_for_pas?.draft_for_pas
      // Remove approval when dataset is updated
      const approvedForPas = !data.ready_for_pas?.approved
      if (!draftForPasEnabled || approvedForPas) {
        data = await this.updateReadyForPas(data, { approve: false })
      }
    }

    data = (await axios.patch(url, dataset)).data
    return data
  }

  publishDataset = async (dataset: any) => {
    const url = this.Qvain.Env.metaxUrls.datasetPublish(dataset.id)
    const { data } = await axios.post(url)
    return data
  }

  savePublishedAsDraft = async (dataset: any) => {
    const url = this.Qvain.Env.metaxUrls.datasetCreateDraft(dataset.id)
    const res = await axios.post(url)

    remapActorIdentifiers(dataset)
    const data = await this.updateDataset({ ...dataset, id: res.data.id })
    return data
  }

  updateReadyForPas = async (dataset: any, { approve = undefined }: { approve?: boolean } = {}) => {
    const url = this.Qvain.Env.metaxUrls.datasetSetReadyForPas(dataset.id)
    const { data } = await axios.post(url, { draft_for_pas: true, approve })
    return data
  }

  approveForPas = async (dataset: any) => {
    return this.updateReadyForPas(dataset, { approve: true })
  }

  publishNewDataset = {
    // Creates new published dataset directly
    publishFunction: this.createNewPublished,
  }

  publishDraft = {
    // Updates and publishes a draft
    draftFunction: this.updateDataset,
    publishFunction: this.publishDataset,
  }

  mergeDraft = {
    // Updates draft and merges it to the published dataset
    draftFunction: this.updateDataset,
    publishFunction: this.publishDataset,
  }

  republish = {
    // Updates published dataset directly
    publishFunction: this.updateDataset,
  }
}

export default SubmitV3
