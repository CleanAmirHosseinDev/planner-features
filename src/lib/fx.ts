import { useEffect, useState } from 'react'

// نرخ‌های ارز جهانی بر مبنای دلار آمریکا (1 USD = rates[CUR])
// منبع اصلی: open.er-api.com (رایگان و بدون کلید) + کش مرورگر و کش محلی
const KEY = 'lifesystem-fx-v1'
const TTL = 6 * 3600 * 1000 // ۶ ساعت

export type FxRates = Record<string, number>

const DEFAULTS: FxRates = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2, TRY: 34, AED: 3.67, IRR: 42000,
}

interface FxCache { at: number; rates: FxRates }

let rates: FxRates = { ...DEFAULTS }
let lastAt = 0
let pending: Promise<FxRates> | null = null
const listeners = new Set<() => void>()

try {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    const parsed = JSON.parse(raw) as FxCache
    if (parsed && parsed.rates && parsed.rates.USD === 1) {
      rates = { ...DEFAULTS, ...parsed.rates }
      lastAt = parsed.at || 0
    }
  }
} catch { /* ignore */ }

function emit() { for (const l of listeners) l() }

export function getFxRates(): FxRates { return rates }
export function getFxAt(): number { return lastAt }

export async function ensureFx(force = false): Promise<FxRates> {
  if (!force && lastAt && Date.now() - lastAt < TTL) return rates
  if (pending) return pending
  pending = (async () => {
    const urls = [
      'https://open.er-api.com/v6/latest/USD',
      `/api/proxy?url=${encodeURIComponent('https://open.er-api.com/v6/latest/USD')}`,
    ]
    for (const url of urls) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } })
        if (!r.ok) continue
        const data = (await r.json()) as { rates?: FxRates; result?: string; json?: { rates?: FxRates } } | FxRates
        const obj = data as { rates?: FxRates; result?: string; json?: { rates?: FxRates } }
        const payload = obj.rates ?? obj.json?.rates
        if (!payload || typeof payload !== 'object') continue
        const next: FxRates = { ...DEFAULTS }
        for (const [k, v] of Object.entries(payload)) {
          if (typeof v === 'number' && v > 0) next[k.toUpperCase()] = v
        }
        next.USD = 1
        rates = next
        lastAt = Date.now()
        try { localStorage.setItem(KEY, JSON.stringify({ at: lastAt, rates } satisfies FxCache)) } catch { /* ignore */ }
        emit()
        return rates
      } catch { /* try next */ }
    }
    return rates
  })()
  try {
    return await pending
  } finally {
    pending = null
  }
}

export function useFx() {
  const [, force] = useState(0)
  useEffect(() => {
    const cb = () => force(n => n + 1)
    listeners.add(cb)
    return () => { listeners.delete(cb) }
  }, [])
  return { rates, at: lastAt, refresh: () => ensureFx(true) }
}

/** تبدیل مبلغ به دلار با نرخ زنده */
export function toUsd(amount: number, currency: string): number | null {
  const cur = currency.toUpperCase()
  if (cur === 'USD') return amount
  const r = rates[cur]
  if (!r || r <= 0) return null
  return amount / r
}

/** تبدیل دلار به ارز هدف */
export function fromUsd(usd: number, currency: string): number | null {
  const cur = currency.toUpperCase()
  if (cur === 'USD') return usd
  const r = rates[cur]
  if (!r || r <= 0) return null
  return usd * r
}
