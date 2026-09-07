import PropTypes from 'prop-types'
import styled from 'styled-components'

import Translate from '@/utils/Translate'

const STATUS_STYLES = {
  fetched: { bg: '#2a7a2a', color: '#e6f4ea' },
  accepted: { bg: '#e6f4ea', color: '#0e2112' },
  declined: { bg: '#fdecea', color: '#b71c1c' },
}

function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || { bg: '#eee', color: '#555' }
  return (
    <Translate
      component={StatusPill}
      content={`retriever.list.card.status.${status}`}
      bg={style.bg}
      color={style.color}
    />
  )
}

StatusBadge.propTypes = {
  status: PropTypes.string.isRequired,
}

export default StatusBadge

const StatusPill = styled.span`
  display: inline-block;
  padding: 0.2em 0.65em;
  border-radius: 1em;
  font-size: 0.78em;
  font-weight: 600;
  background-color: ${p => p.bg};
  color: ${p => p.color};
  white-space: nowrap;
  text-transform: capitalize;
`
