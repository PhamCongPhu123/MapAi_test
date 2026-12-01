import { CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { ArrowLeft, Camera, Clock3, CloudOff, ImagePlus, Languages, ScanText, Signpost, Utensils } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { readRateSnapshot } from '../features/offline-toolkit/storage'
import { translatePhoto } from '../features/visual-translator/api'
import { SCAN_MODES } from '../features/visual-translator/config'
import { prepareImage, takeNativePhoto } from '../features/visual-translator/image'
import ScanHistory from '../features/visual-translator/ScanHistory'
import ScanResults from '../features/visual-translator/ScanResults'
import { listScans, saveScan } from '../features/visual-translator/storage'
import Viewfinder from '../features/visual-translator/Viewfinder'
import WebScanCamera from '../features/visual-translator/WebScanCamera'
import './VisualTranslator.css'

const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'
const modes = [['menu', Utensils], ['sign', Signpost]]

function subscribeToNetwork(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

const readNetwork = () => navigator.onLine

export default function VisualTranslator() {
  const online = useSyncExternalStore(subscribeToNetwork, readNetwork)
  const [mode, setMode] = useState('menu')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [scan, setScan] = useState(null)
  const [saveError, setSaveError] = useState('')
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
    if (work.current || !navigator.onLine) return
    const task = new AbortController()
    work.current = task
    setBusy('preparing')
    setError('')
    try {
      const next = await read()
      if (!task.signal.aborted && next) setPhoto(next)
    } catch (failure) {
      if (!task.signal.aborted) setError(failure.message || 'Chưa mở được ảnh. Hãy thử lại.')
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

  async function analyze() {
    if (!photo || work.current || !navigator.onLine) return
    const task = new AbortController()
    work.current = task
    const timer = window.setTimeout(() => task.abort(), 75_000)
    setError('')
    setSaveError('')
    setBusy('translating')
    try {
      const translated = await translatePhoto(mode, photo, task.signal)
      window.clearTimeout(timer)
      if (task.signal.aborted) return

      const { rates, date } = await readRateSnapshot()
      const next = {
        ...translated,
        thumbnail: photo.thumbnail,
        savedAt: Date.now(),
        usdRate: rates.USD,
        rateDate: date,
      }
      try {
        next.id = await saveScan(next)
      } catch {
        if (!task.signal.aborted) setSaveError('Bản dịch đã có. Thiết bị chưa lưu được lượt quét để xem ngoại tuyến.')
      }
      if (!task.signal.aborted) {
        setScan(next)
        setPhoto(null)
      }
    } catch (failure) {
      if (work.current === task) {
        if (task.signal.aborted) setError('Dịch ảnh mất quá nhiều thời gian. Hãy thử lại.')
        else if (failure instanceof TypeError) setError('Chưa kết nối được dịch vụ dịch ảnh. Hãy thử lại khi có mạng.')
        else setError(failure.message || 'Chưa dịch được ảnh. Hãy thử lại.')
      }
    } finally {
      window.clearTimeout(timer)
      if (work.current === task) {
        work.current = null
        setBusy('')
      }
    }
  }

  function openSavedScan(saved) {
    setHistoryOpen(false)
    setSaveError('')
    setScan(saved)
  }

  return (
    <div className="vt-page">
      <header className="vt-top">
        <div>
          <Link to="/" aria-label="Về trang chủ MapAI"><ArrowLeft size={19} aria-hidden="true" /> MapAI</Link>
          <span className="vt-language"><Languages size={18} aria-hidden="true" /> Việt – Anh</span>
        </div>
      </header>
      <main className="vt-main">
        <div className="vt-heading">
          <div>
            <h1>Quét dịch thực đơn <span>&amp; biển báo</span></h1>
            <p>Đọc thực đơn và biển báo ở Đà Nẵng bằng tiếng Việt và tiếng Anh.</p>
          </div>
          <button type="button" className="vt-button vt-history-button" onClick={() => setHistoryOpen(true)}>
            <Clock3 size={19} aria-hidden="true" />
            Lịch sử đã quét
            {history?.scans.length > 0 && <span className="vt-count">{history.scans.length}</span>}
          </button>
        </div>

        <div className="vt-layout">
          <section className="vt-panel" aria-label="Ảnh cần dịch">
            {online ? (
              <>
                <div className="vt-mode" role="group" aria-label="Chế độ quét">
                  {modes.map(([kind, Icon]) => (
                    <button key={kind} type="button" aria-pressed={mode === kind} disabled={Boolean(busy)}
                      onClick={() => { setMode(kind); setError('') }}>
                      <Icon size={18} aria-hidden="true" /> {SCAN_MODES[kind]}
                    </button>
                  ))}
                </div>
                <div className="vt-capture">
                  <div className="vt-frame">
                    {photo ? <img src={photo.preview} alt="Ảnh sẽ gửi để dịch" /> : (
                      <>
                        <Viewfinder />
                        <div className="vt-frame-instructions">
                          <ScanText size={38} aria-hidden="true" />
                          <p>{mode === 'menu' ? 'Chụp rõ tên món và giá' : 'Chụp trọn nội dung trên biển'}</p>
                        </div>
                      </>
                    )}
                    {busy && (
                      <div className="vt-processing">
                        {busy === 'translating' && <div className="vt-scan-line" aria-hidden="true" />}
                        <p role="status">{busy === 'translating' ? 'Gemini đang đọc và dịch chữ…' : 'Đang chuẩn bị ảnh…'}</p>
                      </div>
                    )}
                  </div>
                  <div className="vt-capture-controls">
                    <button type="button" className="vt-button vt-pick" disabled={Boolean(busy)} onClick={pickPhoto}>
                      <ImagePlus size={19} aria-hidden="true" /> Chọn ảnh
                    </button>
                    <button type="button" className="vt-button vt-open-camera" disabled={Boolean(busy)} onClick={openCamera}>
                      <Camera size={19} aria-hidden="true" /> {photo ? 'Chụp lại' : 'Chụp ảnh'}
                    </button>
                  </div>
                </div>
                <input ref={fileInput} className="vt-file" type="file" accept={ACCEPTED_IMAGES} onChange={onFile} />
                <input ref={captureInput} className="vt-file" type="file" accept="image/*" capture="environment" onChange={onFile} />
                {photo && (
                  <div className="vt-submit">
                    <button type="button" className="vt-button vt-primary" onClick={() => void analyze()} disabled={Boolean(busy)}>
                      <Languages size={19} aria-hidden="true" /> Dịch ảnh
                    </button>
                    <p>Ảnh được gửi tới Gemini khi bạn bấm Dịch ảnh. Thiết bị lưu bản dịch và ảnh thu nhỏ.</p>
                  </div>
                )}
              </>
            ) : (
              <div className="vt-offline" role="status">
                <CloudOff size={26} aria-hidden="true" />
                <h2>Đang ngoại tuyến</h2>
                <p>Cần Internet để dịch ảnh mới. Bạn vẫn có thể mở lịch sử đã quét.</p>
              </div>
            )}
            {error && <p className="vt-error" role="alert">{error}</p>}
          </section>

          <div ref={results} className="vt-results-wrap" aria-busy={busy === 'translating'}>
            {saveError && <p className="vt-error" role="alert">{saveError}</p>}
            <ScanResults key={scan?.id ?? scan?.savedAt ?? 'empty'} scan={scan} online={online} />
          </div>
        </div>
      </main>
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
