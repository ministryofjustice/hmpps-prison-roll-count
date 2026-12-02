import EstablishmentRollService from './establishmentRollService'
import prisonApiClientMock from '../test/mocks/prisonApiClientMock'
import prisonRollCountMock from '../mocks/prisonRollCountMock'
import prisonRollCountForWingNoSpurMock from '../mocks/prisonRollCountForWingNoSpurMock'
import prisonRollCountForWingWithSpurMock from '../mocks/prisonRollCountForWingWithSpurMock'
import prisonEstablishmentRollSummaryMock from '../mocks/prisonRollCountSummaryMock'
import locationsInsidePrisonApiClientMock from '../test/mocks/locationsInsidePrisonApiClientMock'
import { ResidentialLocation } from '../data/interfaces/prisonRollCount'

describe('establishmentRollService', () => {
  let establishmentRollService: EstablishmentRollService

  beforeEach(() => {
    jest.clearAllMocks()
    locationsInsidePrisonApiClientMock.getPrisonersAtLocation = jest.fn().mockResolvedValue([])
    locationsInsidePrisonApiClientMock.getPrisonersInPrison = jest.fn().mockResolvedValue([])
    locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy = jest.fn().mockResolvedValue([])
    establishmentRollService = new EstablishmentRollService(
      () => prisonApiClientMock,
      () => locationsInsidePrisonApiClientMock,
    )
  })

  describe('getEstablishmentRollCounts', () => {
    beforeEach(() => {
      prisonApiClientMock.getPrisonRollCount = jest.fn().mockResolvedValueOnce(prisonRollCountMock)
      prisonApiClientMock.getMovementsIn = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementDateTime: '2024-05-10',
        },
      ])
      prisonApiClientMock.getMovementsOut = jest.fn().mockResolvedValue([])
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'TRN',
        },
      ])
      locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
        .fn()
        .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'INACTIVE' })
    })

    it('should return data from API for the today stats', async () => {
      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual({
        unlockRoll: 100,
        inToday: 300,
        outToday: 600,
        currentRoll: 200,
        unassignedIn: 400,
        incomingTransfers: 500,
        noCellAllocated: 700,
        overnights: 800,
      })
    })

    it('should count a prisoner as a transfer when one of their last two movementTypes is TRN', async () => {
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-10',
          movementTime: '12:00',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'TRN',
          movementDate: '2024-05-10',
          movementTime: '10:00',
        },
      ])

      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual(
        expect.objectContaining({
          unlockRoll: 100,
          inToday: 300,
          outToday: 600,
          currentRoll: 200,
          unassignedIn: 400,
          incomingTransfers: 500,
          noCellAllocated: 700,
          overnights: 800,
        }),
      )
    })

    it('should count duplicate arrivals separately when the same offender appears more than once in movements', async () => {
      prisonApiClientMock.getMovementsIn = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementDateTime: '2024-05-10T12:00:00',
        },
        {
          offenderNo: 'A1234AA',
          movementDateTime: '2024-05-10T13:00:00',
        },
      ])
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-10',
          movementTime: '13:00',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-10',
          movementTime: '12:00',
        },
      ])

      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual(
        expect.objectContaining({
          unlockRoll: 100,
          inToday: 300,
          outToday: 600,
          currentRoll: 200,
          unassignedIn: 400,
          incomingTransfers: 500,
          noCellAllocated: 700,
          overnights: 800,
        }),
      )
    })

    it('should count a prisoner as a transfer when recent movements are returned as TRN then ADM', async () => {
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'TRN',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
        },
      ])

      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual(
        expect.objectContaining({
          unlockRoll: 100,
          inToday: 300,
          outToday: 600,
          currentRoll: 200,
          unassignedIn: 400,
          incomingTransfers: 500,
          noCellAllocated: 700,
          overnights: 800,
        }),
      )
    })

    it('should count a prisoner as a transfer when history is returned oldest-first', async () => {
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-08',
          movementTime: '08:00',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-09',
          movementTime: '09:00',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'TRN',
          movementDate: '2024-05-10',
          movementTime: '10:00',
        },
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementDate: '2024-05-10',
          movementTime: '12:00',
        },
      ])

      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual(
        expect.objectContaining({
          unlockRoll: 100,
          inToday: 300,
          outToday: 600,
          currentRoll: 200,
          unassignedIn: 400,
          incomingTransfers: 500,
          noCellAllocated: 700,
          overnights: 800,
        }),
      )
    })

    it('should count a prisoner as a transfer when Prison API returns ADM with a transfer-related reason', async () => {
      prisonApiClientMock.getRecentMovements = jest.fn().mockResolvedValue([
        {
          offenderNo: 'A1234AA',
          movementType: 'ADM',
          movementReason: 'Transfer In from Other Establishment',
          movementReasonDescription: 'Transfer In from Other Establishment',
        },
      ])

      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.todayStats).toEqual(
        expect.objectContaining({
          unlockRoll: 100,
          inToday: 300,
          outToday: 600,
          currentRoll: 200,
          unassignedIn: 400,
          incomingTransfers: 500,
          noCellAllocated: 700,
          overnights: 800,
        }),
      )
    })

    it('should return data from API for the total stats', async () => {
      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.totals).toEqual({
        bedsInUse: 10,
        currentlyInCell: 20,
        currentlyOut: 30,
        netVacancies: 50,
        outOfOrder: 60,
        workingCapacity: 40,
      })
    })

    it('should return wing data from API', async () => {
      const establishmentRollCounts = await establishmentRollService.getEstablishmentRollCounts('token', 'LEI')

      expect(establishmentRollCounts.wings).toEqual(prisonRollCountMock.locations)
    })
    it('should use the prisonAPI to get roll count when resiLocationServiceActive is INACTIVE and forceUseLocationsApi is false', async () => {
      await establishmentRollService.getEstablishmentRollCounts('token', 'LEI', false)
      expect(prisonApiClientMock.getPrisonRollCount).toHaveBeenCalledWith('LEI')
      expect(locationsInsidePrisonApiClientMock.getPrisonRollCount).not.toHaveBeenCalled()
    })

    it('should use the locations API to get roll count when forceUseLocationsApi is true', async () => {
      prisonApiClientMock.getPrisonRollCount = jest.fn()
      locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
        .fn()
        .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'INACTIVE' })
      locationsInsidePrisonApiClientMock.getPrisonRollCount = jest.fn().mockResolvedValue(prisonRollCountMock)

      await establishmentRollService.getEstablishmentRollCounts('token', 'LEI', true)

      expect(locationsInsidePrisonApiClientMock.getPrisonRollCount).toHaveBeenCalledWith('LEI')
      expect(prisonApiClientMock.getPrisonRollCount).not.toHaveBeenCalled()
    })

    it('should use the locations API to get roll count when resiLocationServiceActive is ACTIVE', async () => {
      prisonApiClientMock.getPrisonRollCount = jest.fn()
      locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
        .fn()
        .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'ACTIVE' })
      locationsInsidePrisonApiClientMock.getPrisonRollCount = jest.fn().mockResolvedValue(prisonRollCountMock)

      await establishmentRollService.getEstablishmentRollCounts('token', 'LEI', true)

      expect(locationsInsidePrisonApiClientMock.getPrisonRollCount).toHaveBeenCalledWith('LEI')
      expect(prisonApiClientMock.getPrisonRollCount).not.toHaveBeenCalled()
    })
  })

  describe('isResiLocationServiceActive', () => {
    it('should return true when resiLocationServiceActive is ACTIVE', async () => {
      locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
        .fn()
        .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'ACTIVE' })

      const result = await establishmentRollService.isResiLocationServiceActive('token', 'LEI')

      expect(result).toBe(true)
      expect(locationsInsidePrisonApiClientMock.getPrisonConfiguration).toHaveBeenCalledWith('LEI')
    })

    it('should return false when resiLocationServiceActive is INACTIVE', async () => {
      locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
        .fn()
        .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'INACTIVE' })

      const result = await establishmentRollService.isResiLocationServiceActive('token', 'LEI')

      expect(result).toBe(false)
      expect(locationsInsidePrisonApiClientMock.getPrisonConfiguration).toHaveBeenCalledWith('LEI')
    })
  })

  describe('getLandingRollCounts', () => {
    describe('Two levels of hierarchy', () => {
      beforeEach(() => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'INACTIVE' })
        prisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingNoSpurMock)
      })

      it('should call api with wingId', async () => {
        await establishmentRollService.getLandingRollCounts('token', 'LEI', '13075', '13076')
        expect(prisonApiClientMock.getPrisonRollCountForLocation).toHaveBeenCalledWith('LEI', '13075')
        expect(locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation).not.toHaveBeenCalled()
        expect(locationsInsidePrisonApiClientMock.getPrisonersInPrison).toHaveBeenCalledWith('LEI')
        expect(locationsInsidePrisonApiClientMock.getPrisonersAtLocation).not.toHaveBeenCalled()
        expect(locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy).not.toHaveBeenCalled()
      })

      it('should return the wing name', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
        )
        expect(establishmentRollCounts.wingName).toEqual('E')
      })

      it('should return the landing name', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
        )
        expect(establishmentRollCounts.landingName).toEqual('3')
      })

      it('should return the roll counts for cells within requested landing', async () => {
        const establishmentRollCounts1 = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
          'cellLocationCode&direction=ascending',
        )

        const establishmentRollCounts2 = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13104',
          'cellLocationCode&direction=ascending',
        )

        const expectedLandingOne = [...prisonRollCountForWingNoSpurMock.locations[0].subLocations[0].subLocations].sort(
          (a, b) => a.locationCode.localeCompare(b.locationCode, 'en', { ignorePunctuation: true }),
        )
        const expectedLandingTwo = [...prisonRollCountForWingNoSpurMock.locations[0].subLocations[1].subLocations].sort(
          (a, b) => a.locationCode.localeCompare(b.locationCode, 'en', { ignorePunctuation: true }),
        )

        expect(establishmentRollCounts1.cellRollCounts).toMatchObject(expectedLandingOne)
        expect(establishmentRollCounts2.cellRollCounts).toMatchObject(expectedLandingTwo)
      })

      it('should sort cells by location code when requested', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
          'cellLocationCode&direction=ascending',
        )

        const locationCodes = establishmentRollCounts.cellRollCounts.map(cell => cell.locationCode)
        const sortedLocationCodes = [...locationCodes].sort((left, right) =>
          left.localeCompare(right, 'en', { ignorePunctuation: true }),
        )
        expect(locationCodes).toEqual(sortedLocationCodes)
      })

      it('should sort cells by beds available when requested', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
          'bedsAvailable&direction=ascending',
        )

        const bedsAvailable = establishmentRollCounts.cellRollCounts.map(cell => cell.bedsAvailable)
        expect(bedsAvailable).toEqual([...bedsAvailable].sort((left, right) => left - right))
      })

      it('should sort cells by csra when requested', async () => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'ACTIVE' })
        locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingNoSpurMock)

        const landingCells = prisonRollCountForWingNoSpurMock.locations[0].subLocations[0].subLocations
        const makePrisoner = (prisonerNumber: string, csra: string) => ({
          prisonerNumber,
          firstName: 'Test',
          lastName: 'Prisoner',
          dateOfBirth: '1990-01-01',
          gender: 'Male',
          ethnicity: 'White',
          youthOffender: false,
          maritalStatus: 'Single',
          religion: 'None',
          nationality: 'British',
          status: 'ACTIVE IN',
          mostSeriousOffence: 'Test offence',
          restrictedPatient: false,
          csra,
        })

        locationsInsidePrisonApiClientMock.getPrisonersAtLocation = jest.fn().mockResolvedValue(
          landingCells.map((cell, index) => {
            let csra = 'C'
            if (cell.fullLocationPath === 'E-3-013') csra = 'A'
            else if (cell.fullLocationPath === 'E-3-014') csra = 'B'

            return {
              cellLocation: cell.fullLocationPath,
              prisoners: [makePrisoner(`A1234B${index}`, csra)],
            }
          }),
        )

        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
          'csra&direction=ascending',
        )

        expect(establishmentRollCounts.cellRollCounts[0].fullLocationPath).toEqual('E-3-013')
        expect(establishmentRollCounts.cellRollCounts[1].fullLocationPath).toEqual('E-3-014')
      })

      it('should use locations API when resiLocationServiceActive is ACTIVE', async () => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'ACTIVE' })
        locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingNoSpurMock)
        prisonApiClientMock.getPrisonRollCountForLocation = jest.fn()

        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
        )

        expect(locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation).toHaveBeenCalledWith('LEI', '13075')
        expect(locationsInsidePrisonApiClientMock.getPrisonersAtLocation).toHaveBeenCalledWith('13075')
        expect(locationsInsidePrisonApiClientMock.getPrisonersInPrison).not.toHaveBeenCalled()
        expect(prisonApiClientMock.getPrisonRollCountForLocation).not.toHaveBeenCalled()
        expect(establishmentRollCounts.useWorkingCapacity).toBe(true)
      })

      it('includes inactive cells from the landing hierarchy without duplicating active roll counts', async () => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'LEI', resiLocationServiceActive: 'ACTIVE' })
        locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingNoSpurMock)
        const landing = prisonRollCountForWingNoSpurMock.locations[0].subLocations[0]
        const existingCell = landing.subLocations[0]
        locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy = jest.fn().mockResolvedValue([
          { ...existingCell, status: 'ACTIVE' },
          {
            locationId: 'inactive-cell',
            locationType: 'CELL',
            locationCode: '000',
            fullLocationPath: `${landing.fullLocationPath}-000`,
            status: 'INACTIVE',
          },
          { ...existingCell, status: 'INACTIVE' },
          { locationId: 'archived-cell', locationType: 'CELL', status: 'ARCHIVED' },
          { locationId: 'inactive-room', locationType: 'LANDING', status: 'INACTIVE' },
        ])

        const result = await establishmentRollService.getLandingRollCounts('token', 'LEI', '13075', '13076')

        expect(locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy).toHaveBeenCalledWith(
          'LEI',
          landing.fullLocationPath,
        )
        expect(result.cellRollCounts).toHaveLength(landing.subLocations.length + 1)
        expect(result.cellRollCounts[0]).toMatchObject({
          locationId: 'inactive-cell',
          bedsAvailable: null,
          inactive: true,
        })
        expect(result.cellRollCounts.filter(cell => cell.locationId === existingCell.locationId)).toHaveLength(1)

        const sortedByBeds = await establishmentRollService.getLandingRollCounts(
          'token',
          'LEI',
          '13075',
          '13076',
          'bedsAvailable&direction=descending',
        )
        expect(sortedByBeds.cellRollCounts.at(-1)?.locationId).toBe('inactive-cell')
      })
    })

    describe('Beds available', () => {
      const cell = (
        locationCode: string,
        workingCapacity: number,
        maxCapacity: number | undefined,
        bedsInUse: number,
      ) => ({
        locationId: `cell-${locationCode}`,
        locationType: 'CELL',
        locationCode,
        fullLocationPath: `R-0-${locationCode}`,
        certified: true,
        rollCount: {
          bedsInUse,
          currentlyInCell: bedsInUse,
          currentlyOut: 0,
          workingCapacity,
          maxCapacity,
          netVacancies: workingCapacity - bedsInUse,
          outOfOrder: 0,
        },
        subLocations: [] as ResidentialLocation[],
      })

      const givenWingWithCells = (resiLocationServiceActive: string, cells: ReturnType<typeof cell>[]) => {
        const rollCountForWing = {
          locations: [
            {
              locationId: 'wing',
              locationType: 'WING',
              locationCode: 'R',
              fullLocationPath: 'R',
              certified: true,
              subLocations: [
                {
                  locationId: 'landing',
                  locationType: 'LAND',
                  locationCode: '0',
                  fullLocationPath: 'R-0',
                  certified: true,
                  subLocations: cells,
                },
              ],
            },
          ],
        }
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'ESI', resiLocationServiceActive })
        prisonApiClientMock.getPrisonRollCountForLocation = jest.fn().mockResolvedValue(rollCountForWing)
        locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation = jest.fn().mockResolvedValue(rollCountForWing)
      }

      const bedsAvailableByCell = async () => {
        const { cellRollCounts } = await establishmentRollService.getLandingRollCounts(
          'token',
          'ESI',
          'wing',
          'landing',
        )
        return Object.fromEntries(
          cellRollCounts.map(cellRollCount => [cellRollCount.locationCode, cellRollCount.bedsAvailable]),
        )
      }

      it('should use maximum capacity when a prison not using the residential locations service has no working capacity', async () => {
        givenWingWithCells('INACTIVE', [cell('002', 0, 4, 3)])

        expect(await bedsAvailableByCell()).toEqual({ '002': 1 })
      })

      it('should use working capacity when a prison not using the residential locations service has one', async () => {
        givenWingWithCells('INACTIVE', [cell('003', 2, 4, 1)])

        expect(await bedsAvailableByCell()).toEqual({ '003': 1 })
      })

      it('should treat a missing maximum capacity as 0', async () => {
        givenWingWithCells('INACTIVE', [cell('004', 0, undefined, 2)])

        expect(await bedsAvailableByCell()).toEqual({ '004': -2 })
      })

      it('should always use working capacity for a prison using the residential locations service', async () => {
        givenWingWithCells('ACTIVE', [cell('002', 0, 4, 3), cell('003', 2, 4, 1)])

        expect(await bedsAvailableByCell()).toEqual({ '002': -3, '003': 1 })
      })
    })

    describe('Three levels of hierarchy', () => {
      beforeEach(() => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'HOI', resiLocationServiceActive: 'INACTIVE' })
        prisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingWithSpurMock)
      })

      it('should call api with wingId', async () => {
        await establishmentRollService.getLandingRollCounts('token', 'HOI', '39255', '39270')
        expect(prisonApiClientMock.getPrisonRollCountForLocation).toHaveBeenCalledWith('HOI', '39255')
        expect(locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation).not.toHaveBeenCalled()
      })

      it('should return the wing name', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'HOI',
          '39255',
          '39270',
        )
        expect(establishmentRollCounts.wingName).toEqual('2')
      })

      it('should return the spur name', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'HOI',
          '39255',
          '39270',
        )
        expect(establishmentRollCounts.spurName).toEqual('1')
      })

      it('should return the landing name', async () => {
        const establishmentRollCounts = await establishmentRollService.getLandingRollCounts(
          'token',
          'HOI',
          '39255',
          '39270',
        )
        expect(establishmentRollCounts.landingName).toEqual('B')
      })

      it('should return the roll counts for cells within requested landing', async () => {
        const establishmentRollCounts1 = await establishmentRollService.getLandingRollCounts(
          'token',
          'HOI',
          '39255',
          '39270',
          'cellLocationCode&direction=ascending',
        )

        const expectedCells = [
          ...prisonRollCountForWingWithSpurMock.locations[0].subLocations[0].subLocations[1].subLocations,
        ].sort((a, b) => a.locationCode.localeCompare(b.locationCode, 'en', { ignorePunctuation: true }))

        expect(establishmentRollCounts1.cellRollCounts).toMatchObject(expectedCells)
      })

      it('includes inactive cells on a landing beneath a spur', async () => {
        locationsInsidePrisonApiClientMock.getPrisonConfiguration = jest
          .fn()
          .mockResolvedValue({ prisonId: 'HOI', resiLocationServiceActive: 'ACTIVE' })
        locationsInsidePrisonApiClientMock.getPrisonRollCountForLocation = jest
          .fn()
          .mockResolvedValue(prisonRollCountForWingWithSpurMock)
        const landing = prisonRollCountForWingWithSpurMock.locations[0].subLocations[0].subLocations[1]
        locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy = jest.fn().mockResolvedValue([
          {
            locationId: 'inactive-cell',
            locationType: 'CELL',
            locationCode: '999',
            fullLocationPath: `${landing.fullLocationPath}-999`,
            status: 'INACTIVE',
          },
        ])

        const result = await establishmentRollService.getLandingRollCounts('token', 'HOI', '39255', '39270')

        expect(locationsInsidePrisonApiClientMock.getResidentialLocationsHierarchy).toHaveBeenCalledWith(
          'HOI',
          landing.fullLocationPath,
        )
        expect(result.cellRollCounts).toContainEqual(
          expect.objectContaining({ locationId: 'inactive-cell', inactive: true, bedsAvailable: null }),
        )
      })
    })
  })

  describe('getEstablishmentRollSummary', () => {
    it('should call the prisonApiClient with the correct parameters', async () => {
      await establishmentRollService.getEstablishmentRollSummary('token', 'LEI')
      expect(prisonApiClientMock.getPrisonRollCountSummary).toHaveBeenCalledWith('LEI')
    })

    it('should return the data from the API', async () => {
      prisonApiClientMock.getPrisonRollCountSummary = jest.fn().mockResolvedValue(prisonEstablishmentRollSummaryMock)
      const establishmentRollSummary = await establishmentRollService.getEstablishmentRollSummary('token', 'LEI')
      expect(establishmentRollSummary).toEqual(prisonEstablishmentRollSummaryMock)
    })
  })
})
