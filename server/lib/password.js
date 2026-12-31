'use strict'

const crypto = require('node:crypto')

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const KEY_LENGTH = 64
const MAX_PASSWORD_LENGTH = 256

function derive(password, salt) {
  return crypto.scryptSync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  })
}

/**
 * Hash a password for storage in data/db.json. The plaintext password is never
 * written to the repository.
 */
function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Password must be a non-empty string')
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error('Password is too long')
  }
  const salt = crypto.randomBytes(16)
  return {
    algorithm: 'scrypt',
    salt: salt.toString('hex'),
    hash: derive(password, salt).toString('hex'),
  }
}

/**
 * Verify a password against the stored representation.
 *
 * The object form is the current format. A plain string is accepted only so
 * an old db.json can still be read; successful legacy logins are upgraded by
 * the caller through changePassword().
 */
function verifyPassword(password, stored) {
  if (typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH) {
    return false
  }

  if (typeof stored === 'string') {
    return timingSafeEqualString(password, stored)
  }

  if (!stored || stored.algorithm !== 'scrypt' || typeof stored.salt !== 'string' || typeof stored.hash !== 'string') {
    return false
  }

  try {
    const expected = Buffer.from(stored.hash, 'hex')
    if (expected.length !== KEY_LENGTH) return false
    const actual = derive(password, Buffer.from(stored.salt, 'hex'))
    return crypto.timingSafeEqual(actual, expected)
  } catch (error) {
    return false
  }
}

function timingSafeEqualString(a, b) {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length) return false
  return crypto.timingSafeEqual(left, right)
}

module.exports = { hashPassword, verifyPassword }
