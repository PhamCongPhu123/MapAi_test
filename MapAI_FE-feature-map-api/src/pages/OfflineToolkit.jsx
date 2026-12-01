import FeatureHeader from '../components/FeatureHeader'
import { useI18n } from '../i18n/useI18n'
import { CloudOff, ShieldPlus } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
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
  const { t } = useI18n()
  const connection = useSyncExternalStore(subscribeToConnection, getConnectionState)

  return (
    <div className="toolkit-page mapai-feature">
      <FeatureHeader status={t(connectionLabel[connection])} icon={CloudOff} />

      <main className="toolkit-main">
        <div className="toolkit-intro">
          <span className="toolkit-intro-icon"><ShieldPlus size={30} aria-hidden="true" /></span>
          <div>
            <h1>{t("Sổ tay khẩn cấp")} <span>{t("& tiện ích du khách")}</span></h1>
            <p>{t("Gọi trợ giúp, lưu địa chỉ và quy đổi tiền khi mất Internet.")}</p>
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
