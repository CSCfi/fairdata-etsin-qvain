import { observer } from 'mobx-react'
import styled from 'styled-components'
import Translate from '@/utils/Translate'

import { FieldGroup, Title } from '@/components/qvain/general/V2'
import { Checkbox } from '@/components/qvain/general/modal/form'
import { useStores } from '@/utils/stores'

function DoiSelection() {
  const {
    Qvain: {
      dataCatalogConfig,
      original,
      generatePidOnPublish,
      setGeneratePidOnPublish,
      setPidPriority,
      persistentIdentifier,
      readonly,
    },
  } = useStores()

  if (!dataCatalogConfig) {
    return null
  }

  // Show DOI checkbox when dataset has no PID and either
  // - catalog allows both URN and DOI
  // - draft has been saved with PID type no longer allowed by the catalog
  const pidTypes = new Set(
    dataCatalogConfig.allowed_pid_types.filter(t => t === 'URN' || t == 'DOI')
  )
  if (original?.generate_pid_on_publish) {
    pidTypes.add(original.generate_pid_on_publish)
  }

  const canSelectDoi = !persistentIdentifier && pidTypes.size >= 2 && pidTypes.has('DOI')

  const handleDoiCheckboxChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const checked = event.currentTarget.checked

    if (checked) {
      setGeneratePidOnPublish('DOI')
      setPidPriority(['DOI', 'URN'])
    } else {
      setGeneratePidOnPublish('URN')
      setPidPriority(['URN', 'DOI'])
    }
  }

  if (!canSelectDoi) {
    return null
  }

  return (
    <FieldGroup>
      <Title htmlFor="doiSelector">
        <Translate content="qvain.files.dataCatalog.doi" />
      </Title>
      <CheckBoxRow>
        <DoiCheckbox
          id="doiSelector"
          onChange={handleDoiCheckboxChange}
          disabled={readonly}
          checked={generatePidOnPublish === 'DOI'}
        />
        <DoiLabel htmlFor="doiSelector">
          <Translate content="qvain.files.dataCatalog.doiSelection" />
        </DoiLabel>
      </CheckBoxRow>
    </FieldGroup>
  )
}

export const DoiCheckbox = styled(Checkbox)`
  flex-shrink: 0;
`

const CheckBoxRow = styled.div`
  display: flex;
  align-items: center;
`

const DoiLabel = styled.label`
  margin-right: auto;
  padding-left: 4px;
  display: inline-block;
`

export default observer(DoiSelection)
