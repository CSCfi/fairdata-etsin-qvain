import { useEffect } from 'react'
import { observer } from 'mobx-react'
import styled from 'styled-components'
import { useNavigate } from 'react-router'
import Translate from '@/utils/Translate'

import { useStores } from '../../utils/stores'
import { QvainContainer, PageTitle } from '../../general/card'
import { SaveButton } from '../../general/buttons'
import NoticeBar from '../../../general/NoticeBar'
import Tabs from './Tabs'
import Table from './Table'
import RemoveModal from './RemoveModal'
import ShareModal from './ShareModal'
import Search from './Search'
import Applications from './Applications'
import ErrorBoundary from '@/components/general/errorBoundary'
import FlaggedComponent from '@/components/general/flaggedComponent'

export const Datasets = () => {
  const navigate = useNavigate()

  const {
    Qvain: { resetQvainStore },
    QvainDatasets: { publishedDataset, setPublishedDataset, currentDatasets, tabs },
    Env: { getQvainUrl },
    Matomo: { recordEvent },
    Locale: { translate },
  } = useStores()

  useEffect(() => {
    recordEvent('DATASETS')
  })

  return (
    <QvainContainer>
      <Translate component={PageTitle} content="qvain.datasets.title" />
      {publishedDataset && (
        <PublishSuccess onClose={() => setPublishedDataset(null)}>
          <Translate
            content={
              (publishedDataset as any).isNew
                ? 'qvain.submitStatus.success'
                : 'qvain.submitStatus.editMetadataSuccess'
            }
          />
        </PublishSuccess>
      )}

      <DatasetsContainer>
        <DatasetsHeader>
          <Translate content="qvain.datasets.help" />
          <SaveButton
            onClick={() => {
              resetQvainStore()
              navigate(getQvainUrl('/dataset'))
            }}
            data-cy="create-dataset"
          >
            {translate('qvain.datasets.createButton')}
          </SaveButton>
          <FlaggedComponent flag="QVAIN.PAS_DRAFTS">
            <SaveButton
              onClick={() => {
                resetQvainStore()
                navigate(getQvainUrl('/dataset?pas_draft=true'))
              }}
              data-cy="create-pas-draft"
            >
              {translate('qvain.datasets.createPasButton')}
            </SaveButton>
          </FlaggedComponent>
        </DatasetsHeader>
        <Tabs />
        <ErrorBoundary>
          <DatasetsContent>
            {tabs.active == 'applications' ? (
              <Applications />
            ) : (
              <>
                <Search datasets={currentDatasets} />
                <Table datasets={currentDatasets} />
              </>
            )}
          </DatasetsContent>
        </ErrorBoundary>
        <RemoveModal />
        <ShareModal />
      </DatasetsContainer>
    </QvainContainer>
  )
}

const PublishSuccess = styled(NoticeBar).attrs({
  bg: 'success',
})`
  margin: 0.5rem 0;
`

const DatasetsHeader = styled.div`
  padding: 1rem 2rem;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 16px;
`

const DatasetsContainer = styled.div.attrs({
  className: 'container',
})`
  box-shadow: 0px 3px 8px #bcdbe6;
  background: white;
  margin-top: 1.5rem;
  padding: 0;
  margin-bottom: 1rem;
`

const DatasetsContent = styled.div`
  padding: 1rem 0rem;
  font-size: 16px;
`

export default observer(Datasets)
