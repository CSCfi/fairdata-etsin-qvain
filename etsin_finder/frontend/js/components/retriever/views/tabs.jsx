import PropTypes from 'prop-types'
import styled from 'styled-components'

import Translate from '@/utils/Translate'

export const TABS = [
  { id: 'fetched', labelKey: 'retriever.tabs.fetched' },
  { id: 'accepted', labelKey: 'retriever.tabs.accepted' },
  { id: 'all', labelKey: 'retriever.tabs.all' },
]

function Tabs({ activeTab, tabCounts, onSelect }) {
  return (
    <Translate component={TabBar} role="tablist" attributes={{ 'aria-label': 'retriever.tabs.label' }}>
      {TABS.map(tab => (
        <TabButton
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          active={activeTab === tab.id}
          onClick={() => onSelect(tab.id)}
        >
          <Translate content={tab.labelKey} />
          <TabCount active={activeTab === tab.id}>{tabCounts[tab.id]}</TabCount>
        </TabButton>
      ))}
    </Translate>
  )
}

Tabs.propTypes = {
  activeTab: PropTypes.string.isRequired,
  tabCounts: PropTypes.object.isRequired,
  onSelect: PropTypes.func.isRequired,
}

export default Tabs

const TabBar = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.25em;
  border-bottom: 2px solid ${p => p.theme.color.lightgray};
  margin-bottom: 1.2em;
`

const TabButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.55em 1.2em;
  border: none;
  border-bottom: 2px solid ${p => (p.active ? p.theme.color.primary : 'transparent')};
  margin-bottom: -2px;
  background: transparent;
  color: ${p => (p.active ? p.theme.color.primary : p.theme.color.dark)};
  font-size: 0.95em;
  font-weight: ${p => (p.active ? '700' : '400')};
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
  &:hover {
    color: ${p => p.theme.color.primary};
  }
`

const TabCount = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.4em;
  padding: 0 0.35em;
  height: 1.4em;
  border-radius: 1em;
  font-size: 0.75em;
  font-weight: 600;
  background-color: ${p => (p.active ? p.theme.color.primary : p.theme.color.lightgray)};
  color: ${p => (p.active ? '#fff' : p.theme.color.dark)};
  transition: background-color 0.15s ease, color 0.15s ease;
`
