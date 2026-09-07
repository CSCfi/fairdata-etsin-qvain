import PropTypes from 'prop-types'
import styled from 'styled-components'

import Translate from '@/utils/Translate'

function AccessRightsBadge({ type }) {
  return (
    <Translate
      component={Badge}
      content={`retriever.list.card.accessRights.${type.toLowerCase()}`}
    />
  )
}

AccessRightsBadge.propTypes = {
  type: PropTypes.string.isRequired,
}

export default AccessRightsBadge

const Badge = styled.span`
  display: inline-block;
  padding: 0.2em 0.7em;
  border-radius: 1em;
  font-size: 0.8em;
  font-weight: 600;
  background-color: ${p => p.theme.color.lightgray};
  color: ${p => p.theme.color.dark};
  white-space: nowrap;
`
