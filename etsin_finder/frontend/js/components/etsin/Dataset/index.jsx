import { useEffect, useRef } from 'react'
import styled from 'styled-components'
import { observer } from 'mobx-react'
import { NavLink, useLocation, useParams } from 'react-router'
import { opacify } from 'polished'

import { useStores } from '@/stores/stores'
import ErrorPage from '@/components/general/ErrorPage'
import ErrorBoundary from '@/components/general/errorBoundary'
import Loader from '@/components/general/Loader'
import Translate from '@/utils/Translate'

import CitationModal from './citation/citationModal'
import Sidebar from './Sidebar'
import Content from './content'
import StateInfo from './StateInfo'
import PreservationInfo from './PreservationInfo'
import TitleContainer from './TitleContainer'
import withCustomProps from '@/utils/withCustomProps'
import HeadLinks from './HeadLinks'

const BackButton = styled(NavLink)`
  background-color: ${p => p.theme.ui.dataset.backButton.backgroundColor};
  color: ${p => p.theme.ui.dataset.backButton.color};
  padding: ${p => p.theme.ui.dataset.backButton.padding};
  border-radius: ${p => p.theme.ui.dataset.backButton.borderRadius};
  border: ${p => p.theme.ui.dataset.backButton.border};
  display: inline-flex;
  align-items: center;
  font-weight: ${p => p.theme.ui.dataset.backButton.fontWeight};
  text-decoration: none;
  margin: 0 0 0.5em 0;
  &:hover,
  &:focus {
    background-color: ${p => p.theme.ui.dataset.backButton.hoverBackgroundColor};
    color: ${p => p.theme.ui.dataset.backButton.hoverColor};
  }
`

const Dataset = () => {
  const oldIdentifier = useRef()
  const params = useParams()

  const {
    Accessibility: { resetFocus },
    Etsin: {
      isLoading,
      fetchData,
      setCustomError,
      allErrors,
      EtsinDataset: { dataset },
    },
  } = useStores()

  useEffect(() => {
    const identifier = params.identifier
    if (identifier != oldIdentifier.current) {
      resetFocus()
      query(identifier)
    }
    oldIdentifier.current = identifier
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  const query = identifier => {
    // in production integer based identifiers are not permitted.
    if (import.meta.env.MODE === 'production' && /^\d+$/.test(identifier)) {
      console.warn('Using integer as identifier not permitted')
      setCustomError('error.invalidIdentifier')
      return
    }

    fetchData(identifier)
  }

  if (allErrors.length) {
    return <DatasetError />
  }

  if (!dataset || isLoading.files || isLoading.versions || isLoading.dataset) {
    return <DatasetLoadSpinner />
  }

  return (
    <>
      <HeadLinks />
      <DatasetView />
    </>
  )
}

function DatasetError() {
  const {
    Auth: { isAuthenticated },
    Etsin: { errors },
  } = useStores()
  const location = useLocation()

  // If url has preview (etsin.fairdata.fi?preview=1), the User must be logged in.
  if (location && location.search) {
    const params = new URLSearchParams(location.search)
    if (params.get('preview') === '1' && !isAuthenticated) {
      return <ErrorPage loginRequired errors={[{ translation: 'error.cscLoginRequired' }]} />
    }
  }
  return <ErrorPage errors={errors.dataset} />
}

function DatasetLoadSpinner() {
  return (
    <LoadingSplash margin="2rem">
      <Loader active />
    </LoadingSplash>
  )
}

function DatasetView() {
  const {
    Accessibility,
    Locale,
    Etsin: {
      EtsinDataset: { isDraft, draftInfotext },
    },
    Env: { getEtsinUrl, etsinSearchPath },
  } = useStores()

  const { key } = useLocation()

  const navigateBack = () => {
    // If the dataset landing page is the initial location, the key is
    // 'default'; otherwise, it is a string:
    if (Accessibility.previousLocation && key !== 'default') {
      return Accessibility.previousLocation
    } else {
      // etsinSearchPath is '/datasets' for default Etsin and '/' for Lumi-AIF:
      return getEtsinUrl(etsinSearchPath)
    }
  }

  return (
    <div>
      <CitationModal />
      <DatasetPanel className="container regular-row">
        <div className="row">
          <div className="col-12">
            <StateInfo />
            <BackButton
              to={navigateBack()}
              onClick={() => {
                Accessibility.announce(
                  Locale.translate('changepage', { page: Locale.translate('nav.datasets') })
                )
              }}
            >
              <span aria-hidden>{'< '}</span>
              <Translate content={'dataset.goBack'} />
            </BackButton>
          </div>
        </div>
        <div className="row">
          {isDraft && (
            <div className="col-12">
              <Translate component={DraftInfo} content={draftInfotext} />
            </div>
          )}
          <MarginAfter className="col-lg-8">
            <TitleContainer />
            <PreservationInfo />

            <Content />
          </MarginAfter>
          <MarginAfter className="col-lg-4">
            <ErrorBoundary>
              <Sidebar />
            </ErrorBoundary>
          </MarginAfter>
        </div>
      </DatasetPanel>
    </div>
  )
}

const DatasetPanel = styled.article`
  background-color: ${p => p.theme.color.white};
  padding: 1.5rem;
  margin: 0.75rem auto;
  width: calc(100% - 1.5rem);
  border-radius: ${p => p.theme.ui.dataset.panel.borderRadius};
`

const MarginAfter = styled.div`
  margin: 0.8em 0 1em 0;
`

const LoadingSplash = withCustomProps(styled.div)`
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: ${({ margin = 0 }) => margin};
`

const DraftInfo = withCustomProps(styled.div)`
  background-color: ${p => p.theme.color.primaryLight};
  text-align: center;
  color: ${p => p.theme.color.primaryDark};
  border: 1px solid ${p => opacify(-0.5, p.theme.color.primary)};
  padding: 0.5rem;
  margin-top: 0.5rem;
  margin-bottom: 1rem;
`

export default observer(Dataset)
