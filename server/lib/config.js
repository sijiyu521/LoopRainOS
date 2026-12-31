'use strict'

const fs = require('node:fs')
const path = require('node:path')

/**
 * Minimal .env loader. Real environment variables always win, so the file is
 * only used for local development / systemd EnvironmentFile-style setup.
 */
function loadEnvFile(filePath) {
  let content
  try {
    content = fs.readFileSync(filePath, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return
    throw error
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separator = line.indexOf('=')
    if (separator === -1) continue

    const key = line.slice(0, separator).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue

    let value = line.slice(separator + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

function readPositiveInt(name, fallback) {
  const raw = process.env[name]
  if (!raw) return fallback
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback
}

function loadConfig() {
  loadEnvFile(path.join(__dirname, '..', '.env'))

  const github = {
    owner: process.env.GITHUB_DB_OWNER,
    repo: process.env.GITHUB_DB_REPO,
    branch: process.env.GITHUB_DB_BRANCH || 'main',
    token: process.env.GITHUB_DB_TOKEN,
    apiBase: process.env.GITHUB_API_URL || 'https://api.github.com',
    cacheTtlMs: readPositiveInt('GITHUB_DB_CACHE_TTL_MS', 30000),
    requestTimeoutMs: readPositiveInt('GITHUB_DB_TIMEOUT_MS', 20000),
  }

  if (!github.token || !github.owner || !github.repo) {
    throw new Error(
      'Missing GITHUB_DB_OWNER, GITHUB_DB_REPO or GITHUB_DB_TOKEN. ' +
      'Copy server/.env.example to server/.env and fill in the database repository details.'
    )
  }

  return {
    github,
    host: process.env.HOST || '127.0.0.1',
    port: readPositiveInt('PORT', 8079),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    sessionTtlMs: readPositiveInt('SESSION_TTL_MS', 7 * 24 * 60 * 60 * 1000),
    bodyLimitBytes: readPositiveInt('BODY_LIMIT_BYTES', 25 * 1024 * 1024),
  }
}

module.exports = { loadConfig }
