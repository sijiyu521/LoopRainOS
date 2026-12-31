'use strict'

const crypto = require('node:crypto')

const COOKIE_NAME = 'looprainos_admin'

function parseCookies(header) {
  const cookies = {}
  if (!header || typeof header !== 'string') return cookies
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator === -1) continue
    const name = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (name) cookies[name] = value
  }
  return cookies
}

class SessionManager {
  constructor({ ttlMs, cookieSecure }) {
    this.ttlMs = ttlMs
    this.cookieSecure = cookieSecure
    this.sessions = new Map()
  }

  create() {
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = Date.now() + this.ttlMs
    this.sessions.set(token, { expiresAt })
    return { token, expiresAt }
  }

  get(token) {
    if (!token) return null
    const session = this.sessions.get(token)
    if (!session) return null
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(token)
      return null
    }
    return session
  }

  destroy(token) {
    if (token) this.sessions.delete(token)
  }

  clear() {
    this.sessions.clear()
  }

  cookieHeader(token, maxAgeSeconds) {
    const parts = [
      `${COOKIE_NAME}=${token}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSeconds}`,
    ]
    if (this.cookieSecure) parts.push('Secure')
    return parts.join('; ')
  }

  clearCookieHeader() {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${this.cookieSecure ? '; Secure' : ''}`
  }

  tokenFromRequest(req) {
    return parseCookies(req.headers.cookie)[COOKIE_NAME] || null
  }

  isAuthenticated(req) {
    return Boolean(this.get(this.tokenFromRequest(req)))
  }
}

module.exports = { COOKIE_NAME, SessionManager, parseCookies }
