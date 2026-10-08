import { DATA_CATALOG_IDENTIFIER } from '../../../js/utils/constants'
import EnvClass from '../../../js/stores/domain/env'
import LocaleClass from '../../../js/stores/view/locale'
import QvainClass from '../../../js/stores/view/qvain'
import AuthClass from '@/stores/domain/auth'
import type Qvain from '../../../js/stores/view/qvain'
import OrgReferences from '@/stores/view/qvain/qvain.orgReferences.v3'
import {
  data_catalog_ida,
  data_catalog_att,
  data_catalog_daas,
} from '@testdata/metaxv3/refs/data_catalogs.data'

describe('data catalog', () => {
  let Qvain: Qvain

  beforeEach(() => {
    const Env = new EnvClass()
    const Auth = new AuthClass(Env)
    const Locale = new LocaleClass(Env)
    Qvain = new QvainClass(Env, Auth, Locale, new OrgReferences(Env))
    Qvain.pidPriority = ['DOI', 'URN']

    for (const catalog of [data_catalog_ida, data_catalog_att, data_catalog_daas]) {
      Qvain.dataCatalogConfigs[catalog.id] = { ...catalog }
    }
  })

  test('Clearing catalog should clear PID selection', () => {
    Qvain.generatePidOnPublish = 'DOI'
    Qvain.setDataCatalog(undefined)
    expect(Qvain.generatePidOnPublish).toBe(undefined)
  })

  test('DaaS catalog should always use URN', () => {
    Qvain.setDataCatalog(DATA_CATALOG_IDENTIFIER.DAAS)
    expect(Qvain.generatePidOnPublish).toBe('URN')
  })

  test('ATT catalog should always use URN', () => {
    Qvain.setDataCatalog(DATA_CATALOG_IDENTIFIER.ATT)
    expect(Qvain.generatePidOnPublish).toBe('URN')
  })

  test('IDA catalog should default to DOI', () => {
    Qvain.setDataCatalog(DATA_CATALOG_IDENTIFIER.IDA)
    expect(Qvain.generatePidOnPublish).toBe('DOI')
  })

  test('IDA catalog should use URN by default if it is prioritized', () => {
    Qvain.pidPriority = ['URN', 'DOI']
    Qvain.setDataCatalog(DATA_CATALOG_IDENTIFIER.IDA)
    expect(Qvain.generatePidOnPublish).toBe('URN')
  })
})
