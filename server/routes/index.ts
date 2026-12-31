import { RequestHandler, Router } from 'express'
import { Services } from '../services'
import asyncMiddleware from '../middleware/asyncMiddleware'
import EstablishmentRollController from '../controllers/establishmentRollController'
import ImageController from '../controllers/imageController'
import { dataAccess } from '../data'

export default function establishmentRollRouter(services: Services): Router {
  const router = Router()

  const get = (path: string | string[], ...handlers: RequestHandler[]) =>
    router.get(path, ...handlers.map(handler => asyncMiddleware(handler)))

  const { prisonApiClientBuilder } = dataAccess()

  const establishmentRollController = new EstablishmentRollController(
    services.establishmentRollService,
    services.movementsService,
    services.locationsService,
  )

  const imageController = new ImageController(prisonApiClientBuilder)

  get('/', establishmentRollController.getEstablishmentRoll())
  get('/locations/', establishmentRollController.getEstablishmentRoll(true))

  get('/wing/:wingId/landing/:landingId', establishmentRollController.getEstablishmentRollForLanding())
  get('/wing/:wingId/spur/:spurId/landing/:landingId', establishmentRollController.getEstablishmentRollForLanding())
  get('/in-today', establishmentRollController.getInToday())
  // The address of the in today page until September 2026. The DPS homepage and saved links may still use it
  router.get('/arrived-today', (_req, res) => res.redirect('/in-today'))
  get('/out-today', establishmentRollController.getOutToday())
  get('/incoming-transfers', establishmentRollController.getIncomingTransfers())
  get('/in-reception', establishmentRollController.getInReception())
  get('/no-cell-allocated', establishmentRollController.getUnallocated())
  get('/total-currently-out', establishmentRollController.getTotalCurrentlyOut())
  get('/:livingUnitId/currently-out', establishmentRollController.getCurrentlyOut())
  get('/overnights', establishmentRollController.getOvernights())

  get('/prisonerImage/:prisonerNumber', asyncMiddleware(imageController.prisonerImage))

  return router
}
