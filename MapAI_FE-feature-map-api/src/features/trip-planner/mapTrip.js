import { toLngLat } from '../../utils/mapCoordinates.js'
import { routeTripLeg } from './routing.js'

export function tripDayIndex(value, numberOfDays) {
  const index = Number(value) - 1
  return Number.isInteger(index) && index >= 0 && index < numberOfDays ? index : 0
}

export function tripSearch(tripId, dayIndex, stopIndex) {
  const params = new URLSearchParams({ tripId, day: String(dayIndex + 1) })
  if (stopIndex != null) params.set('stop', String(stopIndex + 1))
  return '?' + params
}

export function tripMapStops(day) {
  return (day?.stops ?? []).flatMap((stop, index) => {
    const coordinates = toLngLat(stop.place)
    if (!coordinates || !stop.place.name) return []
    const [lng, lat] = coordinates
    return [{ ...stop, place: { ...stop.place, lng, lat }, index, coordinates }]
  })
}

export function tripMapRoute(graph, origin, destination) {
  const leg = routeTripLeg(graph, origin, destination)
  const coordinates = leg.coordinates.length === 1 ? [...leg.coordinates, leg.coordinates[0]] : leg.coordinates
  return {
    geometry: { type: 'LineString', coordinates },
    distance: leg.meters,
    duration: Math.max(1, Math.ceil(leg.meters / 75)) * 60,
    access: [[[origin.lng, origin.lat], coordinates[0]], [coordinates.at(-1), [destination.lng, destination.lat]]],
    legs: [{ steps: [
      ...leg.steps.map((step, index) => ({
        name: step.road, distance: step.meters, duration: step.meters / 1.25,
        maneuver: { type: index ? 'turn' : 'depart', location: step.location,
          modifier: step.instruction === 'Rẽ trái vào' ? 'left' : step.instruction === 'Rẽ phải vào' ? 'right' : 'straight' },
      })),
      { distance: 0, duration: 0, maneuver: { type: 'arrive', location: coordinates.at(-1) } },
    ] }],
    notice: 'Tuyến đi bộ từ mạng đường đã lưu. Đoạn nét đứt nối điểm đã chọn với mạng đường.',
  }
}

export function tripOverviewLines(stops, graph) {
  if (!graph) return []
  return stops.slice(1).flatMap((stop, index) => {
    const previous = stops[index]
    if (previous.index !== stop.index - 1) return []
    try {
      const { coordinates } = routeTripLeg(graph, previous.place, stop.place)
      return coordinates.length > 1 ? [{
        type: 'Feature', properties: { stop: stop.index }, geometry: { type: 'LineString', coordinates },
      }] : []
    } catch {
      return []
    }
  })
}
