import PrisonRollCount, {
  PrisonConfiguration,
  PrisonersInLocation,
  PrisonRollCountForCells,
  ResidentialHierarchy,
} from './prisonRollCount'
import { InternalLocation } from './internalLocation'

export interface LocationsInsidePrisonApiClient {
  getPrisonConfiguration(prisonId: string): Promise<PrisonConfiguration>
  getLocation(locationId: string): Promise<InternalLocation>
  getPrisonRollCount(prisonId: string): Promise<PrisonRollCount>
  getPrisonRollCountForLocation(prisonId: string, locationId: string): Promise<PrisonRollCountForCells>
  getResidentialHierarchy(prisonId: string, parentPath: string): Promise<ResidentialHierarchy[]>
  getPrisonersAtLocation(locationId: string): Promise<PrisonersInLocation[]>
  getPrisonersInPrison(prisonId: string): Promise<PrisonersInLocation[]>
}
