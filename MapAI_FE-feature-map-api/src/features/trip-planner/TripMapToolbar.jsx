import { ArrowLeft, CalendarDays, ChevronDown, ChevronRight, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n/useI18n'
import { formatTime, tripStopTime, TRIP_PLANNER_PATH } from './config'
import { tripSearch } from './mapTrip'

export default function TripMapToolbar({ tripMap, onSelect }) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const { trip, trips, dayIndex, stops, active, loading } = tripMap
  if (!trip) return <div className="trip-map-strip" role={loading ? 'status' : undefined}>
    <span>{t(loading ? 'Đang mở lịch trình…' : 'Lịch trình này chưa có trên thiết bị.')}</span>
    {!loading && <Link to={TRIP_PLANNER_PATH} className="community-secondary">{t('Mở Lịch trình')}</Link>}
  </div>

  function select(id, day, stop) {
    setExpanded(false)
    onSelect(id, day, stop)
  }

  const next = active ? stops.find(stop => stop.index > active.index) : null
  return <section className="trip-map-toolbar" aria-label={t('Lịch trình trên bản đồ')}>
    <div className="trip-map-strip">
      <Link className="trip-map-icon" aria-label={t('Quay lại lịch trình')}
        to={TRIP_PLANNER_PATH + tripSearch(trip.id, dayIndex)}><ArrowLeft size={16} /></Link>
      <button type="button" className="trip-map-summary" aria-expanded={expanded} aria-controls="trip-map-stops"
        onClick={() => setExpanded(open => !open)}>
        <CalendarDays size={17} className="shrink-0 text-blue-300" aria-hidden="true" />
        <span className="min-w-0">
          <strong>{trip.plan.title}</strong>
          <small>{t('Ngày {number}', { number: dayIndex + 1 })} · {active
            ? t('Chặng {number}', { number: active.index + 1 })
            : t('{stops} điểm ghé', { stops: stops.length })}</small>
        </span>
        <ChevronDown size={16} className="ml-auto shrink-0" aria-hidden="true" />
      </button>
      {next ? <button type="button" className="trip-map-icon" title={t('Chặng tiếp theo')} aria-label={t('Chặng tiếp theo')}
        onClick={() => select(trip.id, dayIndex, next.index)}><ChevronRight size={20} /></button>
        : active && dayIndex + 1 < trip.plan.days.length && <button type="button" className="trip-map-icon"
          title={t('Ngày tiếp theo')} aria-label={t('Ngày tiếp theo')}
          onClick={() => select(trip.id, dayIndex + 1)}><ChevronRight size={20} /></button>}
    </div>
    {expanded && <div id="trip-map-stops" className="trip-map-stops">
      {trips.length > 1 && <label className="grid gap-1">
        <span>{t('Lịch trình đã lưu')}</span>
        <select value={trip.id} onChange={event => select(event.target.value, 0)}>
          {trips.map(row => <option key={row.id} value={row.id}>{row.plan.title}</option>)}
        </select>
      </label>}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Chọn ngày trong lịch trình')}>
        {trip.plan.days.map((_, index) => <button key={index} type="button" className="community-secondary"
          aria-pressed={dayIndex === index} onClick={() => select(trip.id, index)}>{t('Ngày {number}', { number: index + 1 })}</button>)}
        {active && <button type="button" className="community-secondary" onClick={() => select(trip.id, dayIndex)}>{t('Xem cả ngày')}</button>}
      </div>
      <ol>
        {stops.map(stop => {
          const { index, place } = stop
          const time = tripStopTime(stop)
          return <li key={index}>
          <button type="button" aria-current={active?.index === index ? 'step' : undefined}
            onClick={() => select(trip.id, dayIndex, index)}>
            <span className="trip-map-stop-number">{index + 1}</span>
            <span className="min-w-0"><strong>{place.name}</strong>{time && <small>{formatTime(time.start)} · {t(time.name)}</small>}</span>
            <MapPin size={16} className="ml-auto shrink-0" aria-hidden="true" />
          </button>
        </li>
        })}
      </ol>
      <Link to="/map" className="community-secondary">{t('Đóng lịch trình trên bản đồ')}</Link>
    </div>}
  </section>
}
