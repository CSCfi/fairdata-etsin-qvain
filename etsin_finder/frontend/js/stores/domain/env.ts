import axios from 'axios'
import { action, actionBound, computed, observable } from 'mobx'
import RouterStore from '@/utils/RouterStore'

import Flags from './env.flags'

import { getCookieValue } from '@/utils/cookies'
import { getEtsinPortalConfig } from '@/etsinPortals/registry'
import { etsinSearchPathname } from '@/utils/lumiAifEtsinSearch'
import urls from '@/utils/urls'
import { addHostToUrls } from '@/utils/addHostToUrls'
import getOS, { type OSOption } from '@/utils/getOS'
import queryParam from '@/utils/queryParam'
import type { StringTranslationKey } from '../view/locale'
import type { ToastOptions } from 'react-toastify'

async function importValuesAsync() {
  const response = await axios.get('/api/app_config')
  return response.data
}

export type ToastInfo = {
  translation: StringTranslationKey
  options?: ToastOptions
}

export class Env {
  Flags: Flags
  history: RouterStore

  constructor() {
    this.Flags = new Flags(this)
    this.history = new RouterStore()
  }

  @observable accessor metaxUrls: typeof urls.metaxV3 = addHostToUrls(urls.metaxV3, '')

  @actionBound
  updateMetaxUrls() {
    this.metaxUrls = addHostToUrls(urls.metaxV3, this.metaxV3Host)
  }

  @observable accessor metaxV3Host = ''

  @observable accessor etsinHost = ''

  @observable accessor qvainHost = ''

  @observable accessor appConfigLoaded = false

  @observable accessor ssoCookieDomain = ''

  @observable accessor ssoPrefix = ''

  @observable accessor packageSizeLimit = 0 // max downloadable package size in bytes

  @observable accessor packageSizeLimitV3 = 0 // download v3 zip generation size limit in bytes

  @observable accessor app = getCookieValue('etsin_app')

  @observable accessor etsinCsrfToken = ''

  async fetchAppConfig() {
    const values = await importValuesAsync()
    this.setMetaxV3Host(values.METAX_V3_DOMAIN_NAME, values.METAX_V3_PORT)
    this.setEtsinHost(values.SERVER_ETSIN_DOMAIN_NAME)
    this.setQvainHost(values.SERVER_QVAIN_DOMAIN_NAME)
    this.Flags.setFlags(values.FLAGS)
    if (import.meta.env.MODE !== 'production') {
      await this.Flags.validateFlags()
    }
    this.setSSOCookieDomain(values.SSO_COOKIE_DOMAIN)
    this.setSSOPrefix(values.SSO_PREFIX)
    this.setPackageSizeLimit(values.PACKAGE_SIZE_LIMIT)
    this.setEtsinCsrfToken(values.ETSIN_CSRF_TOKEN)
    this.setPackageSizeLimitV3(values.PACKAGE_SIZE_LIMIT_V3)

    // Enable new download service with ?use_download_service_v3=true,
    // revert to default with ?use_download_service_v3=false
    const useNewDL = queryParam(this.history.location, 'use_download_service_v3')?.toLowerCase()
    if (useNewDL === 'true' || useNewDL === 'false') {
      // Remove the flag from URL so it does not inferfere with search
      const params = new URLSearchParams(this.history.location.search)
      params.delete('use_download_service_v3')
      this.history.replace({
        pathname: this.history.location.pathname,
        search: params.toString(),
      })
    }
    if (useNewDL === 'true') {
      globalThis.setFlag('DOWNLOAD_SERVICE_V3', true)
    } else if (useNewDL === 'false') {
      globalThis.setFlag('DOWNLOAD_SERVICE_V3', undefined)
    }
    this.setAppConfigLoaded(true)
  }

  @action setPackageSizeLimit(limit: number) {
    this.packageSizeLimit = limit
  }

  @action setPackageSizeLimitV3(limit: number) {
    this.packageSizeLimitV3 = limit
  }

  @action setSSOPrefix(prefix: string) {
    this.ssoPrefix = prefix
  }

  @action setSSOCookieDomain(domain: string) {
    this.ssoCookieDomain = domain
  }

  @action setAppConfigLoaded(value: boolean) {
    this.appConfigLoaded = value
  }

  @action setMetaxV3Host(host: string, port: number) {
    this.metaxV3Host = `${host}:${port}`
    this.updateMetaxUrls()
  }

  @action setEtsinHost(host: string) {
    this.etsinHost = host
  }

  @action setQvainHost(host: string) {
    this.qvainHost = host
  }

  @actionBound setEtsinCsrfToken(token: string) {
    this.etsinCsrfToken = token
  }

  @actionBound async refreshEtsinCsrfToken(): Promise<boolean> {
    try {
      const values = await importValuesAsync()
      if (values?.ETSIN_CSRF_TOKEN) {
        this.setEtsinCsrfToken(values.ETSIN_CSRF_TOKEN)
        return true
      }
    } catch (err) {
      console.warn('Fetching Etsin CSRFToken failed', err)
    }
    return false
  }

  @computed
  get isQvain() {
    return this.app === 'qvain'
  }

  @computed
  get isEtsin() {
    return this.app === 'etsin'
  }

  @computed
  get isRetriever() {
    return this.app === 'retriever'
  }

  @observable accessor osChoice: OSOption = getOS() // os choice in ui dialogs

  @actionBound setOSChoice(os: OSOption) {
    this.osChoice = os
  }

  /** Branded Etsin portal config derived from etsin_app cookie (default Fairdata Etsin when unknown). */
  @computed
  get etsinPortal() {
    return getEtsinPortalConfig(this.app)
  }

  @computed
  get isBrandedEtsinPortal() {
    return this.etsinPortal.id !== 'default'
  }

  /** True only for the LUMI-AIF portal (not other future branded portals). */
  @computed
  get isLumiAifEtsinPortal() {
    return this.etsinPortal.id === 'lumi-aif'
  }

  @computed
  get etsinSearchPath() {
    return etsinSearchPathname(this.app)
  }

  @computed
  get separateQvain() {
    return this.qvainHost !== this.etsinHost
  }

  getEtsinUrl = (path: string) => {
    if (this.isEtsin || this.isLumiAifEtsinPortal) {
      return path
    }
    if (this.etsinHost && this.separateQvain) {
      return `https://${this.etsinHost}${path}`
    }
    return path
  }

  getQvainUrl = (path: string) => {
    if (this.isQvain) {
      return path
    }
    if (this.qvainHost && this.separateQvain) {
      return `https://${this.qvainHost}${path}`
    }
    return `/qvain${path}`
  }

  // Toast list with support for translations
  @observable accessor toasts = observable<ToastInfo>([])

  @actionBound
  addToast(translation: StringTranslationKey, options?: ToastOptions) {
    this.toasts.push({ translation, options })
  }

  @actionBound
  clearToastList() {
    this.toasts.clear()
  }
}

export default Env
