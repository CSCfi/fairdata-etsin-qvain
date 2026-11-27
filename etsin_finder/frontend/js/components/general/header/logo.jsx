{
  /**
   * This file is part of the Etsin service
   *
   * Copyright 2017-2018 Ministry of Education and Culture, Finland
   *
   *
   * @author    CSC - IT Center for Science Ltd., Espoo Finland <servicedesk@csc.fi>
   * @license   MIT
   */
}

import styled from 'styled-components'
import { NavLink } from 'react-router'
import PropTypes from 'prop-types'

const Logo = ({ image, alt }) => (
  <LogoCont to="/">
    <Img alt={alt} src={image} />
  </LogoCont>
)

Logo.propTypes = {
  image: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
}

export default Logo

const LogoCont = styled(NavLink)`
  display: flex;
  width: 12em;
  height: 100%;
`

const Img = styled.img`
  max-height: 100%;
  max-width: 100%;
  object-fit: scale-down;
`
