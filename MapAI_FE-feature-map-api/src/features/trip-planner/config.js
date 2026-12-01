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

const dong = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const kilometers = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const clockNumber = new Intl.NumberFormat('vi-VN', { minimumIntegerDigits: 2 })
export const formatDong = (vnd) => dong.format(vnd)
export const formatTime = (minutes) =>
  `${clockNumber.format(Math.floor(minutes / 60))}:${clockNumber.format(minutes % 60)}`
export const formatDistance = (meters) => meters < 1000
  ? Math.round(meters) + ' m'
  : kilometers.format(meters / 1000) + ' km'
export const walkingMinutes = (meters) => Math.ceil(meters / 75)
