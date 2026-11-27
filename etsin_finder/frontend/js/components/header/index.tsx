import React from 'react'
import styled from 'styled-components'
import { observer } from 'mobx-react'
import Translate from '@/utils/Translate'
import { LumiAifHeaderBrand } from '@/etsinPortals'

import { FAIRDATA_WEBSITE_URL } from '../../utils/constants'
import MaybeExternalLink from '../general/navigation/maybeExternalLink'

import LoginButton from '../general/navigation/LoginButton'
import EtsinLogo from './etsinLogo'
import Settings from '../general/navigation/settings'
import Navi from '../general/navigation/index'
import MobileNavi from '../general/navigation/MobileNavi'
import Header, { NaviContainer, Right } from '../general/header'
import { MobileOnly, DesktopOnly } from '../general/header/mediaHelpers'
import { useStores } from '@/stores/stores'
import { getEtsinNavRoutesForPortal } from '@/etsinPortals/navRoutes'

const QvainLink = styled(MaybeExternalLink)`
  white-space: nowrap;
`

const BrandLogos = styled.div`
  display: flex;
  align-items: center;
  @media (max-width: ${props => props.theme.breakpoints.md}) {
    display: grid;
    grid-template-rows: repeat(auto-fit, minmax(0, 1fr));
  }
  height: 100%;
`

const EtsinLogoContainer = styled.div<{ $lower: boolean }>`
  height: 100%;
  ${p => (p.$lower ? 'margin-left: 7px;' : '')}
`

const EtsinHeader = () => {
  const {
    Env,
    Matomo,
    Locale: { translate, lang, currentLang },
  } = useStores()
  const routes = getEtsinNavRoutesForPortal(Env.etsinPortal)
  const helpUrl =
    lang === 'fi'
      ? FAIRDATA_WEBSITE_URL[routes[0].help].FI
      : FAIRDATA_WEBSITE_URL[routes[0].help].EN

  const mobileSettingsExtra: React.ReactElement = (
    <QvainLink to={Env.getQvainUrl('')}>
      <Translate content="nav.addDataset" />
    </QvainLink>
  )

  const registerMatomo = () => {
    Matomo.recordEvent('CREATE_EDIT')
  }

  return (
    <Header>
      <BrandLogos>
        <EtsinLogoContainer $lower={Env.isLumiAifEtsinPortal}>
          <EtsinLogo />
        </EtsinLogoContainer>
        {Env.isLumiAifEtsinPortal ? <LumiAifHeaderBrand /> : null}
      </BrandLogos>
      <NaviContainer aria-label="primary">
        <Navi routes={routes} />
      </NaviContainer>
      <Right>
        <Settings helpUrl={helpUrl}>
          <MaybeExternalLink to={Env.getQvainUrl('')} onClick={registerMatomo}>
            <Translate content="nav.addDataset" />
          </MaybeExternalLink>
        </Settings>
        <DesktopOnly>
          <LoginButton loginThroughService="etsin" />
        </DesktopOnly>
      </Right>
      <MobileOnly>
        <MobileNavi helpUrl={helpUrl} naviRoutes={routes} loginThroughService="etsin">
          {mobileSettingsExtra}
        </MobileNavi>
      </MobileOnly>
      <span className="sr-only" aria-live="assertive">
        {/* For screen readers only. If the language is changed in the Store, Announce the new language. */}
        {translate('general.state.changedLang', {
          lang:
            currentLang === 'fi'
              ? translate('qvain.general.lang.fi')
              : translate('qvain.general.lang.en'),
        })}
      </span>
    </Header>
  )
}

export default observer(EtsinHeader)
