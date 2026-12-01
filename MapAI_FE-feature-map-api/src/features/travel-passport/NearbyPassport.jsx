import { useI18n } from '../../i18n/useI18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Stamp } from 'lucide-react'
import { useLocalAccountId } from '../../hooks/useLocalAccountId'
import { FIX_MAX_AGE, passportPlacePath } from './config'
import { canCheckIn, locationDistance } from './rules'
import { CATALOG_ID, passportDb } from './storage'
import { setupPassportCatalog } from './sync'

export default function NearbyPassport({ fix }) {
  const { t } = useI18n()
  const ownerId = useLocalAccountId()
  const [expired, setExpired] = useState(false)
  useEffect(() => {
    if (!ownerId) return
    void setupPassportCatalog().catch(() => {})
    const timer = window.setTimeout(() => setExpired(true),
      Math.max(0, fix.timestamp + FIX_MAX_AGE - Date.now()))
    return () => window.clearTimeout(timer)
  }, [fix, ownerId])

  const nearby = useLiveQuery(async () => {
    if (!ownerId) return
    try {
      const catalog = await passportDb.catalog.get(CATALOG_ID)
      const candidates = (catalog?.destinations ?? []).filter(place => canCheckIn(fix, place))
        .sort((a, b) => locationDistance(fix, a) - locationDistance(fix, b))
      for (const place of candidates) {
        if (!(await passportDb.stamps.get([ownerId, place.id]))) return place
      }
    } catch {
      // The map remains usable when the passport store is unavailable.
    }
  }, [ownerId, fix])

  if (!nearby || expired) return null
  return (
    <aside className="absolute bottom-[calc(5rem+var(--safe-bottom))] left-3 z-30 w-max max-w-[calc(100%-7rem)] rounded-xl border border-amber-200/50 bg-slate-950/95 p-3 text-sm text-white shadow-xl"
      aria-label={t("Điểm check-in gần bạn")}>
      <p>{t("Bạn đang ở gần {name}.", { name: nearby.name })}</p>
      <Link to={passportPlacePath(nearby.id)}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-200 px-3 font-bold text-slate-950 hover:bg-amber-100">
        <Stamp size={17} aria-hidden="true" /> {t("Check-in & nhận dấu")} </Link>
    </aside>
  )
}
