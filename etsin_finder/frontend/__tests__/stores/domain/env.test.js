import { RouterStore } from '@/utils/RouterStore'
import axios from 'axios'

import EnvClass from '@/stores/domain/env'
import { getCookieValue } from '@/utils/cookies'

const defaultCookieValue = 'etsin'
const qvainCookieValue = 'qvain'

vi.mock('@/stores/domain/env.flags', () => {
  function flagmock() {
    return {
      flagEnabled: vi.fn(),
      setFlags: vi.fn(),
      validateFlags: vi.fn(),
    }
  }
  return { default: flagmock }
})

vi.mock('@/utils/cookies', () => {
  return {
    getCookieValue: vi.fn(),
  }
})

vi.mock('axios')

describe('Env', () => {
  let Env
  beforeEach(() => {
    getCookieValue.mockReturnValue(defaultCookieValue)
    Env = new EnvClass()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  test('should set etsinHost to empty string', () => {
    Env.etsinHost.should.be.string('')
  })

  test('should set qvainHost to empty string', () => {
    Env.qvainHost.should.be.string('')
  })

  test('should set appconfigLoaded to false', () => {
    Env.appConfigLoaded.should.be.false
  })

  test('should set ssoCookieDomain to empty string', () => {
    Env.ssoCookieDomain.should.be.string('')
  })

  test('should set ssoPrefix to empty string', () => {
    Env.ssoPrefix.should.be.string('')
  })

  test('should set app by calling getCookieValue', () => {
    Env.app.should.be.string(defaultCookieValue)
  })

  test('when accessing computed propery isEtsin, should be true ', () => {
    Env.isEtsin.should.be.true
  })

  test('when accessing computed property etsinSearchPath with default app, should be /datasets', () => {
    Env.etsinSearchPath.should.eql('/datasets')
  })

  test('when accessing computed property isLumiAifEtsinPortal with default app, should be false', () => {
    Env.isLumiAifEtsinPortal.should.be.false
  })

  test('when default app, isBrandedEtsinPortal is false and etsinPortal is default', () => {
    Env.isBrandedEtsinPortal.should.be.false
    Env.etsinPortal.id.should.eql('default')
  })

  test('should set history to new instance of RouterStore', () => {
    expect(Env.history instanceof RouterStore).toBe(true)
  })

  describe('when calling setSSOPrefix', () => {
    const testValue = 'SSOPrefix'

    beforeEach(() => {
      Env.setSSOPrefix(testValue)
    })

    test('should set ssoPrefix with testValue', () => {
      Env.ssoPrefix.should.be.string(testValue)
    })
  })

  describe('when calling setSSoCookieDomain', () => {
    const testValue = 'ssoCookieDomain'

    beforeEach(() => {
      Env.setSSOCookieDomain(testValue)
    })

    test('should set ssoCookieDomain with testValue', () => {
      Env.ssoCookieDomain.should.be.string(testValue)
    })
  })

  describe('when calling setAppConfigLoaded', () => {
    const testValue = true

    beforeEach(() => {
      Env.setAppConfigLoaded(testValue)
    })

    test('should set appConfigLoaded with testValue', () => {
      Env.appConfigLoaded.should.be.true
    })
  })

  describe('when calling setEtsinHost', () => {
    const testValue = 'etsinHost'

    beforeEach(() => {
      Env.setEtsinHost(testValue)
    })

    test('should set etsinHost with testValue', () => {
      Env.etsinHost.should.be.string(testValue)
    })
  })

  describe('when calling setQvainHost', () => {
    const testValue = 'qvainHost'

    beforeEach(() => {
      Env.setQvainHost(testValue)
    })

    test('should set qvainHost with testValue', () => {
      Env.qvainHost.should.be.string(testValue)
    })
  })

  describe("given app is set to 'qvain'", () => {
    beforeEach(() => {
      getCookieValue.mockReturnValue(qvainCookieValue)
      Env = new EnvClass()
    })

    test('when accessing computed property isQvain, should be true', () => {
      Env.isQvain.should.be.true
    })
  })

  describe("given app is set to 'lumi-aif.etsin'", () => {
    beforeEach(() => {
      getCookieValue.mockReturnValue('lumi-aif.etsin')
      Env = new EnvClass()
    })

    test('when accessing computed property isLumiAifEtsinPortal, should be true', () => {
      Env.isLumiAifEtsinPortal.should.be.true
    })

    test('when accessing computed property isBrandedEtsinPortal, should be true', () => {
      Env.isBrandedEtsinPortal.should.be.true
    })

    test('when accessing computed property etsinPortal, should be lumi-aif', () => {
      Env.etsinPortal.id.should.eql('lumi-aif')
    })

    test('when accessing computed property etsinSearchPath, should be /', () => {
      Env.etsinSearchPath.should.eql('/')
    })
  })

  describe('given different etsinHost and qvainHost', () => {
    const etsinHost = 'etsinHost'
    const qvainHost = 'qvainHost'
    const path = '/path'

    beforeEach(() => {
      Env.setEtsinHost(etsinHost)
      Env.setQvainHost(qvainHost)
    })

    test('when accessing computed property of separateQvain, should be true', () => {
      Env.separateQvain.should.be.true
    })

    describe("given app set to 'etsin'", () => {
      beforeEach(() => {
        getCookieValue.mockReturnValue(defaultCookieValue)
        Env = new EnvClass()
        Env.setEtsinHost(etsinHost)
        Env.setQvainHost(qvainHost)
      })

      describe('when calling getEtsinHost', () => {
        let result

        beforeEach(() => {
          result = Env.getEtsinUrl(path)
        })
        test('should return path', () => {
          const expectedResult = '/path'
          result.should.be.string(expectedResult)
        })
      })

      describe('when calling getQvainPath', () => {
        let result

        beforeEach(() => {
          result = Env.getQvainUrl(path)
        })

        test('should return parsed url', () => {
          const expectedResult = 'https://qvainHost/path'
          result.should.be.string(expectedResult)
        })
      })
    })

    describe("given app set to 'qvain'", () => {
      beforeEach(() => {
        getCookieValue.mockReturnValue(qvainCookieValue)
        Env = new EnvClass()
        Env.setEtsinHost(etsinHost)
        Env.setQvainHost(qvainHost)
      })

      describe('when calling getEtsinHost', () => {
        let result

        beforeEach(() => {
          result = Env.getEtsinUrl(path)
        })
        test('should return parsed url', () => {
          const expectedResult = 'https://etsinHost/path'
          result.should.be.string(expectedResult)
        })
      })

      describe('when calling getQvainPath', () => {
        let result

        beforeEach(() => {
          result = Env.getQvainUrl(path)
        })

        test('should return path', () => {
          const expectedResult = '/path'
          result.should.be.string(expectedResult)
        })
      })
    })
    describe("given app set to 'lumi-aif.etsin', when calling getEtsinUrl with the portal search path", () => {
      test('it should return relative path', () => {
        // Sets the Env.app observable to 'lumi-aif.etsin':
        getCookieValue.mockReturnValue('lumi-aif.etsin')
        Env = new EnvClass()
        Env.setEtsinHost('etsin.fd-dev.csc.fi')
        Env.setQvainHost('qvain.fd-dev.csc.fi')

        const lumiAifSearchPathName = '/'
        expect(Env.getEtsinUrl(lumiAifSearchPathName)).toBe('/')
      })
    })
  })

  describe('when calling fetchAppConfig', () => {
    const etsinHost = 'etsinHost'
    const qvainHost = 'qvainHost'
    const flags = 'flags'

    beforeEach(async () => {
      const appConfigResponse = {
        data: {
          SERVER_ETSIN_DOMAIN_NAME: etsinHost,
          SERVER_QVAIN_DOMAIN_NAME: qvainHost,
          FLAGS: flags,
        },
      }

      Env.Flags.setFlags.mockReturnValue(undefined)
      axios.get.mockReturnValue(appConfigResponse)

      await Env.fetchAppConfig()
    })

    test('should set etsinHost', () => {
      Env.etsinHost.should.be.string(etsinHost)
    })
  })

  describe('when metaxV3 host is defined', () => {
    const testHost = 'metaxHost'
    const testPort = 443
    const expectedUrl = 'https://metaxHost:443/v3/datasets/dataset_id'

    beforeEach(() => {
      Env.setMetaxV3Host(testHost, testPort)
    })

    test('should return metaxV3 url for dataset', () => {
      Env.metaxUrls.dataset('dataset_id').should.be.string(expectedUrl)
    })
  })
})
