import { useEffect, useRef, useState } from 'react'
import { FIX_MAX_AGE } from './config'
import { locateForPassport } from './geolocation'
import { canCheckIn } from './rules'
import { savePassportStamp } from './storage'
import { localAccountId } from '../../services/api'

export function usePassportCheckIn(ownerId) {
  const currentTask = useRef(null)
  const [fix, setFix] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [recentStamp, setRecentStamp] = useState(null)
  const [newBadges, setNewBadges] = useState([])

  useEffect(() => () => {
    currentTask.current = null
  }, [])

  useEffect(() => {
    if (!fix) return
    const expiresIn = Math.max(0, fix.timestamp + FIX_MAX_AGE - Date.now())
    const timeout = window.setTimeout(() => setFix(null), expiresIn)
    function clearHiddenFix() {
      if (document.hidden) setFix(null)
    }
    document.addEventListener('visibilitychange', clearHiddenFix)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', clearHiddenFix)
    }
  }, [fix])

  async function locate(placeToStamp) {
    if (currentTask.current) return
    if (placeToStamp && (!ownerId || localAccountId() !== ownerId)) return
    const task = {}
    currentTask.current = task
    setBusy(placeToStamp ? 'stamp' : 'gps')
    setError('')
    setRecentStamp(null)
    try {
      const position = await locateForPassport()
      if (currentTask.current !== task) return
      setFix(position.fix ?? null)
      if (!position.fix) {
        setError(position.error)
        return
      }

      if (!placeToStamp || localAccountId() !== ownerId) return
      if (!canCheckIn(position.fix, placeToStamp)) {
        setError('Vị trí mới chưa đủ điều kiện đóng dấu. Hãy kiểm tra khoảng cách và thử lại.')
        return
      }

      const earned = await savePassportStamp(ownerId, placeToStamp.id, position.fix)
      if (currentTask.current !== task || earned === null) return
      setRecentStamp(placeToStamp.id)
      if (earned.length) setNewBadges(earned)
    } catch (failure) {
      if (currentTask.current === task) {
        setError(failure?.name === 'Error' ? failure.message : 'Chưa lưu được con dấu trên thiết bị.')
      }
    } finally {
      if (currentTask.current === task) {
        currentTask.current = null
        setBusy('')
      }
    }
  }

  return { fix, busy, error, recentStamp, newBadges, locate, clearBadges: () => setNewBadges([]) }
}
