import { observable, action, actionBound, runInAction, computed } from 'mobx'
import urls from '../../utils/urls'

import { DOWNLOAD_API_REQUEST_STATUS } from '../../utils/constants'
import Notifications from './packages.notifications'
import AbortClient from '@/utils/AbortClient'

class Packages {
  // Download API package handling

  constructor(Env) {
    this.Env = Env
    this.Notifications = new Notifications(this)
    this.client = new AbortClient()
  }

  initialPollInterval = 1e3

  pollMultiplier = 1.2

  pollInterval = this.initialPollInterval

  pollTimeout = null

  @observable accessor loadingDataset = false

  @observable accessor error = null

  @observable accessor datasetIdentifier = null

  @observable accessor packages = {}

  @observable accessor packageModalPath = null

  /** @type {(() => Promise<any>) | null} */
  @observable accessor manualDownloadUrlGetter = null

  @observable accessor statusPromise = null

  @computed get sizeLimit() {
    return this.Env.packageSizeLimit
  }

  @actionBound openManualDownloadModal(item) {
    this.manualDownloadUrlGetter = item
    this.Notifications.setEmailError(null)
  }

  @actionBound closeManualDownloadModal() {
    this.manualDownloadUrlGetter = null
  }

  @actionBound openPackageModal(path) {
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
  }

  setPollInterval(interval, multiplier) {
    this.initialPollInterval = interval
    this.pollInterval = interval
    this.pollMultiplier = multiplier
  }

  get(path) {
    return this.packages[path]
  }

  @action clearPollTimeout() {
    if (this.pollTimeout !== null) {
      window.clearTimeout(this.pollTimeout)
      this.pollTimeout = null
    }
  }

  @action setPollTimeout(func) {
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
        await this.fetch(this.datasetIdentifier)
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

  @action updatePackage(path, pack) {
    if (!pack?.status) return
    if (pack.scope && pack.scope.length !== 1) {
      return
    }
    this.packages[path] = pack
  }

  @action updatePartials(partial) {
    if (!partial) {
      return
    }
    partial.forEach(pack => this.updatePackage(pack.scope[0], pack))
  }

  @action setRequestingPackageCreation(path, value) {
    this.packages[path] = { ...this.packages[path], requestingPackageCreation: value }
  }

  createPackage = async params => {
    const scope = params.scope || ['/']
    try {
      scope.forEach(path => {
        this.setRequestingPackageCreation(path, true)
      })
      const url = urls.download.packages()
      const resp = await this.client.post(url, params)
      const { partial, ...full } = resp.data

      this.Notifications.subscribe(params)

      this.updatePartials(partial)
      this.updatePackage('/', full)
      this.clearError()
    } catch (err) {
      console.error(err)
      this.setError(err)
    } finally {
      scope.forEach(path => {
        this.setRequestingPackageCreation(path, false)
      })
    }
    this.pollInterval = this.initialPollInterval
    this.schedulePoll()
  }

  getParamsForPath(path) {
    const params = {
      cr_id: this.datasetIdentifier,
    }
    if (path !== '/') {
      params.scope = [path]
    }
    return params
  }

  createPackageFromPath = async path => {
    const params = this.getParamsForPath(path)
    return this.createPackage(params)
  }

  @action setLoadingDataset(val) {
    this.loadingDataset = val
  }

  @action setError = error => {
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

  async fetch(datasetIdentifier) {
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
      const promises = await Promise.allSettled([statusPromise, packagesPromise])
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

  packageIsTooLarge(Files, item) {
    if (!item) {
      // check size of full download
      if (Files.root) {
        return Files.root.existingByteSize > this.sizeLimit
      }
    } else if (item.type === 'directory') {
      return item.existingByteSize > this.sizeLimit
    }
    return false
  }
}

export default Packages
