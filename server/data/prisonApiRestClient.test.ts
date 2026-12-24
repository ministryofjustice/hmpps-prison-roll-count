import nock from 'nock'
import config from '../config'
import PrisonApiClient from './prisonApiRestClient'
import { restClientBuilder } from '.'
import { ApplicationInfo } from '../applicationInfo'

jest.mock('../applicationInfo.ts', () => {
  return {
    __esModule: true,
    default: jest.fn(() => {
      return {
        applicationName: 'test',
        buildNumber: '1',
        gitRef: 'long ref',
        gitShortHash: 'short ref',
      } as ApplicationInfo
    }),
  }
})

const token = { access_token: 'token-1', expires_in: 300 }

describe('prisonApiClient', () => {
  let fakePrisonApi: nock.Scope
  let prisonApiClient: PrisonApiClient

  beforeEach(() => {
    fakePrisonApi = nock(config.apis.prisonApi.url)
    prisonApiClient = restClientBuilder('Prison API', config.apis.prisonApi, PrisonApiClient)(token.access_token)
  })

  afterEach(() => {
    jest.resetAllMocks()
    nock.cleanAll()
  })

  const mockSuccessfulPrisonApiCall = <TReturnData>(url: string, returnData: TReturnData) => {
    fakePrisonApi.get(url).matchHeader('authorization', `Bearer ${token.access_token}`).reply(200, returnData)
  }

  describe('getMovementsIncomingTransfers', () => {
    it('requests incoming transfers from the enroute endpoint', async () => {
      mockSuccessfulPrisonApiCall('/api/movements/LEI/enroute', [])

      expect(await prisonApiClient.getMovementsIncomingTransfers('LEI')).toEqual([])
      expect(fakePrisonApi.isDone()).toBe(true)
    })
  })
})
