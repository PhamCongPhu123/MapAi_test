import FeatureIntro, { FeatureStatus } from '../components/FeatureIntro'
import { useI18n } from '../i18n/useI18n'
import { ShieldPlus } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { useNetworkStatus } from '../offline/network'
import CurrencyConverter from '../features/offline-toolkit/CurrencyConverter'
import EmergencyDialGrid from '../features/offline-toolkit/EmergencyDialGrid'
import StayCard from '../features/offline-toolkit/StayCard'
import './OfflineToolkit.css'

function subscribeToConnection(onChange) {
  const worker = Capacitor.isNativePlatform() ? null : navigator.serviceWorker
  worker?.addEventListener('controllerchange', onChange)
  return () => {
    worker?.removeEventListener('controllerchange', onChange)
  }
}

function getConnectionState() {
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
  const { offline } = useNetworkStatus()
  const readiness = useSyncExternalStore(subscribeToConnection, getConnectionState)
  const connection = offline ? 'offline' : readiness

  return (
    <div className="toolkit-page mapai-feature">
      <div className="feature-content">
        <FeatureIntro icon={ShieldPlus} label={t("Hỗ trợ du khách")} title={t("Sổ tay khẩn cấp")} accent={t("& tiện ích du khách")}
          description={t("Gọi trợ giúp, lưu địa chỉ và quy đổi tiền khi mất Internet.")}
          status={<FeatureStatus tone={offline ? 'offline' : 'online'}>{t(connectionLabel[connection])}</FeatureStatus>} />

        <div className="toolkit-grid">
          <EmergencyDialGrid />
          <StayCard />
          <CurrencyConverter online={connection !== 'offline'} />
        </div>
      </div>
    </div>
  )
}
