import { Camera, Footprints, Landmark, Leaf, Map, MapPin, Trees, Utensils } from 'lucide-react'
import { useState } from 'react'
import { formatDistance, formatDong, formatTime, SLOTS, walkingMinutes } from './config'

const icons = { food: Utensils, nature: Trees, photos: Camera, culture: Landmark, relax: Leaf }

export default function TripTimeline({ plan, graphReady, onRoute }) {
  const [day, setDay] = useState(0)
  const stops = plan.days[day].stops
  const dayMeters = stops.reduce((sum, stop) => sum + (stop.walkMeters ?? 0), 0)

  return (
    <>
      <div className="planner-timeline-controls">
        <div className="planner-day-switch" role="group" aria-label="Chọn ngày trong lịch trình">
          {plan.days.map((_, index) => (
            <button type="button" className="planner-choice" key={index}
              aria-pressed={day === index} onClick={() => setDay(index)}>Ngày {index + 1}</button>
          ))}
        </div>
        <button className="planner-button planner-secondary" type="button" disabled={!graphReady}
          onClick={() => onRoute(stops.map(stop => stop.place))}>
          <Map size={16} aria-hidden="true" /> Lộ trình ngày
        </button>
      </div>
      <p className="planner-day-total">
        <Footprints size={17} aria-hidden="true" />
        {formatDistance(dayMeters)} đi bộ giữa các điểm · khoảng {walkingMinutes(dayMeters)} phút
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
                  <span>{formatDistance(stop.walkMeters)} · khoảng {walkingMinutes(stop.walkMeters)} phút đi bộ</span>
                </div>
              )}
              <article className="planner-stop-card">
                <div className="planner-stop-meta">
                  <span className={'planner-slot planner-slot-' + slot.color}>
                    {slot.name} · {formatTime(slot.start)}–{formatTime(slot.start + stop.minutes)}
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
                  <span>{stop.minutes} phút · {formatDong(stop.costVnd)}/người</span>
                  <button className="planner-button planner-secondary" type="button" disabled={!graphReady}
                    onClick={() => onRoute(index === 0 ? [stop.place] : [stops[index - 1].place, stop.place])}>
                    <Footprints size={16} aria-hidden="true" />
                    {index === 0 ? 'Từ vị trí của tôi' : 'Chỉ đường chặng này'}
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
