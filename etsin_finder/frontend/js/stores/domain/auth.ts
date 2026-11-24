import { DAAS_CATALOG_SERVICE_USERS } from '@/utils/constants'
import axios from 'axios'
import { actionBound, computed, observable, runInAction } from 'mobx'
import * as yup from 'yup'
import EnvClass from './env'

const AdminOrganizationSchema = yup.object().shape({
  id: yup.string().required(),
  pref_label: yup.object().shape({
    en: yup.string().required(),
    fi: yup.string().required(),
  }),
  other_identifier: yup.string().default(''),
  allow_manual_rems_approval: yup.boolean().default(false),
})

const UserSchema = yup.object().shape({
  isAuthenticated: yup.bool().default(false),
  name: yup.string().default(null).nullable(),
  firstName: yup.string().default(null).nullable(),
  lastName: yup.string().default(null).nullable(),
  homeOrganizationId: yup.string().default(null).nullable(),
  idaProjects: yup.array().of(yup.string().required()).default([]),
  csrfToken: yup.string().default(null).nullable(),
  adminOrganizations: yup.array().of(yup.string().required()).default([]),
  availableAdminOrganizations: yup.array().of(AdminOrganizationSchema).default([]),
  defaultAdminOrganization: AdminOrganizationSchema.nullable().default(null),
  groups: yup.array().of(yup.string().required()).default([]),
  isPASManagementUser: yup.bool().default(false),
})

export type User = yup.InferType<typeof UserSchema>

class Auth {
  Env: EnvClass

  constructor(Env: EnvClass) {
    this.Env = Env
  }

  @observable accessor interceptors: any

  @observable accessor loading = false

  @observable accessor initializing = true

  @observable accessor user: User = UserSchema.validateSync({}) // initialize unauthenticated user

  @observable accessor loginError = null

  @actionBound
  setLoginError(val = null) {
    this.loginError = val
  }

  @computed get isAuthenticated() {
    return !!this.user?.isAuthenticated
  }

  @computed get userName(): string | null {
    return this.user.name || null
  }

  @computed get hasRightsToDaas() {
    return this.user.groups.find(a => a === DAAS_CATALOG_SERVICE_USERS)
  }

  @actionBound
  resetUser() {
    this.setUser({})
    this.loginError = null
  }

  @actionBound
  reset() {
    this.resetUser()
    this.loading = false
  }

  @actionBound
  setUser(user: any) {
    try {
      this.user = UserSchema.validateSync(user)
    } catch (err) {
      console.error(err)
      throw err
    }
  }

  isMetaxV3Request(requestConfig: any) {
    // Return true if Axios request config object is a Metax V3 request
    const requestUrl = new URL(requestConfig.url, globalThis.location.href)
    let metaxUrl
    try {
      metaxUrl = new URL(this.Env.metaxUrls.base())
    } catch (error) {
      console.error(`Failed to construct Metax V3 URL, host=${this.Env.metaxV3Host}`)
      throw error
    }
    return requestUrl.origin === metaxUrl.origin
  }

  isEtsinRequest(requestConfig: any) {
    // Return true if Axios request config object is an Etsin request
    return requestConfig.url.startsWith('/api/')
  }

  @actionBound
  enableRequestInterceptors() {
    // Enable interceptors for handling Metax V3 authentication

    if (this.interceptors) {
      return
    }
    this.interceptors = {}

    // Axios request interceptor that enables SSO cookies and CSRF token for requests
    this.interceptors.request = axios.interceptors.request.use(config => {
      // Etsin API requests
      if (this.isEtsinRequest(config) && this.Env.etsinCsrfToken) {
        if (config.method && ['post', 'patch', 'put', 'delete'].includes(config.method)) {
          config.headers['X-CSRFToken'] = this.Env.etsinCsrfToken
          config.headers['X-Metax-CSRFToken'] = this.user.csrfToken
        }
      }

      // Metax requests. Use location.href as base to avoid errors for relative URLs here.
      if (this.isMetaxV3Request(config)) {
        config.withCredentials = true // enables sending cookies to Metax v3
        // Only write methods need a CSRF token
        if (config.method && ['post', 'patch', 'put', 'delete'].includes(config.method)) {
          config.headers['X-CSRFToken'] = this.user.csrfToken
        }
      }
      return config
    })

    this.interceptors.response = axios.interceptors.response.use(
      response => response,
      async (error: any) => {
        const requestConfig = error.config

        // Retry automatically when response contains Retry-After header
        const retryAfter = error.response?.headers?.['retry-after']
        if (retryAfter) {
          let attempt = (requestConfig._retryAttempt || 0) + 1
          if (attempt >= 3) {
            throw error
          }

          const seconds = Number(retryAfter)
          let delayMs
          // Retry-After can be either seconds or an HTTP date
          if (!Number.isNaN(seconds)) {
            delayMs = seconds * 1000
          } else {
            delayMs = Math.max(0, new Date(retryAfter).getTime() - Date.now())
          }
          delayMs *= 1.5 ** (attempt - 1)
          await Promise.delay(delayMs)

          requestConfig._retryAttempt = attempt
          return axios.request(requestConfig)
        }

        // Handles CSRF errors and retry the original request with updated token.
        // Ensure there is no infinite loop if refreshing
        // the token reports success but the token still doesn't work.
        if (requestConfig._csrfRetry) {
          throw error
        }

        // Etsin requests
        if (this.isEtsinRequest(requestConfig)) {
          const response = error.response
          if (response?.status === 400 && response.data?.includes('CSRF token')) {
            // CSRF error, try updating the token and retry the original request.
            if (await this.Env.refreshEtsinCsrfToken()) {
              requestConfig._csrfRetry = true
              return axios.request(requestConfig)
            }
          }
        }

        // Metax requests
        if (this.user.isAuthenticated && this.isMetaxV3Request(requestConfig)) {
          const response = error.response
          if (response?.status === 403 && response.data?.detail?.startsWith?.('CSRF Failed')) {
            // CSRF error, try updating the token and retry the original request.
            if (await this.updateCsrf()) {
              requestConfig._csrfRetry = true
              return axios.request(requestConfig)
            }
          }
        }

        throw error
      }
    )
  }

  @actionBound
  async updateCsrf() {
    // Update CSRF token from Metax V3, return true if the user still matches.
    const username = this.user.name
    await this.fetchUserData()
    // Requests should be retried only if user has not chaned
    return this.user.name == username
  }

  @actionBound
  async fetchUserData() {
    try {
      const res = await axios.get(this.Env.metaxUrls.user(), {
        headers: { 'content-type': 'application/json' },
        withCredentials: true,
      })
      const data = res.data
      this.setUser({
        isAuthenticated: data.is_authenticated,
        name: data.username,
        firstName: data.first_name,
        lastName: data.last_name,
        homeOrganizationId: data.organization,
        idaProjects: data.csc_projects,
        csrfToken: data.metax_csrf_token,
        adminOrganizations: data.admin_organizations,
        availableAdminOrganizations: data.available_admin_organizations,
        defaultAdminOrganization: data.default_admin_organization,
        groups: data.groups,
        isPASManagementUser: data.is_pas_management_user,
      })
      this.setLoginError()
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const code = err.response?.data?.code
        if (code) {
          this.setLoginError(code)
          return
        }
        const detail = err.response?.data?.detail
        if (code) {
          this.setLoginError(detail)
          return
        }
      }
    }
  }

  @actionBound
  async checkLogin() {
    this.loading = true
    try {
      await this.fetchUserData()
    } catch (err) {
      console.warn(err)
      throw err
    } finally {
      runInAction(() => {
        this.loading = false
        this.initializing = false
      })
    }
  }

  @actionBound
  async logout() {
    try {
      await axios.delete('/api/session')
      // Since the user will be logged out, all user.* variables should be reset to default values.
      this.resetUser()
    } catch (err) {
      console.error(err)
      throw err
    }
  }
}

export default Auth
