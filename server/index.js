'use strict'

const http = require('node:http')
const { URL } = require('node:url')

const { loadConfig } = require('./lib/config')
const { GitHubDataStore } = require('./lib/store')
const { DatabaseService } = require('./lib/service')
const { SessionManager } = require('./lib/auth')
const { HttpError, GitHubStoreError } = require('./lib/errors')

function sendJson(res, status, payload, headers = {}) {
  if (res.writableEnded) return
  const body = JSON.stringify(payload)
  for (const [name, value] of Object.entries(headers)) {
    res.setHeader(name, value)
  }
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Length', Buffer.byteLength(body))
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

function readJson(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false

    req.on('data', (chunk) => {
      if (tooLarge) return
      size += chunk.length
      if (size > limitBytes) {
        tooLarge = true
        reject(new HttpError(413, 'Request body is too large'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) return
      const text = Buffer.concat(chunks).toString('utf8')
      if (!text.trim()) return resolve({})
      try {
        const parsed = JSON.parse(text)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new HttpError(400, 'Request body must be a JSON object'))
        }
        resolve(parsed)
      } catch (error) {
        reject(new HttpError(400, 'Invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

function matchRoute(routes, method, pathname) {
  const parts = pathname.split('/').filter(Boolean)
  for (const route of routes) {
    if (route.method !== method) continue
    const routeParts = route.path.split('/').filter(Boolean)
    if (routeParts.length !== parts.length) continue
    const params = {}
    let matched = true
    for (let index = 0; index < routeParts.length; index += 1) {
      const expected = routeParts[index]
      if (expected.startsWith(':')) {
        try {
          params[expected.slice(1)] = decodeURIComponent(parts[index])
        } catch (error) {
          matched = false
          break
        }
      } else if (expected !== parts[index]) {
        matched = false
        break
      }
    }
    if (matched) return { route, params }
  }
  return null
}

function main() {
  let config
  try {
    config = loadConfig()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }

  const store = new GitHubDataStore(config.github)
  const service = new DatabaseService(store)
  const sessions = new SessionManager({
    ttlMs: config.sessionTtlMs,
    cookieSecure: config.cookieSecure,
  })

  const requireAdmin = (req) => {
    if (!sessions.isAuthenticated(req)) {
      throw new HttpError(401, 'Admin login required')
    }
  }

  const routes = [
    {
      method: 'GET',
      path: '/api/health',
      handler: () => service.health(),
    },
    {
      method: 'POST',
      path: '/api/auth/login',
      handler: async ({ req, res, body }) => {
        if (body.role === 'guest') {
          return { success: true, role: 'guest', username: 'Guest' }
        }
        if (body.role && body.role !== 'admin') {
          throw new HttpError(400, 'Invalid role')
        }
        const user = await service.login(body.password)
        const session = sessions.create()
        res.setHeader('Set-Cookie', sessions.cookieHeader(session.token, Math.floor(sessions.ttlMs / 1000)))
        return { success: true, role: 'admin', username: user.username }
      },
    },
    {
      method: 'GET',
      path: '/api/auth/user',
      handler: async () => {
        const user = await service.getAdminUser()
        return { success: true, ...user }
      },
    },
    {
      method: 'GET',
      path: '/api/auth/me',
      handler: async ({ req }) => {
        const data = await service.getMe()
        return {
          success: true,
          user: data.user,
          settings: data.settings,
          authenticated: sessions.isAuthenticated(req),
        }
      },
    },
    {
      method: 'PUT',
      path: '/api/auth/password',
      handler: async ({ req, res, body }) => {
        requireAdmin(req)
        await service.changePassword(body.oldPassword, body.newPassword)
        // Invalidate every existing session, then keep this browser signed in.
        sessions.clear()
        const session = sessions.create()
        res.setHeader('Set-Cookie', sessions.cookieHeader(session.token, Math.floor(sessions.ttlMs / 1000)))
        return { success: true }
      },
    },
    {
      method: 'PUT',
      path: '/api/auth/username',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        const user = await service.changeUsername(body.username)
        return { success: true, user }
      },
    },
    {
      method: 'PUT',
      path: '/api/auth/avatar',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        const user = await service.changeAvatar(body.avatar)
        return { success: true, user }
      },
    },
    {
      method: 'GET',
      path: '/api/settings',
      handler: async () => ({ success: true, settings: await service.getSettings() }),
    },
    {
      method: 'PUT',
      path: '/api/settings',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        return { success: true, settings: await service.updateSettings(body) }
      },
    },
    {
      method: 'GET',
      path: '/api/files',
      handler: async () => ({ success: true, ...(await service.getFiles()) }),
    },
    {
      method: 'POST',
      path: '/api/files',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        return { success: true, file: await service.createFile(body) }
      },
    },
    {
      method: 'PUT',
      path: '/api/files/rename',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        await service.renameFile(body.path, body.name)
        return { success: true }
      },
    },
    {
      method: 'DELETE',
      path: '/api/files',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        await service.deleteFile(body.path)
        return { success: true }
      },
    },
    {
      method: 'GET',
      path: '/api/files/content',
      handler: async ({ query }) => ({
        success: true,
        content: await service.getFileContent(query.get('path') || ''),
      }),
    },
    {
      method: 'PUT',
      path: '/api/files/content',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        await service.saveFileContent(body.path, body.content)
        return { success: true }
      },
    },
    {
      method: 'POST',
      path: '/api/uploads',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        if (body.kind === 'file') {
          return { success: true, ...(await service.uploadFile(body)) }
        }
        return { success: true, ...(await service.uploadAttachment(body)) }
      },
    },
    {
      method: 'GET',
      path: '/api/blog/posts',
      handler: async () => ({ success: true, posts: await service.listPosts() }),
    },
    {
      method: 'POST',
      path: '/api/blog/posts',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        return { success: true, post: (await service.createPost(body)).post }
      },
    },
    {
      method: 'GET',
      path: '/api/blog/posts/:filename',
      handler: async ({ params }) => ({
        success: true,
        post: await service.getPost(params.filename),
      }),
    },
    {
      method: 'PUT',
      path: '/api/blog/posts/:filename',
      handler: async ({ req, params, body }) => {
        requireAdmin(req)
        return { success: true, post: (await service.updatePost(params.filename, body)).post }
      },
    },
    {
      method: 'DELETE',
      path: '/api/blog/posts/:filename',
      handler: async ({ req, params }) => {
        requireAdmin(req)
        await service.deletePost(params.filename)
        return { success: true }
      },
    },
    {
      method: 'POST',
      path: '/api/import',
      handler: async ({ req, body }) => {
        requireAdmin(req)
        await service.importData(body)
        return { success: true, message: 'Data imported successfully' }
      },
    },
  ]

  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')

    try {
      if (req.method === 'OPTIONS') {
        res.setHeader('Allow', 'GET, POST, PUT, DELETE, OPTIONS')
        res.statusCode = 204
        res.end()
        return
      }

      const url = new URL(req.url || '/', 'http://localhost')
      const matched = matchRoute(routes, req.method || 'GET', url.pathname)
      if (!matched) {
        sendJson(res, 404, { success: false, message: 'Not found' })
        return
      }

      let body = {}
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        body = await readJson(req, config.bodyLimitBytes)
      }

      const result = await matched.route.handler({
        req,
        res,
        params: matched.params,
        query: url.searchParams,
        body,
      })
      sendJson(res, 200, result)
    } catch (error) {
      if (res.headersSent || res.writableEnded) {
        if (!res.writableEnded) res.end()
        return
      }
      if (error instanceof HttpError) {
        sendJson(res, error.status, { success: false, message: error.message })
        return
      }
      if (error instanceof GitHubStoreError) {
        console.error(`[github-db] ${error.message}`)
        const message = error.upstreamStatus === 401 || error.upstreamStatus === 403
          ? 'GitHub storage authentication failed'
          : 'GitHub storage is unavailable'
        sendJson(res, 502, { success: false, message })
        return
      }
      console.error('[server]', error)
      sendJson(res, 500, { success: false, message: 'Internal server error' })
    }
  })

  server.on('error', (error) => {
    console.error(`Failed to start server: ${error.message}`)
    process.exit(1)
  })

  server.listen(config.port, config.host, async () => {
    console.log(`LoopRainOS API listening on http://${config.host}:${config.port}`)
    console.log(`GitHub database: ${config.github.owner}/${config.github.repo}@${config.github.branch} (data/db.json + blog/*.md)`)
    try {
      const health = await service.health()
      console.log(`GitHub database connected: ${health.posts} blog post(s), updated ${health.updated_at || 'unknown'}`)
    } catch (error) {
      console.error(`Initial GitHub database check failed: ${error.message}`)
      console.error('The API will stay up and retry on request, but admin operations will fail until GitHub is reachable.')
    }
  })

  const shutdown = () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main()
