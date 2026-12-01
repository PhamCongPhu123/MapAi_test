import { localAccountId } from '../../services/api'
import { isOffline } from '../../offline/network'
import { hasCloudApi } from '../../config/platform'
import { exchangePassport, loadPassportDestinations } from './api'
import { CATALOG_ID, passportDb, rebuildBadges, validDestinations } from './storage'
import { PASSPORT_THEMES } from './config'

const REFRESH_AFTER = 15 * 60_000
const SYNC_BATCH = 50
const syncJobs = new Map()
let catalogJob

export function setupPassportCatalog({ force = false } = {}) {
  if (!hasCloudApi || isOffline()) return Promise.resolve()
  if (catalogJob) return catalogJob
  catalogJob = updateCatalog(force).finally(() => { catalogJob = undefined })
  return catalogJob
}

async function updateCatalog(force) {
  const existing = await passportDb.catalog.get(CATALOG_ID)
  if (!force && existing && Date.now() - existing.downloadedAt < REFRESH_AFTER) return
  const destinations = await loadPassportDestinations()
  if (!validDestinations(destinations)) throw new Error('Danh mục check-in nhận được bị lỗi.')
  await passportDb.catalog.put({ id: CATALOG_ID, destinations, downloadedAt: Date.now() })
}

function currentSession(ownerId) {
  return hasCloudApi && !isOffline() && localAccountId() === ownerId
}

export function syncPassport(ownerId) {
  if (!ownerId || !currentSession(ownerId)) return Promise.resolve()
  const running = syncJobs.get(ownerId)
  if (running) return running
  const task = exchange(ownerId).finally(() => syncJobs.delete(ownerId))
  syncJobs.set(ownerId, task)
  return task
}

async function exchange(ownerId) {
  try {
    while (currentSession(ownerId)) {
      const queued = await passportDb.stamps.where('ownerId').equals(ownerId)
        .filter(stamp => stamp.pending && !stamp.unavailable).limit(SYNC_BATCH).toArray()
      if (!currentSession(ownerId)) return
      const payload = queued.map(({ locationId, checkedInAt }) => ({ locationId, checkedInAt }))
      const result = await exchangePassport(ownerId, payload)
      if (localAccountId() !== ownerId) return
      await storePassport(ownerId, queued, result)
      if (!(await passportDb.stamps.where('ownerId').equals(ownerId)
        .filter(stamp => stamp.pending && !stamp.unavailable).count())) return
    }
  } catch (error) {
    if (localAccountId() === ownerId) {
      await passportDb.sync.put({ ownerId, error: error.message || 'Chưa đồng bộ được hộ chiếu.' })
    }
  }
}

async function storePassport(ownerId, queued, result) {
  if (result?.ownerId !== ownerId || !Array.isArray(result.stamps) || !Array.isArray(result.badges) ||
      !Array.isArray(result.unavailableLocations) ||
      !result.stamps.every(stamp => stamp && typeof stamp.locationId === 'string' && typeof stamp.name === 'string' &&
        Object.hasOwn(PASSPORT_THEMES, stamp.theme) && Number.isFinite(Date.parse(stamp.checkedInAt)))) {
    throw new Error('Dữ liệu đồng bộ hộ chiếu không hợp lệ.')
  }

  const offered = new Set(queued.map(item => item.locationId))
  const handled = new Set([...result.stamps.map(stamp => stamp.locationId), ...result.unavailableLocations])
  if (!queued.every(stamp => handled.has(stamp.locationId))) throw new Error('Máy chủ chưa xác nhận các con dấu đã gửi.')

  await passportDb.transaction('rw', passportDb.stamps, passportDb.badges, passportDb.sync, async () => {
    for (const stamp of result.stamps) {
      const local = await passportDb.stamps.get([ownerId, stamp.locationId])
      // Keep an earlier check-in made locally while this response was in flight.
      if (local?.pending && !offered.has(stamp.locationId) &&
          Date.parse(local.checkedInAt) < Date.parse(stamp.checkedInAt)) continue
      await passportDb.stamps.put({ ...stamp, ownerId, pending: false })
    }

    for (const id of result.unavailableLocations) {
      if (offered.has(id)) await passportDb.stamps.update([ownerId, id], { unavailable: true })
    }

    await rebuildBadges(ownerId)
    await passportDb.sync.put({ ownerId, error: null, syncedAt: Date.now() })
  })
}
