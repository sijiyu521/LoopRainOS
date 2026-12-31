'use strict'

const crypto = require('node:crypto')
const {
  parseMarkdownMeta,
  stripExtension,
  normalizeFilename,
  isMarkdownFile,
} = require('./blog')
const { hashPassword, verifyPassword } = require('./password')
const { HttpError } = require('./errors')

const SETTINGS_KEYS = ['wallpaper_mode', 'wallpaper_image', 'wallpaper_color']
const MAX_TEXT_LENGTH = 4096
const MAX_DATA_URL_LENGTH = 8 * 1024 * 1024
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function safeKey(key) {
  return typeof key === 'string' && key.length > 0 && key.length <= 512 && !UNSAFE_KEYS.has(key)
}

function sanitizeUser(user) {
  return {
    username: user.username,
    role: user.role || 'admin',
    avatar: user.avatar || '',
    display_name: user.display_name || user.username,
    created_at: user.created_at || null,
  }
}

function primaryAdmin(db) {
  return db.users.find((user) => user && user.role === 'admin') || db.users[0] || null
}

function requireText(value, field, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} must be a string`)
  }
  if (value.length > maxLength) {
    throw new HttpError(400, `${field} is too long`)
  }
  return value
}

function normalizeSettings(updates) {
  if (!isPlainObject(updates)) {
    throw new HttpError(400, 'settings must be a JSON object')
  }
  const normalized = {}
  for (const key of SETTINGS_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(updates, key)) continue
    const value = updates[key]
    if (typeof value !== 'string') {
      throw new HttpError(400, `${key} must be a string`)
    }
    if (value.length > MAX_DATA_URL_LENGTH) {
      throw new HttpError(400, `${key} is too large`)
    }
    normalized[key] = value
  }
  return normalized
}

const MAX_UPLOAD_BYTES = 18 * 1024 * 1024

function sanitizeStoredName(originalName) {
  const raw = String(originalName || 'file').split(/[\\/]/).pop() || 'file'
  const extensionMatch = raw.match(/\.[A-Za-z0-9]{1,10}$/)
  const extension = extensionMatch ? extensionMatch[0].toLowerCase() : ''
  const stemSource = extension ? raw.slice(0, -extension.length) : raw
  const stem = stemSource
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'file'
  return `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}-${stem}${extension}`.toLowerCase()
}

function prepareUpload(payload) {
  if (!isPlainObject(payload)) throw new HttpError(400, 'upload payload must be a JSON object')
  const cleanName = String(payload.name || 'file').split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, '').slice(0, 200) || 'file'
  const data = typeof payload.data === 'string' ? payload.data : ''
  if (!data) throw new HttpError(400, 'upload data is required')
  if (data.length > Math.ceil(MAX_UPLOAD_BYTES * 4 / 3) + 1024) {
    throw new HttpError(413, 'File is too large (max 18 MB)')
  }
  let buffer
  try {
    buffer = Buffer.from(data, 'base64')
  } catch (error) {
    throw new HttpError(400, 'upload data must be valid base64')
  }
  if (!buffer || buffer.length > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, 'File is too large (max 18 MB)')
  }
  const storedName = sanitizeStoredName(cleanName)
  const path = `uploads/${storedName}`
  return {
    name: cleanName,
    stored_name: storedName,
    path,
    url: path,
    size: buffer.length,
    content_type: String(payload.contentType || 'application/octet-stream').slice(0, 120),
  }
}

function fileTimestampToSeconds(value, fallback = 0) {
  if (value) {
    const time = new Date(value).getTime()
    if (Number.isFinite(time)) return Math.floor(time / 1000)
  }
  return fallback
}

function decoratePost(filename, content, meta) {
  const parsed = parseMarkdownMeta(content)
  const info = isPlainObject(meta) ? meta : {}
  const updatedAt = info.updated_at || info.created_at || null
  const createdAt = info.created_at || null
  const title = parsed.title || (typeof info.title === 'string' && info.title) || stripExtension(filename)
  const abstract = parsed.abstract || (typeof info.abstract === 'string' && info.abstract) || ''
  return {
    filename,
    title,
    abstract,
    size: Buffer.byteLength(content || '', 'utf8'),
    lastedittime: fileTimestampToSeconds(updatedAt),
    created_at: createdAt,
    updated_at: updatedAt,
    source: 'github',
  }
}

function sortPosts(posts) {
  return posts.sort((a, b) => {
    const timeA = a.updated_at ? new Date(a.updated_at).getTime() : 0
    const timeB = b.updated_at ? new Date(b.updated_at).getTime() : 0
    return (timeB - timeA) || a.filename.localeCompare(b.filename)
  })
}

class DatabaseService {
  constructor(store) {
    this.store = store
  }

  async health() {
    const { db, files } = await this.store.read()
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      storage: 'github',
      posts: files.size,
      updated_at: db.updated_at || null,
    }
  }

  async getAdminUser() {
    const { db } = await this.store.read()
    const admin = primaryAdmin(db)
    if (!admin) throw new HttpError(404, 'User not found')
    return sanitizeUser(admin)
  }

  async getMe() {
    const { db } = await this.store.read()
    const admin = primaryAdmin(db)
    if (!admin) throw new HttpError(404, 'User not found')
    return {
      user: sanitizeUser(admin),
      settings: db.settings || {},
    }
  }

  async login(password) {
    if (typeof password !== 'string' || password.length === 0) {
      throw new HttpError(401, 'Invalid credentials')
    }
    const { db } = await this.store.read()
    const admin = primaryAdmin(db)
    if (!admin || !verifyPassword(password, admin.password)) {
      throw new HttpError(401, 'Invalid credentials')
    }
    return sanitizeUser(admin)
  }

  async changePassword(oldPassword, newPassword) {
    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string') {
      throw new HttpError(400, 'oldPassword and newPassword are required')
    }
    if (newPassword.length < 4 || newPassword.length > 256) {
      throw new HttpError(400, 'New password must be between 4 and 256 characters')
    }
    return this.store.write((draft) => {
      const admin = primaryAdmin(draft.db)
      if (!admin || !verifyPassword(oldPassword, admin.password)) {
        throw new HttpError(401, 'Old password incorrect')
      }
      admin.password = hashPassword(newPassword)
      return { username: admin.username }
    }, 'auth: change administrator password')
  }

  async changeUsername(username) {
    const next = requireText(username, 'username', 40).trim()
    if (!next) throw new HttpError(400, 'Username required')
    return this.store.write((draft) => {
      const admin = primaryAdmin(draft.db)
      if (!admin) throw new HttpError(404, 'User not found')
      admin.username = next
      admin.display_name = next
      return sanitizeUser(admin)
    }, 'auth: change administrator username')
  }

  async changeAvatar(avatar) {
    if (typeof avatar !== 'string') {
      throw new HttpError(400, 'avatar must be a string')
    }
    if (avatar.length > MAX_DATA_URL_LENGTH) {
      throw new HttpError(400, 'avatar is too large')
    }
    return this.store.write((draft) => {
      const admin = primaryAdmin(draft.db)
      if (!admin) throw new HttpError(404, 'User not found')
      admin.avatar = avatar
      return sanitizeUser(admin)
    }, 'auth: change administrator avatar')
  }

  async getSettings() {
    const { db } = await this.store.read()
    return db.settings || {}
  }

  async updateSettings(updates) {
    const normalized = normalizeSettings(updates)
    return this.store.write((draft) => {
      draft.db.settings = Object.assign({}, draft.db.settings, normalized)
      return draft.db.settings
    }, 'settings: update site settings')
  }

  async getFiles() {
    const { db } = await this.store.read()
    return {
      files: db.files || [],
      names: db.file_names || {},
    }
  }

  async createFile(file) {
    if (!isPlainObject(file)) throw new HttpError(400, 'file must be a JSON object')
    const name = requireText(file.name, 'name', 512)
    const path = requireText(file.path, 'path', 512)
    if (!name || !path || !safeKey(path)) {
      throw new HttpError(400, 'path and name required')
    }
    return this.store.write((draft) => {
      if (draft.db.files.some((item) => item && item.path === path)) {
        throw new HttpError(409, 'File already exists')
      }
      const newFile = {
        name,
        path,
        size: Number.isFinite(Number(file.size)) ? Number(file.size) : 0,
        lastedittime: Math.floor(Date.now() / 1000),
        title: typeof file.title === 'string' ? file.title.slice(0, MAX_TEXT_LENGTH) : '',
        abstract: typeof file.abstract === 'string' ? file.abstract.slice(0, MAX_TEXT_LENGTH) : '',
      }
      draft.db.files.push(newFile)
      return newFile
    }, `files: create ${name}`)
  }

  async renameFile(path, name) {
    if (!safeKey(path) || typeof name !== 'string' || !name.trim()) {
      throw new HttpError(400, 'path and name required')
    }
    const nextName = name.trim().slice(0, 512)
    return this.store.write((draft) => {
      const file = draft.db.files.find((item) => item && item.path === path)
      if (file) {
        file.name = nextName
        file.lastedittime = Math.floor(Date.now() / 1000)
      }
      draft.db.file_names[path] = nextName
      return { name: nextName }
    }, `files: rename ${path}`)
  }

  async deleteFile(path) {
    if (!safeKey(path)) throw new HttpError(400, 'path required')
    return this.store.write((draft) => {
      draft.db.files = draft.db.files.filter((item) => !item || item.path !== path)
      delete draft.db.file_names[path]
      delete draft.db.file_contents[path]
      return {}
    }, `files: delete ${path}`)
  }

  async getFileContent(path) {
    if (!safeKey(path)) throw new HttpError(400, 'path required')
    const { db } = await this.store.read()
    const content = db.file_contents[path]
    return typeof content === 'string' ? content : ''
  }

  async saveFileContent(path, content) {
    if (!safeKey(path)) throw new HttpError(400, 'path required')
    if (typeof content !== 'string') throw new HttpError(400, 'content must be a string')
    if (content.length > MAX_DATA_URL_LENGTH) throw new HttpError(400, 'content is too large')
    return this.store.write((draft) => {
      draft.db.file_contents[path] = content
      const file = draft.db.files.find((item) => item && item.path === path)
      if (file) file.lastedittime = Math.floor(Date.now() / 1000)
      return {}
    }, `files: save content for ${path}`)
  }

  async listPosts() {
    const { db, files } = await this.store.read()
    const posts = []
    for (const [filename, content] of files) {
      if (!isMarkdownFile(filename)) continue
      posts.push(decoratePost(filename, content, db.blog_meta[filename]))
    }
    return sortPosts(posts)
  }

  async getPost(filename) {
    const safeName = normalizeFilename(filename)
    if (!safeName) throw new HttpError(400, 'filename must be a valid .md name')
    const { db, files } = await this.store.read()
    if (!files.has(safeName)) throw new HttpError(404, 'Post not found')
    const content = files.get(safeName)
    return {
      ...decoratePost(safeName, content, db.blog_meta[safeName]),
      content,
    }
  }

  async createPost({ filename, title, content }) {
    const safeName = normalizeFilename(filename)
    if (!safeName) throw new HttpError(400, 'filename must be a valid .md name')
    if (content !== undefined && typeof content !== 'string') {
      throw new HttpError(400, 'content must be a string')
    }
    const body = content || ''
    const postTitle = typeof title === 'string' ? title.trim().slice(0, 512) : ''
    return this.store.write((draft) => {
      if (draft.files.has(safeName)) throw new HttpError(409, 'Post already exists')
      const now = new Date().toISOString()
      draft.files.set(safeName, body)
      draft.db.blog_meta[safeName] = {
        created_at: now,
        updated_at: now,
        title: postTitle,
      }
      return { post: decoratePost(safeName, body, draft.db.blog_meta[safeName]) }
    }, `blog: create ${safeName}`)
  }

  async updatePost(filename, updates) {
    const safeName = normalizeFilename(filename)
    if (!safeName) throw new HttpError(400, 'filename must be a valid .md name')
    if (!isPlainObject(updates)) throw new HttpError(400, 'post updates must be a JSON object')
    return this.store.write((draft) => {
      if (!draft.files.has(safeName)) throw new HttpError(404, 'Post not found')
      const now = new Date().toISOString()
      const meta = Object.assign(
        { created_at: now, updated_at: now },
        draft.db.blog_meta[safeName] || {}
      )
      if (typeof updates.content === 'string') {
        draft.files.set(safeName, updates.content)
      }
      if (typeof updates.title === 'string') {
        meta.title = updates.title.trim().slice(0, 512)
      }
      meta.updated_at = now
      draft.db.blog_meta[safeName] = meta
      return { post: decoratePost(safeName, draft.files.get(safeName), meta) }
    }, `blog: update ${safeName}`)
  }

  async deletePost(filename) {
    const safeName = normalizeFilename(filename)
    if (!safeName) throw new HttpError(400, 'filename must be a valid .md name')
    return this.store.write((draft) => {
      if (!draft.files.has(safeName) && !draft.db.blog_meta[safeName]) {
        throw new HttpError(404, 'Post not found')
      }
      draft.files.delete(safeName)
      delete draft.db.blog_meta[safeName]
      return {}
    }, `blog: delete ${safeName}`)
  }

  async uploadAttachment(payload) {
    const upload = prepareUpload(payload)
    await this.store.write((draft) => {
      draft.uploads.set(upload.path, { content: payload.data, encoding: 'base64' })
      return null
    }, `uploads: add ${upload.name}`)
    return {
      name: upload.name,
      stored_name: upload.stored_name,
      url: upload.url,
      size: upload.size,
      content_type: upload.content_type,
    }
  }

  async uploadFile(payload) {
    const upload = prepareUpload(payload)
    return this.store.write((draft) => {
      draft.uploads.set(upload.path, { content: payload.data, encoding: 'base64' })
      const file = {
        name: upload.name,
        path: upload.path,
        url: upload.url,
        size: upload.size,
        lastedittime: Math.floor(Date.now() / 1000),
        fileuuid: 'upload:' + upload.stored_name,
        uploaded: true,
        content_type: upload.content_type,
      }
      draft.db.files.push(file)
      return {
        name: upload.name,
        stored_name: upload.stored_name,
        url: upload.url,
        size: upload.size,
        content_type: upload.content_type,
        file,
      }
    }, `files: upload ${upload.name}`)
  }

  async importData(payload) {
    if (!isPlainObject(payload)) throw new HttpError(400, 'import payload must be a JSON object')
    return this.store.write((draft) => {
      const seenPaths = new Set((draft.db.files || []).map((item) => item && item.path))
      if (Array.isArray(payload.files)) {
        for (const file of payload.files) {
          if (!isPlainObject(file)) continue
          if (!safeKey(file.path) || typeof file.name !== 'string' || !file.name.trim()) continue
          if (seenPaths.has(file.path)) continue
          const newFile = {
            name: file.name.trim().slice(0, 512),
            path: file.path,
            size: Number.isFinite(Number(file.size)) ? Number(file.size) : 0,
            lastedittime: Number.isFinite(Number(file.lastedittime)) ? Math.floor(Number(file.lastedittime)) : Math.floor(Date.now() / 1000),
            title: typeof file.title === 'string' ? file.title.slice(0, MAX_TEXT_LENGTH) : '',
            abstract: typeof file.abstract === 'string' ? file.abstract.slice(0, MAX_TEXT_LENGTH) : '',
          }
          draft.db.files.push(newFile)
          seenPaths.add(file.path)
        }
      }

      if (isPlainObject(payload.file_contents)) {
        for (const [key, value] of Object.entries(payload.file_contents)) {
          if (!safeKey(key) || typeof value !== 'string') continue
          if (value.length > MAX_DATA_URL_LENGTH) continue
          draft.db.file_contents[key] = value
        }
      }

      if (isPlainObject(payload.file_names)) {
        for (const [key, value] of Object.entries(payload.file_names)) {
          if (!safeKey(key) || typeof value !== 'string') continue
          draft.db.file_names[key] = value.slice(0, 512)
        }
      }

      if (isPlainObject(payload.settings)) {
        try {
          draft.db.settings = Object.assign({}, draft.db.settings, normalizeSettings(payload.settings))
        } catch (error) {
          throw error
        }
      }

      const admin = primaryAdmin(draft.db)
      if (admin) {
        if (typeof payload.username === 'string' && payload.username.trim()) {
          admin.username = payload.username.trim().slice(0, 40)
          admin.display_name = admin.username
        }
        if (typeof payload.avatar === 'string' && payload.avatar.length <= MAX_DATA_URL_LENGTH) {
          admin.avatar = payload.avatar
        }
        if (typeof payload.password === 'string' && payload.password.length >= 4) {
          admin.password = hashPassword(payload.password)
        }
      }

      return {}
    }, 'import: merge browser-local data')
  }
}

module.exports = { DatabaseService }
