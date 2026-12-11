import { useI18n } from '../../i18n/useI18n'
import { Award, Clock3, Landmark, LockKeyhole, MapPin, Stamp, Utensils, Waves } from 'lucide-react'
import { PASSPORT_THEMES } from './config'
import { formatDistance, locationDistance, validFix } from './rules'

const icons = { food: Utensils, sea: Waves, culture: Landmark }

export function PassportThemeIcon({ theme, size = 24 }) {
  const Icon = icons[theme] ?? MapPin
  return <Icon size={size} aria-hidden="true" />
}

function StampStatus({ stamp }) {
  const { t } = useI18n()
  return (
    <span className={'passport-stamp-status' + (stamp.pending ? ' is-pending' : '')}>
      <span className="passport-status-dot" aria-hidden="true" />
      {stamp.unavailable ? t("Lưu trên máy") : stamp.pending ? t("Chờ đồng bộ") : t("Đã đồng bộ")}
    </span>
  )
}

export function PassportBadges({ badges, stamps }) {
  const { t, locale } = useI18n()
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short" })
  return (
    <section className="feature-panel passport-badges" aria-labelledby="passport-badge-heading">
      <div className="passport-section-heading">
        <Award size={23} aria-hidden="true" />
        <h2 id="passport-badge-heading">{t("Bộ sưu tập huy hiệu")}</h2>
      </div>
      <ul className="passport-badge-grid">
        {Object.entries(PASSPORT_THEMES).map(([id, theme]) => {
          const badge = badges.find(item => item.id === id)
          const count = stamps.filter(stamp => stamp.theme === id).length
          return (
            <li className={'passport-badge' + (badge ? ' is-earned' : '')} key={id} data-theme={id}>
              <span className="passport-medallion"><PassportThemeIcon theme={id} /></span>
              <span className="passport-badge-theme">{t(theme.label)}</span>
              <h3>{t(theme.badge)}</h3>
              <span className="passport-badge-progress">
                {badge ? (badge.pending ? t("Chờ đồng bộ") : t("Đã đạt")) : t("{count}/{goal} con dấu", { count, goal: theme.goal })}
              </span>
              {badge && <time dateTime={badge.earnedAt}>{date.format(new Date(badge.earnedAt))}</time>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function PassportDestinations({ places, stamps, filter, setFilter, onSelect, recentStamp, fix }) {
  const { t } = useI18n()
  const shown = filter === 'all' ? places : places.filter(place => place.theme === filter)
  const stamped = new Map(stamps.map(stamp => [stamp.locationId, stamp]))
  const showDistance = validFix(fix)
  return (
    <section className="feature-panel passport-destinations" aria-labelledby="passport-destinations-heading">
      <div className="passport-section-heading">
        <Stamp size={23} aria-hidden="true" />
        <h2 id="passport-destinations-heading">{t("Con dấu điểm đến")}</h2>
      </div>
      <div className="passport-filters" role="group" aria-label={t("Lọc địa điểm theo chủ đề")}>
        <button type="button" className="feature-chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t("Tất cả")}</button>
        {Object.entries(PASSPORT_THEMES).map(([id, theme]) => (
          <button type="button" className="feature-chip" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(theme.label)}</button>
        ))}
      </div>
      {shown.length ? (
        <ul className="passport-stamp-grid">
          {shown.map(place => {
            const stamp = stamped.get(place.id)
            const state = stamp ? (stamp.pending ? 'pending' : 'synced') : 'locked'
            return (
              <li key={place.id}>
                <button type="button" className={'passport-stamp stamp-' + state} data-theme={place.theme}
                  onClick={() => onSelect(place.id)}>
                  <span className={'passport-seal' + (recentStamp === place.id ? ' is-new' : '')}>
                    <PassportThemeIcon theme={place.theme} />
                    {!stamp && <LockKeyhole className="passport-seal-lock" size={11} aria-hidden="true" />}
                  </span>
                  <strong>{place.name}</strong>
                  {stamp ? <StampStatus stamp={stamp} /> : (
                    <span className="passport-locked-label">
                      {showDistance ? t("Cách bạn khoảng {distance}", { distance: formatDistance(locationDistance(fix, place)) }) : t("Chưa khám phá")}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      ) : <p className="passport-muted">{t("Chưa có điểm đến cho bộ lọc này.")}</p>}
    </section>
  )
}

export function PassportHistory({ stamps }) {
  const { t, locale } = useI18n()
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" })
  if (!stamps.length) return null
  return (
    <section className="feature-panel passport-history" aria-labelledby="passport-history-heading">
      <div className="passport-section-heading">
        <Clock3 size={23} aria-hidden="true" />
        <h2 id="passport-history-heading">{t("Nhật ký check-in")}</h2>
      </div>
      <ol>
        {stamps.map(stamp => (
          <li key={stamp.locationId}>
            <span className="passport-history-icon" data-theme={stamp.theme}><PassportThemeIcon theme={stamp.theme} size={19} /></span>
            <div>
              <strong>{stamp.name}</strong>
              <time dateTime={stamp.checkedInAt}>{dateTime.format(new Date(stamp.checkedInAt))}</time>
            </div>
            <StampStatus stamp={stamp} />
          </li>
        ))}
      </ol>
    </section>
  )
}
