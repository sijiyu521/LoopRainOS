import { GitHubStoreError } from './github-errors'
import { isMarkdownFile, normalizeFilename } from './github-blog'

const DB_PATH = 'data/db.json'
const BLOG_PREFIX = 'blog/'
const BLOG_TREE_PATTERN = /^blog\/[^/]+\.md$/i
const MAX_WRITE_ATTEMPTS = 5

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function serializeDb(db) {
  return `${JSON.stringify(db, null, 2)}\n`
}

function normalizeDb(db) {
  if (!db || typeof db !== 'object' || Array.isArray(db)) {
    throw new GitHubStoreError('Database file data/db.json must contain a JSON object', 500)
  }
  if (!Number.isInteger(db.schemaVersion)) db.schemaVersion = 1
  if (!Array.isArray(db.users)) db.users = []
  if (!db.settings || typeof db.settings !== 'object' || Array.isArray(db.settings)) db.settings = {}
  if (!Array.isArray(db.files)) db.files = []
  if (!db.file_contents || typeof db.file_contents !== 'object' || Array.isArray(db.file_contents)) db.file_contents = {}
  if (!db.file_names || typeof db.file_names !== 'object' || Array.isArray(db.file_names)) db.file_names = {}
  if (!db.blog_meta || typeof db.blog_meta !== 'object' || Array.isArray(db.blog_meta)) db.blog_meta = {}
  return db
}

function isConflict(error) {
  return error instanceof GitHubStoreError && (error.upstreamStatus === 409 || error.upstreamStatus === 422)
}

function decodeBase64Utf8(value) {
  const binary = atob(String(value || '').replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new TextDecoder('utf-8').decode(bytes)
}

export class GitHubDataStore {
  constructor({ owner, repo, branch = 'main', token, apiBase = 'https://api.github.com', cacheTtlMs = 30000, requestTimeoutMs = 20000 }) {
    if (!owner || !repo || !token) {
      throw new Error('GitHubDataStore requires owner, repo and token')
    }
    this.owner = owner
    this.repo = repo
    this.branch = branch || 'main'
    this.token = token
    this.apiBase = apiBase.replace(/\/$/, '')
    this.cacheTtlMs = cacheTtlMs
    this.requestTimeoutMs = requestTimeoutMs
    this._cache = null
    this._inflight = null
    this._writeChain = Promise.resolve()
  }

  _repoPath(suffix) {
    return `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}${suffix}`
  }

  _refPath() {
    const encodedBranch = this.branch.split('/').map(encodeURIComponent).join('/')
    return this._repoPath(`/git/ref/heads/${encodedBranch}`)
  }

  _refsPath() {
    const encodedBranch = this.branch.split('/').map(encodeURIComponent).join('/')
    return this._repoPath(`/git/refs/heads/${encodedBranch}`)
  }

  async _api(method, apiPath, body) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.requestTimeoutMs)
    let response
    try {
      response = await fetch(`${this.apiBase}${apiPath}`, {
        method,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        credentials: 'omit',
        // GitHub's git ref responses are cacheable. A stale ref makes the next
        // PATCH look like a non-fast-forward update, so bypass the HTTP cache.
        cache: 'no-store',
      })
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new GitHubStoreError('GitHub API request timed out', 504)
      }
      throw new GitHubStoreError(`GitHub API request failed: ${error.message}`, 502)
    } finally {
      clearTimeout(timer)
    }

    const text = await response.text()
    let payload = null
    if (text) {
      try {
        payload = JSON.parse(text)
      } catch (error) {
        payload = text
      }
    }

    if (!response.ok) {
      const detail = payload && typeof payload === 'object' ? payload.message : String(payload || '')
      throw new GitHubStoreError(
        `GitHub API request failed (${response.status})${detail ? `: ${detail}` : ''}`,
        response.status,
        payload
      )
    }

    return payload
  }

  async _fetchBlobText(sha) {
    const blob = await this._api('GET', this._repoPath(`/git/blobs/${encodeURIComponent(sha)}`))
    if (!blob || typeof blob.content !== 'string') {
      throw new GitHubStoreError('GitHub returned a blob without content', 502)
    }
    if (blob.encoding === 'base64') {
      return decodeBase64Utf8(blob.content)
    }
    if (blob.encoding === 'utf-8' || blob.encoding === 'utf8') {
      return blob.content
    }
    throw new GitHubStoreError(`Unsupported GitHub blob encoding: ${blob.encoding}`, 502)
  }

  /**
   * Read a consistent snapshot of the remote database from a single commit.
   */
  async _fetchSnapshot() {
    const ref = await this._api('GET', this._refPath())
    const commitSha = ref && ref.object && ref.object.sha
    if (!commitSha) {
      throw new GitHubStoreError('Unable to resolve the GitHub database branch', 502)
    }

    const commit = await this._api('GET', this._repoPath(`/git/commits/${encodeURIComponent(commitSha)}`))
    const treeSha = commit && commit.tree && commit.tree.sha
    if (!treeSha) {
      throw new GitHubStoreError('Unable to resolve the GitHub database tree', 502)
    }

    const tree = await this._api('GET', this._repoPath(`/git/trees/${encodeURIComponent(treeSha)}?recursive=1`))
    if (tree && tree.truncated) {
      throw new GitHubStoreError('The GitHub database tree is too large for a recursive read', 500)
    }

    const entries = tree && Array.isArray(tree.tree) ? tree.tree : []
    const dbEntry = entries.find((entry) => entry.type === 'blob' && entry.path === DB_PATH)
    if (!dbEntry) {
      throw new GitHubStoreError(`Missing ${DB_PATH} in ${this.owner}/${this.repo}@${this.branch}`, 500)
    }

    const blogEntries = entries.filter((entry) => entry.type === 'blob' && BLOG_TREE_PATTERN.test(entry.path))
    const [dbText, ...blogTexts] = await Promise.all([
      this._fetchBlobText(dbEntry.sha),
      ...blogEntries.map((entry) => this._fetchBlobText(entry.sha)),
    ])

    let db
    try {
      db = JSON.parse(dbText)
    } catch (error) {
      throw new GitHubStoreError(`${DB_PATH} is not valid JSON`, 500)
    }
    normalizeDb(db)

    const files = new Map()
    blogEntries.forEach((entry, index) => {
      files.set(entry.path.slice(BLOG_PREFIX.length), blogTexts[index])
    })

    return { db, files, commitSha, treeSha }
  }

  async _snapshot(force = false) {
    if (!force) {
      if (this._cache && Date.now() - this._cache.fetchedAt < this.cacheTtlMs) {
        return this._cache
      }
      if (this._inflight) return this._inflight
    }

    const promise = this._fetchSnapshot().then((snapshot) => {
      const cache = { ...snapshot, fetchedAt: Date.now() }
      this._cache = cache
      return cache
    })

    if (!force) {
      this._inflight = promise
      promise.then(
        () => {
          if (this._inflight === promise) this._inflight = null
        },
        () => {
          if (this._inflight === promise) this._inflight = null
        }
      )
    }

    return promise
  }

  async read() {
    const snapshot = await this._snapshot()
    return {
      db: clone(snapshot.db),
      files: new Map(snapshot.files),
      commitSha: snapshot.commitSha,
      treeSha: snapshot.treeSha,
    }
  }

  _changesFor(base, draft) {
    const changes = []
    const dbText = serializeDb(draft.db)
    if (dbText !== serializeDb(base.db)) {
      changes.push({ path: DB_PATH, content: dbText })
    }

    for (const [filename, content] of draft.files) {
      if (!isMarkdownFile(filename) || !normalizeFilename(filename)) {
        throw new GitHubStoreError(`Refusing to write invalid blog filename: ${filename}`, 500)
      }
      const baseContent = base.files.get(filename)
      if (baseContent === undefined || baseContent !== content) {
        changes.push({ path: `${BLOG_PREFIX}${filename}`, content })
      }
    }

    for (const filename of base.files.keys()) {
      if (!draft.files.has(filename)) {
        changes.push({ path: `${BLOG_PREFIX}${filename}`, content: null })
      }
    }

    if (draft.uploads) {
      for (const [uploadPath, upload] of draft.uploads) {
        if (!uploadPath || uploadPath.indexOf('uploads/') !== 0 || uploadPath.indexOf('..') !== -1 || uploadPath.indexOf('\\') !== -1) {
          throw new GitHubStoreError(`Refusing to write invalid upload path: ${uploadPath}`, 500)
        }
        if (!upload || typeof upload.content !== 'string') {
          throw new GitHubStoreError(`Upload ${uploadPath} has no content`, 500)
        }
        changes.push({ path: uploadPath, content: upload.content, encoding: upload.encoding || 'base64' })
      }
    }

    return changes
  }

  async _commit(changes, message, base) {
    const blobShas = await Promise.all(
      changes.map(async (change) => {
        if (change.content === null) return null
        const blob = await this._api('POST', this._repoPath('/git/blobs'), {
          content: change.content,
          encoding: change.encoding || 'utf-8',
        })
        if (!blob || !blob.sha) {
          throw new GitHubStoreError(`GitHub did not create a blob for ${change.path}`, 502)
        }
        return blob.sha
      })
    )

    const tree = changes.map((change, index) => ({
      path: change.path,
      mode: '100644',
      type: 'blob',
      sha: blobShas[index],
    }))

    const newTree = await this._api('POST', this._repoPath('/git/trees'), {
      base_tree: base.treeSha,
      tree,
    })
    if (!newTree || !newTree.sha) {
      throw new GitHubStoreError('GitHub did not create a tree for the database commit', 502)
    }

    const newCommit = await this._api('POST', this._repoPath('/git/commits'), {
      message,
      tree: newTree.sha,
      parents: [base.commitSha],
    })
    if (!newCommit || !newCommit.sha) {
      throw new GitHubStoreError('GitHub did not create the database commit', 502)
    }

    await this._api('PATCH', this._refsPath(), {
      sha: newCommit.sha,
      force: false,
    })

    return { commitSha: newCommit.sha, treeSha: newTree.sha }
  }

  async _writeOnce(mutator, message) {
    for (let attempt = 1; attempt <= MAX_WRITE_ATTEMPTS; attempt += 1) {
      const base = await this._snapshot(true)
      const draft = {
        db: clone(base.db),
        files: new Map(base.files),
        uploads: new Map(),
      }
      const result = await mutator(draft)
      normalizeDb(draft.db)

      // Do not create an empty commit just because a sync wrote the same values
      // back. Only stamp updated_at when something actually changed.
      let changes = this._changesFor(base, draft)
      if (changes.length === 0) return result

      draft.db.updated_at = new Date().toISOString()
      changes = this._changesFor(base, draft)

      try {
        const commit = await this._commit(changes, message, base)
        this._cache = {
          db: clone(draft.db),
          files: new Map(draft.files),
          commitSha: commit.commitSha,
          treeSha: commit.treeSha,
          fetchedAt: Date.now(),
        }
        return result
      } catch (error) {
        if (isConflict(error) && attempt < MAX_WRITE_ATTEMPTS) {
          // GitHub's ref read can briefly lag behind another commit. Back off
          // before re-reading the branch and retrying the update.
          await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
          continue
        }
        throw error
      }
    }
    throw new GitHubStoreError('Unable to commit to the GitHub database after retries', 409)
  }

  write(mutator, message) {
    const run = this._writeChain
      .catch(() => undefined)
      .then(() => this._writeOnce(mutator, message))
    this._writeChain = run.then(() => undefined, () => undefined)
    return run
  }
}

export { DB_PATH }
