import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n/useI18n'
import LanguageSwitcher from './LanguageSwitcher'

export default function FeatureHeader({ status, icon: Icon, live = true }) {
  const { t } = useI18n()
  return (
    <header className="mapai-feature-header">
      <div className="mapai-feature-header-inner">
        <Link to="/" aria-label={t('Về trang chủ MapAI')}>
          <ArrowLeft size={17} aria-hidden="true" /> MapAI
        </Link>
        <div className="mapai-feature-header-actions">
          <span role={live ? 'status' : undefined}>
            {Icon && <Icon size={15} aria-hidden="true" />}{status}
          </span>
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  )
}
