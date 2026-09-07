import { useState } from 'react'
import PropTypes from 'prop-types'
import styled from 'styled-components'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faAngleDown, faAngleUp } from '@fortawesome/free-solid-svg-icons'

import Translate from '@/utils/Translate'

function FilterSection({ name, items, activeFilters, onToggle }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Section>
      <CategoryButton onClick={() => setIsOpen(o => !o)} aria-expanded={isOpen}>
        <Translate content={`retriever.filter.categories.${name}`} />
        <FontAwesomeIcon icon={isOpen ? faAngleUp : faAngleDown} />
      </CategoryButton>
      <ItemsPanel className={isOpen ? 'open' : ''}>
        <ul>
          {items.map(item => {
            const active = activeFilters[name]?.includes(item.label)
            return (
              <li key={item.label}>
                <FilterButton
                  role="switch"
                  aria-checked={active}
                  className={active ? 'active' : undefined}
                  onClick={() => onToggle(name, item.label)}
                >
                  {item.label} ({item.count})
                </FilterButton>
              </li>
            )
          })}
        </ul>
      </ItemsPanel>
    </Section>
  )
}

FilterSection.propTypes = {
  name: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string, count: PropTypes.number })
  ).isRequired,
  activeFilters: PropTypes.object.isRequired,
  onToggle: PropTypes.func.isRequired,
}

export default FilterSection

const Section = styled.li`
  margin-bottom: 4px;
`

const CategoryButton = styled.button`
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: ${p => p.theme.color.dark};
  width: 100%;
  text-align: left;
  border: 2px solid ${p => p.theme.color.lightgray};
  border-bottom: none;
  padding: 1em 1.5em;
  background-color: ${p => p.theme.ui.search.filterCategory.backgroundColor};
  font-weight: 700;
  font-size: ${p => p.theme.ui.search.filterCategory.fontSize};
  transition: background-color 0.2s ease;
  margin: 0;
  svg {
    height: 0.7em;
  }
  &:hover,
  &:focus {
    background-color: ${p => p.theme.color.lightgray};
  }
`

const ItemsPanel = styled.div`
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.3s ease, padding 0.3s ease;
  background-color: ${p => p.theme.ui.search.filterItems.backgroundColor};
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  &.open {
    max-height: 500px;
    padding: 1em;
  }
  button {
    background: transparent;
    border: none;
    font-size: ${p => p.theme.ui.search.filterItems.listButtonFontSize};
    padding: 0.3em 0.8em;
    border-radius: 0.7em;
    margin: 0 0 5px;
    color: ${p => p.theme.color.dark};
    text-align: left;
    cursor: pointer;
    &.active {
      background: ${p => p.theme.color.primary};
      color: ${p => p.theme.color.white};
    }
    &:hover {
      text-decoration: underline;
    }
  }
`

const FilterButton = styled.button``
