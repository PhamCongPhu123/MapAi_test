import { useSyncExternalStore } from 'react'
import { localAccountId } from '../services/api'

function subscribe(callback) {
  window.addEventListener('storage', callback)
  return () => window.removeEventListener('storage', callback)
}

export function useLocalAccountId() {
  return useSyncExternalStore(subscribe, localAccountId)
}
