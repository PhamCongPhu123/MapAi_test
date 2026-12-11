import { toLngLat } from '../../utils/mapCoordinates'

export function stayCoordinatesLabel(point) {
  const coordinates = toLngLat(point)
  return coordinates ? `${coordinates[1].toFixed(6)}, ${coordinates[0].toFixed(6)}` : ''
}

export function stayMapPath(point) {
  const coordinates = toLngLat(point)
  if (!coordinates) return null
  const [lng, lat] = coordinates
  return '/map?' + new URLSearchParams({ lat, lng })
}
