import { NextFunction, Request, Response } from 'express'
import EstablishmentRollController from './establishmentRollController'
import EstablishmentRollService from '../services/establishmentRollService'
import MovementsService from '../services/movementsService'
import LocationService from '../services/locationsService'
import config from '../config'

const establishmentRollService = {
  getEstablishmentRollCounts: jest.fn(),
  isResiLocationServiceActive: jest.fn(),
}
const movementsService = {
  getInTodayPrisoners: jest.fn(),
  getOutTodayPrisoners: jest.fn(),
  getOffendersCurrentlyOutOfBed: jest.fn(),
  getOffendersCurrentlyOutOfLivingUnit: jest.fn(),
  getInReceptionPrisoners: jest.fn(),
  getIncomingTransfersPrisoners: jest.fn(),
  getOvernightPrisoners: jest.fn(),
}
const locationService = {
  getInternalLocationInfo: jest.fn(),
  getLocationInfo: jest.fn(),
}

const user = {
  activeCaseLoadId: 'LEI',
  activeCaseLoad: { description: 'Leeds' },
  userRoles: [],
} as { activeCaseLoadId: string; activeCaseLoad: { description: string }; userRoles: string[] }

const mockReq = (params: Record<string, string> = {}) =>
  ({ middleware: { clientToken: 'token' }, params }) as unknown as Request

const mockRes = () =>
  ({
    locals: { user },
    render: jest.fn(),
  }) as unknown as Response

const mockNext = () => jest.fn() as NextFunction

describe('EstablishmentRollController', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getIncomingTransfers', () => {
    it('renders the incoming transfers page with prisoners from the active caseload', async () => {
      const prisoners = [{ prisonerNumber: 'A1234BC' }]
      movementsService.getIncomingTransfersPrisoners.mockResolvedValue(prisoners)
      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = { ...mockReq(), query: {} } as Request
      const res = mockRes()

      await controller.getIncomingTransfers()(req, res, mockNext())

      expect(movementsService.getIncomingTransfersPrisoners).toHaveBeenCalledWith(
        'token',
        'LEI',
        'prisonerName&direction=ascending',
      )
      expect(res.render).toHaveBeenCalledWith(
        'pages/incomingTransfers',
        expect.objectContaining({
          prisoners,
          prison: 'Leeds',
          sort: 'prisonerName&direction=ascending',
          totalResults: 1,
        }),
      )
    })
  })

  describe('getEstablishmentRoll', () => {
    it('sets useWorkingCapacity to true when forceUseLocationsApi is true', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(false)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getEstablishmentRoll(true)(req, res, next)

      expect(establishmentRollService.getEstablishmentRollCounts).toHaveBeenCalledWith('token', 'LEI', true)
      expect(establishmentRollService.isResiLocationServiceActive).not.toHaveBeenCalled()
      expect(res.render).toHaveBeenCalledWith(
        'pages/establishmentRoll',
        expect.objectContaining({
          useWorkingCapacity: true,
          returnPath: '/locations/',
        }),
      )
    })

    it('sets useWorkingCapacity to true when service reports active and forceUseLocationsApi is false', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(true)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getEstablishmentRoll(false)(req, res, next)

      expect(res.render).toHaveBeenCalledWith(
        'pages/establishmentRoll',
        expect.objectContaining({
          useWorkingCapacity: true,
          returnPath: '/',
        }),
      )
    })

    it('sets useWorkingCapacity to false when service reports inactive and forceUseLocationsApi is false', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(false)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getEstablishmentRoll(false)(req, res, next)

      expect(establishmentRollService.isResiLocationServiceActive).toHaveBeenCalledWith('token', 'LEI')
      expect(res.render).toHaveBeenCalledWith(
        'pages/establishmentRoll',
        expect.objectContaining({
          useWorkingCapacity: false,
        }),
      )
    })
  })

  describe('getInToday', () => {
    it('defaults sort to timeArrived&direction=descending when no query is provided', async () => {
      const arrivedPrisoners = [{ prisonerNumber: 'A1234BC' }]
      const establishmentRollCounts = {
        todayStats: { newAdmissions: 3 },
        totals: {},
        wings: [] as unknown[],
      }
      movementsService.getInTodayPrisoners.mockResolvedValue(arrivedPrisoners)
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue(establishmentRollCounts)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getInToday()(req, res, next)

      expect(movementsService.getInTodayPrisoners).toHaveBeenCalledWith(
        'token',
        'LEI',
        'timeArrived&direction=descending',
      )
      expect(establishmentRollService.getEstablishmentRollCounts).not.toHaveBeenCalled()
      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: [expect.objectContaining({ prisonerNumber: 'A1234BC', arrivalType: undefined })],
          establishmentRollCounts: {
            todayStats: {
              newAdmissions: 0,
              transfersIn: 0,
              returns: 0,
            },
          },
          sort: 'timeArrived&direction=descending',
          selectedFilters: [],
          appliedFilters: [],
          clearFiltersHref: '/in-today?sort=timeArrived&direction=descending',
        }),
      )
    })

    it('combines sort and direction query params when provided', async () => {
      movementsService.getInTodayPrisoners.mockResolvedValue([])
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({
        todayStats: {},
        totals: {},
        wings: [] as unknown[],
      })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { sort: 'lastName', direction: 'ascending' },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getInToday()(req, res, next)

      expect(movementsService.getInTodayPrisoners).toHaveBeenCalledWith('token', 'LEI', 'lastName&direction=ascending')
      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: [],
          establishmentRollCounts: {
            todayStats: {
              newAdmissions: 0,
              transfersIn: 0,
              returns: 0,
            },
          },
          sort: 'lastName&direction=ascending',
          selectedFilters: [],
          appliedFilters: [],
          clearFiltersHref: '/in-today?sort=lastName&direction=ascending',
        }),
      )
    })

    it('filters prisoners by selected arrival types and builds applied filters', async () => {
      const arrivedPrisoners = [
        { prisonerNumber: 'A1234BC', arrivalType: 'ADM' },
        { prisonerNumber: 'A1234BD', arrivalType: 'TRN' },
        { prisonerNumber: 'A1234BE', arrivalType: 'CRT' },
      ]

      movementsService.getInTodayPrisoners.mockResolvedValue(arrivedPrisoners)
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({
        todayStats: {},
        totals: {},
        wings: [] as unknown[],
      })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { arrivalType: ['newAdmissions', 'returns'] },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getInToday()(req, res, next)

      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: [
            expect.objectContaining({ prisonerNumber: 'A1234BC', arrivalType: 'ADM' }),
            expect.objectContaining({ prisonerNumber: 'A1234BE', arrivalType: 'CRT' }),
          ],
          establishmentRollCounts: {
            todayStats: {
              newAdmissions: 1,
              transfersIn: 1,
              returns: 1,
            },
          },
          sort: 'timeArrived&direction=descending',
          selectedFilters: ['newAdmissions', 'returns'],
          appliedFilters: [
            {
              text: 'New admissions',
              href: '/in-today?sort=timeArrived&direction=descending&arrivalType=returns',
            },
            {
              text: 'Returns',
              href: '/in-today?sort=timeArrived&direction=descending&arrivalType=newAdmissions',
            },
          ],
          clearFiltersHref: '/in-today?sort=timeArrived&direction=descending',
        }),
      )
    })

    it('paginates the filtered prisoner list', async () => {
      const { envPageSize } = config
      const arrivedPrisoners = [
        ...Array.from({ length: envPageSize * 2 }, (_, index) => ({
          prisonerNumber: `A${index}`,
          arrivalType: 'ADM',
        })),
        { prisonerNumber: 'B1', arrivalType: 'TRN' },
      ]
      movementsService.getInTodayPrisoners.mockResolvedValue(arrivedPrisoners)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = {
        ...mockReq(),
        query: { page: '2', arrivalType: 'newAdmissions' },
      } as unknown as Request
      const res = mockRes()

      await controller.getInToday()(req, res, mockNext())

      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: arrivedPrisoners.slice(envPageSize, envPageSize * 2),
          currentPage: 2,
          totalPages: 2,
          totalResults: envPageSize * 2,
          pageSize: envPageSize,
          selectedFilters: ['newAdmissions'],
        }),
      )
    })

    it('counts and filters separate arrivals for the same prisoner', async () => {
      movementsService.getInTodayPrisoners.mockResolvedValue([
        { prisonerNumber: 'A1234BC', movementTime: '10:53:25', arrivalType: 'TAP' },
        { prisonerNumber: 'A1234BC', movementTime: '09:20:00', arrivalType: 'ADM' },
      ])
      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = { ...mockReq(), query: { arrivalType: 'newAdmissions' } } as unknown as Request
      const res = mockRes()

      await controller.getInToday()(req, res, mockNext())

      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: [{ prisonerNumber: 'A1234BC', movementTime: '09:20:00', arrivalType: 'ADM' }],
          establishmentRollCounts: { todayStats: { newAdmissions: 1, transfersIn: 0, returns: 1 } },
        }),
      )
    })

    it('ignores non-string arrival type query values', async () => {
      const arrivedPrisoners = [{ prisonerNumber: 'A1234BC', arrivalType: 'ADM' }]

      movementsService.getInTodayPrisoners.mockResolvedValue(arrivedPrisoners)
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({
        todayStats: {},
        totals: {},
        wings: [] as unknown[],
      })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { arrivalType: ['newAdmissions', { unexpected: 'value' }] },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getInToday()(req, res, next)

      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          prisoners: [expect.objectContaining({ prisonerNumber: 'A1234BC', arrivalType: 'ADM' })],
          selectedFilters: ['newAdmissions'],
          appliedFilters: [
            {
              text: 'New admissions',
              href: '/in-today?sort=timeArrived&direction=descending',
            },
          ],
        }),
      )
    })

    it('counts arrivalType before movementType in the card totals', async () => {
      const arrivedPrisoners = [
        { prisonerNumber: 'A1234BC', movementType: 'ADM', arrivalType: 'TRN' },
        { prisonerNumber: 'A1234BD', arrivalType: 'ADM', movementType: 'TRN' },
        { prisonerNumber: 'A1234BE', movementType: 'CRT', arrivalType: 'CRT' },
      ]

      movementsService.getInTodayPrisoners.mockResolvedValue(arrivedPrisoners)
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({
        todayStats: {},
        totals: {},
        wings: [] as unknown[],
      })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getInToday()(req, res, next)

      expect(res.render).toHaveBeenCalledWith(
        'pages/inToday',
        expect.objectContaining({
          establishmentRollCounts: {
            todayStats: {
              newAdmissions: 1,
              transfersIn: 1,
              returns: 1,
            },
          },
        }),
      )
    })
  })

  describe('getCurrentlyOut', () => {
    it('uses locations-based endpoints when prison is active', async () => {
      const prisoners = [{ prisonerNumber: 'A1234BC' }]
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(true)
      movementsService.getOffendersCurrentlyOutOfBed.mockResolvedValue(prisoners)
      movementsService.getOffendersCurrentlyOutOfLivingUnit.mockResolvedValue([])
      locationService.getInternalLocationInfo.mockResolvedValue({ localName: 'Landing 1', pathHierarchy: 'A-1-1' })
      locationService.getLocationInfo.mockResolvedValue({ userDescription: 'Wing A', description: 'A-WING' })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq({ livingUnitId: '123' })
      const res = mockRes()
      const next = mockNext()

      await controller.getCurrentlyOut()(req, res, next)

      expect(establishmentRollService.isResiLocationServiceActive).toHaveBeenCalledWith('token', 'LEI')
      expect(res.render).toHaveBeenCalledWith('pages/currentlyOut', {
        prisoners,
        locationName: 'Landing 1',
      })
    })

    it('uses living-unit endpoints when prison is inactive', async () => {
      const prisoners = [{ prisonerNumber: 'A1234BC' }]
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(false)
      movementsService.getOffendersCurrentlyOutOfBed.mockResolvedValue([])
      movementsService.getOffendersCurrentlyOutOfLivingUnit.mockResolvedValue(prisoners)
      locationService.getInternalLocationInfo.mockResolvedValue({ localName: 'Landing 1', pathHierarchy: 'A-1-1' })
      locationService.getLocationInfo.mockResolvedValue({ userDescription: 'Wing A', description: 'A-WING' })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq({ livingUnitId: '123' })
      const res = mockRes()
      const next = mockNext()

      await controller.getCurrentlyOut()(req, res, next)

      expect(establishmentRollService.isResiLocationServiceActive).toHaveBeenCalledWith('token', 'LEI')
      expect(res.render).toHaveBeenCalledWith('pages/currentlyOut', {
        prisoners,
        locationName: 'Wing A',
      })
    })

    it('falls back to pathHierarchy when localName is not present', async () => {
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(true)
      movementsService.getOffendersCurrentlyOutOfBed.mockResolvedValue([])
      movementsService.getOffendersCurrentlyOutOfLivingUnit.mockResolvedValue([])
      locationService.getInternalLocationInfo.mockResolvedValue({ pathHierarchy: 'A-1-3' })
      locationService.getLocationInfo.mockResolvedValue({ userDescription: 'Wing A', description: 'A-WING' })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq({ livingUnitId: '123' })
      const res = mockRes()
      const next = mockNext()

      await controller.getCurrentlyOut()(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/currentlyOut', {
        prisoners: [],
        locationName: 'A-1-3',
      })
    })

    it('falls back to description when userDescription is not present', async () => {
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(false)
      movementsService.getOffendersCurrentlyOutOfBed.mockResolvedValue([])
      movementsService.getOffendersCurrentlyOutOfLivingUnit.mockResolvedValue([])
      locationService.getInternalLocationInfo.mockResolvedValue({ localName: 'Landing 1', pathHierarchy: 'A-1-1' })
      locationService.getLocationInfo.mockResolvedValue({ description: 'A-WING-DESC' })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq({ livingUnitId: '123' })
      const res = mockRes()
      const next = mockNext()

      await controller.getCurrentlyOut()(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/currentlyOut', {
        prisoners: [],
        locationName: 'A-WING-DESC',
      })
    })
  })

  describe('getEstablishmentRoll with feature flag rendering', () => {
    it('does not render overnights card when locations API is not used, even if the eRollRebuild flag is true', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(false)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()
      req.featureFlags = { eRollRebuild: true }

      await controller.getEstablishmentRoll(false)(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/establishmentRoll', {
        establishmentRollCounts: expect.any(Object),
        date: expect.anything(),
        useWorkingCapacity: false,
        displayOvernights: false,
        returnPath: '/',
      })
    })

    it('does not render overnights card when locations API is used if eRollRebuild flag is false', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(true)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()
      req.featureFlags = { eRollRebuild: false }

      await controller.getEstablishmentRoll(false)(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/establishmentRoll', {
        establishmentRollCounts: expect.any(Object),
        date: expect.anything(),
        useWorkingCapacity: true,
        displayOvernights: false,
        returnPath: '/',
      })
    })

    it('renders overnights card when locations API is used and eRollRebuild flag is true', async () => {
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({ todayStats: {}, totals: {}, wings: [] })
      establishmentRollService.isResiLocationServiceActive.mockResolvedValue(true)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()
      req.featureFlags = { eRollRebuild: true }

      await controller.getEstablishmentRoll(false)(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/establishmentRoll', {
        establishmentRollCounts: expect.any(Object),
        date: expect.anything(),
        useWorkingCapacity: true,
        displayOvernights: true,
        returnPath: '/',
      })
    })
  })

  describe('getOvernights', () => {
    it('defaults sort to timeDateDeparted&direction=descending when no query is provided', async () => {
      movementsService.getOvernightPrisoners.mockResolvedValue([])

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getOvernights()(req, res, next)

      expect(movementsService.getOvernightPrisoners).toHaveBeenCalledWith(
        'token',
        'LEI',
        'timeDateDeparted&direction=descending',
      )
      expect(res.render).toHaveBeenCalledWith('pages/overnights', {
        currentPage: 1,
        pageSize: config.envPageSize,
        prisoners: [],
        prison: 'Leeds',
        totalPages: 0,
        totalResults: 0,
        sort: 'timeDateDeparted&direction=descending',
      })
    })

    it('combines sort and direction query params when provided', async () => {
      movementsService.getOvernightPrisoners.mockResolvedValue([])

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { sort: 'reason', direction: 'ascending' },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getOvernights()(req, res, next)

      expect(movementsService.getOvernightPrisoners).toHaveBeenCalledWith('token', 'LEI', 'reason&direction=ascending')
      expect(res.render).toHaveBeenCalledWith('pages/overnights', {
        currentPage: 1,
        pageSize: config.envPageSize,
        prisoners: [],
        prison: 'Leeds',
        sort: 'reason&direction=ascending',
        totalPages: 0,
        totalResults: 0,
      })
    })

    it('renders only prisoners for the requested page', async () => {
      const { envPageSize } = config
      const prisoners = Array.from({ length: envPageSize * 2 }, (_, index) => ({ prisonerNumber: `A${index}` }))
      movementsService.getOvernightPrisoners.mockResolvedValue(prisoners)

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { page: '2' },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getOvernights()(req, res, next)

      expect(res.render).toHaveBeenCalledWith('pages/overnights', {
        currentPage: 2,
        pageSize: envPageSize,
        prisoners: prisoners.slice(envPageSize, envPageSize * 2),
        prison: 'Leeds',
        sort: 'timeDateDeparted&direction=descending',
        totalPages: 2,
        totalResults: envPageSize * 2,
      })
    })
  })

  describe('getInReception', () => {
    it('defaults sort to prisonerName&direction=ascending when no query is provided', async () => {
      movementsService.getInReceptionPrisoners.mockResolvedValue([])

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = mockReq()
      const res = mockRes()
      const next = mockNext()

      await controller.getInReception()(req, res, next)

      expect(movementsService.getInReceptionPrisoners).toHaveBeenCalledWith(
        'token',
        'LEI',
        'prisonerName&direction=ascending',
      )
      expect(res.render).toHaveBeenCalledWith('pages/inReception', {
        currentPage: 1,
        pageSize: config.envPageSize,
        prisoners: [],
        prison: 'Leeds',
        sort: 'prisonerName&direction=ascending',
        totalPages: 0,
        totalResults: 0,
      })
    })

    it('combines sort and direction query params when provided', async () => {
      movementsService.getInReceptionPrisoners.mockResolvedValue([])

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { sort: 'timeArrived', direction: 'descending' },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getInReception()(req, res, next)

      expect(movementsService.getInReceptionPrisoners).toHaveBeenCalledWith(
        'token',
        'LEI',
        'timeArrived&direction=descending',
      )
      expect(res.render).toHaveBeenCalledWith('pages/inReception', {
        currentPage: 1,
        pageSize: config.envPageSize,
        prisoners: [],
        prison: 'Leeds',
        sort: 'timeArrived&direction=descending',
        totalPages: 0,
        totalResults: 0,
      })
    })
  })

  describe('getOutToday', () => {
    it('paginates after filtering while keeping counts for all departures', async () => {
      const { envPageSize } = config
      const transfers = Array.from({ length: envPageSize + 2 }, (_, index) => ({
        prisonerNumber: `transfer-${index}`,
        departureTypeCode: 'TRN',
      }))
      movementsService.getOutTodayPrisoners.mockResolvedValue([
        { prisonerNumber: 'release', departureTypeCode: 'REL' },
        ...transfers,
      ])
      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = {
        ...mockReq(),
        query: { departureType: 'transferredOut', page: '2', sort: 'lastName', direction: 'ascending' },
      } as unknown as Request
      const res = mockRes()

      await controller.getOutToday()(req, res, mockNext())

      expect(movementsService.getOutTodayPrisoners).toHaveBeenCalledWith('token', 'LEI', 'lastName&direction=ascending')
      expect(res.render).toHaveBeenCalledWith(
        'pages/outToday',
        expect.objectContaining({
          prisoners: transfers.slice(envPageSize),
          currentPage: 2,
          pageSize: envPageSize,
          totalPages: 2,
          totalResults: envPageSize + 2,
          establishmentRollCounts: {
            todayStats: { temporaryAbsence: 0, atCourt: 0, released: 1, transferredOut: envPageSize + 2 },
          },
        }),
      )
    })

    it.each([
      ['invalid', 1],
      ['0', 1],
      ['999', 2],
    ])('handles requested page %s as page %i', async (page, expectedPage) => {
      const prisoners = Array.from({ length: config.envPageSize + 1 }, (_, index) => ({
        prisonerNumber: `prisoner-${index}`,
        departureTypeCode: 'TAP',
      }))
      movementsService.getOutTodayPrisoners.mockResolvedValue(prisoners)
      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = { ...mockReq(), query: { page } } as unknown as Request
      const res = mockRes()

      await controller.getOutToday()(req, res, mockNext())

      const start = (expectedPage - 1) * config.envPageSize
      expect(res.render).toHaveBeenCalledWith(
        'pages/outToday',
        expect.objectContaining({
          currentPage: expectedPage,
          totalPages: 2,
          totalResults: prisoners.length,
          prisoners: prisoners.slice(start, start + config.envPageSize),
        }),
      )
    })

    it('shows the first page when no departures match the filter', async () => {
      movementsService.getOutTodayPrisoners.mockResolvedValue([{ prisonerNumber: 'release', departureTypeCode: 'REL' }])
      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )
      const req = { ...mockReq(), query: { departureType: 'atCourt', page: '2' } } as unknown as Request
      const res = mockRes()

      await controller.getOutToday()(req, res, mockNext())

      expect(res.render).toHaveBeenCalledWith(
        'pages/outToday',
        expect.objectContaining({ prisoners: [], currentPage: 1, totalPages: 0, totalResults: 0 }),
      )
    })

    it('filters prisoners by selected departure types and builds applied filters', async () => {
      const outPrisoners = [
        { prisonerNumber: 'A1234BC', departureTypeCode: 'TAP' },
        { prisonerNumber: 'A1234BD', departureTypeCode: 'REL' },
        { prisonerNumber: 'A1234BE', lastMovementTypeCode: 'TRN' },
      ]

      movementsService.getOutTodayPrisoners.mockResolvedValue(outPrisoners)
      establishmentRollService.getEstablishmentRollCounts.mockResolvedValue({
        todayStats: {},
        totals: {},
        wings: [] as unknown[],
      })

      const controller = new EstablishmentRollController(
        establishmentRollService as unknown as EstablishmentRollService,
        movementsService as unknown as MovementsService,
        locationService as unknown as LocationService,
      )

      const req = {
        ...mockReq(),
        query: { departureType: ['temporaryAbsence', 'transferredOut'] },
      } as unknown as Request
      const res = mockRes()
      const next = mockNext()

      await controller.getOutToday()(req, res, next)

      expect(res.render).toHaveBeenCalledWith(
        'pages/outToday',
        expect.objectContaining({
          prisoners: [
            expect.objectContaining({ prisonerNumber: 'A1234BC', departureTypeCode: 'TAP' }),
            expect.objectContaining({ prisonerNumber: 'A1234BE', departureTypeCode: 'TRN' }),
          ],
          establishmentRollCounts: {
            todayStats: {
              temporaryAbsence: 1,
              atCourt: 0,
              released: 1,
              transferredOut: 1,
            },
          },
          sort: 'timeOut&direction=descending',
          selectedFilters: ['temporaryAbsence', 'transferredOut'],
          appliedFilters: [
            {
              text: 'Temporary absence',
              href: '/out-today?sort=timeOut&direction=descending&departureType=transferredOut',
            },
            {
              text: 'Transferred out',
              href: '/out-today?sort=timeOut&direction=descending&departureType=temporaryAbsence',
            },
          ],
          clearFiltersHref: '/out-today?sort=timeOut&direction=descending',
        }),
      )
    })
  })
})
