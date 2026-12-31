'use strict'

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

class GitHubStoreError extends Error {
  constructor(message, status, details) {
    super(message)
    this.name = 'GitHubStoreError'
    this.upstreamStatus = status
    this.details = details
  }
}

module.exports = { HttpError, GitHubStoreError }
