import { useI18n } from '../../i18n/useI18n'
import { ArrowRightLeft, BookmarkPlus, CalendarClock, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CURRENCIES, RATE_REFRESH_INTERVAL_MS } from './config'
import { INITIAL_RATES, prepareRateCache, readRateSnapshot, toolkitDb } from './storage'

const quickAmounts = [10_000, 50_000, 100_000, 500_000]
const inputFormat = new Intl.NumberFormat('vi-VN')
const currencyFlags = { USD: '🇺🇸', KRW: '🇰🇷', JPY: '🇯🇵', EUR: '🇪🇺' }

function parseDong(value) {
  const text = value.trim().replace(/[\u00a0\u202f]/g, ' ')
  if (!/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(text)) return null

  const amount = Number(text.replace(/[., ]/g, ''))
  return Number.isSafeInteger(amount) ? amount : null
}

function parseForeignCurrency(value) {
  const text = value.trim()
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return null
  const amount = Number(text.replace(',', '.'))
  return amount <= Number.MAX_SAFE_INTEGER ? amount : null
}

export default function CurrencyConverter({ online }) {
  const { t, locale } = useI18n()
  const numberFormat = new Intl.NumberFormat(locale)
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  const [input, setInput] = useState(inputFormat.format(100_000))
  const [currency, setCurrency] = useState('USD')
  const [reversed, setReversed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const snapshot = useLiveQuery(readRateSnapshot, [], INITIAL_RATES)
  const saved = useLiveQuery(async () => {
    try {
      return { amounts: await toolkitDb.amounts.toArray() }
    } catch {
      return { amounts: [], unavailable: true }
    }
  })
  const amounts = saved?.amounts ?? []
  const source = reversed ? currency : 'VND'
  const target = reversed ? 'VND' : currency
  const rate = snapshot.rates[currency]
  const value = reversed ? parseForeignCurrency(input) : parseDong(input)
  const converted = value === null ? null : value * (reversed ? 1 / rate : rate)
  const resultFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: target, currencyDisplay: 'code' })
  const invalid = input.trim() !== '' && value === null
  const isSaved = !reversed && amounts.some(({ amount }) => amount === value)

  useEffect(() => {
    const refresh = () => void prepareRateCache(online)
    refresh()

    if (online) {
      const timer = window.setInterval(refresh, RATE_REFRESH_INTERVAL_MS)
      return () => window.clearInterval(timer)
    }
  }, [online])

  async function saveAmount() {
    if (value === null || value <= 0) return
    setSaving(true)
    setError('')
    try {
      await toolkitDb.amounts.put({ amount: value })
    } catch {
      setError("Không lưu được số tiền trên thiết bị.")
    } finally {
      setSaving(false)
    }
  }

  async function removeAmount(amount) {
    setError('')
    try {
      await toolkitDb.amounts.delete(amount)
    } catch {
      setError("Không xóa được số tiền đã lưu.")
    }
  }

  function selectAmount(amount) {
    setReversed(false)
    setInput(numberFormat.format(amount))
  }

  function swapCurrencies() {
    setReversed(current => !current)
    if (converted === null || converted > Number.MAX_SAFE_INTEGER) {
      setInput('')
      return
    }
    setInput(reversed ? numberFormat.format(Math.round(converted))
      : String(Number(converted.toFixed(resultFormat.resolvedOptions().maximumFractionDigits))))
  }

  return (
    <section className="feature-panel toolkit-currency" aria-labelledby="toolkit-exchange-title">
      <div className="toolkit-section-header">
        <span className="toolkit-icon"><ArrowRightLeft size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="toolkit-exchange-title">{t("Quy đổi tiền tệ")}</h2>
          <p>{t("Quy đổi hai chiều bằng tỷ giá đã lưu.")}</p>
        </div>
      </div>
      <div className="toolkit-exchange-form">
        <div className="toolkit-conversion-direction">
          <label className="toolkit-field-label" htmlFor="toolkit-amount">{t("Số tiền ({currency})", { currency: source })}</label>
          <button type="button" className="toolkit-button feature-secondary toolkit-swap"
            aria-label={t("Đảo chiều quy đổi tiền tệ")} onClick={swapCurrencies}>
            {source} <ArrowRightLeft size={15} aria-hidden="true" /> {target}
          </button>
        </div>
        <div className="toolkit-amount-field">
          <input
            id="toolkit-amount"
            inputMode={reversed ? 'decimal' : 'numeric'}
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            autoComplete="off"
            maxLength={24}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'toolkit-amount-error' : undefined}
          />
          <span aria-hidden="true">{reversed ? currency : '₫'}</span>
        </div>
        {invalid && (
          <p className="toolkit-error" id="toolkit-amount-error">
            {t(reversed ? "Nhập số tiền, ví dụ 12,50." : "Nhập số VND nguyên, ví dụ 150.000.")}
          </p>
        )}
        {!reversed && <div className="toolkit-quick-amounts" role="group" aria-label={t("Mệnh giá nhanh")}>
          {quickAmounts.map((amount) => (
            <button
              key={amount}
              className="toolkit-chip feature-chip"
              type="button"
              aria-label={t("{amount} đồng", { amount: numberFormat.format(amount) })}
              aria-pressed={amount === value}
              onClick={() => selectAmount(amount)}
            >
              {amount / 1000}k
            </button>
          ))}
        </div>}
        <fieldset className="toolkit-currencies">
          <legend className="toolkit-field-label">{t(reversed ? "Đổi từ" : "Đổi sang")}</legend>
          <div>
            {CURRENCIES.map((code) => (
              <button key={code} type="button" className="feature-chip" aria-pressed={code === currency} onClick={() => setCurrency(code)}>
                <span aria-hidden="true">{currencyFlags[code]}</span> {code}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="toolkit-conversion">
          <label htmlFor="toolkit-result">{t("Kết quả ước tính")}</label>
          <output id="toolkit-result" htmlFor="toolkit-amount" aria-live="polite">
            {converted === null ? '—' : resultFormat.format(converted)}
          </output>
        </div>
        <p className={'toolkit-rate-note' + (online ? '' : ' toolkit-rate-offline')}>
          <CalendarClock size={17} aria-hidden="true" />
          <span>
            {online ? t("Tỷ giá tham khảo") : t("Tỷ giá lưu ngoại tuyến")}
            {' · '}
            <time dateTime={snapshot.date}>{dateFormat.format(new Date(snapshot.date + 'T00:00:00Z'))}</time>
          </span>
        </p>
      </div>
      <div className="toolkit-favorites">
        <div className="toolkit-favorites-header">
          <h3>{t("Số tiền hay dùng")}</h3>
          {!reversed && <button
            type="button"
            className="toolkit-button feature-secondary"
            onClick={saveAmount}
            disabled={!saved || saved.unavailable || saving || value === null || value <= 0 || isSaved}
          >
            <BookmarkPlus size={16} aria-hidden="true" />
            {isSaved ? t("Đã lưu số tiền") : t("Lưu số tiền")}
          </button>}
        </div>
        {error && <p className="toolkit-error" role="alert">{t(error)}</p>}
        {saved?.unavailable ? (
          <p className="toolkit-muted">{t("Không đọc được số tiền đã lưu trên thiết bị.")}</p>
        ) : amounts.length > 0 ? (
          <ul className="toolkit-saved-amounts">
            {amounts.map(({ amount }) => (
              <li key={amount}>
                <button type="button" onClick={() => selectAmount(amount)} aria-pressed={!reversed && value === amount}>
                  {numberFormat.format(amount)} ₫
                </button>
                <button
                  type="button"
                  className="toolkit-remove-amount"
                  aria-label={t("Xóa {amount} đồng khỏi số tiền hay dùng", { amount: numberFormat.format(amount) })}
                  onClick={() => void removeAmount(amount)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="toolkit-muted">{saved ? t("Chưa có số tiền đã lưu.") : t("Đang đọc số tiền đã lưu…")}</p>
        )}
      </div>
    </section>
  )
}
