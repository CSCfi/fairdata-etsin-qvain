import axios from 'axios'
import Packages from '@/stores/view/packages'
import { DOWNLOAD_API_REQUEST_STATUS } from '@/utils/constants'
import MockAdapter from 'axios-mock-adapter'

import { createChallenge, verifySolution } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2'

import type Env from '@/stores/domain/env'
import { authorizePackage } from '@/components/etsin/Dataset/data/idaResources/download'

const mockAdapter = new MockAdapter(axios)

vi.useFakeTimers()

let checkStatus = false
let enableChallenges = false

describe('Packages', () => {
  let packages: Packages
  const mockEnv = {
    Flags: {
      flagEnabled: (path: string) => {
        if (path == 'DOWNLOAD_API_V2.STATUS_CHECK') {
          return checkStatus
        }
        if (path == 'DOWNLOAD_CHALLENGES') {
          return enableChallenges
        }
        return false
      },
    },
    packageSizeLimit: 1024,
    metaxUrls: {
      downloadChallengeCreate: () => 'https://metax/v3/download/challenges/create',
    },
  }

  beforeEach(() => {
    checkStatus = false
    packages = new Packages(mockEnv as Env)
  })

  afterEach(() => {
    vi.resetAllMocks()
    mockAdapter.reset()
  })

  test('initialPollInterval should be 1e3', () => {
    expect(packages.initialPollInterval).toBe(1e3)
  })

  test('pollInterval should be set to same as intialPollInterval', () => {
    expect(packages.pollInterval).toBe(packages.initialPollInterval)
  })

  test('pollMultiplier should be 1.2', () => {
    expect(packages.pollMultiplier).toBe(1.2)
  })

  test('loadingDataset should be set to false', () => {
    expect(packages.loadingDataset).toBe(false)
  })

  test('error should be set to null', () => {
    expect(packages.error).toBe(null)
  })

  test('datasetIdentifier should be null', () => {
    expect(packages.datasetIdentifier).toBe(null)
  })

  test('packages should be set to empty object', () => {
    packages.packages.should.eql({})
  })

  describe('when calling clearPackages', () => {
    beforeEach(() => {
      packages.packages = { test: 'test' }
      packages.error = 'error'
      packages.clearPackages()
    })

    test('packages should be set to empty object', () => {
      packages.packages.should.eql({})
    })

    test('error should be set to null', () => {
      expect(packages.error).toBe(null)
    })
  })

  describe('when calling reset', () => {
    beforeEach(() => {
      packages.datasetIdentifier = 'identifier'
      packages.initialPollInterval = 2
      packages.pollInterval = 10
      packages.pollTimeout = 2
      packages.pollMultiplier = 3
      packages.reset()
    })

    test('should set datasetIdentifier to null', () => {
      expect(packages.datasetIdentifier).toBe(null)
    })

    test('should set packages to empty object', () => {
      packages.packages.should.eql({})
    })

    test('should set error to null', () => {
      expect(packages.error).toBe(null)
    })

    test('should set pollInterval to 1', () => {
      expect(packages.pollInterval).toBe(1e3)
    })

    test('should set initialPollInterval to 1', () => {
      expect(packages.pollInterval).toBe(1e3)
    })

    test('should set pollMultiplier to 1.2', () => {
      expect(packages.pollMultiplier).toBe(1.2)
    })

    test('should set pollTimeout to null', () => {
      expect(packages.pollTimeout).toBe(null)
    })
  })

  describe('when calling setPollInterval', () => {
    const interval = 3
    beforeEach(() => {
      packages.setPollInterval(interval, 1.25)
    })

    test('should set pollInterval', () => {
      expect(packages.pollInterval).toBe(interval)
    })

    test('should set initialPollInterval', () => {
      expect(packages.initialPollInterval).toBe(interval)
    })

    test('should set pollMultiplier', () => {
      expect(packages.pollMultiplier).toBe(1.25)
    })
  })

  describe('when calling get', () => {
    let result: any
    const key = 'test'
    const value = 'test'
    beforeEach(() => {
      packages.packages = { [key]: value }
      result = packages.get(key)
    })

    test('should return correct value according to given key', () => {
      expect(result).toBe(value)
    })
  })

  describe('when calling clearPollTimeout', () => {
    const pollTimeout = 12345
    const clearTimeout = vi.spyOn(global, 'clearTimeout')

    beforeEach(() => {
      packages.pollTimeout = pollTimeout
      packages.clearPollTimeout()
    })

    afterEach(() => {
      clearTimeout.mockClear()
    })

    test('should call clearTimeout', () => {
      expect(clearTimeout).toHaveBeenCalledWith(pollTimeout)
    })

    test('should set pollTimeout to null', () => {
      expect(packages.pollTimeout).toBe(null)
    })
  })

  describe('when calling setPollTimeout', () => {
    const timeoutFunction = () => {}
    const pollInterval = 1
    const setTimeout = vi.spyOn(global, 'setTimeout')
    const pollTimeout = 12345

    beforeEach(() => {
      packages.pollTimeout = pollTimeout
      packages.clearPollTimeout()
    })

    afterEach(() => {
      setTimeout.mockClear()
    })

    beforeEach(() => {
      packages.pollInterval = pollInterval
      packages.setPollTimeout(timeoutFunction)
    })

    test('should call setTimeout with timeoutFunction and pollInterval', () => {
      expect(setTimeout).toHaveBeenCalledWith(timeoutFunction, pollInterval)
    })
  })

  describe('given package with scope, when calling updatePackage', () => {
    const path = 'test'
    const pack = { scope: [1], status: true }
    const expectedPackages = { test: pack }
    beforeEach(() => {
      packages.updatePackage(path, pack)
    })

    test('should add package into packages', () => {
      packages.packages.should.eql(expectedPackages)
    })
  })

  describe('given package with scope of two elements, when calling updatePackage', () => {
    const path = 'test'
    const pack = { scope: [1, 2], test: 'something' }
    const expectedPackages = {}

    beforeEach(() => {
      packages.updatePackage(path, pack)
    })

    test('should not add packages', () => {
      packages.packages.should.eql(expectedPackages)
    })
  })

  describe('given populated array as parameter, when calling updatePartials', () => {
    const partial = [{ scope: ['test'], status: 'status', foo: 'bar' }]
    const expectedPackages = { test: partial[0] }
    beforeEach(() => {
      packages.updatePartials(partial)
    })

    test('should add package into packages', () => {
      packages.packages.should.eql(expectedPackages)
    })
  })

  describe('given undefined as parameter, when calling updatePartials', () => {
    const partial = undefined
    const expectedPackages = {}
    beforeEach(() => {
      packages.updatePartials(partial)
    })

    test('should add package into packages', () => {
      packages.packages.should.eql(expectedPackages)
    })
  })

  // testing updatePartials and updatePackage is done separately
  describe('when calling createPackage', () => {
    const params = { test: 'test' }

    beforeEach(async () => {
      mockAdapter.onPost('/api/v3/download/requests').reply(200, {})
      await packages.createPackage(params)
    })

    test('should call axios.post with correct url and params', () => {
      expect(mockAdapter.history.post[0].data).toBe(JSON.stringify(params))
    })
  })

  describe("given path '/', when calling createPackageFromPath", () => {
    const path = '/'
    const datasetIdentifier = 'identifier'
    const expectedParams = { cr_id: datasetIdentifier }
    beforeEach(() => {
      mockAdapter.onPost('/api/v3/download/requests').reply(200, {})
      packages.datasetIdentifier = datasetIdentifier
      packages.createPackageFromPath(path)
    })

    test('should eventually call axios.post with expectedParams', () => {
      expect(mockAdapter.history.post[0].data).toBe(JSON.stringify(expectedParams))
    })
  })

  describe("given path 'test', when calling createPackageFromPath", () => {
    const path = 'test'
    const datasetIdentifier = 'identifier'
    const expectedParams = { cr_id: datasetIdentifier, scope: [path] }
    beforeEach(() => {
      mockAdapter.onPost('/api/v3/download/requests').reply(200, {})
      packages.datasetIdentifier = datasetIdentifier
      packages.createPackageFromPath(path)
    })

    test('should eventually call axios.post with expectedParams', () => {
      expect(mockAdapter.history.post[0].data).toBe(JSON.stringify(expectedParams))
    })
  })

  describe('when calling setLoadingDataset', () => {
    const loadingDataset = true
    beforeEach(() => {
      packages.setLoadingDataset(loadingDataset)
    })

    test('should set loadingDataset', () => {
      expect(packages.loadingDataset).toBe(true)
    })
  })

  describe('when calling setError', () => {
    const error = 'error'
    beforeEach(() => {
      packages.setError(error)
    })

    test('should set error', () => {
      packages.error.should.be.string(error)
    })
  })

  describe('when calling fetch', () => {
    const datasetIdentifier = 'identifier'
    const partial = [
      {
        scope: ['test'],
        foo: 'bar',
        status: DOWNLOAD_API_REQUEST_STATUS.PENDING,
      },
    ]
    const expectedPackage = { '/': { full: 'full' }, test: partial[0] }
    const response = { full: 'full', partial }
    beforeEach(async () => {
      mockAdapter.onGet('/api/v3/download/requests?cr_id=identifier').reply(200, response)
      await packages.fetch(datasetIdentifier)
    })

    test('should call axios.get', () => {
      expect(mockAdapter.history.get[0].url).toBe('/api/v3/download/requests?cr_id=identifier')
    })

    test('should set datasetIdentifier', () => {
      expect(packages.datasetIdentifier).toBe(datasetIdentifier)
    })

    test('should populate packages array with full and partial packages', () => {
      packages.packages.should.eql(expectedPackage)
    })

    test('should schedule poll, (proven by setTimeout check)', () => {
      expect(setTimeout).toHaveBeenCalledTimes(1)
    })
  })

  describe('when calling fetch with status check enabled', () => {
    const datasetIdentifier = 'identifier'
    const partial = [
      {
        scope: ['test'],
        foo: 'bar',
        status: DOWNLOAD_API_REQUEST_STATUS.PENDING,
      },
    ]
    const expectedPackage = { '/': { full: 'full' }, test: partial[0] }
    const response = { full: 'full', partial }

    beforeEach(async () => {
      checkStatus = true
    })

    test('should assign packages when status is ok', async () => {
      mockAdapter.onGet('/api/v3/download/status').reply(200, '')
      mockAdapter.onGet('/api/v3/download/requests?cr_id=identifier').reply(200, response)
      await packages.fetch(datasetIdentifier)
      expect(mockAdapter.history.get[0].url).toBe('/api/v3/download/status')
      expect(mockAdapter.history.get[1].url).toBe('/api/v3/download/requests?cr_id=identifier')
      packages.packages.should.eql(expectedPackage)
    })

    test('should log error and clear packages when status is not ok', async () => {
      vi.spyOn(console, 'error').mockImplementationOnce(() => {})
      mockAdapter.onGet('/api/v3/download/status').reply(503, '')
      mockAdapter.onGet('/api/v3/download/requests?cr_id=identifier').reply(200, response)
      await packages.fetch(datasetIdentifier)
      expect(mockAdapter.history.get[0].url).toBe('/api/v3/download/status')
      expect(mockAdapter.history.get[1].url).toBe('/api/v3/download/requests?cr_id=identifier')
      expect((console.error as any).mock.calls.length).toBe(1)
      packages.packages.should.eql({})
    })
  })

  describe('when calling packageIsTooLarge', () => {
    test('should allow directory', () => {
      const okDirectory = {
        type: 'directory',
        existingByteSize: packages.sizeLimit,
      }
      expect(packages.packageIsTooLarge({} as any, okDirectory)).toBe(false)
    })

    test('should disallow too large directory', () => {
      const tooLargeDirectory = {
        type: 'directory',
        existingByteSize: packages.sizeLimit + 1,
      }
      expect(packages.packageIsTooLarge({} as any, tooLargeDirectory)).toBe(true)
    })

    test('should allow entire dataset', () => {
      const okDatasetFiles = {
        root: {
          existingByteSize: packages.sizeLimit,
        },
      }
      expect(packages.packageIsTooLarge(okDatasetFiles as any, undefined)).toBe(false)
    })

    test('should disallow too large dataset', () => {
      const tooLargeDatasetFiles = {
        root: {
          existingByteSize: packages.sizeLimit + 1,
        },
      }
      expect(packages.packageIsTooLarge(tooLargeDatasetFiles as any, undefined)).toBe(true)
    })

    test('should allow large file', () => {
      const largeFile = {
        type: 'file',
        existingByteSize: packages.sizeLimit + 1,
      }
      expect(packages.packageIsTooLarge({} as any, largeFile)).toBe(false)
    })
  })

  describe('challenges', () => {
    beforeEach(async () => {
      // Mock challenge creation endpoint
      const challenge = await createChallenge({
        algorithm: 'PBKDF2/SHA-256',
        deriveKey,
        cost: 50,
        hmacSignatureSecret: 'verygoodsecret',
        expiresAt: new Date(Date.now() + 60 * 1000), // 1 minute
      })
      mockAdapter.onPost('https://metax/v3/download/challenges/create').reply(200, challenge)
    })

    test('should solve challenge', async () => {
      // Solve challenge
      const payload = await packages.solveChallenge()

      // Verify that challenge was solved successfully
      const result = await verifySolution({
        challenge: payload.challenge,
        solution: payload.solution!,
        deriveKey,
        hmacSignatureSecret: 'verygoodsecret',
      })
      expect(result.expired).toBe(false)
      expect(result.verified).toBe(true)
    })

    test('includes challenge solution in request payload', async () => {
      enableChallenges = true
      mockAdapter.onPost('/api/v3/download/requests').reply(200, {})
      await packages.createPackage({ someparams: 'here' })

      expect(mockAdapter.history.post[1].url).toBe('/api/v3/download/requests')
      const data = JSON.parse(mockAdapter.history.post[1].data)
      expect(data.challenge.challenge).toBeTruthy()
      expect(data.challenge.solution).toBeTruthy()
    })

    test('includes challenge solution in authorization payload', async () => {
      enableChallenges = true
      mockAdapter.onPost('/api/v3/download/authorize').reply(200, { url: 'https://example.com/dl' })
      await authorizePackage('datasetId', 'packageName', packages)

      expect(mockAdapter.history.post[1].url).toBe('/api/v3/download/authorize')
      const data = JSON.parse(mockAdapter.history.post[1].data)
      expect(data.challenge.challenge).toBeTruthy()
      expect(data.challenge.solution).toBeTruthy()
    })
  })
})
