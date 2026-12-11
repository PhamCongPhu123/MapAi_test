import { useI18n } from '../../i18n/useI18n'
import { BedDouble, MapPin, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import DriverShowCard from './DriverShowCard'
import { stayCoordinatesLabel, stayMapPath } from './stayLocation'
import { CURRENT_STAY_ID, toolkitDb } from './storage'

const StayMapPicker = lazy(() => import('./StayMapPicker'))

export default function StayCard() {
  const { t } = useI18n()
  const stored = useLiveQuery(async () => {
    try {
      return { stay: await toolkitDb.stays.get(CURRENT_STAY_ID) }
    } catch {
      return { unavailable: true }
    }
  })
  const stay = stored?.stay
  const [draft, setDraft] = useState(null)
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const draftPin = stayCoordinatesLabel(draft?.coordinates)
  const savedPin = stayCoordinatesLabel(stay?.coordinates)
  const mapPath = stayMapPath(stay?.coordinates)

  function editStay() {
    setError('')
    setDraft({ name: stay?.name ?? '', address: stay?.address ?? '', coordinates: stay?.coordinates ?? null })
  }

  function choosePin(coordinates) {
    setDraft(current => ({ ...current, coordinates }))
    setError('')
    setPicking(false)
  }

  async function saveStay(event) {
    event.preventDefault()
    if (saving) return
    const address = draft.address.trim()
    if (!address && !draftPin) {
      setError("Bạn cần nhập địa chỉ hoặc chọn một vị trí trên bản đồ.")
      return
    }

    setSaving(true)
    setError('')
    try {
      await toolkitDb.stays.put({
        id: CURRENT_STAY_ID, name: draft.name.trim(), address,
        ...(draftPin ? { coordinates: draft.coordinates } : {}),
      })
      setDraft(null)
    } catch {
      setError("Không lưu được địa chỉ trên thiết bị. Hãy thử lại.")
    } finally {
      setSaving(false)
    }
  }

  async function removeStay() {
    if (!window.confirm(t("Xóa địa chỉ lưu trú đã lưu trên thiết bị?"))) return

    setSaving(true)
    setError('')
    try {
      await toolkitDb.stays.delete(CURRENT_STAY_ID)
      setDraft(null)
    } catch {
      setError("Không xóa được địa chỉ. Hãy thử lại.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="feature-panel toolkit-stay" aria-labelledby="toolkit-stay-title">
      <div className="toolkit-section-header">
        <span className="toolkit-icon"><BedDouble size={22} aria-hidden="true" /></span>
        <div>
          <h2 id="toolkit-stay-title">{t("Địa chỉ lưu trú")}</h2>
          <p>{t("Lưu trên thiết bị để đưa cho tài xế xem.")}</p>
        </div>
      </div>

      {draft ? (
        <form className="toolkit-stay-form" onSubmit={saveStay}>
          <div className="toolkit-form-field">
            <label htmlFor="toolkit-stay-name">{t("Tên khách sạn hoặc nơi ở")} <span className="toolkit-muted">{t("(không bắt buộc)")}</span>
            </label>
            <input
              id="toolkit-stay-name"
              value={draft.name}
              maxLength={120}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              autoComplete="organization"
            />
          </div>
          <div className="toolkit-buttons" role="group" aria-label={t("Cách nhập địa chỉ lưu trú")}>
            <button type="button" className="toolkit-button feature-chip" disabled={saving}
              aria-pressed={!draftPin} onClick={() => { setDraft({ ...draft, coordinates: null }); setError('') }}>
              <Pencil size={16} aria-hidden="true" /> {t("Nhập bằng tay")}
            </button>
            <button type="button" className="toolkit-button feature-chip" aria-pressed={Boolean(draftPin)} disabled={saving || picking}
              onClick={() => setPicking(true)}>
              <MapPin size={16} aria-hidden="true" /> {t("Chọn trên bản đồ")}
            </button>
          </div>
          {draftPin && <p className="toolkit-muted">{t("Tọa độ đã chọn")} · {draftPin}</p>}
          <div className="toolkit-form-field">
            <label htmlFor="toolkit-stay-address">{t("Địa chỉ")} {draftPin && <span className="toolkit-muted">{t("(không bắt buộc)")}</span>}</label>
            <textarea
              id="toolkit-stay-address"
              value={draft.address}
              maxLength={500}
              rows={3}
              required={!draftPin}
              placeholder={t("Số nhà, đường, phường và thành phố")}
              onChange={(event) => setDraft({ ...draft, address: event.target.value })}
              autoComplete="street-address"
            />
          </div>
          {error && <p className="toolkit-error" role="alert">{t(error)}</p>}
          <div className="toolkit-buttons">
            <button className="toolkit-button feature-primary" type="submit" disabled={saving}>
              <Save size={17} aria-hidden="true" /> {t("Lưu địa chỉ")} </button>
            <button
              className="toolkit-button feature-secondary"
              type="button"
              onClick={() => setDraft(null)}
              disabled={saving}
            >{t("Hủy")} </button>
            {stay && (
              <button
                className="toolkit-button toolkit-delete"
                type="button"
                onClick={removeStay}
                disabled={saving}
              >
                <Trash2 size={17} aria-hidden="true" /> {t("Xóa địa chỉ")} </button>
            )}
          </div>
        </form>
      ) : stay ? (
        <>
          <div className="toolkit-address">
            <MapPin size={20} aria-hidden="true" />
            <div>
              {stay.name && <strong>{stay.name}</strong>}
              {stay.address && <p>{stay.address}</p>}
              {savedPin && <p>{t("Tọa độ đã chọn")} · {savedPin}</p>}
            </div>
          </div>
          <div className="toolkit-buttons">
            <DriverShowCard stay={stay} />
            {mapPath && <Link to={mapPath} className="toolkit-button feature-secondary">
              <MapPin size={16} aria-hidden="true" /> {t("Mở trên bản đồ")}
            </Link>}
            <button className="toolkit-button feature-secondary" type="button" onClick={editStay}>
              <Pencil size={16} aria-hidden="true" /> {t("Chỉnh sửa")} </button>
          </div>
        </>
      ) : (
        <div className="toolkit-stay-empty">
          <p role="status">
            {stored?.unavailable
              ? t("Không đọc được bộ nhớ trên thiết bị.")
              : stored
                ? t("Chưa có địa chỉ lưu trú.")
                : t("Đang đọc địa chỉ lưu trú…")}
          </p>
          <button className="toolkit-button feature-primary" type="button" onClick={editStay} disabled={!stored}>
            <Plus size={19} aria-hidden="true" /> {t("Thêm địa chỉ")} </button>
        </div>
      )}
      {draft && picking && (
        <Suspense fallback={<p className="toolkit-muted" role="status">{t("Đang tải bản đồ…")}</p>}>
          <StayMapPicker initial={draft.coordinates} onChoose={choosePin} onClose={() => setPicking(false)} />
        </Suspense>
      )}
    </section>
  )
}
