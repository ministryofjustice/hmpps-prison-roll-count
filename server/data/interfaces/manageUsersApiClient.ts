export interface UserDetails {
  username: string
  name: string
}

export interface PrisonCaseload {
  id: string
  name: string
  function?: string
}

export interface UserCaseloads {
  username: string
  activeCaseload?: PrisonCaseload
  caseloads: PrisonCaseload[]
}

export interface ManageUsersApiClient {
  getMyCaseloads(): Promise<UserCaseloads>
  getUser(username: string): Promise<UserDetails>
}
