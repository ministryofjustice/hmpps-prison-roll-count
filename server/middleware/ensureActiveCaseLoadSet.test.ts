import { Request, Response } from 'express'
import ensureActiveCaseLoadSet from './ensureActiveCaseLoadSet'
import UserService from '../services/userService'
import { CaseLoad } from '../data/interfaces/caseLoad'

const caseLoad = (caseLoadId: string, currentlyActive = false): CaseLoad => ({
  caseLoadId,
  description: caseLoadId,
  type: 'INST',
  caseloadFunction: 'GENERAL',
  currentlyActive,
})

describe('ensureActiveCaseLoadSet', () => {
  const userService = { getUserCaseLoads: jest.fn() } as unknown as jest.Mocked<UserService>
  const next = jest.fn()
  const leeds = caseLoad('LEI')
  const moorland = caseLoad('MDI', true)

  const run = async (locals: object) => {
    const res = { locals } as unknown as Response
    await ensureActiveCaseLoadSet(userService)({} as Request, res, next)
    return res.locals.user
  }

  beforeEach(() => {
    jest.resetAllMocks()
  })

  it('uses the caseloads from the shared header without calling Manage Users', async () => {
    const user = await run({
      user: { token: 'token', username: 'user1' },
      feComponents: { meta: { caseLoads: [leeds, moorland], activeCaseLoad: moorland } },
    })

    expect(user).toEqual({
      token: 'token',
      username: 'user1',
      caseLoads: [leeds, moorland],
      activeCaseLoad: moorland,
      activeCaseLoadId: 'MDI',
    })
    expect(userService.getUserCaseLoads).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledWith()
  })

  it.each([
    ['the header was not fetched', undefined],
    ['the header is switched off', {}],
    ['the header could not find the caseloads', { meta: { caseLoads: [], activeCaseLoad: null } }],
  ])('asks Manage Users when %s', async (_, feComponents) => {
    userService.getUserCaseLoads.mockResolvedValue([leeds, moorland])

    const user = await run({ user: { token: 'token' }, feComponents })

    expect(userService.getUserCaseLoads).toHaveBeenCalledWith('token')
    expect(user).toEqual(expect.objectContaining({ activeCaseLoad: moorland, activeCaseLoadId: 'MDI' }))
  })

  it('uses the first real caseload when none is active', async () => {
    userService.getUserCaseLoads.mockResolvedValue([caseLoad('___'), leeds])

    expect(await run({ user: { token: 'token' } })).toEqual(
      expect.objectContaining({ activeCaseLoad: leeds, activeCaseLoadId: 'LEI' }),
    )
  })

  it('leaves the active caseload empty when the user has none', async () => {
    userService.getUserCaseLoads.mockResolvedValue([])

    expect(await run({ user: { token: 'token' } })).toEqual(
      expect.objectContaining({ activeCaseLoad: null, activeCaseLoadId: undefined }),
    )
    expect(next).toHaveBeenCalledWith()
  })

  it('passes on an error', async () => {
    const error = new Error('some error')
    userService.getUserCaseLoads.mockRejectedValue(error)

    await run({ user: { token: 'token' } })

    expect(next).toHaveBeenCalledWith(error)
  })

  it('does nothing without a user', async () => {
    await run({})

    expect(userService.getUserCaseLoads).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledWith()
  })
})
