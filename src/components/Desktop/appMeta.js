export const START_APPS = [
  { type: 'explorer', name: 'File Manager', icon: 'explorer' },
  { type: 'browser', name: 'Browser', icon: 'browser' },
  { type: 'blog', name: 'Blog', icon: 'browser' },
  { type: 'music', name: 'Music', icon: 'music' },
  { type: 'vscode', name: 'Code', icon: 'vscode' },
  { type: 'terminal', name: 'Terminal', icon: 'shell' },
  { type: 'markdown', name: 'Markdown', icon: 'markdown', adminOnly: true },
  { type: 'settings', name: 'Settings', icon: 'settings', adminOnly: true },
]

export function iconForName(name) {
  return require('../../assets/images/icons/' + name + '.png')
}

export function brandIcon() {
  return require('../../assets/images/icons/looprainos.png')
}

const ICONS_BY_TYPE = {
  explorer: 'explorer',
  browser: 'browser',
  music: 'music',
  vscode: 'vscode',
  settings: 'settings',
  terminal: 'shell',
  markdown: 'markdown',
  image: 'paint',
  media: 'music',
}

export function iconForWindow(item) {
  return iconForName(ICONS_BY_TYPE[item.type] || 'looprainos')
}

export function appNameForWindow(item) {
  const names = {
    explorer: 'File Manager',
    browser: 'Browser',
    music: 'Music',
    vscode: 'Code',
    settings: 'Settings',
    terminal: 'Terminal',
    markdown: 'Markdown',
    image: 'Image Viewer',
    media: 'Media Player',
  }
  return names[item.type] || 'Window'
}

export function titleForWindow(item) {
  if (item.type === 'browser') {
    if (item.initial_title) return item.initial_title
    if (item.initial_src && String(item.initial_src).indexOf('/blog') !== -1) return 'LoopRain Blog'
    return 'LoopRain Browser'
  }
  if (item.type === 'explorer') return 'File Manager'
  if (item.type === 'vscode') return item.filename || 'Code'
  if (item.type === 'image') return item.filename || 'Image Viewer'
  if (item.type === 'media') return item.filename || 'Media Player'
  if (item.type === 'music') return 'Music'
  if (item.type === 'settings') return 'Settings'
  if (item.type === 'terminal') return 'Terminal'
  if (item.type === 'markdown') return item.filename || 'Untitled.md'
  return item.type || 'Window'
}
