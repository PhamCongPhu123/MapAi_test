import Dexie from 'dexie'
import { SCAN_HISTORY_LIMIT } from './config'

const db = new Dexie('mapai-visual-translator')
db.version(1).stores({ scans: '++id' })

export function listScans() {
  return db.scans.orderBy('id').reverse().limit(SCAN_HISTORY_LIMIT).toArray()
}

export async function saveScan(scan) {
  return db.transaction('rw', db.scans, async () => {
    const id = await db.scans.add(scan)
    const expired = await db.scans.orderBy('id').reverse().offset(SCAN_HISTORY_LIMIT).primaryKeys()
    if (expired.length) await db.scans.bulkDelete(expired)
    return id
  })
}
