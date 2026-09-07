import PropTypes from 'prop-types'
import styled from 'styled-components'

import Translate from '@/utils/Translate'
import { PLACEHOLDER_FILTERS } from '../placeholderData'

import FilterSection from './filterSection'

function FilterPanel({ activeFilters, onToggle, onClear }) {
  const hasActiveFilters = Object.values(activeFilters).some(arr => arr.length > 0)

  return (
    <Container aria-label="Search filters">
      {hasActiveFilters && (
        <Translate component={ClearButton} onClick={onClear} content="retriever.filter.removeFilters" />
      )}
      {Object.entries(PLACEHOLDER_FILTERS).map(([name, items]) => (
        <FilterSection
          key={name}
          name={name}
          items={items}
          activeFilters={activeFilters}
          onToggle={onToggle}
        />
      ))}
    </Container>
  )
}

FilterPanel.propTypes = {
  activeFilters: PropTypes.object.isRequired,
  onToggle: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
}

export default FilterPanel

const Container = styled.ul`
  list-style: none;
  padding: 1em;
  margin: 0 0 1em;
  border: 2px solid ${p => p.theme.color.lightgray};
  @media (min-width: ${p => p.theme.breakpoints.lg}) {
    padding: 0;
    border: none;
  }
`

const ClearButton = styled.button`
  display: block;
  width: 100%;
  text-align: left;
  background: transparent;
  border: none;
  padding: 0.8em 1.5em;
  font-size: ${p => p.theme.ui.search.clearFiltersFontSize};
  color: ${p => p.theme.color.primary};
  cursor: pointer;
  text-decoration: underline;
  &:hover {
    color: ${p => p.theme.color.dark};
  }
`
