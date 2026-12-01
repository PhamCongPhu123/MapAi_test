import FeatureHeader from '../components/FeatureHeader'
import { useI18n } from '../i18n/useI18n'
import { CalendarCheck, Cloud, CloudOff, Download, MapPinned, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from '../hooks/useAuth'
import { deviceTripOwner, generateTrip } from '../features/trip-planner/api'
import { formatDong, GRAPH_ID } from '../features/trip-planner/config'
import { routeTripLeg } from '../features/trip-planner/routing'
import { changeTrip, saveGeneratedTrip, tripDb } from '../features/trip-planner/storage'
import { ensureTripGraph } from '../features/trip-planner/sync'
import TripPreferenceForm from '../features/trip-planner/TripPreferenceForm'
import TripRouteDialog from '../features/trip-planner/TripRouteDialog'
import TripTimeline from '../features/trip-planner/TripTimeline'
import './TripPlanner.css'

function subscribeToNetwork(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}
const readNetwork = () => navigator.onLine

function subscribeToSession(callback) {
  window.addEventListener('storage', callback)
  return () => window.removeEventListener('storage', callback)
}

function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Thiết bị chưa hỗ trợ định vị trong ứng dụng.'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ name: 'Vị trí của tôi', lat: coords.latitude, lng: coords.longitude }),
      () => reject(new Error('Chưa xác định được vị trí. Hãy kiểm tra quyền định vị.')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    )
  })
}

function SavedTrips({ trips, activeId, ownerId, onSelect }) {
  const { t } = useI18n()
  return (
    <section className="planner-panel planner-saved" aria-labelledby="planner-saved-title">
      <div className="planner-section-heading">
        <span className="planner-heading-icon"><CalendarCheck size={20} aria-hidden="true" /></span>
        <h2 id="planner-saved-title">{t("Lịch trình đã lưu")}</h2>
      </div>
      {trips.length ? (
        <ul>
          {trips.map(({ id, plan, dirty }) => (
            <li key={id}>
              <button type="button" aria-pressed={id === activeId} onClick={() => onSelect(id)}>
                <strong>{plan.title}</strong>
                <span>{t("{days} ngày · {stops} điểm", { days: plan.days.length, stops: plan.days.flatMap(day => day.stops).length })} · {dirty ? t("Chờ đồng bộ") : t("Đã lưu")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="planner-muted">{ownerId ? t("Chưa có lịch trình trên thiết bị.") : t("Đăng nhập để mở lịch trình của bạn.")}</p>}
    </section>
  )
}

function TripTitle({ trip, onDelete, onRename, graphReady }) {
  const { t } = useI18n()
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function edit(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      setRenaming(false)
    } catch {
      setError("Chưa lưu được thay đổi trên thiết bị.")
    } finally {
      setBusy(false)
    }
  }

  const cost = trip.plan.days.reduce((total, day) =>
    total + day.stops.reduce((subtotal, stop) => subtotal + stop.costVnd, 0), 0) * trip.plan.travelers

  return (
    <>
      <div className="planner-trip-heading">
        <div>
          <h2>{trip.plan.title}</h2>
          <p className="planner-muted">{t("{days} ngày · {people} người", { days: trip.plan.days.length, people: trip.plan.travelers })}</p>
        </div>
        <div className="planner-trip-actions">
          <button className="planner-button planner-icon-button" type="button" aria-label={t("Đổi tên lịch trình")}
            onClick={() => { setName(trip.plan.title); setRenaming(true) }} disabled={busy}>
            <Pencil size={17} aria-hidden="true" />
          </button>
          <button className="planner-button planner-icon-button" type="button" aria-label={t("Xóa lịch trình")}
            disabled={busy} onClick={() => {
              if (window.confirm(t("Xóa lịch trình này khỏi tài khoản và thiết bị đã đồng bộ?"))) void edit(onDelete)
            }}><Trash2 size={17} aria-hidden="true" /></button>
        </div>
      </div>
      {renaming && (
        <form className="planner-rename" onSubmit={(event) => {
          event.preventDefault()
          if (name.trim()) void edit(() => onRename(name.trim()))
        }}>
          <label htmlFor="planner-trip-name">{t("Tên lịch trình")}</label>
          <input id="planner-trip-name" value={name} onChange={(event) => setName(event.target.value)}
            required maxLength={120} />
          <button type="submit" className="planner-button planner-primary" disabled={busy}>{t("Lưu tên")}</button>
          <button type="button" className="planner-button planner-secondary" disabled={busy}
            onClick={() => setRenaming(false)}>{t("Hủy")}</button>
        </form>
      )}
      {error && <p className="planner-error" role="alert">{t(error)}</p>}
      <div className="planner-trip-summary">
        <span className="planner-ready">{graphReady ? t("Đã lưu lịch trình và mạng đường") : t("Đã lưu lịch trình")}</span>
        <span>{t("Ước tính cả nhóm")} <strong>{formatDong(cost)}</strong> / {formatDong(trip.plan.budgetVnd)}</span>
      </div>
    </>
  )
}

export default function TripPlanner() {
  const { t } = useI18n()
  const { user } = useAuth()
  const ownerId = useSyncExternalStore(subscribeToSession, deviceTripOwner)
  const signedIn = Boolean(ownerId && ownerId === user?.id)
  const online = useSyncExternalStore(subscribeToNetwork, readNetwork)
  const local = useLiveQuery(async () => {
    if (!ownerId) return { ownerId, trips: [] }
    try {
      const [trips, sync, graph] = await Promise.all([
        tripDb.trips.where('ownerId').equals(ownerId).filter(trip => !trip.deleted).toArray(),
        tripDb.syncStatus.get(ownerId),
        tripDb.graphs.get(GRAPH_ID),
      ])
      return { ownerId, trips: trips.sort((a, b) => b.changedAt - a.changedAt), sync, graph }
    } catch {
      return { ownerId, trips: [], error: t("Chưa đọc được bộ nhớ ngoại tuyến trên thiết bị.") }
    }
  }, [ownerId])
  const saved = local?.ownerId === ownerId ? local : null
  const trips = saved?.trips ?? []
  const graph = saved?.graph
  const [selected, setSelected] = useState(null)
  const active = trips.find(trip => trip.id === selected) ?? trips[0]
  const itinerary = useRef(null)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState('')
  const controller = useRef(null)
  const [route, setRoute] = useState(null)
  const [routeError, setRouteError] = useState('')
  const [routing, setRouting] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (selected && active?.id === selected && !window.matchMedia('(min-width: 62rem)').matches) {
      itinerary.current?.scrollIntoView({ block: 'start' })
    }
  }, [selected, active?.id])

  async function createPlan(preferences) {
    if (!signedIn || generating || !navigator.onLine) return
    const request = new AbortController()
    controller.current = request
    const timeout = window.setTimeout(() => request.abort(), 180000)
    setGenerating(true)
    setGenerateError('')
    setRouteError('')
    try {
      const result = await generateTrip(preferences, request.signal)
      if (deviceTripOwner() !== ownerId) throw new Error("Tài khoản đã đổi. Hãy tạo lại lịch trình.")
      const savedId = await saveGeneratedTrip(ownerId, result)
      setSelected(savedId)
    } catch (error) {
      setGenerateError(request.signal.aborted
        ? "Hết thời gian tạo lịch trình. Hãy thử lại."
        : error.message || "Chưa tạo được lịch trình.")
    } finally {
      window.clearTimeout(timeout)
      setGenerating(false)
    }
  }

  async function downloadMap() {
    setDownloading(true)
    setRouteError('')
    try {
      await ensureTripGraph()
    } catch {
      setRouteError("Chưa tải được mạng đường Đà Nẵng. Hãy thử lại khi có mạng.")
    } finally {
      setDownloading(false)
    }
  }

  async function openRoute(stops) {
    if (!graph || routing) return
    setRouteError('')
    setRouting(true)
    try {
      const points = stops.length === 1 ? [await currentPosition(), ...stops] : stops
      const legs = points.slice(1).map((place, index) => routeTripLeg(graph, points[index], place))
      setRoute({ ownerId, places: points, legs })
    } catch (error) {
      setRouteError(error.message)
    } finally {
      setRouting(false)
    }
  }

  function selectTrip(id) {
    setSelected(id)
    setRouteError('')
    setRoute(null)
  }

  return (
    <div className="planner-page mapai-feature">
      <FeatureHeader status={online ? t("Có kết nối") : t("Đang ngoại tuyến")} icon={online ? Cloud : CloudOff} />
      <main className="planner-main">
        <div className="planner-hero">
          <MapPinned size={31} aria-hidden="true" />
          <div>
            <h1>{t("Lập lịch trình du lịch")} <span>{t("thông minh")}</span></h1>
            <p>{t("Khám phá Đà Nẵng theo từng ngày và tải đường đi bộ để dùng khi mất mạng.")}</p>
          </div>
        </div>
        <div className="planner-layout">
          <aside className="planner-sidebar">
            <TripPreferenceForm online={online} signedIn={signedIn} generating={generating}
              onGenerate={createPlan} error={generateError} />
            <SavedTrips trips={trips} activeId={active?.id} ownerId={ownerId} onSelect={selectTrip} />
          </aside>
          <section ref={itinerary} className="planner-panel planner-itinerary" aria-label={t("Lịch trình du lịch")}>
            {saved?.error && <p className="planner-error" role="alert">{t(saved.error)}</p>}
            {active ? (
              <>
                <TripTitle key={active.id} trip={active} graphReady={Boolean(graph)}
                  onRename={(name) => changeTrip(ownerId, active.id, name)}
                  onDelete={() => changeTrip(ownerId, active.id, null)} />
                {saved.sync?.error ? (
                  <p className="planner-muted">{t(saved.sync.error)} {t("Lịch trình vẫn có trên thiết bị.")}</p>
                ) : saved.sync?.conflict ? (
                  <p className="planner-muted">{t("Có thay đổi từ thiết bị khác. Các bản chỉnh sửa được lưu riêng khi cần.")}</p>
                ) : null}
                {!graph && (
                  <div className="planner-map-download">
                    <p className="planner-muted">{t("Tải mạng đường Đà Nẵng để chỉ đường ngoại tuyến.")}</p>
                    <button type="button" className="planner-button planner-secondary" onClick={downloadMap}
                      disabled={!online || !signedIn || downloading}>
                      <Download size={17} aria-hidden="true" /> {downloading ? t("Đang tải…") : t("Tải mạng đường")}
                    </button>
                  </div>
                )}
                {routing && <p className="planner-muted" role="status">{t("Đang tính đường đi bộ…")}</p>}
                {routeError && <p className="planner-error" role="alert">{t(routeError)}</p>}
                <TripTimeline key={active.id} plan={active.plan} graphReady={Boolean(graph) && !routing}
                  onRoute={openRoute} />
              </>
            ) : (
              <div className="planner-empty">
                <span className="planner-heading-icon"><MapPinned size={26} aria-hidden="true" /></span>
                <h2>{t("Lịch trình Đà Nẵng")}</h2>
                <p className="planner-muted">{generating
                  ? t("Đang chọn các điểm ghé phù hợp với nhu cầu của bạn.")
                  : t("Tạo lịch trình hoặc mở một chuyến đi đã lưu.")}</p>
              </div>
            )}
          </section>
        </div>
        {route?.ownerId === ownerId && graph && (
          <TripRouteDialog graph={graph} route={route} onClose={() => setRoute(null)} />
        )}
      </main>
    </div>
  )
}
