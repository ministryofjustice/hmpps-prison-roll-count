import dpsShared from '@ministryofjustice/hmpps-connect-dps-shared-items'
import { RestClientBuilder } from '../data'
import EstablishmentRollCount from './interfaces/EstablishmentRollCount'
import EstablishmentRollSummary from './interfaces/EstablishmentRollSummary'
import { PrisonApiClient } from '../data/interfaces/prisonApiClient'
import { LocationsInsidePrisonApiClient } from '../data/interfaces/locationsInsidePrisonApiClient'
import { ResidentialLocation } from '../data/interfaces/prisonRollCount'

type LandingCell = Pick<ResidentialLocation, 'locationId' | 'locationCode' | 'localName' | 'fullLocationPath'> & {
  bedsAvailable: number | null
  inactive: boolean
}

export default class EstablishmentRollService {
  constructor(
    private readonly prisonApiClientBuilder: RestClientBuilder<PrisonApiClient>,
    private readonly locationsInsidePrisonApiClientBuilder: RestClientBuilder<LocationsInsidePrisonApiClient>,
  ) {}

  public async isResiLocationServiceActive(clientToken: string, caseLoadId: string): Promise<boolean> {
    const locationsApi = this.locationsInsidePrisonApiClientBuilder(clientToken)
    const { resiLocationServiceActive } = await locationsApi.getPrisonConfiguration(caseLoadId)
    return resiLocationServiceActive === 'ACTIVE'
  }

  public async getEstablishmentRollCounts(
    clientToken: string,
    caseLoadId: string,
    forceUseLocationsApi: boolean = false,
  ): Promise<EstablishmentRollCount> {
    const prisonApi = this.prisonApiClientBuilder(clientToken)
    const locationsApi = this.locationsInsidePrisonApiClientBuilder(clientToken)

    const resiLocationServiceActive = await this.isResiLocationServiceActive(clientToken, caseLoadId)

    const [rollCount] = await Promise.all([
      forceUseLocationsApi || resiLocationServiceActive
        ? locationsApi.getPrisonRollCount(caseLoadId)
        : prisonApi.getPrisonRollCount(caseLoadId),
    ])

    return {
      todayStats: {
        unlockRoll: rollCount.numUnlockRollToday,
        inToday: rollCount.numArrivedToday,
        outToday: rollCount.numOutToday,
        currentRoll: rollCount.numCurrentPopulation,
        unassignedIn: rollCount.numInReception,
        incomingTransfers: rollCount.numStillToArrive,
        noCellAllocated: rollCount.numNoCellAllocated,
        overnights: rollCount.numOvernights,
      },
      totals: rollCount.totals,
      wings: rollCount.locations,
    }
  }

  public async getLandingRollCounts(
    clientToken: string,
    caseLoadId: string,
    wingId: string,
    landingId: string,
    sort: string = 'cellLocationCode&direction=ascending',
  ) {
    const locationsApi = this.locationsInsidePrisonApiClientBuilder(clientToken)
    const prisonApi = this.prisonApiClientBuilder(clientToken)

    const prisonIsActiveForResi = await this.isResiLocationServiceActive(clientToken, caseLoadId)

    const rollCountForWing = prisonIsActiveForResi
      ? await locationsApi.getPrisonRollCountForLocation(caseLoadId, wingId)
      : await prisonApi.getPrisonRollCountForLocation(caseLoadId, wingId)

    const [sortKey = 'cellLocationCode', sortDirection = 'ascending'] = sort.split('&direction=')

    const isAscending = sortDirection === 'ascending'
    const prisonersByCell: Record<string, { csra?: string }[]> = {}

    const compareStrings = (left: string, right: string) => left.localeCompare(right, 'en', { ignorePunctuation: true })
    const compareNumbers = (left: number, right: number) => left - right

    // Prisons not yet using the residential locations service take capacity from NOMIS, where cell level operational capacity is often 0, so fall back to maximum capacity until working capacity is set
    const getBedsAvailable = (cell: ResidentialLocation) => {
      const { workingCapacity = 0, maxCapacity = 0, bedsInUse = 0 } = cell.rollCount || {}
      const capacity = prisonIsActiveForResi || workingCapacity > 0 ? workingCapacity : maxCapacity
      return capacity - bedsInUse
    }

    const withBedsAvailable = (cells: ResidentialLocation[]): LandingCell[] =>
      cells.map(cell => ({
        ...cell,
        bedsAvailable: getBedsAvailable(cell),
        inactive: cell.rollCount.outOfOrder > 0,
      }))

    const getCellCsraSortValue = (cell: LandingCell) => {
      const prisonerCsraValues = (prisonersByCell[cell.fullLocationPath] || []).map(prisoner => prisoner.csra || 'None')
      return prisonerCsraValues.sort(compareStrings)[0] || 'None'
    }

    const sortCellRollCounts = (cellRollCounts: ReturnType<typeof withBedsAvailable>) => {
      return [...cellRollCounts].sort((left, right) => {
        let comparison: number

        switch (sortKey) {
          case 'bedsAvailable':
            if (left.bedsAvailable === null) return right.bedsAvailable === null ? 0 : 1
            if (right.bedsAvailable === null) return -1
            comparison = compareNumbers(left.bedsAvailable, right.bedsAvailable)
            break
          case 'csra':
            comparison = compareStrings(getCellCsraSortValue(left), getCellCsraSortValue(right))
            break
          case 'cellLocationCode':
          default:
            comparison = compareStrings(left.localName || left.locationCode, right.localName || right.locationCode)
            break
        }

        return isAscending ? comparison : -comparison
      })
    }

    // Get prisoner details for the wing:
    // Legacy (non-resi) establishments can use wing IDs that are invalid for /prisoner-locations/id/{locationId}.
    // Fall back to prison-level lookup in that mode, then map by cell path
    const prisonersInLocations = prisonIsActiveForResi
      ? await locationsApi.getPrisonersAtLocation(wingId)
      : await locationsApi.getPrisonersInPrison(caseLoadId)
    prisonersInLocations.forEach(pl => {
      prisonersByCell[pl.cellLocation] = pl.prisoners.map(prisoner => ({
        ...prisoner,
        alertFlags: dpsShared.getAlertFlagLabelsForAlerts(prisoner.alerts || []),
      }))
    })

    const wing = rollCountForWing.locations[0]

    const landingOnWing = wing.subLocations.find(location => location.locationId === landingId)
    const spur = landingOnWing
      ? undefined
      : wing.subLocations.find(location =>
          location.subLocations.some(subLocation => subLocation.locationId === landingId),
        )
    const landing = landingOnWing || spur?.subLocations.find(location => location.locationId === landingId)
    if (!landing) throw new Error(`Landing ${landingId} not found in wing ${wingId}`)

    const cellRollCounts = withBedsAvailable(landing.subLocations)
    if (prisonIsActiveForResi) {
      const locations = await locationsApi.getResidentialLocationsHierarchy(caseLoadId, landing.fullLocationPath)
      const existingIds = new Set(cellRollCounts.map(cell => cell.locationId))
      locations
        .filter(location => location.locationType === 'CELL' && location.status === 'INACTIVE')
        .filter(location => !existingIds.has(location.locationId))
        .forEach(location => {
          cellRollCounts.push({
            locationId: location.locationId,
            locationCode: location.locationCode,
            fullLocationPath: location.fullLocationPath,
            localName: location.localName,
            bedsAvailable: null,
            inactive: true,
          })
        })
    }

    return {
      wingName: wing.localName || wing.locationCode,
      spurName: spur?.localName || spur?.locationCode,
      landingName: landing?.localName || landing?.locationCode,
      cellRollCounts: sortCellRollCounts(cellRollCounts),
      useWorkingCapacity: prisonIsActiveForResi,
      prisonersByCell,
      landingId,
      wingId,
    }
  }

  getEstablishmentRollSummary(clientToken: string, caseLoadId: string): Promise<EstablishmentRollSummary> {
    const prisonApi = this.prisonApiClientBuilder(clientToken)
    return prisonApi.getPrisonRollCountSummary(caseLoadId)
  }
}
