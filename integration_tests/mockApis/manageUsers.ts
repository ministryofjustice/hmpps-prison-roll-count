import { stubFor } from './wiremock'
import { CaseLoad } from '../../server/data/interfaces/caseLoad'

const headers = { 'Content-Type': 'application/json;charset=UTF-8' }

const stubUser = (username: string, name: string) =>
  stubFor({
    request: { method: 'GET', url: `/manage-users/users/${username}` },
    response: { status: 200, headers, jsonBody: { username, name } },
  })

export default {
  stubManageUsersApiPing: () =>
    stubFor({
      request: { method: 'GET', urlPath: '/manage-users/health/ping' },
      response: { status: 200 },
    }),

  stubUserCaseLoads: (caseLoads: CaseLoad[] = []) => {
    const caseloads = caseLoads.map(({ caseLoadId, description }) => ({ id: caseLoadId, name: description }))
    const activeId = caseLoads.find(caseLoad => caseLoad.currentlyActive)?.caseLoadId

    return stubFor({
      request: { method: 'GET', url: '/manage-users/users/me/caseloads' },
      response: {
        status: 200,
        headers,
        jsonBody: { username: 'USER1', caseloads, activeCaseload: caseloads.find(({ id }) => id === activeId) },
      },
    })
  },

  stubStaffNames: () => Promise.all([stubUser('ESHANNON', 'Edwin Shannon'), stubUser('CWADDLE', 'Chris Waddle')]),
}
