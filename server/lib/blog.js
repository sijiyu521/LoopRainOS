'use strict'

const BLOG_FILE_PATTERN = /\.md$/i

/**
 * Blog metadata rules mirrored from generate.py so posts stored in GitHub look
 * exactly like posts generated from the old local blog/ directory.
 */
function parseMarkdownMeta(content) {
  let title = ''
  let abstract = ''
  let titleFound = false
  const lines = String(content || '').split(/\r?\n/)

  for (const rawLine of lines) {
    if (!titleFound && rawLine.startsWith('# ')) {
      title = rawLine.slice(2).trim()
      titleFound = true
      continue
    }
    if (!titleFound) continue

    const line = rawLine.trim()
    if (line.length === 0) continue
    // Matches generate.py: ignore lines starting with ! # ( - . : [
    if ('!#(-.:['.includes(line[0])) continue
    abstract = line.length > 120 ? `${line.slice(0, 120)}...` : line
    break
  }

  return { title, abstract }
}

function stripExtension(filename) {
  return filename.replace(/\.md$/i, '')
}

function normalizeFilename(value) {
  const filename = String(value || '').trim()
  if (
    !filename ||
    !BLOG_FILE_PATTERN.test(filename) ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    /[\u0000-\u001f]/.test(filename)
  ) {
    return null
  }
  return filename
}

function isMarkdownFile(filename) {
  return BLOG_FILE_PATTERN.test(filename)
}

module.exports = {
  BLOG_FILE_PATTERN,
  parseMarkdownMeta,
  stripExtension,
  normalizeFilename,
  isMarkdownFile,
}
