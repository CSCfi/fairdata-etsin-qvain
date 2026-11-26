import { action, actionBound, observable, computed } from 'mobx'
import { isAbort } from '@/utils/AbortClient'
import EtsinDataset from './etsin.dataset'
import DatasetProcessor from './processor/etsin.dataset'
import createFilesStore, { EtsinFiles } from './etsin.files'
import FilesProcessor from './processor/etsin.files'
import EtsinSearch from './etsin.search'
import type Env from '@/stores/domain/env'
import type Access from '../access'
import type Accessibility from '../accessibility'
import type Locale from '../locale'
import type { ErrorProps } from '@/components/general/ErrorPage'
import type { StringTranslationKey } from '../locale'
import type { FetchResponse } from './processor'

const errorTranslations: Record<string, Record<number, string>> = {
  dataset: {
    404: 'error.notFound',
    503: 'error.notLoaded',
  },
}

class Etsin {
  Env: Env
  Access: Access
  Accessibility: Accessibility
  Locale: Locale
  Search: EtsinSearch
  EtsinDataset: EtsinDataset
  datasetProcessor: DatasetProcessor
  filesProcessor: FilesProcessor
  Files: EtsinFiles

  constructor({
    Env,
    Access,
    Accessibility,
    Locale,
  }: {
    Env: Env
    Access: Access
    Accessibility: Accessibility
    Locale: Locale
  }) {
    this.Env = Env
    this.Access = Access
    this.Accessibility = Accessibility
    this.Locale = Locale
    this.Search = new EtsinSearch(this.Env, this.Locale, this)

    this.EtsinDataset = new EtsinDataset({ Access, Locale, Env })
    this.datasetProcessor = new DatasetProcessor(this.Env)
    this.filesProcessor = new FilesProcessor(this.Env)

    this.Files = createFilesStore(this.Env)
  }

  @observable accessor requests: Record<string, FetchResponse[]> = {
    dataset: [],
    custom: [],
  }

  @observable accessor errors: Record<string, ErrorProps[]> = {
    dataset: [],
    emails: [],
    custom: [],
    search: [],
  }

  @observable accessor isLoading: Record<string, boolean> = {
    dataset: false,
    files: false,
    packages: false,
  }

  @computed get allErrors() {
    return Object.values(this.errors).flat()
  }

  @computed get hasErrors() {
    return this.allErrors.length !== 0
  }

  @computed get isDownloadPossible() {
    return (
      !this.isLoading.packages &&
      this.EtsinDataset.isDownloadAllowed &&
      this.EtsinDataset.isDatasetDownloadAvailable &&
      !this.filesProcessor.Packages.error &&
      this.Env.Flags.flagEnabled('DOWNLOAD_ENABLED')
    )
  }

  @actionBound reset() {
    this.abortAllRequests()
    this.EtsinDataset = new EtsinDataset({
      Access: this.Access,
      Locale: this.Locale,
      Env: this.Env,
    })
    this.Files = createFilesStore(this.Env)
    this.Search = new EtsinSearch(this.Env, this.Locale, this)

    this.requests = {
      dataset: [],
      custom: [],
    }

    this.errors = {
      dataset: [],
      emails: [],
      custom: [],
      search: [],
    }

    this.isLoading = {
      dataset: false,
      files: false,
      packages: false,
    }
  }

  @actionBound setCustomError(message: StringTranslationKey) {
    this.errors.custom = [{ translation: message }]
  }

  @actionBound abortAllRequests() {
    Object.values(this.requests).forEach(component =>
      component.forEach(r => {
        r?.abort()
      })
    )
  }

  @actionBound abortRequest(component: string, id: string) {
    const request = this.requests[component].find(p => p?.id === id)
    if (request) request.abort()
  }

  constructResolvedCb(component: string, cb?: (data: any) => any) {
    return action((data: any) => {
      this.EtsinDataset.set(component, data)
      if (cb) cb(data)
    })
  }

  constructRejectedCb(component: string) {
    return action((error: any) => {
      if (isAbort(error)) {
        return
      }
      if (error.response) {
        this.errors[component] = [
          ...this.errors[component],
          {
            ...error,
            translation:
              errorTranslations?.[component]?.[error.response.status] || 'error.undefined',
          },
        ]
      } else {
        this.errors[component] = [...this.errors[component], { translation: 'error.undefined' }]
      }
      console.error(`Error when fetching ${component}:`, error)
    })
  }

  @action
  fetchData = async (id: string) => {
    this.reset()
    this.setLoadingOn()

    await this.fetchDataset(id)

    if (!this.EtsinDataset.identifier) return []

    const promises = [this.fetchFiles()]

    return Promise.all(promises).finally(() => {
      this.requests = {}
    })
  }

  @action fetchDataset = async (id: string) => {
    this.requests.dataset = [
      this.datasetProcessor.fetch({
        id,
        resolved: this.constructResolvedCb('dataset', this.updateAccess),
        rejected: this.constructRejectedCb('dataset'),
      }),
    ]

    this.requests.dataset.push(
      this.datasetProcessor.fetchEmails({
        id,
        resolved: this.constructResolvedCb('emails'),
        rejected: this.constructRejectedCb('emails'),
      })
    )

    const promises = this.requests.dataset.map(r => r?.promise).filter(Boolean)
    return Promise.all(promises).finally(() => {
      this.setLoadingOff('dataset')
    })
  }

  @action
  fetchFiles = async () => {
    const request = this.filesProcessor.fetch({
      dataset: this.EtsinDataset,
      resolved: this.constructResolvedCb('files'),
      rejected: this.constructRejectedCb('files'),
    })
    this.requests.files = [request]

    try {
      if (request) {
        await request.promise
      }
    } finally {
      this.setLoadingOff('files')
    }
  }

  @action
  fetchPackages = async () => {
    if (!this.EtsinDataset.isDownloadAllowed) return null

    this.isLoading.packages = true
    const request = this.filesProcessor.fetchPackages({
      dataset: this.EtsinDataset,
      resolved: this.constructResolvedCb('packages'),
      rejected: this.constructRejectedCb('packages'),
    })
    this.requests.packages = [request]

    try {
      if (request) {
        await request.promise
      }
    } finally {
      this.setLoadingOff('packages')
    }
  }

  @action updateAccess = (data: any) => {
    this.Access.updateAccess(
      data.access_rights,
      data.has_permit || false,
      data.allowed_actions?.rems_status || undefined,
      data.data_catalog
    )
  }

  @actionBound setLoadingOn() {
    this.Accessibility.announcePolite(this.Locale.translate('dataset.loading'))
    this.isLoading.dataset = true
    this.isLoading.files = true
  }

  @actionBound setLoadingOff(component: string) {
    this.isLoading[component] = false
  }

  @computed
  get downloadV3Enabled() {
    // Enable the new share-based download service
    return this.Env.Flags.flagEnabled('DOWNLOAD_SERVICE_V3')
  }
}

export default Etsin
