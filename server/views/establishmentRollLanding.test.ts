import express from 'express'
import nunjucksSetup from '../utils/nunjucksSetup'

describe('establishment roll landing view', () => {
  it.each([true, false])('renders inactive cells with and without residential links', async displayResidentialLink => {
    const app = express()
    nunjucksSetup(app)
    const html = await new Promise<string>((resolve, reject) => {
      app.render(
        'pages/establishmentRollLanding',
        {
          wingName: 'A',
          landingName: '1',
          wingId: 'wing',
          landingId: 'landing',
          user: { activeCaseLoadId: 'MDI' },
          feComponents: {},
          displayResidentialLink,
          cellRollCounts: [
            {
              locationId: 'inactive',
              locationCode: '001',
              fullLocationPath: 'A-1-001',
              bedsAvailable: null,
              inactive: true,
            },
            {
              locationId: 'occupied',
              locationCode: '002',
              fullLocationPath: 'A-1-002',
              bedsAvailable: null,
              inactive: true,
            },
            {
              locationId: 'active',
              locationCode: '003',
              fullLocationPath: 'A-1-003',
              bedsAvailable: 1,
              inactive: false,
            },
          ],
          prisonersByCell: {
            'A-1-002': [{ prisonerNumber: 'A1234BC', firstName: 'Test', lastName: 'Person', inOutStatus: 'IN' }],
          },
        },
        (error, rendered) => (error ? reject(error) : resolve(rendered)),
      )
    })

    expect(html.match(/>Inactive<\/span>/g)).toHaveLength(2)
    expect(html.match(/>Not applicable<\/td>/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html).toContain('No occupants')
    expect(html).toContain('A1234BC')
    expect(html).toContain('001')
    expect(html).toContain('002')
    expect(html).toContain('003')
    expect(html).not.toContain('>test<')
  })
})
