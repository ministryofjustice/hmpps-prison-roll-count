import RestClient from './restClient'
import { ManageUsersApiClient, UserCaseloads, UserDetails } from './interfaces/manageUsersApiClient'

export default class ManageUsersApiRestClient implements ManageUsersApiClient {
  constructor(private restClient: RestClient) {}

  // Returns the caseloads of the person whose token is used
  getMyCaseloads(): Promise<UserCaseloads> {
    return this.restClient.get<UserCaseloads>({ path: '/users/me/caseloads' })
  }

  getUser(username: string): Promise<UserDetails> {
    return this.restClient.get<UserDetails>({ path: `/users/${encodeURIComponent(username)}` })
  }
}
