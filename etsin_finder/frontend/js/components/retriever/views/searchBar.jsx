import PropTypes from 'prop-types'
import styled from 'styled-components'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faSearch } from '@fortawesome/free-solid-svg-icons'

import Translate from '@/utils/Translate'

function SearchBar({ value, onChange, onSubmit, compact }) {
  return (
    <form onSubmit={onSubmit} role="search">
      <SearchContainer compact={compact}>
        <SearchInner compact={compact}>
          <Translate
            component="label"
            htmlFor="retrieverSearchInput"
            className="sr-only"
            content="retriever.search.label"
          />
          <Translate
            component={SearchInput}
            id="retrieverSearchInput"
            type="text"
            attributes={{ placeholder: 'retriever.search.placeholder' }}
            value={value}
            onChange={onChange}
            compact={compact}
          />
          <SearchIconButton type="submit" aria-label="Search" compact={compact}>
            <FontAwesomeIcon icon={faSearch} />
          </SearchIconButton>
        </SearchInner>
      </SearchContainer>
    </form>
  )
}

SearchBar.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  compact: PropTypes.bool,
}

SearchBar.defaultProps = {
  compact: false,
}

export default SearchBar

const SearchContainer = styled.div`
  display: flex;
  justify-content: ${p => (p.compact ? 'flex-start' : 'center')};
  margin-top: ${p => (p.compact ? '0' : '1.5em')};
  margin-bottom: ${p => (p.compact ? '1em' : '0')};
`

const SearchInner = styled.div`
  max-width: ${p => (p.compact ? '100%' : '800px')};
  width: 100%;
  position: relative;
  display: flex;
`

const SearchInput = styled.input`
  width: 100%;
  padding: ${p => (p.compact ? '0.45em 2.4em 0.45em 0.8em' : '0.8em 3em 0.8em 1.5em')};
  border: ${p => (p.compact ? `1px solid ${p.theme.color.lightgray}` : '0')};
  border-radius: 0.3em;
  box-shadow: ${p => (p.compact ? 'none' : '0 2px 3px rgba(0, 0, 0, 0.2)')};
  color: ${p => p.theme.color.gray};
  font-size: ${p => (p.compact ? '0.85em' : '1em')};
  letter-spacing: 1px;
  &::placeholder {
    color: ${p => p.theme.color.dark};
    font-style: italic;
  }
`

const SearchIconButton = styled.button`
  position: absolute;
  right: 0;
  top: 0;
  height: 100%;
  padding: ${p => (p.compact ? '0 0.6em' : '0 1em')};
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: ${p => (p.compact ? '1em' : '1.4em')};
  color: ${p => p.theme.color.primary};
  display: flex;
  align-items: center;
  &:active {
    transform: scale(0.9);
  }
`
