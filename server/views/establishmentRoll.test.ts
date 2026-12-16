import express from 'express'
import nunjucksSetup from '../utils/nunjucksSetup'
import config from '../config'

describe('establishment roll view', () => {
  it.each([
    ['/', true],
    ['/locations/', true],
    ['/', false],
  ])('renders inactive cell links for %s with working capacity %s', async (returnPath, useWorkingCapacity) => {
    const app = express()
    nunjucksSetup(app)
    const html = await new Promise<string>((resolve, reject) => {
      app.render(
        'pages/establishmentRoll',
        {
          date: new Date('2026-01-01'),
          user: { activeCaseLoadId: 'MDI' },
          feComponents: {},
          useWorkingCapacity,
          returnPath,
          establishmentRollCounts: {
            todayStats: {},
            totals: {},
            wings: [
              {
                locationId: 'wing-id',
                locationCode: 'A',
                rollCount: { outOfOrder: 2 },
                subLocations: [
                  { locationId: 'landing-id', locationCode: 'A-1', rollCount: { outOfOrder: 1 }, subLocations: [] },
                  { locationId: 'empty-id', locationCode: 'A-2', rollCount: { outOfOrder: 0 }, subLocations: [] },
                ],
              },
            ],
          },
        },
        (error, rendered) => (error ? reject(error) : resolve(rendered)),
      )
    })

    const links = [...html.matchAll(/href="([^"]*\/save-backlink\?[^"]*)"/g)].map(match => new URL(match[1]))
    if (!useWorkingCapacity) {
      expect(links).toHaveLength(0)
      return
    }

    expect(links).toHaveLength(2)
    expect(links.map(url => url.origin + url.pathname)).toEqual([
      `${config.serviceUrls.locationsInsidePrison}/save-backlink`,
      `${config.serviceUrls.locationsInsidePrison}/save-backlink`,
    ])
    expect(links.map(url => Object.fromEntries(url.searchParams))).toEqual(
      ['wing-id', 'landing-id'].map(id => ({
        service: 'prison-roll-count',
        backLinkText: 'Back to Establishment Roll',
        returnPath,
        redirectPath: `/MDI/${id}/inactive-cells/`,
      })),
    )
  })
})
