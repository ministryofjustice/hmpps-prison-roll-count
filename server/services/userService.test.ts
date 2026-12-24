import UserService from './userService'
import { ManageUsersApiClient } from '../data/interfaces/manageUsersApiClient'

const token = 'some token'

describe('User service', () => {
  let manageUsersApiClient: jest.Mocked<ManageUsersApiClient>
  let userService: UserService

  beforeEach(() => {
    manageUsersApiClient = { getMyCaseloads: jest.fn(), getUser: jest.fn() }
    userService = new UserService(() => manageUsersApiClient)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('getUserCaseLoads', () => {
    it('returns the caseloads, marking the active one', async () => {
      manageUsersApiClient.getMyCaseloads.mockResolvedValue({
        username: 'USER1',
        activeCaseload: { id: 'MDI', name: 'Moorland (HMP)', function: 'GENERAL' },
        caseloads: [
          { id: 'LEI', name: 'Leeds (HMP)', function: 'GENERAL' },
          { id: 'MDI', name: 'Moorland (HMP)', function: 'GENERAL' },
        ],
      })

      expect(await userService.getUserCaseLoads(token)).toEqual([
        {
          caseLoadId: 'LEI',
          description: 'Leeds (HMP)',
          type: 'INST',
          caseloadFunction: 'GENERAL',
          currentlyActive: false,
        },
        {
          caseLoadId: 'MDI',
          description: 'Moorland (HMP)',
          type: 'INST',
          caseloadFunction: 'GENERAL',
          currentlyActive: true,
        },
      ])
    })

    it('marks none as active when the user has no active caseload', async () => {
      manageUsersApiClient.getMyCaseloads.mockResolvedValue({
        username: 'USER1',
        caseloads: [{ id: 'LEI', name: 'Leeds (HMP)' }],
      })

      expect(await userService.getUserCaseLoads(token)).toEqual([
        expect.objectContaining({ caseLoadId: 'LEI', currentlyActive: false }),
      ])
    })

    it('propagates error', async () => {
      manageUsersApiClient.getMyCaseloads.mockRejectedValue(new Error('some error'))

      await expect(userService.getUserCaseLoads(token)).rejects.toEqual(new Error('some error'))
    })
  })

  describe('getStaffNames', () => {
    beforeEach(() => {
      manageUsersApiClient.getUser.mockImplementation(async username => ({ username, name: `Name of ${username}` }))
    })

    it('looks up each person once', async () => {
      const names = await userService.getStaffNames(token, ['ESHANNON', 'CWADDLE', 'ESHANNON', undefined])

      expect(names).toEqual(
        new Map([
          ['ESHANNON', 'Name of ESHANNON'],
          ['CWADDLE', 'Name of CWADDLE'],
        ]),
      )
      expect(manageUsersApiClient.getUser).toHaveBeenCalledTimes(2)
    })

    it('remembers a name for an hour', async () => {
      jest.useFakeTimers()
      await userService.getStaffNames(token, ['ESHANNON'])
      jest.advanceTimersByTime(59 * 60 * 1000)
      await userService.getStaffNames(token, ['ESHANNON'])
      expect(manageUsersApiClient.getUser).toHaveBeenCalledTimes(1)

      jest.advanceTimersByTime(2 * 60 * 1000)
      await userService.getStaffNames(token, ['ESHANNON'])
      expect(manageUsersApiClient.getUser).toHaveBeenCalledTimes(2)
    })

    it('leaves out someone who is not found', async () => {
      manageUsersApiClient.getUser.mockRejectedValue({ status: 404 })

      expect(await userService.getStaffNames(token, ['GONE'])).toEqual(new Map())
    })

    it('propagates other errors', async () => {
      manageUsersApiClient.getUser.mockRejectedValue({ status: 500 })

      await expect(userService.getStaffNames(token, ['ESHANNON'])).rejects.toEqual({ status: 500 })
    })
  })
})
