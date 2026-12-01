export const TRAVEL_PASSPORT_PATH = '/travel-passport'
export const passportPlacePath = (id) => TRAVEL_PASSPORT_PATH + '?' + new URLSearchParams({ place: id })
export const CHECK_IN_RADIUS = 150
export const MAX_FIX_ACCURACY = 75
export const FIX_MAX_AGE = 60_000

export const PASSPORT_THEMES = {
  food: { label: 'Ẩm thực', badge: 'Thổ địa ẩm thực', goal: 5 },
  sea: { label: 'Biển đảo', badge: 'Tín đồ biển xanh', goal: 3 },
  culture: { label: 'Văn hóa', badge: 'Dấu ấn Đà Thành', goal: 3 },
}
