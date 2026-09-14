import { useRef } from 'react'
import PropTypes from 'prop-types'
import styled from 'styled-components'

import { isAlreadyTranslated } from '../errors/validationError'
import { useFloating, flip, shift, arrow } from '@floating-ui/react-dom'
import { useStores } from '@/stores/stores'
import type { TranslationKey } from '@/stores/view/locale'

type TooltipHoverOnSaveProps = {
  isOpen: boolean
  errors: any[]
  children: React.ReactNode
  description: TranslationKey
}

const TooltipHoverOnSave = ({ isOpen, children, errors, description }: TooltipHoverOnSaveProps) => {
  const {
    Locale: { translate },
  } = useStores()

  const arrowRef = useRef(null)

  const { refs, floatingStyles, middlewareData, placement } = useFloating({
    placement: 'bottom',
    middleware: [shift(), flip(), arrow({ element: arrowRef, padding: 5 })],
  })

  const childSpan = (
    <span style={{ display: 'inline-block' }} ref={refs.setReference}>
      {children}
    </span>
  )

  if (!isOpen || errors.length === 0) {
    return childSpan
  }

  const TranslatedErrors = errors.map((error: any) =>
    isAlreadyTranslated(error) ? (
      <TooltipText key={error}>{error}</TooltipText>
    ) : (
      <TooltipText key={error}>{translate(error)}</TooltipText>
    )
  )

  const staticSide =
    {
      top: 'bottom',
      right: 'left',
      bottom: 'top',
      left: 'right',
    }[placement as string] || 'bottom'

  return (
    <>
      {childSpan}
      <Floating ref={refs.setFloating} style={floatingStyles} role="tooltip">
        <TooltipText>{translate(description)}</TooltipText>
        {TranslatedErrors}
        <Arrow
          ref={arrowRef}
          style={{
            left: middlewareData.arrow?.x,
            top: middlewareData.arrow?.y,
            [staticSide]: '-7px',
          }}
        />
      </Floating>
    </>
  )
}

TooltipHoverOnSave.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  errors: PropTypes.array.isRequired,
  children: PropTypes.element.isRequired,
  description: PropTypes.string.isRequired,
}

export default TooltipHoverOnSave

const Floating = styled.div`
  background: #6e6e6e;
  color: white;
  position: absolute;
  box-sizing: border-box;
  text-align: center;
  z-index: 1;
  border-radius: 5px;
  padding: 0.5rem 1rem;
`

const Arrow = styled.div`
  background: #6e6e6e;
  position: absolute;
  width: 14px;
  height: 14px;
  z-index: -1;
  pointer-events: none;
  transform: rotate(45deg);
`

const TooltipText = styled.div`
  display: block;
  white-space: pre-line;
  max-width: 600px;
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: initial;
  line-height: initial;
  font-weight: initial;
  @media (max-width: ${p => p.theme.breakpoints.sm}) {
    max-width: 200px;
  }
`
