import FeatureIntro, { FeatureStatus } from '../components/FeatureIntro'
import { useI18n } from '../i18n/useI18n'
import { CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { Camera, Clock3, CloudOff, ImagePlus, Languages, ScanText, Signpost, Utensils } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { hasCloudApi } from '../config/platform'
import { isOffline, useNetworkStatus } from '../offline/network'
import { readRateSnapshot } from '../features/offline-toolkit/storage'
import { translatePhoto } from '../features/visual-translator/api'
import { SCAN_MODES } from '../features/visual-translator/config'
import { prepareImage, takeNativePhoto } from '../features/visual-translator/image'
import ScanHistory from '../features/visual-translator/ScanHistory'
import ScanResults from '../features/visual-translator/ScanResults'
import { listScans, saveScan } from '../features/visual-translator/storage'
import Viewfinder from '../features/visual-translator/Viewfinder'
import WebScanCamera from '../features/visual-translator/WebScanCamera'
import menuSample from '../features/visual-translator/samples/mi-quang-menu.jpg'
import signSample from '../features/visual-translator/samples/dragon-bridge-sign.jpg'
import './VisualTranslator.css'

const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'
const modes = [['menu', Utensils], ['sign', Signpost]]
const samples = [
  { mode: 'menu', image: menuSample, label: 'Mẫu thực đơn Mì Quảng' },
  { mode: 'sign', image: signSample, label: 'Mẫu biển chỉ dẫn' },
]

export default function VisualTranslator() {
  const { t } = useI18n()
  const { offline } = useNetworkStatus()
  const online = hasCloudApi && !offline
  const [mode, setMode] = useState('menu')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [scan, setScan] = useState(null)
  const [saveError, setSaveError] = useState('')
  const [dragging, setDragging] = useState(false)
  const work = useRef(null)
  const fileInput = useRef(null)
  const captureInput = useRef(null)
  const results = useRef(null)

  const history = useLiveQuery(async () => {
    try {
      return { scans: await listScans() }
    } catch {
      return { scans: [], unavailable: true }
    }
  })

  useEffect(() => () => {
    work.current?.abort()
    work.current = null
  }, [])

  useEffect(() => {
    if (!scan) return
    results.current?.querySelector('h2')?.focus({ preventScroll: true })
    if (!window.matchMedia('(min-width: 56rem)').matches) {
      results.current?.scrollIntoView({ block: 'start' })
    }
  }, [scan])

  useEffect(() => {
    function closeWebcam() { setCameraOpen(false) }
    function onVisibility() { if (document.hidden) closeWebcam() }
    window.addEventListener('offline', closeWebcam)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('offline', closeWebcam)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  async function loadPhoto(read) {
    if (work.current || !hasCloudApi || isOffline()) return
    const task = new AbortController()
    work.current = task
    setBusy('preparing')
    setError('')
    try {
      const next = await read()
      if (!task.signal.aborted && next) {
        setPhoto(next)
        return next
      }
    } catch (failure) {
      if (!task.signal.aborted) setError(failure.message || "Chưa mở được ảnh. Hãy thử lại.")
    } finally {
      if (work.current === task) {
        work.current = null
        setBusy('')
      }
    }
  }

  function pickPhoto() {
    if (Capacitor.isNativePlatform()) void loadPhoto(() => takeNativePhoto(CameraSource.Photos))
    else fileInput.current?.click()
  }

  function openCamera() {
    if (Capacitor.isNativePlatform()) void loadPhoto(() => takeNativePhoto(CameraSource.Camera))
    else if (navigator.mediaDevices?.getUserMedia) {
      setError('')
      setCameraOpen(true)
    } else captureInput.current?.click()
  }

  function onFile(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) void loadPhoto(() => prepareImage(file))
  }

  async function analyze(targetPhoto = photo, targetMode = mode) {
    if (!targetPhoto || work.current || !hasCloudApi || isOffline()) return
    const task = new AbortController()
    work.current = task
    const timer = window.setTimeout(() => task.abort(), 75_000)
    setError('')
    setSaveError('')
    setBusy('translating')
    try {
      const translated = await translatePhoto(targetMode, targetPhoto, task.signal)
      window.clearTimeout(timer)
      if (task.signal.aborted) return

      const { rates, date } = await readRateSnapshot()
      const next = {
        ...translated,
        thumbnail: targetPhoto.thumbnail,
        savedAt: Date.now(),
        usdRate: rates.USD,
        rateDate: date,
      }
      try {
        next.id = await saveScan(next)
      } catch {
        if (!task.signal.aborted) setSaveError("Bản dịch đã có. Thiết bị chưa lưu được lượt quét để xem ngoại tuyến.")
      }
      if (!task.signal.aborted) {
        setScan(next)
        setPhoto(null)
      }
    } catch (failure) {
      if (work.current === task) {
        if (task.signal.aborted) setError("Dịch ảnh mất quá nhiều thời gian. Hãy thử lại.")
        else if (failure instanceof TypeError) setError("Chưa kết nối được dịch vụ dịch ảnh. Hãy thử lại khi có mạng.")
        else setError(failure.message || "Chưa dịch được ảnh. Hãy thử lại.")
      }
    } finally {
      window.clearTimeout(timer)
      if (work.current === task) {
        work.current = null
        setBusy('')
      }
    }
  }

  async function scanSample(sample) {
    const next = await loadPhoto(() => prepareImage(sample.image))
    if (!next) return
    setMode(sample.mode)
    await analyze(next, sample.mode)
  }

  function dropImage(event) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) void loadPhoto(() => prepareImage(file))
  }

  function openSavedScan(saved) {
    setHistoryOpen(false)
    setSaveError('')
    setScan(saved)
  }

  return (
    <div className="vt-page mapai-feature">
      <div className="feature-content">
        <FeatureIntro icon={ScanText} label={t("Dịch hình ảnh")} title={t("Quét dịch thực đơn")} accent={t("& biển báo")}
          description={t("Đọc thực đơn và biển báo ở Đà Nẵng bằng tiếng Việt và tiếng Anh.")}
          status={<FeatureStatus tone={online ? 'online' : 'offline'}>{online ? t("Có kết nối") : t("Đang ngoại tuyến")}</FeatureStatus>}
          actions={
            <button type="button" className="vt-button feature-secondary" onClick={() => setHistoryOpen(true)}>
              <Clock3 size={19} aria-hidden="true" />{t("Lịch sử đã quét")} {history?.scans.length > 0 && <span className="vt-count">{history.scans.length}</span>}
            </button>
          } />

        <div className="vt-layout">
          <section className="feature-panel" aria-label={t("Ảnh cần dịch")}>
            {online ? (
              <>
                <div className="vt-mode" role="group" aria-label={t("Chế độ quét")}>
                  {modes.map(([kind, Icon]) => (
                    <button key={kind} type="button" className="feature-chip" aria-pressed={mode === kind} disabled={Boolean(busy)}
                      onClick={() => { setMode(kind); setError('') }}>
                      <Icon size={18} aria-hidden="true" /> {t(SCAN_MODES[kind])}
                    </button>
                  ))}
                </div>
                <div className="vt-capture">
                  <div className="vt-frame" data-dragging={dragging}
                    onDragOver={event => {
                      if (!event.dataTransfer.types.includes('Files')) return
                      event.preventDefault()
                      if (!busy) setDragging(true)
                    }}
                    onDragLeave={event => {
                      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
                    }}
                    onDrop={dropImage}>
                    {photo ? <img src={photo.preview} alt={t("Ảnh sẽ gửi để dịch")} /> : (
                      <>
                        <Viewfinder />
                        <div className="vt-frame-instructions">
                          <ScanText size={38} aria-hidden="true" />
                          <p>{mode === 'menu' ? t("Chụp rõ tên món và giá") : t("Chụp trọn nội dung trên biển")}</p>
                          {!Capacitor.isNativePlatform() && <small>{t("Hoặc kéo ảnh vào đây")}</small>}
                        </div>
                      </>
                    )}
                    {busy && (
                      <div className="vt-processing">
                        {busy === 'translating' && <div className="vt-scan-line" aria-hidden="true" />}
                        <p role="status">{busy === 'translating' ? t("Gemini đang đọc và dịch chữ…") : t("Đang chuẩn bị ảnh…")}</p>
                      </div>
                    )}
                  </div>
                  <div className="vt-capture-controls">
                    <button type="button" className="vt-button feature-secondary" disabled={Boolean(busy)} onClick={pickPhoto}>
                      <ImagePlus size={19} aria-hidden="true" /> {t("Chọn ảnh")} </button>
                    <button type="button" className={`vt-button ${photo ? 'feature-secondary' : 'feature-primary'}`} disabled={Boolean(busy)} onClick={openCamera}>
                      <Camera size={19} aria-hidden="true" /> {photo ? t("Chụp lại") : t("Chụp ảnh")}
                    </button>
                  </div>
                </div>
                <input ref={fileInput} className="vt-file" type="file" accept={ACCEPTED_IMAGES} onChange={onFile} />
                <input ref={captureInput} className="vt-file" type="file" accept="image/*" capture="environment" onChange={onFile} />
                {photo && (
                  <div className="vt-submit">
                    <button type="button" className="vt-button feature-primary" onClick={() => void analyze()} disabled={Boolean(busy)}>
                      <Languages size={19} aria-hidden="true" /> {t("Dịch ảnh")} </button>
                    <p>{t("Ảnh được gửi tới Gemini khi bạn bấm Dịch ảnh. Thiết bị lưu bản dịch và ảnh thu nhỏ.")}</p>
                  </div>
                )}
                <div className="vt-samples">
                  <h2>{t("Dịch ảnh mẫu")}</h2>
                  <ul>
                    {samples.map(sample => (
                      <li key={sample.mode}>
                        <button type="button" disabled={Boolean(busy)} onClick={() => void scanSample(sample)}>
                          <img src={sample.image} alt="" width="56" height="40" />
                          <span>{t(sample.label)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <div className="vt-offline" role="status">
                <CloudOff size={26} aria-hidden="true" />
                <h2>{t("Đang ngoại tuyến")}</h2>
                <p>{t("Cần Internet để dịch ảnh mới. Bạn vẫn có thể mở lịch sử đã quét.")}</p>
              </div>
            )}
            {error && <p className="vt-error" role="alert">{t(error)}</p>}
          </section>

          <div ref={results} className="vt-results-wrap" aria-busy={busy === 'translating'}>
            {saveError && <p className="vt-error" role="alert">{t(saveError)}</p>}
            <ScanResults key={scan?.id ?? scan?.savedAt ?? `example-${mode}`} scan={scan} online={online} previewMode={mode} />
          </div>
        </div>
      </div>
      {historyOpen && <ScanHistory history={history} onSelect={openSavedScan} onClose={() => setHistoryOpen(false)} />}
      {cameraOpen && online && (
        <WebScanCamera onClose={() => setCameraOpen(false)} onCapture={(captured) => {
          setPhoto(captured)
          setError('')
          setCameraOpen(false)
        }} />
      )}
    </div>
  )
}
