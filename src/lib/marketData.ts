import { useCallback, useEffect, useState } from 'react'
import type { PriceQuote, PriceHistoryPoint } from '../types'
import { SYMBOLS, type SymbolDef } from '../data/priceSources'
import { createProvider } from '../ports/priceProvider'
import { getDB, updateDB } from '../store'
import { toFaDigits, todayISO, dateToJalali, jalaliToISO } from './jalali'
import { ensureFx, getFxRates, toUsd, fromUsd, getFxAt } from './fx'
export { sourceName } from '../data/priceSources'

const provider = createProvider()

let cache: { quotes: PriceQuote[]; at: number } | null = null
let pending: Promise<PriceQuote[]> | null = null
const listeners = new Set<() => void>()
const TTL = 60_000
const QCACHE_KEY = 'lifesystem-quotes-v2'

// بازیابی آخرین نرخ‌ها از کش مرورگر برای نمایش سریع
try {
  const raw = localStorage.getItem(QCACHE_KEY) || localStorage.getItem('lifesystem-quotes-v1')
  if (raw) {
    const p = JSON.parse(raw) as { at: number; quotes: PriceQuote[] }
    if (p && Array.isArray(p.quotes) && p.quotes.length) cache = { quotes: p.quotes, at: p.at || 0 }
  }
} catch { /* ignore */ }

export async function fetchMarket(force = false): Promise<PriceQuote[]> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache.quotes
  if (pending && !force) return pending
  pending = (async () => {
    let qs: PriceQuote[] = []
    try {
      qs = await Promise.all([provider.fetchAll(force), ensureFx(force)]).then(([q]) => q)
    } catch {
      qs = []
    }
    // اگر همه‌چیز خطا داد، کش قبلی را نگه دار
    if (!qs.some(q => q.ok) && cache?.quotes?.length) {
      qs = cache.quotes
    } else {
      cache = { quotes: qs, at: Date.now() }
      try { localStorage.setItem(QCACHE_KEY, JSON.stringify({ at: cache.at, quotes: qs })) } catch { /* ignore */ }
    }
    // ذخیرهٔ نقطهٔ تاریخی برای نمادهای معتبر (حداکثر هر ۳۰ دقیقه یکی)
    const db = getDB()
    const h: Record<string, PriceHistoryPoint[]> = { ...(db.priceHistory ?? {}) }
    let changed = false
    for (const q of qs) {
      if (!q.ok || !(q.value > 0)) continue
      const arr = [...(h[q.symbol] ?? [])]
      const last = arr[arr.length - 1]
      if (!last || q.ts - last.ts > 1_800_000) {
        arr.push({ ts: q.ts, value: q.value, source: q.source })
        if (arr.length > 3000) arr.splice(0, arr.length - 3000)
        h[q.symbol] = arr
        changed = true
      }
    }
    if (changed) updateDB({ priceHistory: h })
    for (const l of listeners) l()
    return qs
  })()
  try {
    return await pending
  } finally {
    pending = null
  }
}

export function useQuotes() {
  const [quotes, setQuotes] = useState<PriceQuote[]>(() => cache?.quotes ?? [])
  const [loading, setLoading] = useState(!cache)
  const [lastFetch, setLastFetch] = useState<number>(() => cache?.at ?? 0)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    const qs = await fetchMarket(force)
    setQuotes(qs)
    setLastFetch(cache?.at ?? Date.now())
    setLoading(false)
  }, [])

  useEffect(() => {
    void load(false)
    const onUpdate = () => {
      setQuotes(cache?.quotes ?? [])
      setLastFetch(cache?.at ?? 0)
    }
    listeners.add(onUpdate)
    return () => { listeners.delete(onUpdate) }
  }, [load])

  return { quotes, loading, lastFetch, refresh: () => load(true) }
}

export interface MarketRow {
  def: SymbolDef
  quote: PriceQuote
  value: number | null
  ok: boolean
  stale: boolean
  change24: number | null
  history: PriceHistoryPoint[]
}

function computeChange24(history: PriceHistoryPoint[], current: number, now: number): number | null {
  if (!history.length || current <= 0) return null
  const cutoff = now - 24 * 3600 * 1000
  let best: PriceHistoryPoint | null = null
  for (const p of history) {
    if (p.value > 0 && p.ts <= cutoff && (!best || p.ts > best.ts)) best = p
  }
  if (!best) return null
  return Math.round(((current - best.value) / best.value) * 1000) / 10
}

export function buildMarketRows(
  quotes: PriceQuote[],
  priceHistory: Record<string, PriceHistoryPoint[]>,
  symbols: string[] = SYMBOLS.map(s => s.sym)
): MarketRow[] {
  const now = Date.now()
  return symbols.map(sym => {
    const def = SYMBOLS.find(s => s.sym === sym)
    if (!def) return null
    const q = quotes.find(x => x.symbol === sym)
    const hist = [...(priceHistory?.[sym] ?? [])].sort((a, b) => a.ts - b.ts)
    let quote: PriceQuote
    let stale = false
    if (q && q.ok && q.value > 0) {
      quote = q
    } else if (q && !q.ok && hist.length) {
      const last = hist[hist.length - 1]
      quote = { symbol: sym, source: last.source, value: last.value, currency: def.currency, ts: last.ts, ok: true, change24: null }
      stale = true
    } else {
      quote = q ?? { symbol: sym, source: '', value: 0, currency: def.currency, ts: now, ok: false, error: 'در دسترس نیست' }
    }
    const isOk = quote.ok && quote.value > 0
    const histChange = isOk ? computeChange24(hist, quote.value, now) : null
    const change24 = histChange ?? (isOk && typeof quote.change24 === 'number' ? quote.change24 : null)
    return { def, quote, value: isOk ? quote.value : null, ok: isOk, stale, change24, history: hist }
  }).filter(Boolean) as MarketRow[]
}

/** نرخ دلار تومانی از ردیف‌ها */
export function usdToman(rows: MarketRow[]): number | null {
  const r = rows.find(x => x.def.sym === 'usd')
  return r && r.ok && r.value ? r.value : null
}

export function eurToman(rows: MarketRow[]): number | null {
  const r = rows.find(x => x.def.sym === 'eur')
  if (r && r.ok && r.value) return r.value
  const u = usdToman(rows)
  return u ? Math.round(u * (getFxRates().EUR || 1)) : null
}

/** ارزش هر واحد نماد به تومان */
export function rowValueToman(row: MarketRow, usd: number | null): number | null {
  if (!row.ok || row.value == null) return null
  if (row.def.currency === 'USD') return usd && usd > 0 ? row.value * usd : null
  if (row.def.currency === 'TOMAN') return row.value
  return row.value
}

/** تبدیل مبلغ به تومان بر اساس ارز (با نرخ‌های زندهٔ ارز جهانی) */
export function convertToToman(amount: number, currency: string, rows: MarketRow[]): number | null {
  const cur = currency.toUpperCase()
  if (cur === 'TOMAN' || cur === 'IRT' || cur === 'TOMAN(IR)') return amount
  if (cur === 'IRR') return Math.round(amount / 10)
  const usd = usdToman(rows)
  if (!usd) return null
  if (cur === 'USD') return amount * usd
  if (cur === 'EUR') {
    const eur = eurToman(rows)
    if (eur) return amount * eur
  }
  const usdAmount = toUsd(amount, cur)
  if (usdAmount == null) return null
  return usdAmount * usd
}

export function convertFromToman(toman: number, currency: string, rows: MarketRow[]): number | null {
  const cur = currency.toUpperCase()
  if (cur === 'TOMAN' || cur === 'IRT') return toman
  if (cur === 'IRR') return toman * 10
  const usd = usdToman(rows)
  if (!usd) return null
  if (cur === 'USD') return toman / usd
  if (cur === 'EUR') {
    const eur = eurToman(rows)
    if (eur) return toman / eur
  }
  return fromUsd(toman / usd, cur)
}

/** نرخ‌های ارز جهانی برای نمایش (۱ دلار = چند واحد) */
export function worldFxTable() {
  return { rates: getFxRates(), at: getFxAt() }
}

// ==========================================================================
// تاریخچهٔ واقعی قیمت‌ها
// - روزانه: نرخ‌آرا (history/{id}.json) و Iran Market (history/{symbol}.json)
// - درون‌روزی ۲۴ ساعته: نرخ‌سنج (intraday.json) و CoinGecko برای رمزارزها
// ==========================================================================
const NK_HIST: Record<string, string> = {
  usd: 'usd', eur: 'eur', tether: 'usdt', gold24: 'gold-24k', gold18: 'gold-18k',
  'coin-imami': 'coin-emami', silver: 'silver-999', 'oz-gold': 'xau', 'oz-silver': 'xag', oil: 'brent',
}
const IM_HIST: Record<string, string> = {
  copper: 'BASE_GLOBAL_COPPER', aluminum: 'ALUMINIUM', zinc: 'ZINC', nickel: 'NICKEL', lead: 'LEAD', tin: 'TIN',
  bourse: 'BOURSE', gas: 'ENERGY_NATURAL_GAS', wheat: 'COMMODITY_US_WHEAT', corn: 'COMMODITY_CORN',
  soybeans: 'COMMODITY_SOYBEANS', rice: 'COMMODITY_ROUGH_RICE', oats: 'COMMODITY_OATS', cotton: 'COMMODITY_COTTON',
  coffee: 'COMMODITY_LONDON_COFFEE', cocoa: 'COMMODITY_US_COCOA', sugar: 'COMMODITY_US_SUGAR_NO11',
  cattle: 'COMMODITY_LIVE_CATTLE', milk: 'COMMODITY_MILK',
}
const NS_INTRADAY: Record<string, string> = {
  usd: 'dollar', eur: 'euro', tether: 'tether', gold24: 'gold24', gold18: 'gold',
  'coin-imami': 'coin', silver: 'silver',
}
const CG_IDS: Record<string, string> = { btc: 'bitcoin', eth: 'ethereum' }

const HIST_KEY = 'lifesystem-hist-v2'
const HIST_PREFIX = 'lifesystem-hist-v2-'
let backfillPromise: Promise<void> | null = null

async function getJsonAny(url: string, timeoutMs = 9000): Promise<unknown | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } })
    if (!r.ok) return null
    return await r.json()
  } catch { return null }
}

const todayStr = () => new Date().toISOString().slice(0, 10)

async function dailyHistory(sym: string): Promise<PriceHistoryPoint[]> {
  try {
    const cached = localStorage.getItem(HIST_PREFIX + sym)
    if (cached) {
      const p = JSON.parse(cached) as { day: string; pts: PriceHistoryPoint[] }
      if (p && p.day === todayStr() && Array.isArray(p.pts)) return p.pts
    }
  } catch { /* ignore */ }

  let pts: PriceHistoryPoint[] = []
  if (NK_HIST[sym]) {
    const data = await getJsonAny(`https://nerkhara.com/api/v1/history/${NK_HIST[sym]}.json`) as { points?: [string, number][] } | null
    if (data?.points?.length) {
      pts = data.points
        .filter(p => Array.isArray(p) && typeof p[1] === 'number' && p[1] > 0)
        .map(([d, v]) => ({ ts: Date.parse(d + 'T12:00:00Z'), value: v, source: 'nerkhara' }))
        .filter(p => Number.isFinite(p.ts))
    }
  } else if (IM_HIST[sym]) {
    const data = await getJsonAny(`https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/history/${IM_HIST[sym]}.json`) as { data?: { t: string; close?: number }[] } | null
    if (data?.data?.length) {
      pts = data.data
        .filter(x => typeof x.close === 'number' && (x.close as number) > 0)
        .map(x => ({ ts: Date.parse(x.t), value: x.close as number, source: 'iranmarket' }))
        .filter(p => Number.isFinite(p.ts))
    }
  }
  if (!pts.length && CG_IDS[sym]) {
    const data = await getJsonAny(`https://api.coingecko.com/api/v3/coins/${CG_IDS[sym]}/market_chart?vs_currency=usd&days=365`, 9000) as { prices?: [number, number][] } | null
    if (data?.prices?.length) {
      pts = data.prices.map(([ts, v]) => ({ ts: Math.round(ts), value: v, source: 'coingecko' }))
    }
  }
  if (pts.length) {
    try { localStorage.setItem(HIST_PREFIX + sym, JSON.stringify({ day: todayStr(), pts })) } catch { /* ignore */ }
  }
  return pts
}

async function intradayPoints(): Promise<Record<string, PriceHistoryPoint[]>> {
  const out: Record<string, PriceHistoryPoint[]> = {}
  // نرخ‌سنج: نقاط ۱۰ دقیقه‌ای امروز
  const intra = await getJsonAny('https://nerkh.jahankhahan.shop/data/intraday.json') as {
    series?: Record<string, { points?: [string, number][] }>
  } | null
  if (intra?.series) {
    const g = dateToJalali(todayISO())
    const iso = todayISO()
    void g
    for (const [key, sym] of Object.entries(NS_INTRADAY)) {
      const s = intra.series[key]
      if (!s?.points?.length) continue
      const pts: PriceHistoryPoint[] = []
      for (const [hhmm, v] of s.points) {
        if (typeof v !== 'number' || !(v > 0)) continue
        const ts = Date.parse(`${iso}T${hhmm}:00+03:30`)
        if (Number.isFinite(ts)) pts.push({ ts, value: v, source: 'nerkhsanj' })
      }
      if (pts.length) out[sym] = pts
    }
  }
  // CoinGecko: ساعتی برای ۲۴ ساعت اخیر
  for (const [sym, id] of Object.entries(CG_IDS)) {
    const data = await getJsonAny(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=1`, 8000) as { prices?: [number, number][] } | null
    if (data?.prices?.length) {
      out[sym] = data.prices.map(([ts, v]) => ({ ts: Math.round(ts), value: v, source: 'coingecko' }))
    }
  }
  return out
}

/** دریافت تاریخچهٔ واقعی همهٔ نمادها و ادغام در کش سیستم (IndexedDB + localStorage) */
export async function backfillHistory(force = false): Promise<void> {
  if (backfillPromise) return backfillPromise
  try {
    if (!force) {
      const last = Number(localStorage.getItem(HIST_KEY) || 0)
      if (Date.now() - last < 2 * 3600 * 1000) return
    }
  } catch { /* ignore */ }

  backfillPromise = (async () => {
    const intra = await intradayPoints()
    const db = getDB()
    const h: Record<string, PriceHistoryPoint[]> = { ...(db.priceHistory ?? {}) }
    let changed = false

    const syms = SYMBOLS.map(s => s.sym)
    // روزانه‌ها را موازی بگیر (کش روزانهٔ هر نماد در localStorage)
    const results = await Promise.all(syms.map(async sym => ({ sym, pts: await dailyHistory(sym) })))
    for (const { sym, pts } of results) {
      const merged: PriceHistoryPoint[] = [...(h[sym] ?? []), ...pts, ...(intra[sym] ?? [])]
      if (!merged.length) continue
      // حذف تکراری‌ها: نقاط درون‌روزی با دقت ۱۰ دقیقه، روزانه‌ها بر اساس روز
      const map = new Map<number, PriceHistoryPoint>()
      for (const p of merged) {
        if (!(p.value > 0) || !Number.isFinite(p.ts)) continue
        const bucket = Math.round(p.ts / 600_000) * 600_000
        map.set(bucket, { ts: bucket, value: p.value, source: p.source || 'live' })
      }
      const arr = Array.from(map.values()).sort((a, b) => a.ts - b.ts).slice(-3500)
      h[sym] = arr
      changed = true
    }
    if (changed) updateDB({ priceHistory: h })
    try { localStorage.setItem(HIST_KEY, String(Date.now())) } catch { /* ignore */ }
  })()
  try {
    await backfillPromise
  } finally {
    backfillPromise = null
  }
}

export function historyFreshAt(): number {
  try { return Number(localStorage.getItem(HIST_KEY) || 0) } catch { return 0 }
}

export function fmtNum(n: number, digits = 0): string {
  const x = Number.isFinite(n) ? n : 0
  return toFaDigits(x.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 }))
}

export function fmtPrice(value: number | null, digits = 0): string {
  if (value == null) return '—'
  const d = value >= 1000 ? Math.min(digits, 0) : Math.min(digits, 2)
  return fmtNum(value, d) + ' '
}

export function fmtClock(ts: number): string {
  if (!ts) return '—'
  try {
    return toFaDigits(new Date(ts).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }))
  } catch {
    return '—'
  }
}

export function fmtAgo(ts: number): string {
  if (!ts) return '—'
  const diff = Math.max(0, Date.now() - ts)
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'همین حالا'
  if (m < 60) return `${toFaDigits(m)} دقیقه پیش`
  const h = Math.floor(m / 60)
  if (h < 24) return `${toFaDigits(h)} ساعت پیش`
  const d = Math.floor(h / 24)
  return `${toFaDigits(d)} روز پیش`
}

export type RangeKey = '24H' | '7D' | '1M' | '3M' | '6M' | '1Y' | 'ALL'
export const RANGES: { key: RangeKey; label: string; ms: number | null }[] = [
  { key: '24H', label: '۲۴ ساعت', ms: 24 * 3600e3 },
  { key: '7D', label: '۷ روز', ms: 7 * 24 * 3600e3 },
  { key: '1M', label: '۱ ماه', ms: 30 * 24 * 3600e3 },
  { key: '3M', label: '۳ ماه', ms: 90 * 24 * 3600e3 },
  { key: '6M', label: '۶ ماه', ms: 180 * 24 * 3600e3 },
  { key: '1Y', label: '۱ سال', ms: 365 * 24 * 3600e3 },
  { key: 'ALL', label: 'همه', ms: null },
]

export function sliceHistory(history: PriceHistoryPoint[], range: RangeKey, current?: { ts: number; value: number } | null): PriceHistoryPoint[] {
  const def = RANGES.find(r => r.key === range)
  const sorted = [...history].sort((a, b) => a.ts - b.ts)
  const now = Date.now()
  const ms = def?.ms ?? null
  let pts = ms ? sorted.filter(p => p.ts >= now - ms) : sorted
  if (current && current.value > 0) {
    const last = pts[pts.length - 1]
    if (!last || current.ts - last.ts > 60_000) pts = [...pts, { ts: current.ts, value: current.value, source: 'live' }]
  }
  return pts
}

// برای جلوگیری از هشدار import نشدن برخی ابزارها در نسخه‌های بعدی
export const _jalali = { jalaliToISO }
