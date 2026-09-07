import PropTypes from 'prop-types'
import styled from 'styled-components'

import ContentBox from '@/components/general/contentBox'
import Translate from '@/utils/Translate'
import { useStores } from '@/stores/stores'

import AccessRightsBadge from './accessRightsBadge'
import StatusBadge from './statusBadge'

function DatasetCard({ dataset }) {
  const {
    Locale: { dateFormat },
  } = useStores()

  return (
    <Item>
      <ContentBox>
        <CardHeader>
          <TitleLink href="#">
            <h2 className="title">{dataset.title}</h2>
          </TitleLink>
          <Badges>
            <AccessRightsBadge type={dataset.accessType} />
            <StatusBadge status={dataset.status} />
          </Badges>
        </CardHeader>
        <Meta>
          <span>{dataset.organization}</span>
          <Dot>·</Dot>
          <span>{dataset.fieldOfScience}</span>
          <Dot>·</Dot>
          <Translate
            content="retriever.list.card.modified"
            with={{ dateModified: dateFormat(dataset.modified, { format: 'date' }) }}
          />
        </Meta>
        <p className="description">{dataset.description}</p>
        <Keywords>
          {dataset.keywords.map(kw => (
            <Keyword key={kw}>{kw}</Keyword>
          ))}
        </Keywords>
        {dataset.status === 'fetched' && (
          <CardActions>
            <Translate component={AcceptButton} type="button" content="retriever.list.card.accept" />
            <Translate component={DenyButton} type="button" content="retriever.list.card.deny" />
          </CardActions>
        )}
      </ContentBox>
    </Item>
  )
}

DatasetCard.propTypes = {
  dataset: PropTypes.shape({
    id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    organization: PropTypes.string.isRequired,
    fieldOfScience: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    accessType: PropTypes.string.isRequired,
    keywords: PropTypes.arrayOf(PropTypes.string).isRequired,
    modified: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired,
  }).isRequired,
}

export default DatasetCard

const Item = styled.article`
  margin-bottom: 1.3em;
  .description {
    font-size: 1em;
    color: ${p => p.theme.color.dark};
  }
`

const TitleLink = styled.a`
  color: inherit;
  text-decoration: none;
  &:hover .title {
    text-decoration: underline;
  }
`

const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  margin-bottom: 0.4em;
  .title {
    color: ${p => p.theme.color.primary};
    font-size: ${p => p.theme.ui.search.resultListItemTitle.fontSize};
    margin: 0 1em 0.3em 0;
    line-height: 1.4;
  }
`

const Badges = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4em;
  flex-shrink: 0;
`

const Meta = styled.p`
  font-size: 0.85em;
  color: ${p => p.theme.color.gray};
  margin-bottom: 0.6em;
`

const Dot = styled.span`
  margin: 0 0.4em;
`

const Keywords = styled.div`
  margin-top: 0.8em;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em;
`

const Keyword = styled.span`
  padding: 0.2em 0.6em;
  border-radius: 0.4em;
  font-size: 0.8em;
  background-color: ${p => p.theme.color.lightgray};
  color: ${p => p.theme.color.dark};
`

const CardActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.5em;
  margin-top: 1em;
`

const ActionButton = styled.button`
  padding: 0.35em 1em;
  border-radius: 0.4em;
  font-size: 0.85em;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: opacity 0.15s ease;
  &:hover {
    opacity: 0.85;
  }
`

const AcceptButton = styled(ActionButton)`
  background-color: #2a7a2a;
  color: #fff;
`

const DenyButton = styled(ActionButton)`
  background-color: ${p => p.theme.color.lightgray};
  color: ${p => p.theme.color.dark};
`
