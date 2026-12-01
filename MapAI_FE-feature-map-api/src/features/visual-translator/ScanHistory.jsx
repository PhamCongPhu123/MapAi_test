import { useI18n } from '../../i18n/useI18n'
import { Clock3, Image, X } from 'lucide-react'
import { SCAN_HISTORY_LIMIT, SCAN_MODES } from './config'
import ScanDialog from './ScanDialog'


export default function ScanHistory({ history, onSelect, onClose }) {
  const { t, language, locale } = useI18n()
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" })
  return (
    <ScanDialog titleId="vt-history-title" className="vt-dialog vt-history" onClose={onClose}>
      <header className="vt-history-header">
        <div>
          <h2 id="vt-history-title"><Clock3 size={21} aria-hidden="true" /> {t("Lịch sử đã quét")}</h2>
          <p>{history ? t("{count}/{limit} lượt lưu trên thiết bị", { count: history.scans.length, limit: SCAN_HISTORY_LIMIT }) : t("Đang đọc dữ liệu…")}</p>
        </div>
        <button type="button" className="vt-icon-button" onClick={onClose} aria-label={t("Đóng lịch sử")}>
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      {history?.unavailable && <p className="vt-error" role="alert">{t("Không mở được lịch sử trên thiết bị.")}</p>}
      {history && !history.unavailable && !history.scans.length && (
        <div className="vt-history-empty">
          <Image size={27} aria-hidden="true" />
          <p>{t("Chưa có kết quả đã lưu.")}</p>
        </div>
      )}
      {history?.scans.length > 0 && (
        <ol className="vt-history-list">
          {history.scans.map(scan => (
            <li key={scan.id}>
              <button type="button" onClick={() => onSelect(scan)}>
                <img src={scan.thumbnail} alt="" loading="lazy" />
                <span>
                  <strong>{scan.entries[0][language === "en" ? "english" : "vietnamese"]}</strong>
                  <span>{t(SCAN_MODES[scan.mode])} · {dateTime.format(scan.savedAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </ScanDialog>
  )
}
