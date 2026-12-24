import nock from 'nock'
import config from '../config'
import ManageUsersApiRestClient from './manageUsersApiClient'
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

describe('manageUsersApiClient', () => {
  let fakeManageUsersApi: nock.Scope
  let client: ManageUsersApiRestClient

  beforeEach(() => {
    fakeManageUsersApi = nock(config.apis.manageUsersApi.url)
    client = restClientBuilder('Manage Users API', config.apis.manageUsersApi, ManageUsersApiRestClient)('token-1')
  })

  afterEach(() => {
    nock.cleanAll()
  })

  it('gets the caseloads of the signed-in user', async () => {
    const response = { username: 'USER1', activeCaseload: { id: 'LEI', name: 'Leeds (HMP)' }, caseloads: [] as [] }
    fakeManageUsersApi.get('/users/me/caseloads').matchHeader('authorization', 'Bearer token-1').reply(200, response)

    expect(await client.getMyCaseloads()).toEqual(response)
  })

  it('gets a user by username', async () => {
    const response = { username: 'ESHANNON', name: 'Edwin Shannon' }
    fakeManageUsersApi.get('/users/ESHANNON').matchHeader('authorization', 'Bearer token-1').reply(200, response)

    expect(await client.getUser('ESHANNON')).toEqual(response)
  })
})
