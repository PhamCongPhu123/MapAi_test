import { getLocale } from '../../i18n/language'

export const TRIP_PLANNER_PATH = '/trip-planner'
export const GRAPH_ID = 'danang-walking'

export const INTERESTS = [
  ['food', 'Ẩm thực địa phương'],
  ['nature', 'Biển và thiên nhiên'],
  ['photos', 'Điểm chụp ảnh'],
  ['culture', 'Văn hóa và lịch sử'],
  ['relax', 'Nghỉ dưỡng'],
]

export const SLOTS = [
  { name: 'Sáng', start: 8 * 60, color: 'morning' },
  { name: 'Trưa', start: 11 * 60 + 45, color: 'noon' },
  { name: 'Chiều', start: 14 * 60, color: 'afternoon' },
  { name: 'Tối', start: 18 * 60, color: 'evening' },
]

export function tripStopTime(stop) {
  const slot = SLOTS[stop.slot]
  return Number.isInteger(stop.startMinute) ? { ...slot, start: stop.startMinute } : slot
}

export const formatDong = (vnd) => new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'VND' }).format(vnd)
export const formatTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const formatDistance = (meters) => meters < 1000
  ? Math.round(meters) + ' m'
  : new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(meters / 1000) + ' km'
export const walkingMinutes = (meters) => Math.ceil(meters / 75)
