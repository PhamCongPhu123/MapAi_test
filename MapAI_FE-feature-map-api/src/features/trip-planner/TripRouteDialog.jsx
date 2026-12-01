import { useI18n } from '../../i18n/useI18n'
import { Footprints, LocateFixed, X } from 'lucide-react'
import maplibregl from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { formatDistance, walkingMinutes } from './config'

function lineFeature(coordinates) {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }
}

function nearbyRoadLines(graph, points) {
  const bounds = points.reduce((limits, [lng, lat]) =>
    [Math.min(lng, limits[0]), Math.min(lat, limits[1]), Math.max(lng, limits[2]), Math.max(lat, limits[3])],
  [Infinity, Infinity, -Infinity, -Infinity])
  const [west, south, east, north] = bounds
  const margin = 0.0025
  const features = []
  for (const road of graph.roads) {
    if (!road.nodes.some(node => {
      const [lng, lat] = graph.nodes[node]
      return lng >= west - margin && lng <= east + margin && lat >= south - margin && lat <= north + margin
    })) continue
    features.push(lineFeature(road.nodes.map(node => graph.nodes[node])))
  }
  return features
}

function RouteMap({ graph, route, position }) {
  const { t } = useI18n()
  const container = useRef(null)
  const mapRef = useRef(null)
  const positionMarker = useRef(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let map
    try {
      const checkpoints = route.places.map(place => [place.lng, place.lat])
      const points = route.legs.flatMap(leg => leg.coordinates)
      const bounds = [...points, ...checkpoints].reduce((current, point) => current.extend(point), new maplibregl.LngLatBounds())
      map = new maplibregl.Map({
        container: container.current,
        attributionControl: false,
        renderWorldCopies: false,
        bounds,
        fitBoundsOptions: { padding: 40, maxZoom: 16, duration: 0 },
        style: {
          version: 8,
          sources: {
            roads: { type: 'geojson', data: { type: 'FeatureCollection', features: nearbyRoadLines(graph, points) } },
            route: { type: 'geojson', data: { type: 'FeatureCollection',
              features: route.legs.filter(leg => leg.coordinates.length > 1).map(leg => lineFeature(leg.coordinates)) } },
          },
          layers: [
            { id: 'background', type: 'background', paint: { 'background-color': '#111d31' } },
            { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': '#425b7d', 'line-width': 1.2 } },
            { id: 'route-outline', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: { 'line-color': '#112749', 'line-width': 9 } },
            { id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: { 'line-color': '#8cc7ff', 'line-width': 5 } },
          ],
        },
      })
      mapRef.current = map
      map.addControl(new maplibregl.NavigationControl({ showCompass: false, visualizePitch: false }))
      checkpoints.forEach((point, index) => {
        const pin = document.createElement('span')
        pin.className = 'planner-map-pin'
        pin.textContent = String(index + 1)
        new maplibregl.Marker({ element: pin }).setLngLat(point).addTo(map)
      })
      map.on('error', () => setUnavailable(true))
    } catch {
      // The step list remains available on devices without WebGL.
      queueMicrotask(() => setUnavailable(true))
    }
    return () => {
      positionMarker.current = null
      mapRef.current = null
      map?.remove()
    }
  }, [graph, route])

  useEffect(() => {
    if (!mapRef.current) return
    if (!position) {
      positionMarker.current?.remove()
      positionMarker.current = null
      return
    }
    if (positionMarker.current) positionMarker.current.setLngLat(position)
    else positionMarker.current = new maplibregl.Marker({ color: '#2563eb' }).setLngLat(position).addTo(mapRef.current)
  }, [position, graph, route])

  return (
    <>
      <div ref={container} className="planner-map" aria-label={t("Sơ đồ đường đi bộ ngoại tuyến")} hidden={unavailable} />
      {unavailable && <p className="planner-muted">{t("Thiết bị có thể dùng danh sách chỉ đường bên dưới.")}</p>}
      <p className="planner-attribution">
        © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
      </p>
    </>
  )
}

export default function TripRouteDialog({ graph, route, onClose }) {
  const { t } = useI18n()
  const dialog = useRef(null)
  const [tracking, setTracking] = useState(false)
  const [position, setPosition] = useState(null)
  const [locationError, setLocationError] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const modal = dialog.current
    if (!modal.open) {
      if (typeof modal.showModal === 'function') modal.showModal()
      else modal.setAttribute('open', '')
    }
    queueMicrotask(() => setIsOpen(true))
  }, [])

  useEffect(() => {
    if (!tracking || !navigator.geolocation) return
    const watch = navigator.geolocation.watchPosition(
      reading => setPosition([reading.coords.longitude, reading.coords.latitude]),
      () => {
        setTracking(false)
        setLocationError("Không xác định được vị trí. Hãy kiểm tra quyền định vị.")
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [tracking])

  const meters = route.legs.reduce((total, leg) => total + leg.meters, 0)
  const furthestSnap = Math.max(...route.legs.map(leg => leg.offsetMeters))
  function close() {
    if (typeof dialog.current.close === 'function') dialog.current.close()
    else onClose()
  }

  return (
    <dialog ref={dialog} className="planner-dialog" aria-labelledby="planner-route-title" onClose={onClose}
      onKeyDown={(event) => { if (event.key === 'Escape' && !dialog.current.showModal) onClose() }}>
      <div className="planner-dialog-header">
        <div>
          <h2 id="planner-route-title"><Footprints size={23} aria-hidden="true" /> {t("Chỉ đường đi bộ A*")}</h2>
          <p>{t("{distance} · khoảng {minutes} phút", { distance: formatDistance(meters), minutes: walkingMinutes(meters) })}</p>
        </div>
        <button className="planner-button planner-secondary" type="button" onClick={close} aria-label={t("Đóng chỉ đường")}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      {isOpen && <RouteMap graph={graph} route={route} position={position} />}
      {navigator.geolocation && (
        <button className="planner-button planner-secondary" type="button" aria-pressed={tracking} onClick={() => {
          setTracking(!tracking)
          setPosition(null)
          setLocationError('')
        }}><LocateFixed size={17} aria-hidden="true" /> {tracking ? t("Dừng theo dõi vị trí") : t("Hiện vị trí của tôi")}</button>
      )}
      {locationError && <p className="planner-error" role="alert">{t(locationError)}</p>}
      {furthestSnap > 25 && <p className="planner-muted">
        {t("Tuyến bắt đầu và kết thúc tại đường đi bộ gần điểm đã chọn. Độ lệch xa nhất là {distance}.", { distance: formatDistance(furthestSnap) })}
      </p>}
      <div className="planner-route-legs">
        {route.legs.map((leg, index) => (
          <section key={index}>
            <h3>{t(route.places[index].name)} → {route.places[index + 1].name}</h3>
            {leg.steps.length ? (
              <ol>
                {leg.steps.map((step, number) => (
                  <li key={number}>{t(step.instruction)} {t(step.road)} · {formatDistance(step.meters)}</li>
                ))}
              </ol>
            ) : <p className="planner-muted">{t("Hai điểm cùng nằm trên một nút đường.")}</p>}
          </section>
        ))}
      </div>
    </dialog>
  )
}
