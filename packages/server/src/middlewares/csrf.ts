import { NextFunction, Request, Response } from 'express'
import { SESSION_COOKIE } from '../identity/session'
import { getAllowedAuthCorsOrigins, getAllowedCorsOrigins } from '../utils/XSS'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Origins a browser-authenticated request may come from: the app itself plus the configured CORS list. */
const allowedOrigins = (req: Request): Set<string> => {
    const origins = new Set<string>(getAllowedAuthCorsOrigins())
    for (const entry of getAllowedCorsOrigins().split(',')) {
        const origin = entry.trim().toLowerCase()
        if (origin && origin !== '*') origins.add(origin)
    }
    const host = req.headers.host
    if (host) {
        // The browser may be on https while the app sees plain http behind a TLS-terminating proxy
        origins.add(`http://${host}`.toLowerCase())
        origins.add(`https://${host}`.toLowerCase())
    }
    return origins
}

const originOf = (value: string | undefined): string | undefined => {
    if (!value) return undefined
    try {
        return new URL(value).origin.toLowerCase()
    } catch {
        return undefined
    }
}

/**
 * CSRF guard for cookie-authenticated state-changing requests.
 *
 * Requests authenticated with an API key carry no ambient credentials and are not
 * affected. For requests that do carry the session cookie, a cross-site form/fetch
 * cannot forge a same-origin Origin header (or Sec-Fetch-Site), so rejecting those
 * blocks CSRF. The session cookie is additionally SameSite=lax as defense in depth.
 */
export const csrfProtection = (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method)) return next()

    const hasSessionCookie = Boolean(req.cookies && typeof req.cookies[SESSION_COOKIE] === 'string')
    if (!hasSessionCookie) return next()

    const allowed = allowedOrigins(req)

    const origin = originOf(req.headers.origin)
    if (origin && !allowed.has(origin)) {
        res.status(403).json({ error: 'Forbidden: cross-origin request rejected' })
        return
    }
    if (!origin) {
        const refererOrigin = originOf(req.headers.referer)
        if (refererOrigin && !allowed.has(refererOrigin)) {
            res.status(403).json({ error: 'Forbidden: cross-origin request rejected' })
            return
        }
    }

    const secFetchSite = req.headers['sec-fetch-site']
    if (secFetchSite === 'cross-site') {
        res.status(403).json({ error: 'Forbidden: cross-site request rejected' })
        return
    }

    next()
}
