import { useI18n } from '../../i18n/useI18n'
import { Check, CloudDownload, Crosshair, MapPin, Stamp } from 'lucide-react'
import { MAX_FIX_ACCURACY, TRAVEL_PASSPORT_PATH } from './config'
import { distanceMessage } from './rules'
import { Link } from 'react-router-dom'

export function CheckInButton({ busy, disabled, onClick }) {
  const { t } = useI18n()
  return (
    <button type="button" className="passport-button feature-primary" onClick={onClick} disabled={disabled || Boolean(busy)}>
      <Stamp size={18} aria-hidden="true" />
      {busy === 'stamp' ? t("Đang kiểm tra GPS…") : t("Đóng dấu Check-in")}
    </button>
  )
}

export function GpsButton({ busy, fix, onClick }) {
  const { t } = useI18n()
  return (
    <button type="button" className="passport-button feature-secondary" onClick={onClick} disabled={Boolean(busy)}>
      <Crosshair size={18} aria-hidden="true" />
      {busy === 'gps' ? t("Đang định vị…") : fix ? t("Định vị lại") : t("Dùng vị trí của tôi")}
    </button>
  )
}

export default function PassportCheckIn({
  online, ownerId, authLoading, catalog, catalogBusy, catalogError, onDownload,
  fix, busy, error, closest, nearby, recentStamp, stamped, onLocate, onCheckIn,
}) {
  const { t } = useI18n()
  const places = catalog?.destinations ?? []
  return (
    <section className="passport-checkin" aria-labelledby="passport-checkin-heading">
      <div className="passport-checkin-icon"><MapPin size={24} aria-hidden="true" /></div>
      <div className="passport-checkin-content">
        <h2 id="passport-checkin-heading">{t("Đóng dấu tại điểm đến")}</h2>
        {!catalog ? (
          <p>{online ? t("Tải danh mục điểm đến MapAI để check-in khi mất mạng.") :
            t("Cần tải danh mục điểm đến khi có Internet để check-in ngoại tuyến.")}</p>
        ) : !places.length ? (
          <p>{t("Danh mục MapAI hiện chưa có điểm check-in.")}</p>
        ) : stamped.has(recentStamp) ? (
          <p className="passport-success" role="status">
            <Check size={17} aria-hidden="true" /> {t("Đã lưu con dấu {name} vào hộ chiếu.", { name: stamped.get(recentStamp).name })}
          </p>
        ) : (
          <p>{nearby ? t("Bạn đang ở gần {name}.", { name: nearby.name }) : closest
            ? closest.name + ' · ' + distanceMessage(fix, closest, t)
            : t("Đứng trong bán kính 150 m từ điểm đến để đóng dấu.")}</p>
        )}
        {catalog?.destinations.length > 0 && !ownerId && (
          <p className="passport-muted">{authLoading && online ? t("Đang kiểm tra tài khoản…") :
            t("Đăng nhập một lần khi có mạng để lưu con dấu vào hộ chiếu.")}</p>
        )}
        {fix && !places.length && <p className="passport-success" role="status">{t("Đã xác định vị trí của bạn.")}</p>}
        {fix && fix.accuracy > MAX_FIX_ACCURACY && (
          <p className="passport-muted">{t("Đã lấy vị trí gần đúng. Bật vị trí chính xác để đóng dấu.")}</p>
        )}
        {error && <p className="passport-error" role="alert">{t(error)}</p>}
        {catalogError && <p className="passport-error" role="alert">{t(catalogError)}</p>}
      </div>
      <div className="passport-checkin-actions">
        {places.length ? (
          ownerId ? <CheckInButton busy={busy} disabled={!nearby} onClick={onCheckIn} /> :
            <Link to="/login" state={{ from: { pathname: TRAVEL_PASSPORT_PATH } }}
              className="passport-button feature-primary" aria-disabled={!online}
              onClick={(event) => { if (!online) event.preventDefault() }}>{t("Đăng nhập")}</Link>
        ) : online && (
          <button type="button" className="passport-button feature-primary" disabled={catalogBusy} onClick={onDownload}>
            <CloudDownload size={18} aria-hidden="true" /> {catalogBusy ? t("Đang tải danh mục…") : t("Tải danh mục")}
          </button>
        )}
        <GpsButton busy={busy} fix={fix} onClick={onLocate} />
      </div>
    </section>
  )
}
