import { useEffect } from 'react'
import styled from 'styled-components'
import { observer } from 'mobx-react'

import Translate from '@/utils/Translate'
import { useStores } from '@/stores/stores'
import { DATA_CATALOG_IDENTIFIER } from '@/utils/constants'
import { FieldGroup } from '@/components/qvain/general/V2'
import { HelpField } from '@/components/qvain/general/modal/form'
import IdaSvg from '@/assets/images/data-ida.svg'
import AttSvg from '@/assets/images/data-remote.svg'
import PasSvg from '@/assets/images/data-pas.svg'
import DaasSvg from '@/assets/images/Daas-icon.svg'
import CatalogButton from './CatalogButton'
import DataCatalogError from './DataCatalogError'

const DataCatalog = observer(() => {
  const {
    Qvain: { isPas },
  } = useStores()

  return isPas ? <PasDataCatalog /> : <BasicDataCatalog />
})

const PasDataCatalog = observer(() => {
  const {
    Qvain: { isPreserved },
  } = useStores()

  return (
    <FieldGroup>
      <ButtonContainer>
        {isPreserved ? (
          <CatalogButton image={PasSvg} onClick={() => undefined}>
            <Translate
              component={'div'}
              attributes={{ title: 'qvain.sections.dataOrigin.buttons.pas.done.title' }}
            >
              <Translate content="qvain.sections.dataOrigin.buttons.pas.done.description" />
            </Translate>
          </CatalogButton>
        ) : (
          <CatalogButton image={PasSvg} onClick={() => undefined} disabled>
            <Translate
              component={'div'}
              attributes={{ title: 'qvain.sections.dataOrigin.buttons.pas.inProcess.title' }}
            >
              <Translate content="qvain.sections.dataOrigin.buttons.pas.inProcess.description" />
            </Translate>
          </CatalogButton>
        )}
      </ButtonContainer>
    </FieldGroup>
  )
})

const BasicDataCatalog = observer(() => {
  const {
    Auth: { hasRightsToDaas },
    Qvain: {
      setDataCatalog,
      isDataCatalogDecided,
      dataCatalog,
      editorInitialized,
      ensureBasicDataCatalogs,
      basicDataCatalogsError,
    },
    Locale: { translate },
  } = useStores()

  useEffect(() => {
    if (editorInitialized && !isDataCatalogDecided) {
      ensureBasicDataCatalogs()
    }
  }, [editorInitialized, isDataCatalogDecided, ensureBasicDataCatalogs])

  const idaOnClick = () =>
    !isDataCatalogDecided && dataCatalog === DATA_CATALOG_IDENTIFIER.IDA
      ? setDataCatalog(undefined)
      : setDataCatalog(DATA_CATALOG_IDENTIFIER.IDA)

  const attOnClick = () =>
    !isDataCatalogDecided && dataCatalog === DATA_CATALOG_IDENTIFIER.ATT
      ? setDataCatalog(undefined)
      : setDataCatalog(DATA_CATALOG_IDENTIFIER.ATT)

  const daasOnClick = () =>
    !isDataCatalogDecided && dataCatalog === DATA_CATALOG_IDENTIFIER.DAAS
      ? setDataCatalog(undefined)
      : setDataCatalog(DATA_CATALOG_IDENTIFIER.DAAS)

  if (basicDataCatalogsError) {
    return <DataCatalogError />
  }

  return (
    <FieldGroup>
      <ButtonContainer>
        <CatalogButton
          onClick={idaOnClick}
          image={IdaSvg}
          title={translate('qvain.sections.dataOrigin.buttons.ida.title')}
          selected={dataCatalog === DATA_CATALOG_IDENTIFIER.IDA}
          disabled={isDataCatalogDecided && dataCatalog !== DATA_CATALOG_IDENTIFIER.IDA}
          cy="data-source-ida"
        >
          <Translate content="qvain.sections.dataOrigin.buttons.ida.description" />
        </CatalogButton>
        <CatalogButton
          onClick={attOnClick}
          image={AttSvg}
          title={translate('qvain.sections.dataOrigin.buttons.att.title')}
          selected={dataCatalog === DATA_CATALOG_IDENTIFIER.ATT}
          disabled={isDataCatalogDecided && dataCatalog !== DATA_CATALOG_IDENTIFIER.ATT}
          cy="data-source-att"
        >
          <Translate content="qvain.sections.dataOrigin.buttons.att.description" />
        </CatalogButton>

        {hasRightsToDaas && (
          <CatalogButton
            onClick={daasOnClick}
            image={DaasSvg}
            title={translate('qvain.sections.dataOrigin.buttons.daas.title')}
            selected={dataCatalog === DATA_CATALOG_IDENTIFIER.DAAS}
            disabled={isDataCatalogDecided && dataCatalog !== DATA_CATALOG_IDENTIFIER.DAAS}
            cy="data-source-daas"
          >
            <Translate content="qvain.sections.dataOrigin.buttons.daas.description" />
          </CatalogButton>
        )}
      </ButtonContainer>
      <HelpField>
        <Translate content="qvain.sections.dataOrigin.infoText" />
      </HelpField>
    </FieldGroup>
  )
})

const ButtonContainer = styled.div`
  gap: 1.5rem;
  margin-bottom: 0rem;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12em, 1fr));
`

export default DataCatalog
