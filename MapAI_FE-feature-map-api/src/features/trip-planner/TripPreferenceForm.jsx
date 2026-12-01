import { useI18n } from '../../i18n/useI18n'
import { CalendarDays, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { INTERESTS, TRIP_PLANNER_PATH } from './config'

export default function TripPreferenceForm({ online, signedIn, generating, onGenerate, error }) {
  const { t } = useI18n()
  const [days, setDays] = useState(2)
  const [interests, setInterests] = useState(['food', 'culture'])

  function toggle(kind) {
    setInterests(current => current.includes(kind) ? current.filter(item => item !== kind) : [...current, kind])
  }

  function submit(event) {
    event.preventDefault()
    if (!online || !signedIn || generating || !interests.length) return
    const values = new FormData(event.currentTarget)
    onGenerate({
      days,
      travelers: Number(values.get('travelers')),
      budgetVnd: Number(values.get('budget')),
      note: values.get('note').trim(),
      interests,
    })
  }

  return (
    <form className="planner-panel planner-form" onSubmit={submit} aria-labelledby="planner-preferences">
      <div className="planner-section-heading">
        <span className="planner-heading-icon"><CalendarDays size={20} aria-hidden="true" /></span>
        <h2 id="planner-preferences">{t("Nhu cầu chuyến đi")}</h2>
      </div>
      <fieldset>
        <legend>{t("Số ngày")}</legend>
        <div className="planner-day-options">
          {[1, 2, 3, 4].map(count => (
            <button className="planner-choice" type="button" key={count} aria-pressed={days === count}
              onClick={() => setDays(count)}>{t(count === 1 ? "1 ngày" : "{count} ngày", { count })}</button>
          ))}
        </div>
      </fieldset>
      <div className="planner-input-pair">
        <label htmlFor="planner-travelers">{t("Số người")} <input id="planner-travelers" name="travelers" type="number" min={1} max={20} step={1}
            inputMode="numeric" defaultValue={2} required />
        </label>
        <label htmlFor="planner-budget">{t("Ngân sách cả nhóm (VND)")} <input id="planner-budget" name="budget" type="number" min={0} max={1000000000} step={1}
            inputMode="numeric" defaultValue={2000000} required />
        </label>
      </div>
      <fieldset>
        <legend>{t("Sở thích")}</legend>
        <div className="planner-interests">
          {INTERESTS.map(([id, title]) => (
            <button className="planner-choice" type="button" key={id} aria-pressed={interests.includes(id)}
              onClick={() => toggle(id)}>{t(title)}</button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="planner-note">{t("Ghi chú")} <span>{t("(không bắt buộc)")}</span>
        <textarea id="planner-note" name="note" rows={2} maxLength={240}
          placeholder={t("Ví dụ: Xuất phát gần Cầu Rồng, ưu tiên món chay")} />
      </label>
      {error && <p className="planner-error" role="alert">{t(error)}</p>}
      {!online && <p className="planner-muted">{t("Cần Internet để tạo lịch trình mới.")}</p>}
      {online && !signedIn && (
        <Link className="planner-link" to="/login" state={{ from: { pathname: TRIP_PLANNER_PATH } }}>{t("Đăng nhập để tạo và đồng bộ lịch trình")} </Link>
      )}
      {generating && <p className="planner-muted" role="status">{t("Đang hợp nhất địa điểm và tính tuyến đi bộ…")}</p>}
      <button type="submit" className="planner-button planner-primary"
        disabled={!online || !signedIn || !interests.length || generating}>
        <Sparkles size={18} aria-hidden="true" />
        {generating ? t("Đang tạo lịch trình…") : t("Tạo lịch trình AI")}
      </button>
    </form>
  )
}
