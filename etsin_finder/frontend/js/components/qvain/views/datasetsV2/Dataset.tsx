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

import { Dropdown, DropdownItem } from '@/components/general/Dropdown'
import { useStores } from '@/stores/stores'
import { DATA_CATALOG_IDENTIFIER } from '@/utils/constants'
import withCustomProps from '@/utils/withCustomProps'
import getDatasetActions, { type DatasetAction } from './datasetActions'
import formatAge from './formatAge'
import { IconButton } from './styled'
import DatasetStateTag from './DatasetStateTag'

import DaasSvg from '@/assets/images/Daas-icon.svg'
import type { DatasetVersion } from '@/stores/view/qvain/qvain.schemas'

const getActionMenuItem = (action: DatasetAction) => {
  const {
    Locale: { translate },
  } = useStores()
  const { text, handler, danger, moreIfNarrow } = action
  return (
    <DropdownItem
      key={text}
      onClick={handler}
      danger={danger}
      color="error"
      onlyNarrow={!!moreIfNarrow}
    >
      {translate(text)}
    </DropdownItem>
  )
}

const getActionButton = (action: DatasetAction) => {
  const {
    Locale: { translate },
  } = useStores()
  return (
    <ActionWrapper key={action.text} onlyNarrow={action.moreIfNarrow}>
      <IconButton
        onClick={action.handler}
        component={IconButton}
        icon={action.icon}
        onlyIcon={action.onlyIcon}
        ariaLabel={translate(action.text)}
      >
        {translate(action.shortText || action.text)}
      </IconButton>
    </ActionWrapper>
  )
}

const getTitle = (getValueTranslation: (value: any) => string, dataset: DatasetVersion) => {
  let researchDataset = dataset.research_dataset
  if (dataset.next_draft?.research_dataset?.title) {
    researchDataset = dataset.next_draft.research_dataset
  }
  return getValueTranslation(researchDataset.title)
}

const datasetOwner = (dataset: DatasetVersion, username: string | null, adminOrgs: string[]) => {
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

type DatasetProps = {
  dataset: DatasetVersion
  group: DatasetVersion[]
  isExpanded?: boolean
  expandGroup?: () => void
  isLatest?: boolean
  versionNumber?: number
}

const Dataset = ({
  dataset,
  group,
  isExpanded = false,
  expandGroup,
  isLatest = false,
  versionNumber,
}: DatasetProps) => {
  const Stores = useStores()
  const {
    QvainDatasets: { loadTime },
    Locale,
    Auth,
  } = Stores
  const { getValueTranslation } = Locale

  const actions = getDatasetActions(Stores, dataset, group)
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

type ExpandIconProps = {
  isExpanded: boolean
}

const ExpandIcon = ({ isExpanded, ...props }: ExpandIconProps) => (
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

const ExpandIconWrapper = styled.span`
  margin-right: 0.5rem;
  width: 1rem;
`

type StyledDatasetProps = {
  isLatest?: boolean
}

const StyledDataset = withCustomProps(styled.tr<StyledDatasetProps>)`
  height: 4rem;
  font-size: 16px;
  ${p => p.isLatest && `td:not(${PadCell}) { border-top: 1px solid #cecece; }`}
`

type OnlyNarrowProp = {
  onlyNarrow?: boolean
}

const Cell = withCustomProps(styled.td<OnlyNarrowProp>)`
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

const ActionWrapper = withCustomProps(styled.div<OnlyNarrowProp>)`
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

const VersionNumber = ({ number }: { number: number }) => (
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
