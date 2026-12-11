import { useI18n } from '../../i18n/useI18n'
import { BedDouble, MapPin, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import DriverShowCard from './DriverShowCard'
import { CURRENT_STAY_ID, toolkitDb } from './storage'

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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function editStay() {
    setError('')
    setDraft({ name: stay?.name ?? '', address: stay?.address ?? '' })
  }

  async function saveStay(event) {
    event.preventDefault()
    const address = draft.address.trim()
    if (!address) {
      setError("Bạn cần nhập địa chỉ lưu trú.")
      return
    }

    setSaving(true)
    setError('')
    try {
      await toolkitDb.stays.put({ id: CURRENT_STAY_ID, name: draft.name.trim(), address })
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
          <div className="toolkit-form-field">
            <label htmlFor="toolkit-stay-address">{t("Địa chỉ")}</label>
            <textarea
              id="toolkit-stay-address"
              value={draft.address}
              maxLength={500}
              rows={3}
              required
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
              <p>{stay.address}</p>
            </div>
          </div>
          <div className="toolkit-buttons">
            <DriverShowCard stay={stay} />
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
    </section>
  )
}
