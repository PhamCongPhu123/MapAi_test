import FeatureHeader from '../components/FeatureHeader'
import { useI18n } from '../i18n/useI18n'
import { BookOpen, Cloud, CloudDownload, CloudOff, Navigation, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useLocalAccountId } from '../hooks/useLocalAccountId'
import { PASSPORT_THEMES } from '../features/travel-passport/config'
import { canCheckIn, distanceMessage, locationDistance, validFix } from '../features/travel-passport/rules'
import { CATALOG_ID, passportDb } from '../features/travel-passport/storage'
import { setupPassportCatalog, syncPassport } from '../features/travel-passport/sync'
import { usePassportCheckIn } from '../features/travel-passport/usePassportCheckIn'
import PassportCheckIn, { CheckInButton, GpsButton } from '../features/travel-passport/PassportCheckIn'
import { PassportBadges, PassportDestinations, PassportHistory, PassportThemeIcon } from '../features/travel-passport/PassportCollections'
import PassportDialog from '../features/travel-passport/PassportDialog'
import '../FeatureTheme.css'
import './TravelPassport.css'

const empty = []

function subscribeToConnection(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

const readConnection = () => navigator.onLine

function PassportCover({ total, visited, pending, unavailable }) {
  const { t } = useI18n()
  const percent = total ? Math.round(visited * 100 / total) : 0
  const title = percent >= 75 && visited > 0 ? t("Thổ địa Đà Thành") : visited >= 3 ? t("Người yêu Đà Nẵng") : t("Khách phương xa")
  const remain = pending - unavailable
  return (
    <section className="passport-cover" aria-labelledby="passport-title">
      <BookOpen className="passport-cover-mark" size={196} strokeWidth={0.8} aria-hidden="true" />
      <div className="passport-cover-inner">
        <h1 id="passport-title">{t("Hộ chiếu khám phá")}<br /><span>{t("Đà Nẵng")}</span></h1>
        <p className="passport-rank"><BookOpen size={17} aria-hidden="true" /> {title}</p>
        <div className="passport-progress">
          <div><strong>{t("{visited}/{total} điểm đến", { visited, total })}</strong><span>{percent}%</span></div>
          <progress value={visited} max={total || 1} aria-label={t("Tiến độ khám phá Đà Nẵng")} />
        </div>
        {pending ? (
          <span className="passport-pending">
            <CloudDownload size={16} aria-hidden="true" />
            {remain > 0 ? t("{count} con dấu chờ đồng bộ", { count: remain }) : t("Con dấu đang lưu trên máy")}
          </span>
        ) : null}
      </div>
    </section>
  )
}

function DestinationDialog({ place, stamp, online, ownerId, checkIn, onClose }) {
  const { t, locale } = useI18n()
  const { fix, busy, error, locate } = checkIn
  const to = '/map?' + new URLSearchParams({ lat: place.lat, lng: place.lng, name: place.name, directions: '1' })
  return (
    <PassportDialog titleId="passport-place-title" onClose={onClose}>
      <header className="passport-dialog-heading">
        <span className="passport-dialog-icon"><PassportThemeIcon theme={place.theme} size={25} /></span>
        <button type="button" className="passport-icon-button" onClick={onClose} aria-label={t("Đóng chi tiết điểm đến")}>
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      <h2 id="passport-place-title">{place.name}</h2>
      {place.address && <p className="passport-muted">{place.address}</p>}
      {stamp ? (
        <p className="passport-success">{t("Đã đóng dấu ngày {date}.", { date: new Date(stamp.checkedInAt).toLocaleDateString(locale, { dateStyle: "short" }) })}</p>
      ) : (
        <>
          <p>{distanceMessage(fix, place, t)}</p>
          {error && <p className="passport-error" role="alert">{t(error)}</p>}
        </>
      )}
      <div className="passport-dialog-actions">
        {!stamp && ownerId && <CheckInButton busy={busy} disabled={!canCheckIn(fix, place)} onClick={() => void locate(place)} />}
        {!stamp && <GpsButton busy={busy} fix={fix} onClick={() => void locate()} />}
        {online ? <Link to={to} className="passport-button passport-secondary"><Navigation size={17} aria-hidden="true" />{t("Chỉ đường tới đây")} </Link> : <p className="passport-muted">{t("Cần kết nối để mở chỉ đường trên bản đồ.")}</p>}
      </div>
    </PassportDialog>
  )
}

function BadgeDialog({ badges, onClose }) {
  const { t, locale } = useI18n()
  const first = badges[0]
  return (
    <PassportDialog titleId="passport-earned-title" onClose={onClose}>
      <div className="passport-earned">
        <span className="passport-dialog-icon"><PassportThemeIcon theme={first.id} size={32} /></span>
        <h2 id="passport-earned-title">{t("Bạn đã mở khóa huy hiệu!")}</h2>
        <ul>
          {badges.map(badge => (
            <li key={badge.id}><strong>{t(PASSPORT_THEMES[badge.id].badge)}</strong>
              <span>{new Date(badge.earnedAt).toLocaleDateString(locale, { dateStyle: "short" })}</span></li>
          ))}
        </ul>
        <button type="button" className="passport-button passport-primary" onClick={onClose}>{t("Tiếp tục khám phá")}</button>
      </div>
    </PassportDialog>
  )
}

function PassportContent({ ownerId, online, authLoading }) {
  const { t } = useI18n()
  const checkIn = usePassportCheckIn(ownerId)
  const [catalogError, setCatalogError] = useState('')
  const [catalogBusy, setCatalogBusy] = useState(false)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useSearchParams()
  const selected = search.get('place')
  const selectPlace = (id) => setSearch(id ? { place: id } : {}, { replace: true })
  const local = useLiveQuery(async () => {
    try {
      const [catalog, stamps, badges, sync] = await Promise.all([
        passportDb.catalog.get(CATALOG_ID),
        ownerId ? passportDb.stamps.where('ownerId').equals(ownerId).toArray() : empty,
        ownerId ? passportDb.badges.where('ownerId').equals(ownerId).toArray() : empty,
        ownerId ? passportDb.sync.get(ownerId) : null,
      ])
      return { catalog, stamps: stamps.sort((a, b) => Date.parse(b.checkedInAt) - Date.parse(a.checkedInAt)), badges, sync }
    } catch {
      return { storageError: t("Chưa mở được dữ liệu hộ chiếu trên thiết bị.") }
    }
  }, [ownerId])

  useEffect(() => {
    if (!online) return
    let active = true
    void setupPassportCatalog().then(() => {
      if (active) setCatalogError('')
    }).catch(() => {
      if (active) setCatalogError("Chưa tải được danh mục. Dữ liệu đã tải vẫn dùng được trên thiết bị.")
    })
    return () => { active = false }
  }, [online])

  async function downloadCatalog() {
    if (catalogBusy) return
    setCatalogBusy(true)
    setCatalogError('')
    try {
      await setupPassportCatalog({ force: true })
    } catch {
      setCatalogError("Chưa tải được danh mục check-in. Hãy thử lại khi có kết nối.")
    } finally {
      setCatalogBusy(false)
    }
  }

  const catalog = local?.catalog
  const places = catalog?.destinations ?? empty
  const stamps = local?.stamps ?? empty
  const badges = local?.badges ?? empty
  const stamped = new Map(stamps.map(stamp => [stamp.locationId, stamp]))
  const progress = places.filter(place => stamped.has(place.id)).length
  const pending = stamps.filter(stamp => stamp.pending).length
  const unavailable = stamps.filter(stamp => stamp.unavailable).length
  const { fix, busy, error, locate, recentStamp, newBadges, clearBadges } = checkIn
  const remaining = validFix(fix)
    ? places.filter(place => !stamped.has(place.id)).sort((a, b) => locationDistance(fix, a) - locationDistance(fix, b))
    : empty
  const nearest = remaining[0]
  const nearby = nearest && canCheckIn(fix, nearest) ? nearest : null
  const destination = selected && places.find(place => place.id === selected)

  return (
    <>
      <PassportCover visited={progress} total={places.length} pending={pending} unavailable={unavailable} />
      {local?.storageError && <p className="passport-error" role="alert">{t(local.storageError)}</p>}
      <PassportCheckIn online={online} ownerId={ownerId} authLoading={authLoading} catalog={catalog}
        catalogBusy={catalogBusy} catalogError={catalogError} onDownload={() => void downloadCatalog()} fix={fix}
        busy={busy} error={error} closest={nearest} nearby={nearby} recentStamp={recentStamp} stamped={stamped}
        onLocate={() => void locate()} onCheckIn={() => { if (nearby) void locate(nearby) }} />
      {local?.sync?.error && (
        <p className="passport-sync-error">{t(local.sync.error)} {t("Các con dấu vẫn lưu trên thiết bị.")} {online && ownerId && <button type="button" onClick={() => void syncPassport(ownerId).catch(() => {})}>{t("Thử đồng bộ")}</button>}
        </p>
      )}
      {unavailable > 0 && <p className="passport-sync-error">{t("Một số điểm đã rời danh mục. Con dấu ở các điểm đó vẫn có trong nhật ký trên máy.")}</p>}
      <div className="passport-collections">
        <PassportBadges badges={badges} stamps={stamps} />
        <PassportDestinations places={places} stamps={stamps} filter={filter} setFilter={setFilter}
          onSelect={selectPlace} recentStamp={recentStamp} />
      </div>
      <PassportHistory stamps={stamps} />
      {newBadges.length > 0 ? <BadgeDialog badges={newBadges} onClose={() => { clearBadges(); selectPlace(null) }} /> :
        destination && <DestinationDialog place={destination} stamp={stamped.get(selected)} online={online}
          ownerId={ownerId} checkIn={checkIn} onClose={() => selectPlace(null)} />}
    </>
  )
}

export default function TravelPassport() {
  const { language, t } = useI18n()
  const online = useSyncExternalStore(subscribeToConnection, readConnection)
  const ownerId = useLocalAccountId()
  const { isLoading } = useAuth()
  const ConnectionIcon = online ? Cloud : CloudOff

  return (
    <div className="passport-page mapai-feature" lang={language}>
      <FeatureHeader status={online ? t("Có kết nối") : t("Đang ngoại tuyến")} icon={ConnectionIcon} />
      <main className="passport-main">
        <PassportContent key={ownerId ?? 'guest'} ownerId={ownerId} online={online} authLoading={isLoading} />
      </main>
    </div>
  )
}
