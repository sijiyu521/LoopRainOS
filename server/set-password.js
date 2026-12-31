#!/usr/bin/env node
'use strict'

/**
 * Reset the administrator password directly in the GitHub database.
 *
 * Usage (run on the machine that holds the GitHub token):
 *   node server/set-password.js <new-password>
 *   NEW_ADMIN_PASSWORD=<new-password> node server/set-password.js
 *
 * This intentionally bypasses the login flow: it is the recovery path when
 * the old password is no longer known. Anyone with the GitHub token already
 * has full write access to the database.
 */
const { loadConfig } = require('./lib/config')
const { GitHubDataStore } = require('./lib/store')
const { hashPassword } = require('./lib/password')

async function main() {
  const password = process.argv[2] || process.env.NEW_ADMIN_PASSWORD
  if (typeof password !== 'string' || password.length < 4 || password.length > 256) {
    console.error('Usage: node server/set-password.js <new-password> (4-256 characters)')
    console.error('   or: NEW_ADMIN_PASSWORD=<new-password> node server/set-password.js')
    process.exit(1)
  }

  const config = loadConfig()
  const store = new GitHubDataStore(config.github)

  await store.write((draft) => {
    const admin = draft.db.users.find((user) => user && user.role === 'admin') || draft.db.users[0]
    if (!admin) throw new Error('No administrator account exists in the database')
    admin.password = hashPassword(password)
    return {}
  }, 'auth: reset administrator password from CLI')

  console.log('Administrator password updated in the GitHub database.')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
