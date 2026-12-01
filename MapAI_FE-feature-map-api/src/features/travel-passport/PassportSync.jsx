import { useEffect } from 'react'
import { subscribeNetwork } from '../../offline/infrastructure/networkRuntime'
import { PASSPORT_UPDATED_EVENT } from './storage'
import { syncPassport } from './sync'

export default function PassportSync({ ownerId }) {
  useEffect(() => {
    if (!ownerId) return

    function sync() {
      if (!document.hidden) void syncPassport(ownerId).catch(() => {})
    }

    sync()
    const timer = window.setInterval(sync, 30_000)
    const unsubscribe = subscribeNetwork(sync)
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      unsubscribe()
      window.removeEventListener(PASSPORT_UPDATED_EVENT, sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ownerId])

  return null
}
