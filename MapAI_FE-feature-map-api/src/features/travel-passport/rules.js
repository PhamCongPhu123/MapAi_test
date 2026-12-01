import { getLocale, translate } from '../../i18n/language.js'
import { distanceMeters } from '../trip-planner/routing.js'
import { CHECK_IN_RADIUS, FIX_MAX_AGE, MAX_FIX_ACCURACY, PASSPORT_THEMES } from './config.js'

export function locationDistance(fix, place) {
  return distanceMeters([fix.lng, fix.lat], [place.lng, place.lat])
}

export function validFix(fix, now = Date.now()) {
  return fix && Number.isFinite(fix.lat) && Math.abs(fix.lat) <= 90 &&
    Number.isFinite(fix.lng) && Math.abs(fix.lng) <= 180 &&
    Number.isFinite(fix.accuracy) && fix.accuracy >= 0 &&
    Number.isFinite(fix.timestamp) && fix.timestamp >= now - FIX_MAX_AGE && fix.timestamp <= now + 5000
}

export function canCheckIn(fix, place, now = Date.now()) {
  return Boolean(validFix(fix, now) && fix.accuracy <= MAX_FIX_ACCURACY &&
    locationDistance(fix, place) <= CHECK_IN_RADIUS)
}

export function earnedBadges(stamps) {
  return Object.entries(PASSPORT_THEMES).flatMap(([id, theme]) => {
    const ordered = stamps.filter(stamp => stamp.theme === id)
      .sort((a, b) => Date.parse(a.checkedInAt) - Date.parse(b.checkedInAt))
    const milestone = ordered[theme.goal - 1]
    if (!milestone) return []
    return [{ id, earnedAt: milestone.checkedInAt,
      pending: ordered.filter(stamp => !stamp.pending).length < theme.goal }]
  })
}


export function formatDistance(meters) {
  return meters >= 1000 ? new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(meters / 1000) + ' km' : Math.round(meters) + ' m'
}

export function distanceMessage(fix, place, t = translate) {
  if (!fix) return t('Định vị để biết bạn cách điểm này bao xa.')
  if (fix.accuracy > MAX_FIX_ACCURACY) {
    return t('GPS chưa đủ chính xác. Hãy ra nơi thoáng và thử định vị lại.')
  }
  const distance = locationDistance(fix, place)
  return distance <= CHECK_IN_RADIUS
    ? t('Bạn đang ở trong phạm vi check-in.')
    : t('Cách bạn {distance} · Hãy đến trong phạm vi 150 m để đóng dấu.', { distance: formatDistance(distance) })
}
