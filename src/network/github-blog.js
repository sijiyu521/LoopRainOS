const BLOG_FILE_PATTERN = /\.md$/i

export function parseMarkdownMeta(content) {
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

export function stripExtension(filename) {
  return filename.replace(/\.md$/i, '')
}

function hasControlCharacters(value) {
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) < 32) return true
  }
  return false
}

export function normalizeFilename(value) {
  const filename = String(value || '').trim()
  if (
    !filename ||
    !BLOG_FILE_PATTERN.test(filename) ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    hasControlCharacters(filename)
  ) {
    return null
  }
  return filename
}

export function isMarkdownFile(filename) {
  return BLOG_FILE_PATTERN.test(filename)
}
