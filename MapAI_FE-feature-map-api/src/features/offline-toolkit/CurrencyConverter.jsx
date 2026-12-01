import { ArrowRightLeft, BookmarkPlus, CalendarClock, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CURRENCIES, RATE_REFRESH_INTERVAL_MS } from './config'
import { INITIAL_RATES, prepareRateCache, readRateSnapshot, toolkitDb } from './storage'

const quickAmounts = [10_000, 50_000, 100_000, 500_000]
const numberFormat = new Intl.NumberFormat('vi-VN')
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
})
const convertedFormat = Object.fromEntries(CURRENCIES.map((currency) => [
  currency,
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, currencyDisplay: 'code' }),
]))

function parseDong(value) {
  const text = value.trim().replace(/[\u00a0\u202f]/g, ' ')
  if (!/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(text)) return null

  const amount = Number(text.replace(/[., ]/g, ''))
  return Number.isSafeInteger(amount) ? amount : null
}

export default function CurrencyConverter({ online }) {
  const [input, setInput] = useState(numberFormat.format(100_000))
  const [currency, setCurrency] = useState('USD')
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
  const value = parseDong(input)
  const invalid = input.trim() !== '' && value === null
  const isSaved = amounts.some(({ amount }) => amount === value)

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
      setError('Không lưu được số tiền trên thiết bị.')
    } finally {
      setSaving(false)
    }
  }

  async function removeAmount(amount) {
    setError('')
    try {
      await toolkitDb.amounts.delete(amount)
    } catch {
      setError('Không xóa được số tiền đã lưu.')
    }
  }

  function selectAmount(amount) {
    setInput(numberFormat.format(amount))
  }

  return (
    <section className="toolkit-panel toolkit-currency" aria-labelledby="toolkit-exchange-title">
      <div className="toolkit-section-header">
        <span className="toolkit-icon"><ArrowRightLeft size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="toolkit-exchange-title">Quy đổi tiền tệ</h2>
          <p>Tính nhanh từ đồng Việt Nam bằng tỷ giá đã lưu.</p>
        </div>
      </div>
      <div className="toolkit-exchange-form">
        <label className="toolkit-field-label" htmlFor="toolkit-amount">Số tiền (VND)</label>
        <div className="toolkit-amount-field">
          <input
            id="toolkit-amount"
            inputMode="numeric"
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            autoComplete="off"
            maxLength={24}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'toolkit-amount-error' : undefined}
          />
          <span aria-hidden="true">₫</span>
        </div>
        {invalid && (
          <p className="toolkit-error" id="toolkit-amount-error">Nhập số VND nguyên, ví dụ 150.000.</p>
        )}
        <div className="toolkit-quick-amounts" role="group" aria-label="Mệnh giá nhanh">
          {quickAmounts.map((amount) => (
            <button
              key={amount}
              className="toolkit-chip"
              type="button"
              aria-label={numberFormat.format(amount) + ' đồng'}
              aria-pressed={amount === value}
              onClick={() => selectAmount(amount)}
            >
              {amount / 1000}k
            </button>
          ))}
        </div>
        <fieldset className="toolkit-currencies">
          <legend className="toolkit-field-label">Đổi sang</legend>
          <div>
            {CURRENCIES.map((code) => (
              <button key={code} type="button" aria-pressed={code === currency} onClick={() => setCurrency(code)}>
                {code}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="toolkit-conversion">
          <label htmlFor="toolkit-result">Kết quả ước tính</label>
          <output id="toolkit-result" htmlFor="toolkit-amount" aria-live="polite">
            {value === null ? '—' : convertedFormat[currency].format(value * snapshot.rates[currency])}
          </output>
        </div>
        <p className={'toolkit-rate-note' + (online ? '' : ' toolkit-rate-offline')}>
          <CalendarClock size={17} aria-hidden="true" />
          <span>
            {online ? 'Tỷ giá tham khảo' : 'Tỷ giá lưu ngoại tuyến'}
            {' · '}
            <time dateTime={snapshot.date}>{dateFormat.format(new Date(snapshot.date + 'T00:00:00Z'))}</time>
          </span>
        </p>
      </div>
      <div className="toolkit-favorites">
        <div className="toolkit-favorites-header">
          <h3>Số tiền hay dùng</h3>
          <button
            type="button"
            className="toolkit-button toolkit-secondary"
            onClick={saveAmount}
            disabled={!saved || saved.unavailable || saving || value === null || value <= 0 || isSaved}
          >
            <BookmarkPlus size={16} aria-hidden="true" />
            {isSaved ? 'Đã lưu số tiền' : 'Lưu số tiền'}
          </button>
        </div>
        {error && <p className="toolkit-error" role="alert">{error}</p>}
        {saved?.unavailable ? (
          <p className="toolkit-muted">Không đọc được số tiền đã lưu trên thiết bị.</p>
        ) : amounts.length > 0 ? (
          <ul className="toolkit-saved-amounts">
            {amounts.map(({ amount }) => (
              <li key={amount}>
                <button type="button" onClick={() => selectAmount(amount)} aria-pressed={value === amount}>
                  {numberFormat.format(amount)} ₫
                </button>
                <button
                  type="button"
                  className="toolkit-remove-amount"
                  aria-label={'Xóa ' + numberFormat.format(amount) + ' đồng khỏi số tiền hay dùng'}
                  onClick={() => void removeAmount(amount)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="toolkit-muted">{saved ? 'Chưa có số tiền đã lưu.' : 'Đang đọc số tiền đã lưu…'}</p>
        )}
      </div>
    </section>
  )
}
