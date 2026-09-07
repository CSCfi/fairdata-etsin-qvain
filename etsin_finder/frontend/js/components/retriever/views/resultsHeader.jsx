import PropTypes from 'prop-types'
import styled from 'styled-components'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilter } from '@fortawesome/free-solid-svg-icons'

import Translate from '@/utils/Translate'

function ResultsHeader({ count, filterOpen, onToggleFilter }) {
  return (
    <Header>
      <ResultsCount>
        <Translate content="retriever.results.count" with={{ count }} />
      </ResultsCount>
      <FilterToggleButton onClick={onToggleFilter} active={filterOpen}>
        <FontAwesomeIcon icon={faFilter} />
        <Translate content="retriever.results.filters" />
      </FilterToggleButton>
    </Header>
  )
}

ResultsHeader.propTypes = {
  count: PropTypes.number.isRequired,
  filterOpen: PropTypes.bool.isRequired,
  onToggleFilter: PropTypes.func.isRequired,
}

export default ResultsHeader

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 0.8em;
`

const ResultsCount = styled.div`
  letter-spacing: 1px;
  font-weight: bold;
  color: ${p => p.theme.ui.search.resultsAmountPeriod.color};
  font-size: 0.9em;
`

const FilterToggleButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  padding: 0.4em 1em;
  border-radius: 0.3em;
  border: 2px solid ${p => (p.active ? p.theme.color.primary : p.theme.color.lightgray)};
  background: ${p => (p.active ? p.theme.color.primary : 'transparent')};
  color: ${p => (p.active ? p.theme.color.white : p.theme.color.dark)};
  font-size: 0.9em;
  cursor: pointer;
  transition: all 0.15s ease;
  @media (min-width: ${p => p.theme.breakpoints.lg}) {
    display: none;
  }
`
