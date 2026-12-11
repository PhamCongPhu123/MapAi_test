import { useI18n } from '../../i18n/useI18n'
import { CalendarDays, Minus, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { INTERESTS, TRIP_PLANNER_PATH } from './config'

export default function TripPreferenceForm({ online, signedIn, generating, preferences, setPreferences, onGenerate, error }) {
  const { t, locale } = useI18n()
  const [editingBudget, setEditingBudget] = useState(false)
  const { days, travelers, budgetVnd, interests, note } = preferences
  const canGenerate = online && signedIn && !generating
  const setField = (name, value) => setPreferences(current => ({ ...current, [name]: value }))
  const formatBudget = new Intl.NumberFormat(locale)

  function toggle(kind) {
    setPreferences(current => ({
      ...current,
      interests: current.interests.includes(kind)
        ? current.interests.filter(item => item !== kind)
        : [...current.interests, kind],
    }))
  }

  function submit(event) {
    event.preventDefault()
    if (!canGenerate || !interests.length || budgetVnd === '') return
    onGenerate({ days, travelers: Number(travelers), budgetVnd: Number(budgetVnd), note: note.trim(), interests })
  }

  return (
    <form className="feature-panel planner-form" onSubmit={submit} aria-labelledby="planner-preferences">
      <div className="planner-section-heading">
        <span className="planner-heading-icon"><CalendarDays size={20} aria-hidden="true" /></span>
        <h2 id="planner-preferences">{t("Nhu cầu chuyến đi")}</h2>
      </div>
      <fieldset>
        <legend>{t("Số ngày")}</legend>
        <div className="planner-day-options">
          {[1, 2, 3, 4].map(count => (
            <button className="planner-choice feature-chip" type="button" key={count} aria-pressed={days === count}
              onClick={() => setField('days', count)}>{t(count === 1 ? "1 ngày" : "{count} ngày", { count })}</button>
          ))}
        </div>
      </fieldset>
      <div className="planner-input-pair">
        <div className="planner-field">
          <label htmlFor="planner-travelers">{t("Số người")}</label>
          <div className="planner-stepper">
            <button type="button" aria-label={t("Giảm số người")} disabled={Number(travelers) <= 1}
              onClick={() => setField('travelers', Math.min(20, Number(travelers) - 1))}><Minus size={15} aria-hidden="true" /></button>
            <input id="planner-travelers" name="travelers" type="number" min={1} max={20} step={1} inputMode="numeric"
              value={travelers} onChange={event => setField('travelers', event.target.value)} required />
            <button type="button" aria-label={t("Tăng số người")} disabled={Number(travelers) >= 20}
              onClick={() => setField('travelers', Math.max(1, Number(travelers) + 1))}><Plus size={15} aria-hidden="true" /></button>
          </div>
        </div>
        <div className="planner-field">
          <label htmlFor="planner-budget">{t("Ngân sách cả nhóm (VND)")}</label>
          <div className="planner-budget-field">
            <input id="planner-budget" name="budget" type="text" inputMode="numeric" required
              value={editingBudget || budgetVnd === '' ? budgetVnd : formatBudget.format(Number(budgetVnd))}
              onFocus={() => setEditingBudget(true)} onBlur={() => setEditingBudget(false)}
              onChange={event => {
                const digits = event.target.value.replace(/[^0-9]/g, '')
                if (Number(digits) <= 1_000_000_000) setField('budgetVnd', digits)
              }} />
            <span aria-hidden="true">₫</span>
          </div>
        </div>
      </div>
      <fieldset>
        <legend>{t("Sở thích")}</legend>
        <div className="planner-interests">
          {INTERESTS.map(([id, title]) => (
            <button className="planner-choice feature-chip" type="button" key={id} aria-pressed={interests.includes(id)}
              onClick={() => toggle(id)}>{t(title)}</button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="planner-note">{t("Ghi chú")} <span>{t("(không bắt buộc)")}</span>
        <textarea id="planner-note" name="note" rows={2} maxLength={240} value={note}
          onChange={event => setField('note', event.target.value)}
          placeholder={t("Ví dụ: Xuất phát gần Cầu Rồng, ưu tiên món chay")} />
      </label>
      {error && <p className="planner-error" role="alert">{t(error)}</p>}
      {!online && <p className="planner-muted">{t("Cần Internet để tạo lịch trình mới.")}</p>}
      {online && !signedIn && (
        <Link className="planner-link" to="/login" state={{ from: { pathname: TRIP_PLANNER_PATH } }}>{t("Đăng nhập để tạo và đồng bộ lịch trình")} </Link>
      )}
      {generating && <p className="planner-muted" role="status">{t("Đang hợp nhất địa điểm và tính tuyến đi bộ…")}</p>}
      <button type="submit" className="planner-button feature-primary" disabled={!canGenerate || !interests.length}>
        <Sparkles size={18} aria-hidden="true" />
        {generating ? t("Đang tạo lịch trình…") : t("Tạo lịch trình AI")}
      </button>
    </form>
  )
}
