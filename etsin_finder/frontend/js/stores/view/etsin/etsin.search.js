import { action, actionBound, observable, computed, runInAction } from 'mobx'
import AbortClient, { isAbort } from '@/utils/AbortClient'
import EtsinMapSearch from './etsin.mapSearch'
import { debounce } from 'lodash-es'

class EtsinSearch {
  constructor(Env, Locale, Etsin) {
    this.Env = Env
    this.MapSearch = new EtsinMapSearch()
    this.Locale = Locale
    this.Etsin = Etsin
    this.client = new AbortClient()
  }

  @observable accessor term = '' // current value of search input

  @observable accessor usedTerm = '' // value that was used for current search

  @observable accessor aggregatesUrl = ''

  @observable accessor res = null

  @observable accessor isLoading = false

  @observable accessor itemsPerPage = 20

  @observable accessor currentPage = 1

  @observable accessor activeFilters = {
    data_catalog: [],
    access_type: [],
    organization: [],
  }

  @observable accessor aggregations = {}

  @observable accessor overallCount = null

  @observable accessor temporalStart = ''

  @observable accessor temporalEnd = ''

  @observable accessor temporalOpen = false

  @observable accessor temporalValidationError = null

  // geolocation and temporal facets maintain their own closing state
  // management and are not included here:
  @observable accessor facetsClosed = {
    data_catalog: false,
    access_type: false,
    organization: false,
    creator: false,
    field_of_science: false,
    keyword: false,
    infrastructure: false,
    project: false,
    file_type: false,
  }

  @observable accessor facetSearchesCleared = {
    organization: false,
    creator: false,
    field_of_science: false,
    keyword: false,
    project: false,
  }

  @computed get count() {
    return this.res?.count || 0
  }

  @computed get pageCount() {
    return Math.ceil(this.count / this.itemsPerPage)
  }

  @computed get results() {
    return this.res?.results
  }

  @actionBound
  getAggregation(name) {
    return this.aggregations[name]?.hits || []
  }

  @actionBound
  getAggregationQueryName(name) {
    return this.aggregations[name]?.query_parameter
  }

  @computed get offset() {
    return this.currentPage * this.itemsPerPage - this.itemsPerPage
  }

  @actionBound async fetchOverallCount() {
    const url = `${this.Env.metaxUrls.datasets()}?limit=1&latest_versions=true&state=published`
    const res = await this.client.get(url)
    runInAction(() => {
      this.overallCount = res.data.count
    })
  }

  @actionBound
  async submit(query) {
    this.setUsedTerm(query.get('search'))
    if (query.has('page')) {
      const newPage = parseInt(query.get('page'), 10)

      if (!Number.isNaN(newPage) && newPage > 0) {
        this.setPage(newPage)
      }

      query.delete('page')
    }

    // Remove the lang query parameter from the requests sent to Metax:
    if (query.has('lang')) {
      query.delete('lang')
    }

    query.set('limit', this.itemsPerPage)
    query.set('offset', this.offset)
    query.set('publishing_channels', 'etsin')
    query.set('latest_versions', true)
    query.set('state', 'published')
    query.set('filter_language', this.Locale.lang)

    const url = `${this.Env.metaxUrls.datasets()}?${query.toString()}`
    this.aggregatesUrl = `${this.Env.metaxUrls.aggregates()}?${query.toString()}&expand_data_services=true`

    await this.client.abort()
    this.setIsLoading(true)

    try {
      const results = await Promise.all([this.client.get(this.aggregatesUrl), this.client.get(url)])

      runInAction(() => {
        this.setAggregations(results[0].data)
        this.setRes(results[1].data)
        if (this.count > 0 && this.offset >= this.count) {
          query.set('page', this.pageCount)
          this.submit(query)
        }
      })
    } catch (e) {
      console.error(e)
    } finally {
      this.setIsLoading(false)
    }

    return null
  }

  @actionBound setRes(res) {
    this.res = res
    delete this.res.aggregations
  }

  @actionBound setAggregations(aggregations) {
    for (const [key, aggregation] of Object.entries(aggregations)) {
      this.setAggregation(key, aggregation)
    }
  }

  // The aggregation parameter is not set directly as the value of
  // aggregations[key], but a new corresponding object is created from it
  // so that subobject changes are registered.
  // For the hits key: if a given aggregation does not include it - as is the
  // case with additional_metadata - or if hits is otherwise nullish, an empty
  // array is spread into a new array, resulting in an empty array as the
  // value of hits. Otherwise, the hits array of the aggregation is spread
  // into a new array, which then becomes the value of the new aggregation's
  // hits property (=> nullish coalescing).
  @actionBound setAggregation(key, aggregation) {
    this.aggregations[key] = {
      query_parameter: aggregation.query_parameter,
      hits: [...(aggregation.hits ?? [])],
    }
  }

  // Update the value of the aggregation determined by the facetName
  // parameter to results that correspond partly or fully to the value of the
  // term parameter.
  @actionBound
  async fetchAggregation(facetName, term = '') {
    try {
      const url =
        term.trim() === ''
          ? this.aggregatesUrl
          : `${this.aggregatesUrl}&${facetName}_facet_search=${term}`

      const response = await this.client.get(url, { tag: facetName })
      this.setAggregation(facetName, response.data[facetName])
    } catch (error) {
      this.Etsin.errors.search.push(error)

      if (isAbort(error)) {
        return
      }

      throw error
    }
  }

  fetchDebouncedAggregation = debounce(async (facetName, term) => {
    await this.fetchAggregation(facetName, term)
  }, 200)

  @actionBound
  fetchAggregationWithDebounce(facetName, term) {
    this.client.abort(facetName)
    this.fetchDebouncedAggregation(facetName, term)
  }

  @actionBound setFacetClosed(facetName, value) {
    this.facetsClosed[facetName] = value
  }

  @actionBound setClearFacetSearch(facetName, value) {
    this.facetSearchesCleared[facetName] = value
  }

  @actionBound async resetFacetSearches() {
    try {
      Object.keys(this.facetsClosed).forEach(facetName => {
        this.setFacetClosed(facetName, true)
      })
      this.client.abort('all')
      const result = await this.client.get(this.aggregatesUrl, { tag: 'all' })
      Object.keys(this.facetSearchesCleared).forEach(facetName => {
        this.setClearFacetSearch(facetName, true)
      })
      this.setAggregations(result.data)
    } catch (error) {
      this.Etsin.errors.search.push(error)

      if (isAbort(error)) {
        return
      }

      throw error
    }
  }

  @actionBound setTerm(term) {
    this.term = term
  }

  @actionBound setUsedTerm(term) {
    this.usedTerm = term
  }

  @actionBound setPage(pageNum) {
    this.res = null
    this.currentPage = pageNum
  }

  @action setIsLoading(value) {
    this.isLoading = value
  }

  @action setTemporalStart = value => {
    this.temporalStart = value
  }

  @action setTemporalEnd = value => {
    this.temporalEnd = value
  }

  @action setTemporalOpen = value => {
    this.temporalOpen = value
  }

  @action setTemporalValidationError = value => {
    this.temporalValidationError = value
  }

  @action resetTemporal = () => {
    this.temporalStart = ''
    this.temporalEnd = ''
    this.temporalOpen = false
    this.temporalValidationError = null
  }
}

export default EtsinSearch
