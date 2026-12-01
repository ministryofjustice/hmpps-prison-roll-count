import type { AuditService } from '@ministryofjustice/hmpps-audit-client'
import express from 'express'
import request from 'supertest'

import type { HmppsUser } from '../interfaces/hmppsUser'
import auditPageView from './auditPageView'

const auditService = {
  logAuditEvent: jest.fn(),
} as unknown as jest.Mocked<AuditService>

const renderedHtml = '<html lang="en">page</html>'
const userUuid = '11111111-1111-1111-1111-111111111111'

/**
 * Minimal app mirroring app.ts’ ordering: user first, then the audit middleware, then routes.
 *
 * `res.render` is stubbed *before* the audit middleware so that the middleware wraps the stub,
 * exactly as it wraps the real nunjucks renderer in the running app.
 */
function appWithAuditing({
  username = 'test-user',
  renderFails = false,
}: { username?: string | null; renderFails?: boolean } = {}): express.Express {
  const app = express()

  app.use((req, res, next) => {
    req.id = 'request-id'
    res.locals.user = username ? ({ username, userUuid } as unknown as HmppsUser) : undefined
    res.render = ((_view: string, _options?: object, callback?: (err: Error, html: string) => void) => {
      const error = renderFails ? new Error('render failed') : null
      if (callback) {
        callback(error, renderedHtml)
      } else if (error) {
        next(error)
      } else {
        res.send(renderedHtml)
      }
    }) as typeof res.render
    next()
  })

  app.get('*any', auditPageView(auditService))

  app.get('/', (_req, res) => res.render('pages/index'))
  app.get('/in-today', (_req, res) => res.render('pages/inToday'))
  app.get('/prisonerImage/:prisonerNumber', (_req, res) => res.send('image'))
  app.get('/assets/app.js', (_req, res) => res.send('script'))
  app.get('/redirects', (_req, res) => res.redirect('/'))
  app.get('/rendered-for-someone-else', (_req, res) => {
    res.render('pages/fragment', {}, (_err: Error, html: string) => res.send(`wrapped ${html}`))
  })
  app.post('/', (_req, res) => res.render('pages/index'))

  app.use((_error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).render('pages/error')
  })

  return app
}

/** audit events logged, in the order the audit service saw them */
function loggedEvents() {
  return auditService.logAuditEvent.mock.calls.map(([event]) => event.what)
}

beforeEach(() => {
  auditService.logAuditEvent.mockReset()
  auditService.logAuditEvent.mockResolvedValue(undefined)
})

describe('auditPageView', () => {
  it('logs a page view and an access attempt when a page renders', async () => {
    await request(appWithAuditing()).get('/in-today').expect(200).expect(renderedHtml)

    expect(loggedEvents()).toEqual(['VIEW_PRISON_ROLL_COUNT_PAGE_SUCCESS', 'VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT'])
  })

  it('passes the username, correlation id, user UUID and page url to the audit service', async () => {
    await request(appWithAuditing()).get('/in-today?sort=name').expect(200)

    expect(auditService.logAuditEvent).toHaveBeenCalledWith(
      {
        what: 'VIEW_PRISON_ROLL_COUNT_PAGE_SUCCESS',
        who: 'test-user',
        correlationId: 'request-id',
        subjectType: 'NOT_APPLICABLE',
        details: { userUuid, pageUrl: '/in-today?sort=name' },
      },
      { throwOnError: false, logOnError: true },
    )
  })

  it('does not audit prisoner photos, which the movement lists load for every prisoner', async () => {
    await request(appWithAuditing()).get('/prisonerImage/A1234BC').expect(200)

    expect(auditService.logAuditEvent).not.toHaveBeenCalled()
  })

  it('does not audit static assets', async () => {
    await request(appWithAuditing()).get('/assets/app.js').expect(200)

    expect(auditService.logAuditEvent).not.toHaveBeenCalled()
  })

  it('logs only an attempt when a request does not render a page', async () => {
    await request(appWithAuditing()).get('/no-such-page').expect(404)

    expect(loggedEvents()).toEqual(['VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT'])
  })

  it('logs only an attempt when a request is redirected', async () => {
    await request(appWithAuditing()).get('/redirects').expect(302)

    expect(loggedEvents()).toEqual(['VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT'])
  })

  it('does not audit when there is no signed-in user', async () => {
    await request(appWithAuditing({ username: null }))
      .get('/')
      .expect(200)

    expect(auditService.logAuditEvent).not.toHaveBeenCalled()
  })

  it('does not audit form submissions', async () => {
    await request(appWithAuditing()).post('/').expect(200)

    expect(auditService.logAuditEvent).not.toHaveBeenCalled()
  })

  it('leaves renders with their own callback alone, auditing only the attempt', async () => {
    await request(appWithAuditing()).get('/rendered-for-someone-else').expect(200).expect(`wrapped ${renderedHtml}`)

    expect(loggedEvents()).toEqual(['VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT'])
  })

  it('still serves the page when auditing fails', async () => {
    auditService.logAuditEvent.mockRejectedValue(new Error('SQS is down'))

    await request(appWithAuditing()).get('/').expect(200).expect(renderedHtml)
  })

  it('passes render errors to the error handler and does not log a page view', async () => {
    await request(appWithAuditing({ renderFails: true }))
      .get('/')
      .expect(500)

    expect(loggedEvents()).toEqual(['VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT'])
  })
})
