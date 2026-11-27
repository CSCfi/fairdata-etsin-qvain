import styled from 'styled-components'

import MaybeExternalLink from '@/components/general/navigation/maybeExternalLink'
import LumiAifLogoImage from '@/assets/images/LAIF_horizontal_logo_dark.png'

const LumiAifLogoLink = styled(MaybeExternalLink).attrs({
  noPadding: true,
  noMargin: true,
})`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: 0;
  box-shadow: none;
  border-radius: 0;
  transition: none;
  &:hover,
  &:focus,
  &:active {
    background: transparent;
    border: 0;
    box-shadow: none;
  }

  height: 100%;
  width: 100%;
  max-height: 42px;
`

const LumiAifLogo = styled.img`
  max-height: 2.8rem;
  object-fit: scale-down;
  max-height: 100%;
  min-width: 160px;
`

const LumiAifServiceText = styled.span`
  font-size: 0.95rem;
  font-weight: 600;
  color: #231f20;
  white-space: nowrap;
  transform: translateY(3px);
  width: max-content;
  @media (max-width: ${props => props.theme.breakpoints.sm}) {
    display: none;
  }
`

/** LUMI-AIF co-branding next to the Fairdata Etsin logo in the header. */
const LumiAifHeaderBrand = () => (
  <LumiAifLogoLink to="/">
    <LumiAifLogo src={LumiAifLogoImage} alt="LUMI AIF logo" />
    <LumiAifServiceText>Dataset-as-a-Service</LumiAifServiceText>
  </LumiAifLogoLink>
)

export default LumiAifHeaderBrand
