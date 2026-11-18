import { observer } from 'mobx-react'
import Select from 'react-select'
import styled from 'styled-components'

import type { SingleValue } from 'react-select'

import { useStores } from '@/stores/stores'

import type { MetadataFormatOption } from '@/stores/view/etsin/etsin.dataset'
import EtsinTooltip from '../EtsinTooltip'
import formatChangerStyles from './formatChangerStyles'

const FormatChanger = () => {
  const {
    Locale: { translate },
    Etsin: {
      EtsinDataset: { metadataFormats },
    },
  } = useStores()

  const tooltip = metadataFormats.some(format => format.value === 'fairdata_datacite')
    ? {
        infoText: 'dataset.datasetAsFile.infoText',
        infoAriaLabel: 'dataset.datasetAsFile.infoLabel',
      }
    : null

  const selectLabel = { label: 'dataset.datasetAsFile.open' } as MetadataFormatOption

  const chooseFormat = (format: SingleValue<MetadataFormatOption>) => {
    if (!format) {
      return null
    }
    if (metadataFormats.some(field => field.value === format.value)) {
      window.open(format.url, '_blank')!.focus()
    } else {
      console.warn(`Invalid value selected for dataset format: ${format.value}`)
    }
  }

  return (
    <Container>
      <Select
        id="metadataFormat"
        classNamePrefix="format"
        styles={formatChangerStyles()}
        value={selectLabel}
        placeholder={translate('dataset.datasetAsFile.open')}
        onChange={chooseFormat}
        options={metadataFormats}
        getOptionLabel={option => translate(option.label)}
        isClearable={false}
        isSearchable={false}
      />
      {tooltip ? <EtsinTooltip tooltip={tooltip} inverted withMargin /> : null}
    </Container>
  )
}

const Container = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: 0.3em;
  > * {
    flex-basis: 50%;
  }
`

export default observer(FormatChanger)
