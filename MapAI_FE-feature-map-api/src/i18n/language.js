import messages from './en.js'

const STORAGE_KEY = 'mapai-language'
const listeners = new Set()
const normalize = (value) => value === 'en' ? 'en' : 'vi'

function savedLanguage() {
  try {
    return normalize(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'vi'
  }
}

let language = savedLanguage()

function applyLanguage(next) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next
    document.title = next === 'en' ? 'MapAI Da Nang' : 'MapAI Đà Nẵng'
  }
  if (language === next) return
  language = next
  listeners.forEach(listener => listener())
}

applyLanguage(language)

function applyStorageChange(event) {
  if (event.key === STORAGE_KEY || event.key === null) applyLanguage(savedLanguage())
}

export function subscribeLanguage(listener) {
  if (!listeners.size) window.addEventListener('storage', applyStorageChange)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('storage', applyStorageChange)
  }
}

export const getLanguage = () => language
export const getLocale = (selected = language) => selected === 'en' ? 'en-US' : 'vi-VN'

export function setLanguage(value) {
  const next = normalize(value)
  try { window.localStorage.setItem(STORAGE_KEY, next) } catch {
    // The current session can still switch languages when storage is disabled.
  }
  applyLanguage(next)
}

export function translate(source, params, selected = language) {
  if (typeof source !== 'string') return source

  const message = selected === 'en' && Object.hasOwn(messages, source) ? messages[source] : source
  return params ? message.replace(/\{(\w+)\}/g, (part, key) => String(params[key] ?? part)) : message
}
