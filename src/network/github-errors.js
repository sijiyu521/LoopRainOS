export class GitHubStoreError extends Error {
  constructor(message, upstreamStatus = 0, payload = null) {
    super(message)
    this.name = 'GitHubStoreError'
    this.upstreamStatus = upstreamStatus
    this.payload = payload
  }
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}
