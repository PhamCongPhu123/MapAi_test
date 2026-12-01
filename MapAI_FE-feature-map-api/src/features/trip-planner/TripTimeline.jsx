import { useI18n } from '../../i18n/useI18n'
import { Camera, Footprints, Landmark, Leaf, Map, MapPin, Trees, Utensils } from 'lucide-react'
import { useState } from 'react'
import { formatDistance, formatDong, formatTime, SLOTS, walkingMinutes } from './config'

const icons = { food: Utensils, nature: Trees, photos: Camera, culture: Landmark, relax: Leaf }

export default function TripTimeline({ plan, graphReady, onRoute }) {
  const { t } = useI18n()
  const [day, setDay] = useState(0)
  const stops = plan.days[day].stops
  const dayMeters = stops.reduce((sum, stop) => sum + (stop.walkMeters ?? 0), 0)

  return (
    <>
      <div className="planner-timeline-controls">
        <div className="planner-day-switch" role="group" aria-label={t("Chọn ngày trong lịch trình")}>
          {plan.days.map((_, index) => (
            <button type="button" className="planner-choice" key={index}
              aria-pressed={day === index} onClick={() => setDay(index)}>{t("Ngày {number}", { number: index + 1 })}</button>
          ))}
        </div>
        <button className="planner-button planner-secondary" type="button" disabled={!graphReady}
          onClick={() => onRoute(stops.map(stop => stop.place))}>
          <Map size={16} aria-hidden="true" /> {t("Lộ trình ngày")} </button>
      </div>
      <p className="planner-day-total">
        <Footprints size={17} aria-hidden="true" />
        {t("{distance} đi bộ giữa các điểm · khoảng {minutes} phút", { distance: formatDistance(dayMeters), minutes: walkingMinutes(dayMeters) })}
      </p>
      <ol className="planner-timeline">
        {stops.map((stop, index) => {
          const slot = SLOTS[stop.slot]
          const Icon = icons[stop.place.kind] ?? MapPin
          return (
            <li key={stop.place.id} className="planner-stop">
              <span className="planner-stop-node" aria-hidden="true">{index + 1}</span>
              {stop.walkMeters !== null && (
                <div className="planner-leg">
                  <Footprints size={16} aria-hidden="true" />
                  <span>{t("{distance} · khoảng {minutes} phút đi bộ", { distance: formatDistance(stop.walkMeters), minutes: walkingMinutes(stop.walkMeters) })}</span>
                </div>
              )}
              <article className="planner-stop-card">
                <div className="planner-stop-meta">
                  <span className={'planner-slot planner-slot-' + slot.color}>
                    {t(slot.name)} · {formatTime(slot.start)}–{formatTime(slot.start + stop.minutes)}
                  </span>
                  <span className="planner-source">{stop.place.source}</span>
                </div>
                <div className="planner-stop-heading">
                  <span className="planner-stop-icon"><Icon size={22} aria-hidden="true" /></span>
                  <div>
                    <h3>{stop.place.name}</h3>
                    {stop.place.address && <p className="planner-muted">{stop.place.address}</p>}
                  </div>
                </div>
                <p className="planner-reason">{stop.reason}</p>
                <div className="planner-stop-actions">
                  <span>{t("{minutes} phút · {cost}/người", { minutes: stop.minutes, cost: formatDong(stop.costVnd) })}</span>
                  <button className="planner-button planner-secondary" type="button" disabled={!graphReady}
                    onClick={() => onRoute(index === 0 ? [stop.place] : [stops[index - 1].place, stop.place])}>
                    <Footprints size={16} aria-hidden="true" />
                    {index === 0 ? t("Từ vị trí của tôi") : t("Chỉ đường chặng này")}
                  </button>
                </div>
              </article>
            </li>
          )
        })}
      </ol>
    </>
  )
}
