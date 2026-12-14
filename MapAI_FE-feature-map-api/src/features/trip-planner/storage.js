import Dexie from 'dexie'
import { GRAPH_ID } from './config'

export const tripDb = new Dexie('mapai-trip-planner')
tripDb.version(1).stores({
  trips: '[ownerId+id], ownerId',
  graphs: 'id',
  syncStatus: 'ownerId',
})

export const TRIP_CHANGED_EVENT = 'mapai-trip-changed'

export function newTripId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function changed() {
  window.dispatchEvent(new Event(TRIP_CHANGED_EVENT))
}

export function validTripGraph(graph) {
  const nodes = graph?.nodes
  return graph?.id === GRAPH_ID && Number.isFinite(Date.parse(graph.downloadedAt)) &&
    Array.isArray(nodes) && nodes.length >= 2 && nodes.length <= 120_000 &&
    nodes.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) &&
    Array.isArray(graph.roads) && graph.roads.length > 0 &&
    graph.roads.every(road => Array.isArray(road?.nodes) && road.nodes.length >= 2 &&
      road.nodes.every(node => Number.isInteger(node) && node >= 0 && node < nodes.length))
}

export async function storeTripGraph(graph) {
  if (!validTripGraph(graph)) throw new Error('Dữ liệu đường đã tải bị lỗi.')
  await tripDb.transaction('rw', tripDb.graphs, async () => {
    const existing = await tripDb.graphs.get(GRAPH_ID)
    if (!existing || Date.parse(graph.downloadedAt) >= Date.parse(existing.downloadedAt)) {
      await tripDb.graphs.put(graph)
    }
  })
}

export async function saveGeneratedTrip(ownerId, result) {
  if (!result.plan?.days?.length) {
    throw new Error('Lịch trình hoặc dữ liệu đường nhận được bị thiếu.')
  }

  const id = newTripId()
  await tripDb.transaction('rw', tripDb.trips, tripDb.graphs, async () => {
    await storeTripGraph(result.graph)
    await tripDb.trips.add({
      ownerId, id, revision: 0, mutationId: newTripId(),
      plan: result.plan, deleted: false, dirty: true, changedAt: Date.now(),
    })
  })
  changed()
  return id
}

export async function changeTrip(ownerId, id, title) {
  await tripDb.transaction('rw', tripDb.trips, async () => {
    const row = await tripDb.trips.get([ownerId, id])
    if (!row || row.deleted) return
    const deleted = title === null
    await tripDb.trips.put({
      ...row, deleted, plan: deleted ? null : { ...row.plan, title },
      mutationId: newTripId(), dirty: true, changedAt: Date.now(),
    })
  })
  changed()
}

export async function applyTripRevision(ownerId, original, result) {
  if (!result.plan?.days?.length) throw new Error('Bản chỉnh sửa lịch trình bị thiếu.')
  await tripDb.transaction('rw', tripDb.trips, tripDb.graphs, async () => {
    const row = await tripDb.trips.get([ownerId, original.id])
    if (!row || row.deleted || row.mutationId !== original.mutationId || row.revision !== original.revision)
      throw new Error('Lịch trình đã thay đổi. Hãy tạo bản đề xuất mới.')
    await storeTripGraph(result.graph)
    await tripDb.trips.put({
      ...row, plan: result.plan, mutationId: newTripId(), dirty: true, changedAt: Date.now(),
    })
  })
  changed()
}
