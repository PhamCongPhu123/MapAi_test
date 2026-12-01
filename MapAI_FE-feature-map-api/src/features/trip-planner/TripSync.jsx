import { useEffect } from 'react'
import { TRIP_CHANGED_EVENT } from './storage'
import { syncTripPlans } from './sync'

export default function TripSync({ ownerId }) {
  useEffect(() => {
    function sync() {
      if (!document.hidden) void syncTripPlans(ownerId)?.catch(() => {})
    }

    sync()
    const timer = window.setInterval(sync, 30_000)
    window.addEventListener('online', sync)
    window.addEventListener(TRIP_CHANGED_EVENT, sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', sync)
      window.removeEventListener(TRIP_CHANGED_EVENT, sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ownerId])
  return null
}
