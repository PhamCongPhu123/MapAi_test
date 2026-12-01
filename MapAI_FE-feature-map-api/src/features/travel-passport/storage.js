import Dexie from 'dexie'
import { PASSPORT_THEMES } from './config'
import { canCheckIn, earnedBadges } from './rules'

export const passportDb = new Dexie('mapai-travel-passport')
passportDb.version(1).stores({
  catalog: 'id',
  stamps: '[ownerId+locationId], ownerId',
  badges: '[ownerId+id], ownerId',
  sync: 'ownerId',
})

export const CATALOG_ID = 'danang'
export const PASSPORT_UPDATED_EVENT = 'mapai-passport-updated'

export function validDestinations(places) {
  return Array.isArray(places) && new Set(places.map(place => place?.id)).size === places.length &&
    places.every(place => typeof place?.id === 'string' && place.id.length > 0 &&
      typeof place.name === 'string' && place.name.length > 0 && Object.hasOwn(PASSPORT_THEMES, place.theme) &&
      Number.isFinite(place.lat) && Math.abs(place.lat) <= 90 &&
      Number.isFinite(place.lng) && Math.abs(place.lng) <= 180)
}

export async function rebuildBadges(ownerId) {
  const stamps = await passportDb.stamps.where('ownerId').equals(ownerId).toArray()
  const badges = earnedBadges(stamps)
  await passportDb.badges.where('ownerId').equals(ownerId).delete()
  await passportDb.badges.bulkPut(badges.map(badge => ({ ...badge, ownerId })))
  return badges
}

export async function savePassportStamp(ownerId, locationId, fix) {
  const earned = await passportDb.transaction('rw', passportDb.catalog, passportDb.stamps, passportDb.badges, async () => {
    if (await passportDb.stamps.get([ownerId, locationId])) return null
    const catalog = await passportDb.catalog.get(CATALOG_ID)
    const place = catalog?.destinations.find(destination => destination.id === locationId)
    if (!place) throw new Error('Địa điểm này chưa có trong danh mục đã tải.')
    if (!canCheckIn(fix, place)) throw new Error('Cần vị trí GPS đủ chính xác trong phạm vi 150 m để đóng dấu.')

    const oldBadges = await passportDb.badges.where('ownerId').equals(ownerId).primaryKeys()
    await passportDb.stamps.add({
      ownerId, locationId, name: place.name, theme: place.theme,
      checkedInAt: new Date(fix.timestamp).toISOString(), pending: true,
    })
    const badges = await rebuildBadges(ownerId)
    return badges.filter(badge => !oldBadges.some(([, id]) => id === badge.id))
  })

  if (earned !== null) window.dispatchEvent(new Event(PASSPORT_UPDATED_EVENT))
  return earned
}
