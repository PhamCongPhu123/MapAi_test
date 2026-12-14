import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { deviceTripOwner, reviseTrip } from './api'
import { formatDong } from './config'
import { applyTripRevision } from './storage'
import TripTimeline from './TripTimeline'

export default function TripRevisionEditor({ trip, online, signedIn }) {
  const { t } = useI18n()
  const [instruction, setInstruction] = useState('')
  const [preview, setPreview] = useState(null)
  const [day, setDay] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])

  async function generate(event) {
    event.preventDefault()
    if (!online || !signedIn || busy || !instruction.trim()) return
    const controller = new AbortController()
    request.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 90_000)
    setBusy(true)
    setError('')
    setPreview(null)
    try {
      const result = await reviseTrip(trip.plan, instruction.trim(), controller.signal, trip.ownerId)
      if (deviceTripOwner() !== trip.ownerId) throw new Error('Tài khoản đã đổi. Hãy tạo lại lịch trình.')
      if (!result.plan?.days?.length) throw new Error('Bản chỉnh sửa lịch trình bị thiếu.')
      setDay(0)
      setPreview({ original: trip, result })
    } catch (failure) {
      setError(controller.signal.aborted ? 'Hết thời gian chỉnh lịch trình. Hãy thử lại.' : failure.message)
    } finally {
      window.clearTimeout(timeout)
      setBusy(false)
    }
  }

  async function apply() {
    if (!preview || !signedIn || busy || deviceTripOwner() !== trip.ownerId) return
    setBusy(true)
    setError('')
    try {
      await applyTripRevision(trip.ownerId, preview.original, preview.result)
      setPreview(null)
      setInstruction('')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  const plan = preview?.result.plan
  return <section className="planner-rename" aria-label={t('Chỉnh lịch trình bằng AI')}>
    <form className="planner-form" onSubmit={generate}>
      <label htmlFor="planner-edit-instruction">{t('Chỉnh lịch trình bằng AI')}</label>
      <textarea id="planner-edit-instruction" value={instruction} maxLength={500} rows={2}
        onChange={event => { setInstruction(event.target.value); setPreview(null) }} disabled={!online || !signedIn || busy}
        placeholder={t('Giữ Bảo tàng Chăm, dời bữa trưa sang 12:30 và thêm một điểm gần Cầu Rồng.')} />
      <button type="submit" className="planner-button feature-secondary" disabled={!online || !signedIn || busy || !instruction.trim()}>
        {t(busy && !plan ? 'Đang chỉnh lịch trình…' : 'Tạo bản xem trước')}
      </button>
    </form>
    {!online && <p className="planner-muted">{t('Kết nối mạng để yêu cầu AI chỉnh lịch trình.')}</p>}
    {error && <p className="planner-error" role="alert">{t(error)}</p>}
    {plan && <div className="feature-panel" aria-label={t('Bản xem trước lịch trình')}>
      <h3>{t('Bản xem trước lịch trình')}</h3>
      <p className="planner-muted">{t('Ước tính cả nhóm')} {formatDong(plan.travelers *
        plan.days.flatMap(item => item.stops).reduce((sum, stop) => sum + stop.costVnd, 0))} / {formatDong(plan.budgetVnd)}</p>
      <TripTimeline plan={plan} day={day} onDayChange={setDay} />
      <div className="planner-trip-actions">
        <button type="button" className="planner-button feature-primary" onClick={apply} disabled={busy || !signedIn}>
          {t('Áp dụng lịch trình')}
        </button>
        <button type="button" className="planner-button feature-secondary" onClick={() => setPreview(null)} disabled={busy}>
          {t('Bỏ bản xem trước')}
        </button>
      </div>
    </div>}
  </section>
}
