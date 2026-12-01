import { deviceTripOwner, exchangeTripRevisions, fetchTripGraph } from './api'
import { isOffline } from '../../offline/network'
import { hasCloudApi } from '../../config/platform'
import { GRAPH_ID } from './config'
import { newTripId, storeTripGraph, tripDb } from './storage'

let graphDownload
export async function ensureTripGraph() {
  if (!hasCloudApi || isOffline()) return
  if (await tripDb.graphs.get(GRAPH_ID)) return
  graphDownload ??= fetchTripGraph().then(storeTripGraph).finally(() => { graphDownload = undefined })
  await graphDownload
}

const syncing = new Map()
export function syncTripPlans(ownerId) {
  if (!hasCloudApi || isOffline() || deviceTripOwner() !== ownerId) return
  if (syncing.has(ownerId)) return syncing.get(ownerId)
  const task = exchange(ownerId).finally(() => syncing.delete(ownerId))
  syncing.set(ownerId, task)
  return task
}

async function exchange(ownerId) {
  try {
    for (let round = 0; round < 3; round++) {
      if (isOffline() || deviceTripOwner() !== ownerId) return

      const queued = await tripDb.trips.where('ownerId').equals(ownerId)
        .filter(trip => trip.dirty).limit(40).toArray()
      const changes = queued.map(({ id, revision, mutationId, deleted, plan }) =>
        ({ id, revision, mutationId, deleted, plan }))
      if (isOffline() || deviceTripOwner() !== ownerId) return
      const response = await exchangeTripRevisions(ownerId, changes)
      if (deviceTripOwner() !== ownerId) return
      if (response.ownerId !== ownerId || !Array.isArray(response.trips)) {
        throw new Error('Không đọc được kết quả đồng bộ tài khoản.')
      }

      await applyRevisions(ownerId, queued, response.trips)
      if (response.trips.some(trip => !trip.deleted)) void ensureTripGraph().catch(() => {})
      const remaining = await tripDb.trips.where('ownerId').equals(ownerId).filter(trip => trip.dirty).count()
      if (!remaining) break
    }
  } catch (error) {
    if (deviceTripOwner() === ownerId) {
      await tripDb.syncStatus.put({
        ownerId,
        error: error.message || 'Chưa đồng bộ được. Lịch trình vẫn lưu trên thiết bị.',
      })
    }
  }
}

async function applyRevisions(ownerId, queued, replicas) {
  const sent = new Map(queued.map(trip => [trip.id, trip.mutationId]))
  await tripDb.transaction('rw', tripDb.trips, tripDb.syncStatus, async () => {
    let conflict = false
    for (const replica of replicas) {
      const local = await tripDb.trips.get([ownerId, replica.id])
      if (local && replica.revision < local.revision) continue

      const acknowledged = replica.mutationId === local?.mutationId
      if (local?.dirty && !acknowledged) {
        if (replica.revision === local.revision) continue
        if (sent.get(replica.id) === replica.mutationId) {
          // A newer local edit was made while the preceding edit was uploading.
          await tripDb.trips.put({ ...local, revision: replica.revision })
          continue
        }
        conflict = true
        if (!local.deleted) {
          await tripDb.trips.add({
            ...local, id: newTripId(), revision: 0, mutationId: newTripId(),
            plan: { ...local.plan, title: local.plan.title.slice(0, 99) + ' (bản chỉnh sửa)' },
          })
        }
      }
      if (!local || local.dirty || local.revision !== replica.revision) {
        await tripDb.trips.put({
          ...replica, ownerId, dirty: false, changedAt: local?.changedAt ?? Date.now(),
        })
      }
    }

    const status = await tripDb.syncStatus.get(ownerId)
    await tripDb.syncStatus.put({
      ownerId, syncedAt: Date.now(), error: null, conflict: conflict || Boolean(status?.conflict),
    })
  })
}
