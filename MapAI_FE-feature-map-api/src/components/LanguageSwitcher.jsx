import { Languages } from 'lucide-react'
import { useI18n } from '../i18n/useI18n'
import './LanguageSwitcher.css'

const options = [
  { id: 'vi', short: 'VI', label: 'Tiếng Việt' },
  { id: 'en', short: 'EN', label: 'English' },
]

export default function LanguageSwitcher({ className = '' }) {
  const { language, t, setLanguage } = useI18n()
  return (
    <div className={'mapai-language ' + className}>
      <Languages size={15} aria-hidden="true" />
      <select value={language} aria-label={t('Ngôn ngữ giao diện')} title={t('Ngôn ngữ giao diện')}
        onChange={(event) => setLanguage(event.target.value)}>
        {options.map(({ id, short, label }) => (
          <option key={id} value={id} lang={id} label={short}>{label}</option>
        ))}
      </select>
    </div>
  )
}
