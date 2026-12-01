import { useI18n } from '../../i18n/useI18n'
import { Camera, X, Zap, ZapOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { captureWebFrame } from './image'
import ScanDialog from './ScanDialog'
import Viewfinder from './Viewfinder'

export default function WebScanCamera({ onCapture, onClose }) {
  const { t } = useI18n()
  const preview = useRef(null)
  const track = useRef(null)
  const [ready, setReady] = useState(false)
  const [flashSupported, setFlashSupported] = useState(false)
  const [flash, setFlash] = useState(false)
  const [changingFlash, setChangingFlash] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let disposed = false
    let stream
    function release() {
      stream?.getTracks().forEach(item => item.stop())
      if (track.current === stream?.getVideoTracks()[0]) track.current = null
    }

    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        if (disposed) {
          release()
          return
        }
        track.current = stream.getVideoTracks()[0]
        preview.current.srcObject = stream
        await preview.current.play()
        if (!disposed) {
          setFlashSupported(Boolean(track.current?.getCapabilities?.()?.torch))
          setReady(true)
        }
      } catch (failure) {
        release()
        if (!disposed) {
          setError(failure.name === 'NotAllowedError'
            ? "Hãy cấp quyền camera trong trình duyệt hoặc đóng để chọn ảnh có sẵn."
            : "Không mở được webcam. Bạn có thể đóng camera và chọn ảnh có sẵn.")
        }
      }
    }

    void open()
    return () => {
      disposed = true
      release()
    }
  }, [])

  async function toggleFlash() {
    if (!track.current || changingFlash) return
    setChangingFlash(true)
    setError('')
    try {
      await track.current.applyConstraints({ advanced: [{ torch: !flash }] })
      setFlash(!flash)
    } catch {
      setError("Webcam hiện không bật được đèn.")
    } finally {
      setChangingFlash(false)
    }
  }

  function takePhoto() {
    try {
      onCapture(captureWebFrame(preview.current))
    } catch (failure) {
      setError(failure.message)
    }
  }

  return (
    <ScanDialog className="vt-dialog vt-webcam" titleId="vt-webcam-title" onClose={onClose}>
      <div className="vt-webcam-header">
        <div>
          <h2 id="vt-webcam-title">{t("Chụp ảnh")}</h2>
          <p>{t("Căn chữ trong khung và giữ máy ổn định.")}</p>
        </div>
        <button type="button" className="vt-icon-button" onClick={onClose} aria-label={t("Đóng camera")}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <div className="vt-frame vt-webcam-frame">
        <video ref={preview} autoPlay playsInline muted aria-label={t("Hình ảnh từ webcam")} />
        <Viewfinder />
        {!ready && !error && <p className="vt-camera-status" role="status">{t("Đang mở webcam…")}</p>}
      </div>
      <div className="vt-webcam-controls">
        <button type="button" className="vt-shutter" onClick={takePhoto} disabled={!ready} aria-label={t("Chụp từ webcam")}>
          <Camera size={26} aria-hidden="true" />
        </button>
        {flashSupported && (
          <button type="button" className="vt-icon-button vt-flash" aria-label={t("Đèn camera")}
            aria-pressed={flash} onClick={toggleFlash} disabled={changingFlash}>
            {flash ? <Zap size={22} aria-hidden="true" /> : <ZapOff size={22} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && <p className="vt-camera-error" role="alert">{t(error)}</p>}
    </ScanDialog>
  )
}
