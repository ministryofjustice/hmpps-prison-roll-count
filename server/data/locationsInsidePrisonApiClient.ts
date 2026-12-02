import RestClient from './restClient'
import PrisonRollCount, {
  PrisonConfiguration,
  PrisonersInLocation,
  PrisonRollCountForCells,
  ResidentialHierarchy,
} from './interfaces/prisonRollCount'
import { LocationsInsidePrisonApiClient } from './interfaces/locationsInsidePrisonApiClient'
import { InternalLocation } from './interfaces/internalLocation'

export default class LocationsInsidePrisonApiRestClient implements LocationsInsidePrisonApiClient {
  constructor(private restClient: RestClient) {}

  private get<T>(args: object): Promise<T> {
    return this.restClient.get<T>(args)
  }

  getLocation(locationId: string): Promise<InternalLocation> {
    return this.get<InternalLocation>({ path: `/locations/${locationId}` })
  }

  getPrisonRollCount(prisonId: string): Promise<PrisonRollCount> {
    return this.get<PrisonRollCount>({ path: `/prison/roll-count/${prisonId}` })
  }

  getPrisonRollCountForLocation(prisonId: string, locationId: string): Promise<PrisonRollCountForCells> {
    return this.get<PrisonRollCountForCells>({ path: `/prison/roll-count/${prisonId}/cells-only/${locationId}` })
  }

  getResidentialHierarchy(prisonId: string, parentPath: string): Promise<ResidentialHierarchy[]> {
    return this.get<ResidentialHierarchy[]>({
      path: `/locations/prison/${prisonId}/residential-hierarchy/${encodeURIComponent(parentPath)}`,
      query: { includeInactive: true },
    })
  }

  getPrisonersAtLocation(locationId: string): Promise<PrisonersInLocation[]> {
    return this.get<PrisonersInLocation[]>({ path: `/prisoner-locations/id/${locationId}` })
  }

  getPrisonersInPrison(prisonId: string): Promise<PrisonersInLocation[]> {
    return this.get<PrisonersInLocation[]>({ path: `/prisoner-locations/prison/${prisonId}` })
  }

  getPrisonConfiguration(prisonId: string): Promise<PrisonConfiguration> {
    return this.get<PrisonConfiguration>({ path: `/prison-configuration/${prisonId}` })
  }
}
