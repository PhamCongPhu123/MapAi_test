import { ArrowLeft, CloudOff, Map, ShieldPlus } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import CurrencyConverter from '../features/offline-toolkit/CurrencyConverter'
import EmergencyDialGrid from '../features/offline-toolkit/EmergencyDialGrid'
import StayCard from '../features/offline-toolkit/StayCard'
import './OfflineToolkit.css'

function subscribeToConnection(onChange) {
  const worker = Capacitor.isNativePlatform() ? null : navigator.serviceWorker
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  worker?.addEventListener('controllerchange', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
    worker?.removeEventListener('controllerchange', onChange)
  }
}

function getConnectionState() {
  if (!navigator.onLine) return 'offline'
  if (Capacitor.isNativePlatform() || navigator.serviceWorker?.controller) return 'ready'
  return 'local'
}

const connectionLabel = {
  offline: 'Đang ngoại tuyến',
  ready: 'Sẵn sàng ngoại tuyến',
  local: 'Dữ liệu trên thiết bị',
}

export default function OfflineToolkit() {
  const connection = useSyncExternalStore(subscribeToConnection, getConnectionState)

  return (
    <div className="toolkit-page">
      <header className="toolkit-header">
        <div className="toolkit-header-inner">
          <Link to="/" className="toolkit-home" aria-label="Về trang chủ MapAI">
            <ArrowLeft size={19} aria-hidden="true" />
            <span className="toolkit-brand"><Map size={18} aria-hidden="true" /> MapAI</span>
          </Link>
          <span className="toolkit-connection" role="status">
            <CloudOff size={17} aria-hidden="true" />
            {connectionLabel[connection]}
          </span>
        </div>
      </header>

      <main className="toolkit-main">
        <div className="toolkit-intro">
          <span className="toolkit-intro-icon"><ShieldPlus size={30} aria-hidden="true" /></span>
          <div>
            <h1>Sổ tay khẩn cấp <span>&amp; tiện ích du khách</span></h1>
            <p>Gọi trợ giúp, lưu địa chỉ và quy đổi tiền khi mất Internet.</p>
          </div>
        </div>

        <div className="toolkit-grid">
          <EmergencyDialGrid />
          <StayCard />
          <CurrencyConverter online={connection !== 'offline'} />
        </div>
      </main>
    </div>
  )
}
