/**
 * LoopRainOS API Service
 *
 * Local mode talks to the Node API server.
 * GitHub Pages mode talks directly to the private GitHub database repository
 * with a token supplied by the administrator.
 */
import { request } from './request'
import { GitHubDataStore } from './github-store'
import { BrowserDatabaseService } from './github-service'

const API_BASE = 'api'
const GITHUB_TOKEN_KEY = 'looprainos-github-token'
const GITHUB_DB_OWNER = 'sijiyu521'
const GITHUB_DB_REPO = 'LoopRainOS-Blog-Data'
const GITHUB_DB_BRANCH = 'main'

let githubToken = ''
let githubService = null
let githubServiceToken = ''

function readStoredToken() {
  try {
    return sessionStorage.getItem(GITHUB_TOKEN_KEY) || ''
  } catch (error) {
    return ''
  }
}

function getGithubToken() {
  if (!githubToken) {
    githubToken = readStoredToken()
  }
  return githubToken
}

function setGithubToken(token) {
  githubToken = String(token || '').trim()
  githubService = null
  githubServiceToken = ''
  try {
    if (githubToken) {
      sessionStorage.setItem(GITHUB_TOKEN_KEY, githubToken)
    } else {
      sessionStorage.removeItem(GITHUB_TOKEN_KEY)
    }
  } catch (error) {
    // sessionStorage can be unavailable in locked-down browser contexts.
  }
}

function clearGithubToken() {
  setGithubToken('')
}

function getGithubService() {
  const token = getGithubToken()
  if (!token) {
    throw new Error('GitHub token is required')
  }
  if (!githubService || githubServiceToken !== token) {
    githubServiceToken = token
    githubService = new BrowserDatabaseService(new GitHubDataStore({
      owner: GITHUB_DB_OWNER,
      repo: GITHUB_DB_REPO,
      branch: GITHUB_DB_BRANCH,
      token,
    }))
  }
  return githubService
}

function githubModeEnabled() {
  if (typeof window === 'undefined') return false
  try {
    const params = new URLSearchParams(window.location.search || '')
    if (params.get('github') === '1') return true
    if (params.get('github') === '0') return false
  } catch (error) {
    // Ignore malformed query strings.
  }
  const host = window.location.hostname || ''
  return host.endsWith('.github.io') || host === 'munei.top' || host === 'www.munei.top'
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const separator = result.indexOf(',')
      resolve(separator >= 0 ? result.slice(separator + 1) : result)
    }
    reader.onerror = () => reject(reader.error || new Error('Unable to read file'))
    reader.readAsDataURL(file)
  })
}

async function uploadFromComputer(file, kind) {
  if (!file) throw new Error('File is required')
  const data = await fileToBase64(file)
  const payload = {
    name: file.name || 'file',
    data,
    contentType: file.type || 'application/octet-stream',
    kind,
  }
  if (!githubModeEnabled()) {
    return request.post({ url: `${API_BASE}/uploads`, data: payload })
  }
  const service = getGithubService()
  const result = kind === 'file'
    ? await service.uploadFile(payload)
    : await service.uploadAttachment(payload)
  return { data: { success: true, ...result } }
}

async function githubLogin(token) {
  const clean = String(token || '').trim()
  if (!clean) {
    throw new Error('GitHub token is required')
  }
  setGithubToken(clean)
  try {
    const service = getGithubService()
    const me = await service.getMe()
    return {
      data: {
        success: true,
        role: 'admin',
        username: me.user.username,
      },
    }
  } catch (error) {
    clearGithubToken()
    throw error
  }
}

const api = {
  isGithubMode() {
    return githubModeEnabled()
  },
  clearGithubToken() {
    clearGithubToken()
  },

  // Auth
  login(username, password, role = 'admin') {
    if (githubModeEnabled()) {
      return githubLogin(password)
    }
    return request.post({ url: `${API_BASE}/auth/login`, data: { username, password, role } })
  },
  async getUser() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/auth/user` })
    }
    const user = await getGithubService().getAdminUser()
    return { data: { success: true, ...user } }
  },
  // Combined user + settings, used to restore app state
  async getMe() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/auth/me` })
    }
    const me = await getGithubService().getMe()
    return {
      data: {
        success: true,
        user: me.user,
        settings: me.settings,
        authenticated: true,
      },
    }
  },
  async changePassword(oldPassword, newPassword) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/auth/password`, data: { oldPassword, newPassword } })
    }
    throw new Error('Password changes are only available in local mode')
  },
  async changeUsername(username) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/auth/username`, data: { username } })
    }
    const user = await getGithubService().changeUsername(username)
    return { data: { success: true, user } }
  },
  async changeAvatar(avatar) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/auth/avatar`, data: { avatar } })
    }
    const user = await getGithubService().changeAvatar(avatar)
    return { data: { success: true, user } }
  },

  // Settings
  async getSettings() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/settings` })
    }
    const settings = await getGithubService().getSettings()
    return { data: { success: true, settings } }
  },
  async updateSettings(settings) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/settings`, data: settings })
    }
    const saved = await getGithubService().updateSettings(settings)
    return { data: { success: true, settings: saved } }
  },

  // Files
  async getFiles() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/files` })
    }
    const files = await getGithubService().getFiles()
    return { data: { success: true, ...files } }
  },
  async createFile(file) {
    if (!githubModeEnabled()) {
      return request.post({ url: `${API_BASE}/files`, data: file })
    }
    const saved = await getGithubService().createFile(file)
    return { data: { success: true, file: saved } }
  },
  async renameFile(path, name) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/files/rename`, data: { path, name } })
    }
    await getGithubService().renameFile(path, name)
    return { data: { success: true } }
  },
  async deleteFile(path) {
    if (!githubModeEnabled()) {
      return request.delete({ url: `${API_BASE}/files`, data: { path } })
    }
    await getGithubService().deleteFile(path)
    return { data: { success: true } }
  },

  // File Content
  async getFileContent(path) {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/files/content`, params: { path } })
    }
    const content = await getGithubService().getFileContent(path)
    return { data: { success: true, content } }
  },
  async saveFileContent(path, content) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/files/content`, data: { path, content } })
    }
    await getGithubService().saveFileContent(path, content)
    return { data: { success: true } }
  },

  // Blog
  async getBlogPosts() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/blog/posts` })
    }
    const posts = await getGithubService().listPosts()
    return { data: { success: true, posts } }
  },
  async getBlogPost(filename) {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/blog/posts/${encodeURIComponent(filename)}` })
    }
    const post = await getGithubService().getPost(filename)
    return { data: { success: true, post } }
  },
  async createBlogPost(filename, title, content) {
    if (!githubModeEnabled()) {
      return request.post({ url: `${API_BASE}/blog/posts`, data: { filename, title, content } })
    }
    const result = await getGithubService().createPost({ filename, title, content })
    return { data: { success: true, post: result.post } }
  },
  async updateBlogPost(filename, data) {
    if (!githubModeEnabled()) {
      return request.put({ url: `${API_BASE}/blog/posts/${encodeURIComponent(filename)}`, data })
    }
    const result = await getGithubService().updatePost(filename, data)
    return { data: { success: true, post: result.post } }
  },
  async deleteBlogPost(filename) {
    if (!githubModeEnabled()) {
      return request.delete({ url: `${API_BASE}/blog/posts/${encodeURIComponent(filename)}` })
    }
    await getGithubService().deletePost(filename)
    return { data: { success: true } }
  },

  // Uploads and blog attachments
  async uploadAttachment(file) {
    return uploadFromComputer(file, 'attachment')
  },
  async uploadFile(file) {
    return uploadFromComputer(file, 'file')
  },

  // Import existing data
  async importData(data) {
    if (!githubModeEnabled()) {
      return request.post({ url: `${API_BASE}/import`, data })
    }
    await getGithubService().importData(data)
    return { data: { success: true, message: 'Data imported successfully' } }
  },

  // Health
  async health() {
    if (!githubModeEnabled()) {
      return request.get({ url: `${API_BASE}/health` })
    }
    return { data: await getGithubService().health() }
  },
}

export default api
