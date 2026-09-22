import Translate from '@/utils/Translate'
import {
  faChevronDown,
  faChevronRight,
  faEllipsisH,
  faUsers,
} from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { observer } from 'mobx-react'
import PropTypes from 'prop-types'
import styled from 'styled-components'

import { Dropdown, DropdownItem } from '@/components/general/dropdown'
import { useStores } from '@/stores/stores'
import { DATA_CATALOG_IDENTIFIER } from '@/utils/constants'
import withCustomProps from '@/utils/withCustomProps'
import { getDatasetActionsV2 } from './datasetActions'
import formatAge from './formatAge'
import { IconButton } from './styled'
import { DatasetStateTag } from './tags'

import DaasSvg from '@/assets/images/Daas-icon.svg'

const getActionMenuItem = action => {
  const { text, handler, danger, moreIfNarrow } = action
  return (
    <DropdownItem
      key={text}
      onClick={handler}
      danger={danger}
      color="error"
      onlyNarrow={!!moreIfNarrow}
    >
      <Translate content={text} />
    </DropdownItem>
  )
}

const getActionButton = action => (
  <ActionWrapper key={action.text} onlyNarrow={action.moreIfNarrow}>
    <Translate
      onClick={action.handler}
      content={action.shortText}
      component={IconButton}
      icon={action.icon}
      onlyIcon={action.onlyIcon}
      attributes={{ 'aria-label': action.text }}
    />
  </ActionWrapper>
)

const getTitle = (getValueTranslation, dataset) => {
  let researchDataset = dataset.research_dataset
  if (dataset.next_draft?.research_dataset?.title) {
    researchDataset = dataset.next_draft.research_dataset
  }
  return getValueTranslation(researchDataset.title)
}

const datasetOwner = (dataset, username, adminOrgs) => {
  const sources = dataset.sources || [] // sources only used in V2
  if (sources.includes('creator') || dataset.metadata_provider_user === username) {
    return <Translate content="qvain.datasets.owner.me" />
  }

  if (adminOrgs?.some(org => org === dataset.metadata_owner_admin_org)) {
    if (dataset.metadata_provider_user_first_name && dataset.metadata_provider_user_last_name) {
      return (
        <span>{`${dataset.metadata_provider_user_first_name} ${dataset.metadata_provider_user_last_name}`}</span>
      )
    }
    return <span>{dataset.metadata_provider_user}</span>
  }

  // shared with user
  return (
    <Translate
      component={FontAwesomeIcon}
      icon={faUsers}
      attributes={{ 'aria-label': 'qvain.datasets.owner.project' }}
    />
  )
}

const Dataset = ({ dataset, group, isExpanded, expandGroup, isLatest, versionNumber }) => {
  const Stores = useStores()
  const {
    QvainDatasets: { loadTime },
    Locale,
    Auth,
  } = Stores
  const { getValueTranslation } = Locale

  const actions = getDatasetActionsV2(Stores, dataset, group)
  const dataCatalogIdentifier =
    dataset.data_catalog?.identifier || dataset.data_catalog?.id || dataset.data_catalog
  const isDaas = dataCatalogIdentifier === DATA_CATALOG_IDENTIFIER.DAAS
  return (
    <StyledDataset
      isLatest={isLatest}
      key={dataset.id}
      data-cy={`dataset-${getTitle(getValueTranslation, dataset)}`}
    >
      <PadCell />
      <Cell className="dataset-title" onClick={expandGroup}>
        <Title>
          {expandGroup && <ExpandIcon isExpanded={!!isExpanded} />}
          {versionNumber && <VersionNumber number={versionNumber} />}
          {isDaas && <DaasLogo src={DaasSvg} aria-label="DAAS" data-cy="daas-logo" />}
          <span>{getTitle(getValueTranslation, dataset)}</span>
        </Title>
      </Cell>
      <Cell className="dataset-state">
        <DatasetStateTag dataset={dataset} />
      </Cell>
      <Cell className="dataset-owner">
        {datasetOwner(dataset, Auth.userName, Auth.user.adminOrganizations)}
      </Cell>
      <Cell className="dataset-created">{formatAge(Locale, loadTime, dataset.date_created)}</Cell>
      <Cell className="dataset-actions">
        <Actions>
          {actions.filter(action => action.icon).map(action => getActionButton(action))}
          <Dropdown
            buttonContent="qvain.datasets.moreActions"
            buttonComponent={IconButton}
            buttonProps={{ icon: faEllipsisH }}
            align="left"
            icon={null}
          >
            {actions
              .filter(({ moreIfNarrow, more }) => moreIfNarrow || more)
              .map(action => getActionMenuItem(action))}
          </Dropdown>
        </Actions>
      </Cell>
      <PadCell />
    </StyledDataset>
  )
}

Dataset.propTypes = {
  dataset: PropTypes.object.isRequired,
  group: PropTypes.array.isRequired,
  isLatest: PropTypes.bool,
  versionNumber: PropTypes.number,
  expandGroup: PropTypes.func,
  isExpanded: PropTypes.bool,
}

Dataset.defaultProps = {
  isLatest: false,
  versionNumber: undefined,
  expandGroup: undefined,
  isExpanded: false,
}

const ExpandIcon = ({ isExpanded, ...props }) => (
  <ExpandIconWrapper {...props}>
    <Translate
      component={FontAwesomeIcon}
      icon={isExpanded ? faChevronDown : faChevronRight}
      attributes={{
        'aria-label': `qvain.datasets.previousVersions.${isExpanded ? 'hide' : 'show'}`,
      }}
    />
  </ExpandIconWrapper>
)

ExpandIcon.propTypes = {
  isExpanded: PropTypes.bool.isRequired,
}

const ExpandIconWrapper = styled.span`
  margin-right: 0.5rem;
  width: 1rem;
`

const StyledDataset = withCustomProps(styled.tr)`
  height: 4rem;
  font-size: 16px;
  ${p => p.isLatest && `td:not(${PadCell}) { border-top: 1px solid #cecece; }`}
`

const Cell = withCustomProps(styled.td)`
  vertical-align: middle;
  padding: 0.25rem 0.5rem;
  text-align: center;

  ${p => p.onClick && 'cursor: pointer; '}

  ${p =>
    p.onlyNarrow &&
    `
    display: none;
  `}
  @media screen and (min-width: ${p => p.theme.breakpoints.lg}) {
    display: table-cell;
  }
`

const PadCell = styled.td.attrs({ 'aria-hidden': true })``

const Actions = styled.div`
  display: grid;
  gap: 0.25rem;
  vertical-align: middle;
  text-align: center;
  grid-template-columns: 1fr;
  @media screen and (min-width: ${p => p.theme.breakpoints.lg}) {
    grid-template-columns: repeat(4, 1fr);
  }
`

const ActionWrapper = withCustomProps(styled.div)`
  ${p =>
    p.onlyNarrow &&
    `
    display: none;
  `}
  @media screen and (min-width: ${p => p.theme.breakpoints.lg}) {
    display: block;
  }
`

const Title = styled.div`
  word-break: break-word;
  text-align: left;
  display: flex;
  align-items: center;
  padding-left: 0.5rem;
`

const VersionNumber = ({ number }) => (
  <StyledVersionNumber>{`Version ${number}`}</StyledVersionNumber>
)

VersionNumber.propTypes = {
  number: PropTypes.number.isRequired,
}

const StyledVersionNumber = styled.span`
  margin-left: 0.5rem;
  margin-right: 1rem;
  font-weight: bold;
  display: none;
  @media screen and (min-width: ${p => p.theme.breakpoints.lg}) {
    display: inline;
  }
`

const DaasLogo = styled.img`
  width: 1.5rem;
  height: 1.5rem;
  margin-right: 0.5rem;
  object-fit: contain;
  flex-shrink: 0;
`

export default observer(Dataset)
