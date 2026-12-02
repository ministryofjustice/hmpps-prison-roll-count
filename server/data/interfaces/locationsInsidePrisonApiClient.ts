import PrisonRollCount, {
  PrisonConfiguration,
  PrisonersInLocation,
  PrisonRollCountForCells,
  ResidentialLocationHierarchy,
} from './prisonRollCount'
import { InternalLocation } from './internalLocation'

export interface LocationsInsidePrisonApiClient {
  getPrisonConfiguration(prisonId: string): Promise<PrisonConfiguration>
  getLocation(locationId: string): Promise<InternalLocation>
  getPrisonRollCount(prisonId: string): Promise<PrisonRollCount>
  getPrisonRollCountForLocation(prisonId: string, locationId: string): Promise<PrisonRollCountForCells>
  getResidentialLocationsHierarchy(prisonId: string, parentPath: string): Promise<ResidentialLocationHierarchy[]>
  getPrisonersAtLocation(locationId: string): Promise<PrisonersInLocation[]>
  getPrisonersInPrison(prisonId: string): Promise<PrisonersInLocation[]>
}
