import { RequestHandler } from 'express'
import logger from '../logger'
import UserService from '../services/userService'
import { CaseLoad } from '../data/interfaces/caseLoad'

// Runs after the shared header has been fetched, as the header response already holds the user's caseloads.
// Manage Users is only called when it does not: the header is off or failed, or this is not a page request.
export default function ensureActiveCaseLoadSet(userService: UserService): RequestHandler {
  return async (req, res, next) => {
    const { user, feComponents } = res.locals
    if (!user) return next()

    try {
      const caseLoads: CaseLoad[] = feComponents?.meta?.activeCaseLoad
        ? feComponents.meta.caseLoads
        : await userService.getUserCaseLoads(user.token)

      // The shared header saves an active caseload for anyone without one, so there is no need to save it here too
      const activeCaseLoad =
        caseLoads.find(caseLoad => caseLoad.currentlyActive) ??
        caseLoads.find(caseLoad => caseLoad.caseLoadId !== '___') ??
        null

      res.locals.user = { ...user, caseLoads, activeCaseLoad, activeCaseLoadId: activeCaseLoad?.caseLoadId }
      return next()
    } catch (error) {
      logger.error(error, `Failed to initialise active case load for: ${user.username}`)
      return next(error)
    }
  }
}
