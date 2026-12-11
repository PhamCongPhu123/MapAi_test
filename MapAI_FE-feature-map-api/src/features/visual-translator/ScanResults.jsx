import { useI18n } from '../../i18n/useI18n'
import { BadgeInfo, ScanText, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SPEECH_LANGUAGES, speakTranslation } from './speech'
import { INITIAL_RATES } from '../offline-toolkit/storage'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', currencyDisplay: 'code' })
const previewEntries = {
  menu: { original: 'Mì Quảng gà', vietnamese: 'Mì Quảng gà', english: 'Quang-style noodles with chicken', priceLabel: '45.000 ₫', priceVnd: 45000 },
  sign: { original: 'Cầu Rồng · 300 m', vietnamese: 'Cầu Rồng · 300 m', english: 'Dragon Bridge · 300 m' },
}

function SpeechButton({ language, active, onClick }) {
  const { t } = useI18n()
  const Icon = active ? Square : Volume2
  return (
    <button type="button" className="vt-speech" onClick={onClick} aria-pressed={active}
      aria-label={t(active ? "Dừng đọc {language}" : "Nghe {language}", { language: t(SPEECH_LANGUAGES[language].label) })}>
      <Icon size={15} aria-hidden="true" /> {language.toUpperCase()}
    </button>
  )
}

function ResultCard({ entry, usdRate, playing, onSpeak, speechError }) {
  const { t, language } = useI18n()
  const english = language === 'en'
  const showOriginal = entry.original !== entry.vietnamese && entry.original !== entry.english
  return (
    <article className="vt-result-card">
      <div className="vt-card-heading">
        <div>
          <h3 lang={language}>{english ? entry.english : entry.vietnamese}</h3>
          <p lang={english ? 'vi' : 'en'}>{english ? entry.vietnamese : entry.english}</p>
        </div>
        {entry.priceLabel && (
          <span className="vt-price">
            {entry.priceLabel}
            {entry.priceVnd && usdRate ? <small>≈ {usd.format(entry.priceVnd * usdRate)}</small> : null}
          </span>
        )}
      </div>
      {showOriginal && <p className="vt-original"><strong>{t("Trên ảnh")}</strong> {entry.original}</p>}
      {(entry.noteVi || entry.noteEn) && (
        <div className="vt-note">
          <BadgeInfo size={17} aria-hidden="true" />
          <div>
            {entry.noteVi && <p lang="vi">{entry.noteVi}</p>}
            {entry.noteEn && <p lang="en">{entry.noteEn}</p>}
          </div>
        </div>
      )}
      {(entry.menuNoticeVi || entry.menuNoticeEn) && (
        <div className="vt-menu-notice">
          <strong>{t("Ghi chú trên thực đơn")}</strong>
          {entry.menuNoticeVi && <p lang="vi">{entry.menuNoticeVi}</p>}
          {entry.menuNoticeEn && <p lang="en">{entry.menuNoticeEn}</p>}
        </div>
      )}
      <div className="vt-card-speech" role="group" aria-label={t("Đọc nội dung bản dịch")}>
        <SpeechButton language="vi" active={playing === 'vi'} onClick={() => onSpeak('vi', entry.vietnamese)} />
        <SpeechButton language="en" active={playing === 'en'} onClick={() => onSpeak('en', entry.english)} />
      </div>
      {speechError && (
        <p className="vt-error" role="alert">
          {t(speechError.message, { language: t(SPEECH_LANGUAGES[speechError.language].label) })}
        </p>
      )}
    </article>
  )
}

export default function ScanResults({ scan, online, previewMode }) {
  const { t, locale } = useI18n()
  const rateDate = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "UTC" })
  const [playing, setPlaying] = useState(null)
  const [speechError, setSpeechError] = useState(null)
  const playback = useRef(null)

  useEffect(() => {
    void window.speechSynthesis?.getVoices()
    return () => playback.current?.abort()
  }, [])

  async function play(index, language, text) {
    playback.current?.abort()
    setSpeechError(null)
    if (playing?.index === index && playing.language === language) {
      setPlaying(null)
      return
    }

    const speech = new AbortController()
    playback.current = speech
    setPlaying({ index, language })
    try {
      await speakTranslation(text, language, speech.signal)
    } catch (error) {
      if (!speech.signal.aborted) {
        setSpeechError({ index, language, message: error instanceof Error ? error.message : 'Chưa phát được giọng đọc.' })
      }
    } finally {
      if (!speech.signal.aborted) {
        playback.current = null
        setPlaying(null)
      }
    }
  }

  if (!scan) {
    const entry = previewEntries[previewMode]
    return (
      <section className="feature-panel vt-results vt-preview" aria-labelledby="vt-results-title">
        <div className="vt-results-header">
          <div>
            <h2 id="vt-results-title">{t("Bản dịch")}</h2>
            <p>{online ? t("Chụp, kéo thả hoặc chọn ảnh mẫu để dịch.") : t("Mở lịch sử để xem lại bản dịch đã lưu.")}</p>
          </div>
          <ScanText size={23} aria-hidden="true" />
        </div>
        <p className="vt-preview-label">{t("Ví dụ minh họa")}</p>
        <ResultCard entry={entry} usdRate={INITIAL_RATES.rates.USD} playing={playing?.language}
          speechError={speechError} onSpeak={(language, text) => void play(0, language, text)} />
      </section>
    )
  }

  const hasConvertedPrices = scan.usdRate && scan.entries.some(item => item.priceVnd)
  const count = scan.entries.length
  return (
    <section className="feature-panel vt-results" aria-labelledby="vt-results-title">
      <div className="vt-results-header">
        <div>
          <h2 id="vt-results-title" tabIndex="-1">{t(scan.mode === "menu" ? "Bản dịch thực đơn" : "Bản dịch biển báo")}</h2>
          <p>{t(count === 1 ? '1 mục · Tiếng Việt và tiếng Anh' : '{count} mục · Tiếng Việt và tiếng Anh', { count })}</p>
        </div>
        <img src={scan.thumbnail} alt={t("Ảnh thu nhỏ đã quét")} />
      </div>
      {scan.isPartial && <p className="vt-result-notice">{t("Chỉ đọc được một phần ảnh. Chụp gần hơn hoặc chia ảnh thành từng phần để dịch tiếp.")}</p>}
      <ol className="vt-results-list">
        {scan.entries.map((entry, index) => (
          <li key={index}>
            <ResultCard entry={entry} usdRate={scan.usdRate}
              playing={playing?.index === index ? playing.language : null}
              speechError={speechError?.index === index ? speechError : null}
              onSpeak={(language, text) => void play(index, language, text)} />
          </li>
        ))}
      </ol>
      {hasConvertedPrices && (
        <p className="vt-rates-note">{t("Quy đổi USD tham khảo theo tỷ giá lưu ngày {date}.", { date: rateDate.format(new Date(scan.rateDate + "T00:00:00Z")) })}</p>
      )}
    </section>
  )
}
