import type { Express } from 'express'
import request from 'supertest'
import { type AuditService } from '@ministryofjustice/hmpps-audit-client'
import { appWithAllRoutes, user } from './testutils/appSetup'

const auditService = {
  logAuditEvent: jest.fn(),
  logPageView: jest.fn(),
} as unknown as jest.Mocked<AuditService>

let app: Express

beforeEach(() => {
  auditService.logAuditEvent.mockResolvedValue(undefined)
  auditService.logPageView.mockResolvedValue(undefined)
  app = appWithAllRoutes({
    services: {
      auditService,
    },
    userSupplier: () => user,
  })
})

afterEach(() => {
  jest.resetAllMocks()
})

describe('GET /', () => {
  it('should render index page', () => {
    return request(app).get('/').expect('Content-Type', /html/)
  })

  it('should audit only an access attempt when the page fails', async () => {
    await request(app).get('/')

    expect(auditService.logAuditEvent).toHaveBeenCalledTimes(1)
    expect(auditService.logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        what: 'VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT',
        who: user.username,
        details: { pageUrl: '/', userUuid: user.userUuid },
      }),
      expect.anything(),
    )
  })
})

describe('GET /arrived-today', () => {
  it('should redirect to the in today page', () => {
    return request(app).get('/arrived-today').expect(302).expect('Location', '/in-today')
  })
})

describe('GET an unknown url', () => {
  it('should audit a page view access attempt', async () => {
    await request(app).get('/invalid-url')

    expect(auditService.logAuditEvent).toHaveBeenCalledTimes(1)
    expect(auditService.logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        what: 'VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT',
        details: { pageUrl: '/invalid-url', userUuid: user.userUuid },
      }),
      expect.anything(),
    )
  })
})
