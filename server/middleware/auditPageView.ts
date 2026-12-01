import type { AuditService, PageViewEventDetails } from '@ministryofjustice/hmpps-audit-client'
import type { RequestHandler } from 'express'

import logger from '../logger'

type RenderCallback = (err: Error, html: string) => void
type ResRender = (view: string, options?: object, callback?: RenderCallback) => void

type AuditPageViewEvent = 'VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT' | 'VIEW_PRISON_ROLL_COUNT_PAGE_SUCCESS'

/**
 * Requests that are not page views: anything under /assets, any file-like path (css, js, source maps,
 * images, fonts…), and prisoner photos, which the movement lists load for every prisoner they show, so
 * auditing them would record each list many times over.
 */
const notPageViews = [/^\/assets(?:[/?]|$)/, /^[^?]*\/[^/?]*\.[a-z0-9]+(?:\?.*)?$/i, /^\/prisonerImage\//]

/**
 * Audits page views to HMPPS Audit.
 *
 * Emits VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT once the response closes – covering redirects, errors and
 * refused requests – and VIEW_PRISON_ROLL_COUNT_PAGE_SUCCESS when a page renders successfully.
 *
 * The event names are service-specific (VIEW_<SERVICE>_PAGE_*), as HMPPS Audit asked. Roll count pages
 * are establishment-wide rather than about one prisoner, so the subject is not applicable; the page
 * address is recorded in the details.
 */
export default function auditPageView(auditService: Pick<AuditService, 'logAuditEvent'>): RequestHandler {
  return (req, res, next) => {
    const who = res.locals.user?.username
    if (!who || notPageViews.some(pattern => pattern.test(req.originalUrl))) {
      next()
      return
    }

    const auditEvent: PageViewEventDetails = {
      who,
      correlationId: req.id,
      subjectType: 'NOT_APPLICABLE',
      details: {
        userUuid: res.locals.user?.userUuid,
        pageUrl: req.originalUrl,
      },
    }

    res.prependOnceListener('close', () => {
      logPageView(auditService, auditEvent, 'VIEW_PRISON_ROLL_COUNT_PAGE_ATTEMPT')
    })

    const resRender = res.render as ResRender
    res.render = ((view: string, options?: object | RenderCallback, callback?: RenderCallback) => {
      // callers that handle the rendered html themselves are not sending a page, so are not audited
      if (typeof options === 'function' || callback) {
        resRender.call(res, view, options as object, callback)
        return
      }
      resRender.call(res, view, options, (err: Error, html: string) => {
        if (err) {
          next(err)
          return
        }
        // send the page first: auditing must never delay or break rendering
        res.send(html)
        // error pages are rendered too, but are not successful page views
        if (res.statusCode < 400) {
          logPageView(auditService, auditEvent, 'VIEW_PRISON_ROLL_COUNT_PAGE_SUCCESS')
        }
      })
    }) as typeof res.render

    next()
  }
}

function logPageView(
  auditService: Pick<AuditService, 'logAuditEvent'>,
  auditEvent: PageViewEventDetails,
  what: AuditPageViewEvent,
): void {
  // auditing must not be able to break page rendering, so never throw
  auditService.logAuditEvent({ ...auditEvent, what }, { throwOnError: false, logOnError: true }).catch(error => {
    logger.error(error, 'Failed to audit page view')
  })
}
