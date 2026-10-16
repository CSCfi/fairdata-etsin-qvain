import { observable, action, actionBound, runInAction, computed } from 'mobx'
import urls from '../../utils/urls'

import { DOWNLOAD_API_REQUEST_STATUS } from '../../utils/constants'
import Notifications from './packages.notifications'
import AbortClient from '@/utils/AbortClient'
import type Env from '../domain/env'
import type FilesBase from './common.files.base'
import type { TrackedPromise } from '@/utils/TrackedPromise'

export type DownloadInfo = {
  changelist_url: string
  curl: string
  dataset_id: string
  download_url: string
  expires: string
  linux_mount_en: string
  linux_mount_fi: string
  linux_mount_sv: string
  macos_mount_en: string
  macos_mount_fi: string
  macos_mount_sv: string
  metadata_url: string
  preview_url: string
  rclone_copy: string
  rclone_ls: string
  rclone_mount: string
  resourcelist_url: string
  scope: string
  access_id: string
  access_token: string
  sitemap_url: string
  wget: string
  windows_mount_en: string
  windows_mount_fi: string
  windows_mount_sv: string
}

class Packages {
  // Download API package handling
  Env: Env
  Notifications: Notifications
  client: AbortClient

  constructor(Env: Env) {
    this.Env = Env
    this.Notifications = new Notifications(this)
    this.client = new AbortClient()
  }

  initialPollInterval = 1e3

  pollMultiplier = 1.2

  pollInterval = this.initialPollInterval

  pollTimeout: number | null = null

  @observable accessor loadingDataset = false

  @observable accessor error: any = null

  @observable accessor datasetIdentifier: string | null = null

  @observable accessor packages: Record<string, any> = {}

  @observable accessor packageModalPath: string | null = null

  @observable accessor manualDownloadUrlGetter: (() => Promise<any>) | null = null

  @observable accessor statusPromise: Promise<any> | null = null

  @observable accessor v3Authorizations: Record<string, TrackedPromise<DownloadInfo>> = {}

  authorizationKey(dataset: string, path?: string) {
    return `${dataset}:${path || '/'}` // Used as key for v3authorization
  }

  getV3Authorization(dataset: string, path: string | undefined) {
    const key = this.authorizationKey(dataset, path)
    return this.v3Authorizations[key]
  }

  @actionBound
  setV3Authorization(
    dataset: string,
    path: string | undefined,
    promise: TrackedPromise<DownloadInfo>
  ) {
    const key = this.authorizationKey(dataset, path)
    this.v3Authorizations[key] = promise
  }

  @computed get sizeLimit() {
    return this.Env.packageSizeLimit
  }

  @actionBound openManualDownloadModal(item: any) {
    this.manualDownloadUrlGetter = item
    this.Notifications.setEmailError(null)
  }

  @actionBound closeManualDownloadModal() {
    this.manualDownloadUrlGetter = null
  }

  @actionBound openPackageModal(path: string) {
    this.packageModalPath = path
    this.Notifications.setEmailError(null)
  }

  @actionBound closePackageModal() {
    this.packageModalPath = null
  }

  @action clearPackages() {
    this.packages = {}
    this.error = null
    this.statusPromise = null
  }

  @action reset() {
    this.datasetIdentifier = null
    this.clearPackages()
    this.setPollInterval(1e3, 1.2)
    this.clearPollTimeout()
    this.Notifications.reset()
    this.v3Authorizations = {}
  }

  setPollInterval(interval: number, multiplier: number) {
    this.initialPollInterval = interval
    this.pollInterval = interval
    this.pollMultiplier = multiplier
  }

  get(path: string) {
    return this.packages[path]
  }

  @action clearPollTimeout() {
    if (this.pollTimeout !== null) {
      window.clearTimeout(this.pollTimeout)
      this.pollTimeout = null
    }
  }

  @action setPollTimeout(func: () => void) {
    this.clearPollTimeout()
    this.pollTimeout = window.setTimeout(func, this.pollInterval)
  }

  @action schedulePoll() {
    // Poll status periodically if there are pending packages
    if (
      Object.values(this.packages).some(
        pack =>
          pack.status === DOWNLOAD_API_REQUEST_STATUS.PENDING ||
          pack.status === DOWNLOAD_API_REQUEST_STATUS.STARTED
      )
    ) {
      this.setPollTimeout(async () => {
        await this.fetch(this.datasetIdentifier!)
      })
      runInAction(() => {
        const maxInterval = 10e3
        this.pollInterval = Math.min(this.pollInterval * this.pollMultiplier, maxInterval)
      })
    } else {
      this.pollInterval = this.initialPollInterval
      this.clearPollTimeout()
    }
  }

  @action updatePackage(path: string, pack: any) {
    if (!pack?.status) return
    if (pack.scope && pack.scope.length !== 1) {
      return
    }
    this.packages[path] = pack
  }

  @action updatePartials(partial: any) {
    if (!partial) {
      return
    }
    partial.forEach((pack: any) => this.updatePackage(pack.scope[0], pack))
  }

  @action setRequestingPackageCreation(path: string, value: boolean) {
    this.packages[path] = { ...this.packages[path], requestingPackageCreation: value }
  }

  createPackage = async (params: any) => {
    const scope = params.scope || ['/']
    try {
      scope.forEach((path: string) => {
        this.setRequestingPackageCreation(path, true)
      })
      const url = urls.download.packages()
      const resp = await this.client.post(url, params)
      const { partial, ...full } = resp.data

      void this.Notifications.subscribe(params)

      this.updatePartials(partial)
      this.updatePackage('/', full)
      this.clearError()
    } catch (err) {
      console.error(err)
      this.setError(err)
    } finally {
      scope.forEach((path: string) => {
        this.setRequestingPackageCreation(path, false)
      })
    }
    this.pollInterval = this.initialPollInterval
    this.schedulePoll()
  }

  getParamsForPath(path: string) {
    const params: { cr_id: string; scope?: string[] } = {
      cr_id: this.datasetIdentifier!,
    }
    if (path !== '/') {
      params.scope = [path]
    }
    return params
  }

  createPackageFromPath = async (path: string) => {
    const params = this.getParamsForPath(path)
    return this.createPackage(params)
  }

  @action setLoadingDataset(val: boolean) {
    this.loadingDataset = val
  }

  @action setError = (error: any) => {
    this.error = error
  }

  @action clearError = () => {
    this.error = null
  }

  @actionBound checkStatus() {
    // Check if downloads should be available
    if (!this.Env.Flags.flagEnabled('DOWNLOAD_API_V2.STATUS_CHECK')) {
      this.statusPromise = Promise.resolve() // always ok
    }
    if (!this.statusPromise) {
      const statusUrl = urls.download.status()
      this.statusPromise = this.client.get(statusUrl) // raises error for non-200 status
    }
    return this.statusPromise
  }

  @actionBound async checkStatusV2() {
    try {
      const statusUrl = this.Env.metaxUrls.downloadStatus()
      await this.client.get(statusUrl) // raises error for non-200 status
    } catch (err) {
      console.error(err)
      this.setError(err)
    }
  }

  async fetch(datasetIdentifier: string) {
    try {
      // Fetch list of available downloadable packages

      runInAction(() => {
        if (this.datasetIdentifier !== datasetIdentifier) {
          this.clearPackages()
          this.setLoadingDataset(true)
        }
        this.datasetIdentifier = datasetIdentifier
      })

      const url = `${urls.download.packages()}?cr_id=${datasetIdentifier}`

      const statusPromise = this.checkStatus()
      const packagesPromise = this.client.get(url)

      // Resolve promises, prioritize errors from statusPromise
      const promises: any[] = await Promise.allSettled([statusPromise, packagesPromise])
      for (const promise of promises) {
        if (promise.status !== 'fulfilled') {
          const err = promise.reason
          this.clearPackages()
          console.error(err)
          this.setError(err)
          return
        }
      }
      const response = promises[1].value

      const { partial, ...full } = response.data
      runInAction(() => {
        if (Object.keys(full).length > 0) {
          this.packages['/'] = full
        }
        this.updatePartials(partial)
      })
    } finally {
      this.schedulePoll()
      this.setLoadingDataset(false)
    }
  }

  packageIsTooLarge(Files: FilesBase, item: any) {
    if (!item) {
      // check size of full download
      if (Files.root) {
        return (Files.root as any).existingByteSize > this.sizeLimit
      }
    } else if (item.type === 'directory') {
      return item.existingByteSize > this.sizeLimit
    }
    return false
  }
}

export default Packages
