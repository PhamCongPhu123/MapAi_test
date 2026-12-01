import { BadgeInfo, ScanText, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SCAN_MODES } from './config'
import { SPEECH_LANGUAGES, speakTranslation } from './speech'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', currencyDisplay: 'code' })
const rateDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' })

function SpeechButton({ language, active, onClick }) {
  const Icon = active ? Square : Volume2
  return (
    <button type="button" className="vt-speech" onClick={onClick} aria-pressed={active}
      aria-label={(active ? 'Dừng đọc ' : 'Nghe ') + SPEECH_LANGUAGES[language].label}>
      <Icon size={15} aria-hidden="true" /> {language.toUpperCase()}
    </button>
  )
}

function ResultCard({ entry, usdRate, playing, onSpeak, speechError }) {
  const showOriginal = entry.original !== entry.vietnamese && entry.original !== entry.english
  return (
    <article className="vt-result-card">
      <div className="vt-card-heading">
        <div>
          <h3 lang="en">{entry.english}</h3>
          <p lang="vi">{entry.vietnamese}</p>
        </div>
        {entry.priceLabel && (
          <span className="vt-price">
            {entry.priceLabel}
            {entry.priceVnd && usdRate ? <small>≈ {usd.format(entry.priceVnd * usdRate)}</small> : null}
          </span>
        )}
      </div>
      {showOriginal && <p className="vt-original"><strong>Trên ảnh</strong> {entry.original}</p>}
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
          <strong>Ghi chú trên thực đơn</strong>
          {entry.menuNoticeVi && <p lang="vi">{entry.menuNoticeVi}</p>}
          {entry.menuNoticeEn && <p lang="en">{entry.menuNoticeEn}</p>}
        </div>
      )}
      <div className="vt-card-speech" role="group" aria-label="Đọc nội dung bản dịch">
        <SpeechButton language="vi" active={playing === 'vi'} onClick={() => onSpeak('vi', entry.vietnamese)} />
        <SpeechButton language="en" active={playing === 'en'} onClick={() => onSpeak('en', entry.english)} />
      </div>
      {speechError && <p className="vt-error" role="alert">{speechError}</p>}
    </article>
  )
}

export default function ScanResults({ scan, online }) {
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
        setSpeechError({ index, message: error instanceof Error ? error.message : 'Chưa phát được giọng đọc.' })
      }
    } finally {
      if (!speech.signal.aborted) {
        playback.current = null
        setPlaying(null)
      }
    }
  }

  if (!scan) return (
    <section className="vt-results vt-empty" aria-labelledby="vt-results-title">
      <span className="vt-empty-icon"><ScanText size={28} aria-hidden="true" /></span>
      <h2 id="vt-results-title">Bản dịch</h2>
      <p>{online ? 'Chụp hoặc chọn ảnh để xem bản dịch song ngữ tại đây.' : 'Mở lịch sử để xem lại bản dịch đã lưu.'}</p>
    </section>
  )

  const hasConvertedPrices = scan.usdRate && scan.entries.some(item => item.priceVnd)
  return (
    <section className="vt-results" aria-labelledby="vt-results-title">
      <div className="vt-results-header">
        <div>
          <h2 id="vt-results-title" tabIndex="-1">Bản dịch {SCAN_MODES[scan.mode].toLowerCase()}</h2>
          <p>{scan.entries.length} mục · Tiếng Việt và tiếng Anh</p>
        </div>
        <img src={scan.thumbnail} alt="Ảnh thu nhỏ đã quét" />
      </div>
      {scan.isPartial && <p className="vt-result-notice">Chỉ đọc được một phần ảnh. Chụp gần hơn hoặc chia ảnh thành từng phần để dịch tiếp.</p>}
      <ol className="vt-results-list">
        {scan.entries.map((entry, index) => (
          <li key={index}>
            <ResultCard entry={entry} usdRate={scan.usdRate}
              playing={playing?.index === index ? playing.language : null}
              speechError={speechError?.index === index ? speechError.message : ''}
              onSpeak={(language, text) => void play(index, language, text)} />
          </li>
        ))}
      </ol>
      {hasConvertedPrices && (
        <p className="vt-rates-note">Quy đổi USD tham khảo theo tỷ giá lưu ngày {rateDate.format(new Date(scan.rateDate + 'T00:00:00Z'))}.</p>
      )}
    </section>
  )
}
