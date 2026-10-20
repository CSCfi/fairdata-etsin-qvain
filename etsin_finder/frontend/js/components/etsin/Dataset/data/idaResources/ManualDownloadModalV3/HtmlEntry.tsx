import PropTypes from 'prop-types'
import { observer } from 'mobx-react'
import styled from 'styled-components'
import parse, { domToReact, Element, type DOMNode } from 'html-react-parser'
import { CopySpan } from './Copy'
import { useStores } from '@/stores/stores'
import type { TranslationKey } from '@/stores/view/locale'

const Display = styled.span`
  border-radius: 4px;
  border: none;
  flex-grow: 1;
  word-break: break-word;

  ol {
    list-style: disc;
    list-style-position: inside;
  }

  tt {
    font-family: monospace;

    word-break: break-all;
    display: inline-block;
    align-self: center;
  }

  b {
    font-weight: bold;
  }

  li {
    margin-left: 1.5rem;
    list-style-position: outside;
  }
`

const Row = styled.div`
  display: flex;
  flex-wrap: no-wrap;
  gap: 0.5rem;
  position: relative;
`

const getNodeText = (node: any) => {
  let text = node.data || ''
  for (const child of node.children || []) {
    text += getNodeText(child)
  }
  return text
}

// Whitelist for tags
const allowedTags = new Set(['div', 'span', 'p', 'pre', 'code', 'br', 'b', 'em', 'ul', 'ol', 'li'])

const replace = (node: DOMNode) => {
  if (!(node instanceof Element)) {
    return
  }

  let showCopy = true
  if (node.attribs) {
    const classes = (node.attribs.class || '').split(' ')
    if (classes.includes('nocopy')) {
      showCopy = false
    }
    node.attribs = {}
  }

  if (!allowedTags.has(node.name)) {
    node.name = 'div'
  }

  if (node.name == 'code') {
    const text = getNodeText(node)
    const children = domToReact(node.children as DOMNode[])
    return (
      <CopySpan text={text} showCopy={showCopy}>
        {children}
      </CopySpan>
    )
  }
}

const Entry = ({ title, text }: { title: TranslationKey; text: string }) => {
  const {
    Locale: { translate },
  } = useStores()
  const parsed = parse(text, { replace })

  return (
    <>
      <Title>{translate(title)}</Title>
      <Row>
        <Display>{parsed}</Display>
      </Row>
    </>
  )
}

Entry.propTypes = {
  title: PropTypes.string.isRequired,
  text: PropTypes.string,
}

Entry.defaultProps = {
  text: '',
}

const Title = styled.h2`
  line-height: 1.5;
  margin-bottom: 0;
  margin-top: 0.5rem;
  font-size: 120%;
`

export default observer(Entry)
