import { useI18n } from '../../i18n/useI18n'
import { Maximize2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { stayCoordinatesLabel } from './stayLocation'

export default function DriverShowCard({ stay }) {
  const { t } = useI18n()
  const dialogRef = useRef(null)
  const triggerRef = useRef(null)
  const closeRef = useRef(null)
  const [showing, setShowing] = useState(false)
  const pin = stayCoordinatesLabel(stay.coordinates)

  const show = () => {
    const dialog = dialogRef.current
    if (typeof dialog.showModal === 'function') {
      dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
    setShowing(true)
    closeRef.current?.focus()
  }

  const onClose = () => {
    setShowing(false)
    triggerRef.current?.focus()
  }

  const close = () => {
    const dialog = dialogRef.current
    if (typeof dialog.showModal === 'function') {
      dialog.close()
    } else {
      dialog.removeAttribute('open')
      onClose()
    }
  }

  useEffect(() => {
    if (!showing) return

    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    let active = true
    let pending = false
    let lock

    const keepScreenOn = async () => {
      if (!navigator.wakeLock || document.hidden || pending || (lock && !lock.released)) return
      pending = true
      try {
        const requested = await navigator.wakeLock.request('screen')
        if (active && !document.hidden) {
          lock = requested
        } else {
          await requested.release()
        }
      } catch {
        // Screen wake lock is optional on the current device.
      } finally {
        pending = false
      }
    }

    void keepScreenOn()
    document.addEventListener('visibilitychange', keepScreenOn)
    return () => {
      active = false
      document.body.style.overflow = overflow
      document.removeEventListener('visibilitychange', keepScreenOn)
      if (lock && !lock.released) void lock.release().catch(() => {})
    }
  }, [showing])

  return (
    <>
      <button ref={triggerRef} type="button" className="toolkit-button feature-primary" onClick={show}>
        <Maximize2 size={18} aria-hidden="true" /> {t('Phóng to toàn màn hình')}
      </button>
      <dialog
        ref={dialogRef}
        className="toolkit-driver"
        aria-modal="true"
        aria-labelledby="toolkit-driver-title"
        onClose={onClose}
        onKeyDown={(event) => {
          if (typeof dialogRef.current.showModal === 'function') return
          if (event.key === 'Escape') close()
          if (event.key === 'Tab') {
            event.preventDefault()
            closeRef.current?.focus()
          }
        }}
      >
        <div className="toolkit-driver-inner">
          <button ref={closeRef} type="button" className="toolkit-button feature-secondary toolkit-driver-close" onClick={close}>
            <X size={20} aria-hidden="true" /> {t('Đóng')}
          </button>
          <div className="toolkit-driver-address">
            <p lang="en">Please take me to</p>
            <h2 id="toolkit-driver-title" lang="vi">Vui lòng đưa tôi đến</h2>
            {stay.name && <strong>{stay.name}</strong>}
            <p className="toolkit-driver-place">{stay.address || pin}</p>
            {stay.address && pin && <p className="toolkit-muted">{pin}</p>}
          </div>
        </div>
      </dialog>
    </>
  )
}
