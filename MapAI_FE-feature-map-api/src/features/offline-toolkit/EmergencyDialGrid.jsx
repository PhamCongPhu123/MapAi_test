import { useI18n } from '../../i18n/useI18n'
import { Ambulance, Flame, Headset, PhoneCall, Shield } from 'lucide-react'

const contacts = [
  { number: '113', dial: '113', name: 'Công an', icon: Shield },
  { number: '114', dial: '114', name: 'Cứu hỏa và cứu nạn', icon: Flame },
  { number: '115', dial: '115', name: 'Cấp cứu y tế', icon: Ambulance },
  { number: '0236 3550 111', dial: '02363550111', name: 'Hỗ trợ du khách Đà Nẵng', icon: Headset, tourist: true },
]

export default function EmergencyDialGrid() {
  const { t } = useI18n()
  return (
    <section className="feature-panel toolkit-emergency" aria-labelledby="toolkit-emergency-title">
      <div className="toolkit-section-header">
        <span className="toolkit-icon toolkit-icon-danger"><PhoneCall size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="toolkit-emergency-title">{t("Danh bạ khẩn cấp")}</h2>
          <p>{t("Chạm vào số để mở ứng dụng Điện thoại.")}</p>
        </div>
      </div>
      <div className="toolkit-contacts">
        {contacts.map(({ number, dial, name, icon: Icon, tourist }) => (
          <a
            key={dial}
            href={'tel:' + dial}
            className={'toolkit-contact' + (tourist ? ' toolkit-contact-tourist' : '')}
            aria-label={t("Gọi {name} {number}", { name: t(name), number })}
          >
            <span className="toolkit-contact-top">
              <Icon size={20} aria-hidden="true" />
              <PhoneCall size={15} aria-hidden="true" />
            </span>
            <strong>{number}</strong>
            <span className="toolkit-contact-name">{t(name)}</span>
          </a>
        ))}
      </div>
    </section>
  )
}
