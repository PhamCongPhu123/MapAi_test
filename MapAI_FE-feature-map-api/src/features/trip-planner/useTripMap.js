import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { GRAPH_ID } from './config'
import { tripDayIndex, tripMapStops, tripOverviewLines } from './mapTrip'
import { tripDb } from './storage'

export function useTripMap(ownerId, params) {
  const tripId = params.get('tripId')
  const enabled = Boolean(tripId)
  const saved = useLiveQuery(async () => {
    if (!ownerId || !enabled) return null
    try {
      const [trips, graph] = await Promise.all([
        tripDb.trips.where('ownerId').equals(ownerId).filter(row => !row.deleted && row.plan?.days?.length > 0).toArray(),
        tripDb.graphs.get(GRAPH_ID),
      ])
      return { ownerId, trips: trips.sort((a, b) => b.changedAt - a.changedAt), graph }
    } catch {
      return { ownerId, trips: [], graph: null }
    }
  }, [ownerId, enabled])
  const data = saved?.ownerId === ownerId ? saved : null
  const trip = data?.trips.find(row => row.id === tripId)
  const dayIndex = tripDayIndex(params.get('day'), trip?.plan.days.length ?? 0)
  const day = trip?.plan.days[dayIndex]
  const stops = useMemo(() => tripMapStops(day), [day])
  const lines = useMemo(() => tripOverviewLines(stops, data?.graph), [stops, data?.graph])
  const active = stops.find(stop => stop.index === Number(params.get('stop')) - 1) ?? null
  const overlay = useMemo(() => trip ? { stops, lines, activeIndex: active?.index ?? null } : null, [trip, stops, lines, active])
  return { tripId, trip, trips: data?.trips ?? [], graph: data?.graph, dayIndex, stops, active, overlay, loading: Boolean(ownerId && tripId && !data) }
}
