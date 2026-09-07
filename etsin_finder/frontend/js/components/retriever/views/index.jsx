import { useState, useMemo } from 'react'
import styled from 'styled-components'

import FilterPanel from './filterPanel'
import DatasetList from './datasetList'
import SearchBar from './searchBar'
import Tabs from './tabs'
import ResultsHeader from './resultsHeader'
import { PLACEHOLDER_DATASETS } from './placeholderData'

const EMPTY_FILTERS = {
  data_catalog: [],
  access_type: [],
  organization: [],
  field_of_science: [],
  keyword: [],
}

function RetrieverView() {
  const [searchTerm, setSearchTerm] = useState('')
  const [inputValue, setInputValue] = useState('')
  const [activeFilters, setActiveFilters] = useState(EMPTY_FILTERS)
  const [filterOpen, setFilterOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('all')

  const handleSearch = e => {
    e.preventDefault()
    setSearchTerm(inputValue.trim())
  }

  const toggleFilter = (name, label) => {
    setActiveFilters(prev => {
      const current = prev[name]
      const next = current.includes(label)
        ? current.filter(v => v !== label)
        : [...current, label]
      return { ...prev, [name]: next }
    })
  }

  const clearFilters = () => setActiveFilters(EMPTY_FILTERS)

  const tabCounts = useMemo(
    () =>
      PLACEHOLDER_DATASETS.reduce(
        (c, ds) => { ++c[ds.status]; return c },
        { fetched: 0, accepted: 0, all: PLACEHOLDER_DATASETS.length }
      ),
    []
  )

  const filteredDatasets = useMemo(() => {
    let results =
      activeTab === 'all'
        ? PLACEHOLDER_DATASETS
        : PLACEHOLDER_DATASETS.filter(ds => ds.status === activeTab)

    if (searchTerm) {
      const lower = searchTerm.toLowerCase()
      results = results.filter(
        ds =>
          ds.title.toLowerCase().includes(lower) ||
          ds.description.toLowerCase().includes(lower) ||
          ds.keywords.some(k => k.toLowerCase().includes(lower))
      )
    }

    if (activeFilters.access_type.length) {
      results = results.filter(ds => activeFilters.access_type.includes(ds.accessType))
    }
    if (activeFilters.organization.length) {
      results = results.filter(ds =>
        activeFilters.organization.some(org => ds.organization.includes(org))
      )
    }
    if (activeFilters.field_of_science.length) {
      results = results.filter(ds => activeFilters.field_of_science.includes(ds.fieldOfScience))
    }
    if (activeFilters.keyword.length) {
      results = results.filter(ds => activeFilters.keyword.some(kw => ds.keywords.includes(kw)))
    }

    return results
  }, [searchTerm, activeFilters, activeTab])

  return (
    <div className="search-page">
      <div className="container">
        <ContentPanel className="regular-row">
          <Tabs activeTab={activeTab} tabCounts={tabCounts} onSelect={setActiveTab} />

          <ResultsHeader
            count={filteredDatasets.length}
            filterOpen={filterOpen}
            onToggleFilter={() => setFilterOpen(o => !o)}
          />

          <ResultsLayout>
            <Sidebar role="search" aria-label="Search filters" open={filterOpen}>
              <SearchBar
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onSubmit={handleSearch}
                compact
              />
              <FilterPanel
                activeFilters={activeFilters}
                onToggle={toggleFilter}
                onClear={clearFilters}
              />
            </Sidebar>

            <ResultsArea>
              <DatasetList datasets={filteredDatasets} />
            </ResultsArea>
          </ResultsLayout>
        </ContentPanel>
      </div>
    </div>
  )
}

export default RetrieverView

const ContentPanel = styled.div`
  background-color: ${p => p.theme.ui.search.resultsPanel.backgroundColor};
  padding: ${p => p.theme.ui.search.resultsPanel.padding};
  margin: ${p => p.theme.ui.search.resultsPanel.margin};
  margin-top: ${p => p.theme.ui.search.resultsPanel.marginTop};
  width: ${p => p.theme.ui.search.resultsPanel.width};
  border-radius: ${p => p.theme.ui.search.resultsPanel.borderRadius};
`

const ResultsLayout = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1em;
`

const Sidebar = styled.div`
  width: 100%;
  overflow: hidden;
  max-height: ${p => (p.open ? '2000px' : '0')};
  transition: max-height 0.3s ease;
  @media (min-width: ${p => p.theme.breakpoints.lg}) {
    width: calc(${4 / 0.12}% - 1em);
    max-height: none;
    overflow: visible;
  }
`

const ResultsArea = styled.div`
  flex: 1;
  min-width: 0;
  @media (min-width: ${p => p.theme.breakpoints.lg}) {
    width: calc(${8 / 0.12}% - 1em);
    padding-left: 1em;
  }
`