import { Readable } from 'stream'
import { Location } from './location'
import { Movements } from './movements'
import { OffenderIn } from './offenderIn'
import { OffenderOut } from './offenderOut'
import { OffenderMovement } from './offenderMovement'
import { OffenderInReception } from './offenderInReception'
import { PagedList } from './pagedList'
import { BedAssignment } from './bedAssignment'
import PrisonRollCount from './prisonRollCount'
import EstablishmentRollSummary from '../../services/interfaces/EstablishmentRollSummary'

export interface PrisonApiClient {
  getLocation(locationId: string): Promise<Location>
  getMovements(prisonId: string): Promise<Movements>
  getRecentMovements(prisonerNumbers: string[], latestOnly?: boolean): Promise<OffenderMovement[]>
  getMovementsIn(prisonId: string, movementDate: string): Promise<OffenderIn[]>
  getMovementsOut(prisonId: string, movementDate: string): Promise<OffenderOut[]>
  getTemporaryAbsences(prisonId: string): Promise<OffenderOut[]>
  getMovementsIncomingTransfers(prisonId: string): Promise<OffenderMovement[]>
  getMovementsInReception(prisonId: string): Promise<OffenderInReception[]>
  getPrisonerImage(offenderNumber: string, fullSizeImage: boolean): Promise<Readable>
  getOffenderCellHistory(bookingId: number, params?: { page: number; size: number }): Promise<PagedList<BedAssignment>>
  getPrisonersCurrentlyOutOfLivingUnit(livingUnitId: string): Promise<OffenderOut[]>
  getPrisonersCurrentlyOutOfPrison(prisonId: string): Promise<OffenderOut[]>
  getPrisonRollCount(prisonId: string): Promise<PrisonRollCount>
  getPrisonRollCountForLocation(prisonId: string, locationId: string): Promise<PrisonRollCount>
  getPrisonRollCountSummary(prisonId: string): Promise<EstablishmentRollSummary>
}
