import { CaseLoad } from '../data/interfaces/caseLoad'
import { RestClientBuilder } from '../data'
import { ManageUsersApiClient } from '../data/interfaces/manageUsersApiClient'

const STAFF_NAME_CACHE_MS = 60 * 60 * 1000
const STAFF_NAME_CACHE_MAX_ENTRIES = 5000

export default class UserService {
  // Staff names rarely change and the same few staff make most of the moves in a prison
  private readonly staffNames = new Map<string, { name: string; expiresAt: number }>()

  constructor(private readonly manageUsersApiClientBuilder: RestClientBuilder<ManageUsersApiClient>) {}

  async getUserCaseLoads(token: string): Promise<CaseLoad[]> {
    const { activeCaseload, caseloads = [] } = await this.manageUsersApiClientBuilder(token).getMyCaseloads()

    return caseloads.map(caseload => ({
      caseLoadId: caseload.id,
      description: caseload.name,
      type: 'INST',
      caseloadFunction: caseload.function ?? '',
      currentlyActive: caseload.id === activeCaseload?.id,
    }))
  }

  // Names by username. Anyone Manage Users does not know is left out.
  async getStaffNames(token: string, usernames: string[]): Promise<Map<string, string>> {
    const uniqueUsernames = [...new Set(usernames)].filter(Boolean)
    // one client for all the lookups, so that they share its connections
    const client = this.manageUsersApiClientBuilder(token)
    const names = await Promise.all(
      uniqueUsernames.map(async (username): Promise<[string, string]> => [
        username,
        await this.getStaffName(client, username),
      ]),
    )
    return new Map(names.filter(([, name]) => name))
  }

  private async getStaffName(client: ManageUsersApiClient, username: string): Promise<string | undefined> {
    const cached = this.staffNames.get(username)
    if (cached && cached.expiresAt > Date.now()) return cached.name

    try {
      const { name } = await client.getUser(username)
      this.cacheStaffName(username, name)
      return name
    } catch (error) {
      if (error.status === 404) return undefined
      throw error
    }
  }

  private cacheStaffName(username: string, name: string) {
    if (this.staffNames.size >= STAFF_NAME_CACHE_MAX_ENTRIES) {
      this.staffNames.delete(this.staffNames.keys().next().value)
    }
    this.staffNames.set(username, { name, expiresAt: Date.now() + STAFF_NAME_CACHE_MS })
  }
}
