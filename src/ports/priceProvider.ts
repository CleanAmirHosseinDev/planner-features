import type { PriceQuote, PriceHistoryPoint } from '../types'
import { SYMBOLS, type SymbolDef } from '../data/priceSources'

export interface PriceProvider {
  fetch(symbol: string): Promise<PriceQuote>
  fetchAll(force?: boolean): Promise<PriceQuote[]>
  getHistory(symbol: string, history: Record<string, PriceHistoryPoint[]>): PriceHistoryPoint[]
}

interface NerkharaItem { id: string; price: number; change_pct?: number | null; updated_utc?: string }
interface NerkhsanjData { rates: Record<string, number>; change: Record<string, number>; usd?: { ounce?: number; 'silver-ounce'?: number }; ts: number }
interface IranMarketItem { price: number; change_pct?: number | null; currency: string; ts: number }

interface Bundle {
  nerkhara: Map<string, NerkharaItem>
  nerkhsanj: NerkhsanjData | null
  iranmarket: Map<string, IranMarketItem>
  cg: Record<string, number>
  at: number
}

const NERKHARA_URL = 'https://nerkhara.com/api/v1/latest.json'
const NERKHSANJ_URL = 'https://nerkh.jahankhahan.shop/data/live.json'
const IRANMARKET_URL = 'https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json'
const CG_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd'

const NK: Record<string, string> = {
  usd: 'usd', eur: 'eur', tether: 'usdt', gold24: 'gold-24k', gold18: 'gold-18k',
  'coin-imami': 'coin-emami', silver: 'silver-999', 'oz-gold': 'xau', 'oz-silver': 'xag',
  oil: 'brent', btc: 'btc', eth: 'eth',
}
const NS: Record<string, string> = {
  usd: 'dollar', eur: 'euro', tether: 'tether', gold24: 'gold24', gold18: 'gold',
  'coin-imami': 'coin', silver: 'silver',
}
const IM: Record<string, string> = {
  usd: 'USD_IRR_FREE', eur: 'EUR_IRR_FREE', tether: 'USDT_IRR', gold24: 'GOLD_24K_IRR', gold18: 'GOLD_18K_IRR',
  'coin-imami': 'COIN_EMAMI_IRR', silver: 'SILVER_999_IRR',
  'oz-gold': 'XAU_USD', 'oz-silver': 'SILVER', oil: 'BRENT_USD', gas: 'ENERGY_NATURAL_GAS',
  copper: 'BASE_GLOBAL_COPPER', aluminum: 'ALUMINIUM', zinc: 'ZINC', nickel: 'NICKEL', lead: 'LEAD', tin: 'TIN',
  bourse: 'BOURSE',
  wheat: 'COMMODITY_US_WHEAT', corn: 'COMMODITY_CORN', soybeans: 'COMMODITY_SOYBEANS', rice: 'COMMODITY_ROUGH_RICE',
  oats: 'COMMODITY_OATS', cotton: 'COMMODITY_COTTON', coffee: 'COMMODITY_LONDON_COFFEE', cocoa: 'COMMODITY_US_COCOA',
  sugar: 'COMMODITY_US_SUGAR_NO11', cattle: 'COMMODITY_LIVE_CATTLE', milk: 'COMMODITY_MILK',
}

async function fetchJson<T>(url: string, timeoutMs = 9000): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return (await r.json()) as T
  } finally {
    clearTimeout(t)
  }
}

let bundle: Bundle | null = null
let bundlePromise: Promise<Bundle> | null = null
const BUNDLE_TTL = 45_000

function parseUtc(s?: string, fallback = Date.now()): number {
  if (!s) return fallback
  const withZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : s + 'Z'
  const t = Date.parse(withZone)
  return Number.isFinite(t) ? t : fallback
}

async function loadBundle(force = false): Promise<Bundle> {
  if (!force && bundle && Date.now() - bundle.at < BUNDLE_TTL) return bundle
  if (bundlePromise && !force) return bundlePromise
  bundlePromise = (async () => {
    const [nkRes, nsRes, imRes, cgRes] = await Promise.allSettled([
      fetchJson<{ items?: NerkharaItem[] }>(NERKHARA_URL),
      fetchJson<{ rates?: Record<string, number>; change?: Record<string, number>; usd?: { ounce?: number; 'silver-ounce'?: number } }>(NERKHSANJ_URL),
      fetchJson<{ data?: { categories?: Record<string, { symbol: string; price: number; change_pct?: number | null; currency?: string; timestamp?: string }[]> } }>(IRANMARKET_URL),
      fetchJson<Record<string, { usd?: number }>>(CG_URL, 6000),
    ])

    const nerkhara = new Map<string, NerkharaItem>()
    if (nkRes.status === 'fulfilled' && Array.isArray(nkRes.value.items)) {
      for (const it of nkRes.value.items) if (it && it.id && typeof it.price === 'number') nerkhara.set(it.id, it)
    }

    let nerkhsanj: NerkhsanjData | null = null
    if (nsRes.status === 'fulfilled' && nsRes.value && nsRes.value.rates) {
      nerkhsanj = {
        rates: nsRes.value.rates,
        change: nsRes.value.change ?? {},
        usd: nsRes.value.usd,
        ts: Date.now(),
      }
    }

    const iranmarket = new Map<string, IranMarketItem>()
    if (imRes.status === 'fulfilled' && imRes.value?.data?.categories) {
      for (const list of Object.values(imRes.value.data.categories)) {
        if (!Array.isArray(list)) continue
        for (const it of list) {
          if (!it || !it.symbol || typeof it.price !== 'number' || !(it.price > 0)) continue
          if (!iranmarket.has(it.symbol)) {
            iranmarket.set(it.symbol, {
              price: it.price,
              change_pct: it.change_pct,
              currency: it.currency || 'USD',
              ts: parseUtc(it.timestamp),
            })
          }
        }
      }
    }

    const cg: Record<string, number> = {}
    if (cgRes.status === 'fulfilled' && cgRes.value) {
      if (cgRes.value.bitcoin?.usd) cg.btc = cgRes.value.bitcoin.usd
      if (cgRes.value.ethereum?.usd) cg.eth = cgRes.value.ethereum.usd
    }

    bundle = { nerkhara, nerkhsanj, iranmarket, cg, at: Date.now() }
    return bundle
  })()
  try {
    return await bundlePromise
  } finally {
    bundlePromise = null
  }
}

const ok = (symbol: string, source: string, value: number, currency: string, ts: number, change24?: number | null): PriceQuote => ({
  symbol, source, value, currency, ts: ts || Date.now(), ok: true, change24: change24 ?? null,
})

function fromNerkhara(def: SymbolDef, b: Bundle): PriceQuote | null {
  const id = NK[def.sym]
  if (!id) return null
  const it = b.nerkhara.get(id)
  if (!it || !(it.price > 0)) return null
  return ok(def.sym, 'nerkhara', it.price, def.currency, parseUtc(it.updated_utc), it.change_pct)
}

function fromNerkhsanj(def: SymbolDef, b: Bundle): PriceQuote | null {
  const ns = b.nerkhsanj
  if (!ns) return null
  if (def.sym === 'oz-gold' && ns.usd?.ounce) return ok(def.sym, 'nerkhsanj', ns.usd.ounce, 'USD', ns.ts, null)
  if (def.sym === 'oz-silver' && ns.usd?.['silver-ounce']) return ok(def.sym, 'nerkhsanj', ns.usd['silver-ounce'], 'USD', ns.ts, null)
  const key = NS[def.sym]
  if (!key) return null
  const v = ns.rates[key]
  if (!(v > 0)) return null
  return ok(def.sym, 'nerkhsanj', v, def.currency, ns.ts, ns.change[key] ?? null)
}

function fromIranMarket(def: SymbolDef, b: Bundle): PriceQuote | null {
  const sym = IM[def.sym]
  if (!sym) return null
  const it = b.iranmarket.get(sym)
  if (!it || !(it.price > 0)) return null
  return ok(def.sym, 'iranmarket', it.price, def.currency, it.ts, it.change_pct)
}

function fromCoinGecko(def: SymbolDef, b: Bundle): PriceQuote | null {
  const v = b.cg[def.sym]
  if (!(v > 0)) return null
  return ok(def.sym, 'coingecko', v, 'USD', Date.now(), null)
}

function buildQuote(def: SymbolDef, b: Bundle): PriceQuote {
  for (const src of def.sources) {
    let q: PriceQuote | null = null
    try {
      if (src === 'nerkhara') q = fromNerkhara(def, b)
      else if (src === 'nerkhsanj') q = fromNerkhsanj(def, b)
      else if (src === 'iranmarket') q = fromIranMarket(def, b)
      else if (src === 'coingecko') q = fromCoinGecko(def, b)
    } catch { q = null }
    if (q && q.ok && q.value > 0) return q
  }
  return { symbol: def.sym, source: '', value: 0, currency: def.currency, ts: Date.now(), ok: false, error: 'در هیچ منبعی نرخ در دسترس نبود' }
}

export function createProvider(): PriceProvider {
  return {
    async fetch(symbol: string): Promise<PriceQuote> {
      const def = SYMBOLS.find(s => s.sym === symbol)
      if (!def) return { symbol, source: '', value: 0, currency: 'IRR', ts: Date.now(), ok: false, error: 'unknown symbol' }
      const b = await loadBundle()
      return buildQuote(def, b)
    },
    async fetchAll(force = false): Promise<PriceQuote[]> {
      const b = await loadBundle(force)
      return SYMBOLS.map(def => buildQuote(def, b))
    },
    getHistory(symbol, history) {
      return history[symbol] ?? []
    }
  }
}

export function sourceStatus(quotes: PriceQuote[]): Record<string, { ok: number; fail: number }> {
  const st: Record<string, { ok: number; fail: number }> = {}
  for (const q of quotes) {
    const key = q.source || 'unknown'
    if (!st[key]) st[key] = { ok: 0, fail: 0 }
    if (q.ok) st[key].ok++
    else st[key].fail++
  }
  return st
}
