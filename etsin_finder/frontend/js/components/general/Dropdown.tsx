import { useState, useRef, useEffect, useCallback } from 'react'
import styled from 'styled-components'
import { faCaretDown, type IconDefinition } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { tint } from 'polished'
import Translate from '@/utils/Translate'

import Button from './Button'
import withCustomProps from '@/utils/withCustomProps'
import { useStores } from '@/stores/stores'
import type { StringTranslationKey } from '@/stores/view/locale'

type DropdownProps = {
  children: React.ReactNode
  with?: object
  buttonComponent?: React.ElementType
  buttonContent: StringTranslationKey | object | null
  buttonProps?: object
  icon?: IconDefinition | null
  align: 'left' | 'center' | 'right'
}

export const Dropdown = ({
  children,
  icon = faCaretDown,
  buttonContent = null,
  with: _with = undefined,
  buttonComponent = CustomButton,
  buttonProps = {},
  align = 'center',
}: DropdownProps) => {
  const [open, setOpen] = useState(false)
  const contentRef = useRef<HTMLUListElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listenersAdded = useRef(false)

  const {
    Locale: { translate },
  } = useStores()

  const updatePosition = useCallback(() => {
    if (!contentRef.current || !containerRef.current) {
      return
    }
    const list = contentRef.current
    const containerRect = containerRef.current.getBoundingClientRect()

    let listHeight = list.offsetHeight
    const listWidth = list.offsetWidth
    if (listHeight === 0) {
      // If the list has display: none, it doesn't have a height.
      // Temporarily make list displayed but hidden so the height can be computed.
      const oldVisibility = list.style.visibility
      const oldDisplay = list.style.display
      list.style.visibility = 'hidden'
      list.style.display = 'block'
      listHeight = list.offsetHeight
      list.style.display = oldDisplay
      list.style.visibility = oldVisibility
    }

    // move dropdown above button if it doesn't fit below
    const pageHeight = document.documentElement.clientHeight
    if (containerRect.bottom + listHeight < pageHeight) {
      list.style.top = `${containerRect.bottom}px`
    } else {
      list.style.top = `${containerRect.top - listHeight}px`
    }

    // position dropdown horizontally, keep inside window
    const margin = 5 // margin from edge of window
    const pageWidth = document.documentElement.clientWidth
    let left
    if (align === 'right') {
      left = containerRect.left
    } else if (align === 'left') {
      left = containerRect.right - listWidth
    } else {
      // center
      left = (containerRect.left + containerRect.right) / 2 - listWidth / 2
    }
    left = Math.max(margin, Math.min(pageWidth - listWidth - margin, left))
    list.style.left = `${left}px`
  }, [align])

  const addListeners = useCallback(() => {
    if (listenersAdded.current) {
      return
    }
    window.addEventListener('scroll', updatePosition)
    window.addEventListener('resize', updatePosition)
    listenersAdded.current = true
  }, [updatePosition])

  const removeListeners = useCallback(() => {
    if (!listenersAdded.current) {
      return
    }
    window.removeEventListener('scroll', updatePosition)
    window.removeEventListener('resize', updatePosition)
    listenersAdded.current = false
  }, [updatePosition])

  useEffect(() => {
    if (open) {
      addListeners()
      contentRef.current!.focus()
      updatePosition()
    } else {
      removeListeners()
    }
  }, [addListeners, open, removeListeners, updatePosition])

  const onBlur = (e: React.FocusEvent) => {
    const currentTarget = e.currentTarget
    setTimeout(() => {
      if (!currentTarget.contains(document.activeElement)) {
        handleClose()
      }
    }, 0)
  }

  const handleOpen = () => {
    setOpen(true)
  }

  const handleClose = () => {
    setOpen(false)
  }

  const onClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (open) {
      handleClose()
    } else {
      handleOpen()
    }
  }

  {
    const ButtonComponent = buttonComponent
    return (
      <DropdownContainer ref={containerRef} onBlur={onBlur} aria-haspopup="true">
        <ButtonWrapper>
          <Translate
            role="button"
            component={ButtonComponent}
            open={open}
            aria-pressed={open}
            with={_with}
            onClick={onClick}
            attributes={{
              'aria-label': typeof buttonContent === 'string' ? buttonContent : undefined,
            }}
            {...buttonProps}
          >
            {buttonContent &&
              (typeof buttonContent === 'string' ? translate(buttonContent, _with) : buttonContent)}
            {icon && <Icon icon={icon} />}
          </Translate>
        </ButtonWrapper>
        <Content role="menu" ref={contentRef} open={open} onClick={handleClose} tabIndex={-1}>
          {children}
        </Content>
      </DropdownContainer>
    )
  }
}

const ButtonWrapper = styled.div`
  display: flex;
  justify-content: center;
`

const DropdownContainer = styled.div`
  position: relative;
`

const CustomButton = styled(Button)`
  position: relative;
  display: flex;
  align-items: center;
`

const Icon = styled(FontAwesomeIcon)`
  margin-left: 0.5rem;
  margin-right: 0.5rem;
`

type ContentProps = {
  open?: boolean
}

const Content = styled.ul<ContentProps>`
  position: fixed;
  overflow: hidden;
  display: ${p => (p.open ? '' : 'none')};
  right: 0;
  top: 100%;
  margin-top: 0em;
  border-radius: 0.3em;
  background-color: white;
  z-index: 2;
  &:after {
    content: '';
    display: table;
    clear: both;
  }
  min-width: 6em;
  width: max-content;
  box-shadow: 0px 1px 3px 0px;
`

Dropdown.defaultProps = {
  icon: faCaretDown,
  buttonContent: null,
  with: undefined,
  buttonComponent: CustomButton,
  buttonProps: {},
  align: 'center',
}

type DropdownItemButtonProps = {
  border?: string
  danger?: boolean
}

type DropdownItemProps = {
  onlyNarrow?: boolean
  children: React.ReactNode
} & DropdownItemButtonProps &
  React.ButtonHTMLAttributes<HTMLButtonElement>

export const DropdownItem = ({ onlyNarrow = false, children, ...props }: DropdownItemProps) => (
  <DropdownItemLi onlyNarrow={onlyNarrow}>
    <DropdownItemButton {...props}>{children}</DropdownItemButton>
  </DropdownItemLi>
)

type DropdownItemLiProps = {
  onlyNarrow?: boolean
}

const DropdownItemLi = withCustomProps(styled.li<DropdownItemLiProps>)`
  ${p =>
    p.onlyNarrow &&
    `
    display: block;
    @media screen and (min-width: ${p.theme.breakpoints.lg}) {
      display: none;
    }
    `}
`

export const DropdownItemButton = withCustomProps(styled.button).attrs<DropdownItemButtonProps>({
  type: 'button',
})`
  width: 100%;
  border: none;
  ${p => (p.border === 'top' || p.border === 'both') && `border-top: 1px solid rgba(0, 0, 0, 0.4);`}
  ${p =>
    (p.border === 'bottom' || p.border === 'both') && `border-top: 1px solid rgba(0, 0, 0, 0.4);`}
  background: none;
  color: ${p => (p.disabled ? p.theme.color.gray : p.theme.color.dark)};
  &:not(:disabled) {
    &:hover,
    &:focus {
      background: ${p => p.theme.color.lightgray};
    }
  }
  padding: 0.5rem 1rem;
  text-align: left;

  ${p =>
    p.danger &&
    `
    color: ${p.disabled ? tint(0.65, '#cc0000') : '#cc0000'};
    &:not(:disabled) {
      &:hover, &:focus {
        background: #ffb2b2;
      }
    }
  `};
`

export default Dropdown
