import { Request, RequestHandler, Response } from 'express'
import EstablishmentRollService from '../services/establishmentRollService'
import MovementsService from '../services/movementsService'
import LocationService from '../services/locationsService'
import { userHasRoles } from '../utils/utils'
import Role from '../enums/role'
import config from '../config'

const getSortParam = (
  query: Request['query'],
  defaultSortKey: string,
  defaultDirection: 'ascending' | 'descending',
) => {
  const sortKey = typeof query?.sort === 'string' ? query.sort : defaultSortKey
  const direction = typeof query?.direction === 'string' ? query.direction : defaultDirection

  return `${sortKey}&direction=${direction}`
}

const arrivalTypeFilterLabels = {
  newAdmissions: 'New admissions',
  transfersIn: 'Transfers in',
  returns: 'Returns',
} as const

type ArrivalTypeFilter = keyof typeof arrivalTypeFilterLabels

const normaliseArrivalTypeFilters = (queryValue: Request['query']['arrivalType']): ArrivalTypeFilter[] => {
  let values: string[] = []

  if (Array.isArray(queryValue)) {
    values = queryValue.filter((value): value is string => typeof value === 'string')
  } else if (typeof queryValue === 'string') {
    values = [queryValue]
  }

  return values.filter(
    (value): value is ArrivalTypeFilter => value === 'newAdmissions' || value === 'transfersIn' || value === 'returns',
  )
}

const hasArrivalType = (prisoner: unknown): prisoner is { arrivalType?: string } =>
  typeof prisoner === 'object' && prisoner !== null && 'arrivalType' in prisoner

const filterPrisonersByArrivalType = <T>(prisoners: T[], selectedFilters: ArrivalTypeFilter[]): T[] => {
  if (!selectedFilters.length) return prisoners

  return prisoners.filter(prisoner => {
    if (!hasArrivalType(prisoner) || !prisoner.arrivalType) return false

    return (
      (selectedFilters.includes('newAdmissions') && prisoner.arrivalType === 'ADM') ||
      (selectedFilters.includes('transfersIn') && prisoner.arrivalType === 'TRN') ||
      (selectedFilters.includes('returns') && (prisoner.arrivalType === 'CRT' || prisoner.arrivalType === 'TAP'))
    )
  })
}

const buildArrivalTypeFilterHref = (sort: string, selectedFilters: ArrivalTypeFilter[]) => {
  const baseHref = `/in-today?sort=${sort}`
  if (!selectedFilters.length) return baseHref

  return `${baseHref}&${selectedFilters.map(filter => `arrivalType=${filter}`).join('&')}`
}

const getAppliedArrivalTypeFilters = (sort: string, selectedFilters: ArrivalTypeFilter[]) =>
  selectedFilters.map(selectedFilter => ({
    text: arrivalTypeFilterLabels[selectedFilter],
    href: buildArrivalTypeFilterHref(
      sort,
      selectedFilters.filter(filter => filter !== selectedFilter),
    ),
  }))

const departureTypeFilterLabels = {
  temporaryAbsence: 'Temporary absence',
  atCourt: 'Court',
  released: 'Released',
  transferredOut: 'Transferred out',
} as const

type DepartureTypeFilter = keyof typeof departureTypeFilterLabels

const normaliseDepartureTypeFilters = (queryValue: Request['query']['departureType']): DepartureTypeFilter[] => {
  let values: string[] = []

  if (Array.isArray(queryValue)) {
    values = queryValue.filter((value): value is string => typeof value === 'string')
  } else if (typeof queryValue === 'string') {
    values = [queryValue]
  }

  return values.filter(
    (value): value is DepartureTypeFilter =>
      value === 'temporaryAbsence' || value === 'atCourt' || value === 'released' || value === 'transferredOut',
  )
}

const hasDepartureTypeCode = (
  prisoner: unknown,
): prisoner is { departureTypeCode?: string; lastMovementTypeCode?: string } =>
  typeof prisoner === 'object' &&
  prisoner !== null &&
  ('departureTypeCode' in prisoner || 'lastMovementTypeCode' in prisoner)

const getOutTodayDepartureTypeCode = (prisoner: unknown): string | undefined => {
  if (typeof prisoner !== 'object' || prisoner === null) return undefined

  if ('departureTypeCode' in prisoner && typeof prisoner.departureTypeCode === 'string') {
    return prisoner.departureTypeCode
  }

  if ('lastMovementTypeCode' in prisoner && typeof prisoner.lastMovementTypeCode === 'string') {
    return prisoner.lastMovementTypeCode
  }

  return undefined
}

const filterPrisonersByDepartureType = <T>(prisoners: T[], selectedFilters: DepartureTypeFilter[]): T[] => {
  if (!selectedFilters.length) return prisoners

  return prisoners.filter(prisoner => {
    if (!hasDepartureTypeCode(prisoner)) return false

    const departureTypeCode = getOutTodayDepartureTypeCode(prisoner)
    return (
      (selectedFilters.includes('temporaryAbsence') && departureTypeCode === 'TAP') ||
      (selectedFilters.includes('atCourt') && departureTypeCode === 'CRT') ||
      (selectedFilters.includes('released') && departureTypeCode === 'REL') ||
      (selectedFilters.includes('transferredOut') && departureTypeCode === 'TRN')
    )
  })
}

const buildDepartureTypeFilterHref = (sort: string, selectedFilters: DepartureTypeFilter[]) => {
  const baseHref = `/out-today?sort=${sort}`
  if (!selectedFilters.length) return baseHref

  return `${baseHref}&${selectedFilters.map(filter => `departureType=${filter}`).join('&')}`
}

const getAppliedDepartureTypeFilters = (sort: string, selectedFilters: DepartureTypeFilter[]) =>
  selectedFilters.map(selectedFilter => ({
    text: departureTypeFilterLabels[selectedFilter],
    href: buildDepartureTypeFilterHref(
      sort,
      selectedFilters.filter(filter => filter !== selectedFilter),
    ),
  }))

const pageSize = config.envPageSize

const getCurrentPage = (query: Request['query'], totalPages: number) => {
  const requestedPage =
    typeof query?.page === 'string' && Number.parseInt(query.page, 10) > 0 ? Number.parseInt(query.page, 10) : 1

  if (totalPages === 0) return 1

  return Math.min(requestedPage, totalPages)
}

const getArrivalTypeCounts = <T extends { arrivalType?: string; movementType?: string }>(prisoners: T[]) => {
  const counts = {
    newAdmissions: 0,
    transfersIn: 0,
    returns: 0,
  }

  prisoners.forEach(prisoner => {
    const arrivalType = prisoner.arrivalType ?? prisoner.movementType

    switch (arrivalType) {
      case 'ADM':
        counts.newAdmissions += 1
        break
      case 'TRN':
        counts.transfersIn += 1
        break
      case 'CRT':
      case 'TAP':
        counts.returns += 1
        break
      default:
        break
    }
  })

  return counts
}

const getDepartureTypeCounts = <T extends { departureTypeCode?: string; lastMovementTypeCode?: string }>(
  prisoners: T[],
) => {
  const counts = {
    temporaryAbsence: 0,
    atCourt: 0,
    released: 0,
    transferredOut: 0,
  }

  prisoners.forEach(prisoner => {
    const departureTypeCode = getOutTodayDepartureTypeCode(prisoner)

    switch (departureTypeCode) {
      case 'TAP':
        counts.temporaryAbsence += 1
        break
      case 'CRT':
        counts.atCourt += 1
        break
      case 'REL':
        counts.released += 1
        break
      case 'TRN':
        counts.transferredOut += 1
        break
      default:
        break
    }
  })

  return counts
}

export default class EstablishmentRollController {
  constructor(
    private readonly establishmentRollService: EstablishmentRollService,
    private readonly movementsService: MovementsService,
    private readonly locationService: LocationService,
  ) {}

  public getEstablishmentRoll(forceUseLocationsApi: boolean = false): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const establishmentRollCounts = await this.establishmentRollService.getEstablishmentRollCounts(
        clientToken,
        user.activeCaseLoadId,
        forceUseLocationsApi,
      )

      const useLocationsApi =
        forceUseLocationsApi ||
        (await this.establishmentRollService.isResiLocationServiceActive(clientToken, user.activeCaseLoadId))

      const eRollEnabled = req.featureFlags?.eRollRebuild

      res.render('pages/establishmentRoll', {
        establishmentRollCounts: establishmentRollCounts || null,
        date: new Date(),
        useWorkingCapacity: useLocationsApi,
        displayOvernights: useLocationsApi && eRollEnabled,
        returnPath: forceUseLocationsApi ? '/locations/' : '/',
      })
    }
  }

  public getEstablishmentRollForLanding(forceUseLocationsApi: boolean = false): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const { landingId, wingId } = req.params as { landingId: string; wingId: string }
      const sort = getSortParam(req.query, 'cellLocationCode', 'ascending')

      const rollCounts = await this.establishmentRollService.getLandingRollCounts(
        clientToken,
        user.activeCaseLoadId,
        wingId,
        landingId,
        sort,
      )

      const useLocationsApi =
        forceUseLocationsApi ||
        (await this.establishmentRollService.isResiLocationServiceActive(clientToken, user.activeCaseLoadId))

      const eRollEnabled = req.featureFlags?.eRollRebuild

      res.render('pages/establishmentRollLanding', {
        ...rollCounts,
        sort,
        user,
        displayResidentialLink: useLocationsApi && eRollEnabled,
      })
    }
  }

  public getInToday(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const sort = getSortParam(req.query, 'timeArrived', 'descending')

      const arrivedPrisoners = await this.movementsService.getInTodayPrisoners(clientToken, user.activeCaseLoadId, sort)

      const selectedFilters = normaliseArrivalTypeFilters(req.query?.arrivalType)
      const filterableArrivedPrisoners = arrivedPrisoners.map(prisoner => ({
        ...prisoner,
        arrivalType:
          'arrivalType' in prisoner && typeof prisoner.arrivalType === 'string' ? prisoner.arrivalType : undefined,
      }))
      const filteredPrisoners = filterPrisonersByArrivalType(filterableArrivedPrisoners, selectedFilters)
      const appliedFilters = getAppliedArrivalTypeFilters(sort, selectedFilters)
      const clearFiltersHref = buildArrivalTypeFilterHref(sort, [])
      const totalResults = filteredPrisoners.length
      const totalPages = Math.ceil(totalResults / pageSize)
      const currentPage = getCurrentPage(req.query, totalPages)
      const startIndex = (currentPage - 1) * pageSize
      const prisonersForCurrentPage = filteredPrisoners.slice(startIndex, startIndex + pageSize)

      res.render('pages/inToday', {
        prisoners: prisonersForCurrentPage,
        establishmentRollCounts: {
          todayStats: {
            ...getArrivalTypeCounts(filterableArrivedPrisoners),
          },
        },
        sort,
        selectedFilters,
        appliedFilters,
        clearFiltersHref,
        currentPage,
        totalPages,
        totalResults,
        pageSize,
      })
    }
  }

  public getOutToday(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const sort = getSortParam(req.query, 'timeOut', 'descending')

      const prisonersOutToday = await this.movementsService.getOutTodayPrisoners(
        clientToken,
        user.activeCaseLoadId,
        sort,
      )

      const selectedFilters = normaliseDepartureTypeFilters(req.query?.departureType)
      const filterableOutPrisoners = prisonersOutToday.map(prisoner => {
        const departureTypeCode = getOutTodayDepartureTypeCode(prisoner)

        return {
          ...prisoner,
          departureTypeCode,
        }
      })

      const filteredPrisoners = filterPrisonersByDepartureType(filterableOutPrisoners, selectedFilters)
      const appliedFilters = getAppliedDepartureTypeFilters(sort, selectedFilters)
      const clearFiltersHref = buildDepartureTypeFilterHref(sort, [])
      const totalResults = filteredPrisoners.length
      const totalPages = Math.ceil(totalResults / pageSize)
      const currentPage = getCurrentPage(req.query, totalPages)
      const startIndex = (currentPage - 1) * pageSize

      res.render('pages/outToday', {
        prisoners: filteredPrisoners.slice(startIndex, startIndex + pageSize),
        establishmentRollCounts: {
          todayStats: {
            ...getDepartureTypeCounts(filterableOutPrisoners),
          },
        },
        sort,
        selectedFilters,
        appliedFilters,
        clearFiltersHref,
        currentPage,
        pageSize,
        totalPages,
        totalResults,
      })
    }
  }

  public getIncomingTransfers(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const sort = getSortParam(req.query, 'prisonerName', 'ascending')

      const prisonersIncomingTransfers = await this.movementsService.getIncomingTransfersPrisoners(
        clientToken,
        user.activeCaseLoadId,
        sort,
      )

      const totalResults = prisonersIncomingTransfers.length
      const totalPages = Math.ceil(prisonersIncomingTransfers.length / pageSize)
      const currentPage = getCurrentPage(req.query, totalPages)
      const startIndex = (currentPage - 1) * pageSize
      const prisonersForCurrentPage = prisonersIncomingTransfers.slice(startIndex, startIndex + pageSize)

      res.render('pages/incomingTransfers', {
        prisoners: prisonersForCurrentPage,
        prison: user.activeCaseLoad.description,
        sort,
        currentPage,
        pageSize,
        totalPages,
        totalResults,
      })
    }
  }

  public getInReception(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const sort = getSortParam(req.query, 'prisonerName', 'ascending')

      const prisonersIncomingTransfers = await this.movementsService.getInReceptionPrisoners(
        clientToken,
        user.activeCaseLoadId,
        sort,
      )

      const totalResults = prisonersIncomingTransfers.length
      const totalPages = Math.ceil(prisonersIncomingTransfers.length / pageSize)
      const currentPage = getCurrentPage(req.query, totalPages)
      const startIndex = (currentPage - 1) * pageSize
      const prisonersForCurrentPage = prisonersIncomingTransfers.slice(startIndex, startIndex + pageSize)

      res.render('pages/inReception', {
        prisoners: prisonersForCurrentPage,
        prison: user.activeCaseLoad.description,
        sort,
        currentPage,
        totalPages,
        totalResults,
        pageSize,
      })
    }
  }

  public getUnallocated(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware

      const unallocatedPrisoners = await this.movementsService.getNoCellAllocatedPrisoners(
        clientToken,
        user.activeCaseLoadId,
      )

      res.render('pages/noCellAllocated', {
        prisoners: unallocatedPrisoners,
        userCanAllocateCell: userHasRoles([Role.CellMove], user.userRoles),
      })
    }
  }

  public getCurrentlyOut(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { livingUnitId } = req.params as { livingUnitId: string }
      const { clientToken } = req.middleware
      const { user } = res.locals

      const useLocationsApi = await this.establishmentRollService.isResiLocationServiceActive(
        clientToken,
        user.activeCaseLoadId,
      )

      if (useLocationsApi) {
        const [prisonersCurrentlyOut, location] = await Promise.all([
          this.movementsService.getOffendersCurrentlyOutOfBed(clientToken, livingUnitId),
          this.locationService.getInternalLocationInfo(clientToken, livingUnitId),
        ])

        res.render('pages/currentlyOut', {
          prisoners: prisonersCurrentlyOut,
          locationName: location.localName ? location.localName : location.pathHierarchy,
        })
      } else {
        const [prisonersCurrentlyOut, location] = await Promise.all([
          this.movementsService.getOffendersCurrentlyOutOfLivingUnit(clientToken, livingUnitId),
          this.locationService.getLocationInfo(clientToken, livingUnitId),
        ])

        res.render('pages/currentlyOut', {
          prisoners: prisonersCurrentlyOut,
          locationName: location.userDescription ? location.userDescription : location.description,
        })
      }
    }
  }

  public getTotalCurrentlyOut(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware

      const prisonersCurrentlyOut = await this.movementsService.getOffendersCurrentlyOutTotal(
        clientToken,
        user.activeCaseLoadId,
      )

      res.render('pages/currentlyOut', {
        prisoners: prisonersCurrentlyOut,
        locationName: null,
      })
    }
  }

  public getOvernights(): RequestHandler {
    return async (req: Request, res: Response) => {
      const { user } = res.locals
      const { clientToken } = req.middleware
      const sort = getSortParam(req.query, 'timeDateDeparted', 'descending')

      const prisonersOutOvernight = await this.movementsService.getOvernightPrisoners(
        clientToken,
        user.activeCaseLoadId,
        sort,
      )

      const totalResults = prisonersOutOvernight.length
      const totalPages = Math.ceil(prisonersOutOvernight.length / pageSize)
      const currentPage = getCurrentPage(req.query, totalPages)
      const startIndex = (currentPage - 1) * pageSize
      const prisonersForCurrentPage = prisonersOutOvernight.slice(startIndex, startIndex + pageSize)

      res.render('pages/overnights', {
        currentPage,
        prisoners: prisonersForCurrentPage,
        prison: user.activeCaseLoad.description,
        sort,
        pageSize,
        totalPages,
        totalResults,
      })
    }
  }
}
