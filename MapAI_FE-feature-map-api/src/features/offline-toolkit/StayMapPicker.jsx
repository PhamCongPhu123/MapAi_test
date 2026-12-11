import { MapPin, X } from 'lucide-react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { bindOpenFreeMapPackage, openFreeMapStyle } from '../../map/infrastructure/openFreeMapRuntime'
import { useNetworkStatus } from '../../offline/network'
import { useOfflineData } from '../../offline/presentation/useOfflineData'
import { toLngLat } from '../../utils/mapCoordinates'
import { stayCoordinatesLabel } from './stayLocation'

const defaultCenter = [108.22, 16.06]

function StayPickerMap({ data, initial, onChoose }) {
  const { t } = useI18n()
  const container = useRef(null)
  const [point, setPoint] = useState(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let map
    let binding
    let loaded = false
    let active = true

    try {
      binding = bindOpenFreeMapPackage(data)
      if (data && !binding) throw new Error('Offline package unavailable')
      map = new maplibregl.Map({
        container: container.current,
        center: toLngLat(initial) ?? defaultCenter,
        zoom: 15,
        minZoom: data ? 9 : 0,
        maxBounds: data ? [[data.pkg.bounds[0], data.pkg.bounds[1]], [data.pkg.bounds[2], data.pkg.bounds[3]]] : undefined,
        style: openFreeMapStyle(binding),
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
      })
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }))

      function updatePoint() {
        const { lat, lng } = map.getCenter().wrap()
        setPoint({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })
      }
      map.on('moveend', updatePoint)
      map.on('click', event => map.jumpTo({ center: event.lngLat }))
      map.on('error', () => {
        if (!loaded) setError('Không tải được bản đồ. Bạn vẫn có thể nhập địa chỉ bằng tay.')
      })
      map.once('load', () => {
        loaded = true
        setError('')
        updatePoint()
        setReady(true)
      })
    } catch {
      queueMicrotask(() => {
        if (active) setError('Không tải được bản đồ. Bạn vẫn có thể nhập địa chỉ bằng tay.')
      })
    }

    return () => {
      active = false
      map?.remove()
      binding?.dispose()
    }
  }, [data, initial])

  return (
    <>
      <div className="toolkit-stay-map-frame">
        <div ref={container} className="toolkit-stay-map" aria-label={t("Bản đồ chọn nơi lưu trú")} />
        {ready && <MapPin className="toolkit-stay-map-pin" size={34} fill="#1d63ff" aria-hidden="true" />}
      </div>
      {error ? <p className="toolkit-error" role="alert">{t(error)}</p> :
        !ready && <p className="toolkit-muted" role="status">{t("Đang tải bản đồ…")}</p>}
      <div className="toolkit-buttons toolkit-stay-map-footer">
        <p className="toolkit-muted">{stayCoordinatesLabel(point)}</p>
        <button type="button" className="toolkit-button feature-primary" disabled={!ready || !point}
          onClick={() => onChoose(point)}>
          <MapPin size={17} aria-hidden="true" /> {t("Dùng vị trí này")}
        </button>
      </div>
    </>
  )
}

function OfflineStayPickerMap({ initial, onChoose }) {
  const { t } = useI18n()
  const { data, status } = useOfflineData()
  if (data) return <StayPickerMap key={data.pkg.installedAt} data={data} initial={initial} onChoose={onChoose} />
  return (
    <p className="toolkit-muted" role="status">{t(
      status === 'loading' || status === 'installing' ? "Đang tải bản đồ…" :
        "Chưa có bản đồ ngoại tuyến. Hãy nhập địa chỉ bằng tay hoặc thử lại khi có mạng.",
    )}</p>
  )
}

export default function StayMapPicker({ initial, onChoose, onClose }) {
  const { t } = useI18n()
  const dialog = useRef(null)
  const { offline } = useNetworkStatus()
  const closeFromBack = useEffectEvent(() => onClose())

  useEffect(() => {
    const modal = dialog.current
    if (!modal.open) {
      if (typeof modal.showModal === 'function') modal.showModal()
      else modal.setAttribute('open', '')
    }
    function back(event) {
      event.preventDefault()
      closeFromBack()
    }
    window.addEventListener('mapai:back', back)
    return () => window.removeEventListener('mapai:back', back)
  }, [])

  return (
    <dialog ref={dialog} className="toolkit-stay-picker" aria-labelledby="toolkit-stay-picker-title"
      onCancel={event => { event.preventDefault(); onClose() }}>
      <div className="toolkit-stay-picker-heading">
        <h2 id="toolkit-stay-picker-title">{t("Chọn nơi lưu trú trên bản đồ")}</h2>
        <button type="button" autoFocus className="toolkit-button feature-secondary" onClick={onClose} aria-label={t("Đóng")}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="toolkit-muted">{t("Chạm hoặc kéo bản đồ để đặt ghim vào nơi bạn ở.")}</p>
      {offline ? <OfflineStayPickerMap initial={initial} onChoose={onChoose} /> :
        <StayPickerMap data={null} initial={initial} onChoose={onChoose} />}
    </dialog>
  )
}
