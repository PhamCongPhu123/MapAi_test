import Dexie from 'dexie'
import { CURRENCIES, RATE_REFRESH_INTERVAL_MS, RATE_SOURCE } from './config'

// VND base rates from the 2026-11-30 Currency API snapshot.
export const INITIAL_RATES = {
  base: 'VND',
  date: '2026-11-30',
  rates: {
    USD: 0.000038688367,
    KRW: 0.051424993,
    JPY: 0.0061774299,
    EUR: 0.000035440567,
  },
}

export const toolkitDb = new Dexie('mapai-travel-toolkit')

toolkitDb.version(1).stores({
  stays: 'id',
  amounts: 'amount',
  exchangeRates: 'base',
})

export const CURRENT_STAY_ID = 'current'

function validRates(rates) {
  return CURRENCIES.every((code) => Number.isFinite(rates?.[code]) && rates[code] > 0)
}

function validRateDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false

  const timestamp = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
}

function preferredRates(cached) {
  if (cached?.base === 'VND' && validRateDate(cached.date) &&
      cached.date >= INITIAL_RATES.date && validRates(cached.rates)) {
    return cached
  }

  return INITIAL_RATES
}

export async function readRateSnapshot() {
  try {
    return preferredRates(await toolkitDb.exchangeRates.get('VND'))
  } catch {
    return INITIAL_RATES
  }
}

async function seedRateCache() {
  await toolkitDb.transaction('rw', toolkitDb.exchangeRates, async () => {
    const cached = await toolkitDb.exchangeRates.get('VND')
    if (preferredRates(cached) === INITIAL_RATES) {
      await toolkitDb.exchangeRates.put(INITIAL_RATES)
    }
  })
}

async function refreshRatesIfDue() {
  const cached = await readRateSnapshot()
  const age = Date.now() - cached.checkedAt
  if (age >= 0 && age < RATE_REFRESH_INTERVAL_MS) return

  const response = await fetch(RATE_SOURCE, {
    credentials: 'omit',
    signal: AbortSignal.timeout?.(8000),
  })
  if (!response.ok) return

  const { date, vnd } = await response.json()
  const rates = Object.fromEntries(CURRENCIES.map((code) => [code, vnd?.[code.toLowerCase()]]))
  if (!validRateDate(date) || !validRates(rates)) return

  await toolkitDb.transaction('rw', toolkitDb.exchangeRates, async () => {
    const latest = preferredRates(await toolkitDb.exchangeRates.get('VND'))
    const next = date >= latest.date ? { base: 'VND', date, rates } : latest
    await toolkitDb.exchangeRates.put({ ...next, checkedAt: Date.now() })
  })
}

let refreshInProgress

export async function prepareRateCache(online) {
  try {
    await seedRateCache()
    if (!online || navigator.onLine === false) return

    refreshInProgress ??= refreshRatesIfDue().finally(() => {
      refreshInProgress = undefined
    })
    await refreshInProgress
  } catch {
    // The latest stored snapshot, or the bundled rates, remain available.
  }
}
