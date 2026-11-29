import type { PriceQuote, PriceHistoryPoint } from '../types'
import { SYMBOLS, SOURCES, type SymbolDef } from '../data/priceSources'

export interface PriceProvider {
  // fetch latest quote for a symbol, trying sources in priority order
  fetch(symbol: string): Promise<PriceQuote>
  // fetch all symbols
  fetchAll(): Promise<PriceQuote[]>
  // record a history point (caller does persistence)
  getHistory(symbol: string, history: Record<string, PriceHistoryPoint[]>): PriceHistoryPoint[]
}

interface Fetcher {
  id: string
  name: string
  fetch: (sym: SymbolDef) => Promise<PriceQuote>
}

const PROXY = '/api/proxy'

async function getJSON(url: string, timeoutMs = 8000): Promise<unknown> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

// ---- individual fetchers ----
const coingeckoMap: Record<string, string> = {
  tether: 'tether', btc: 'bitcoin', eth: 'ethereum',
  'oz-gold': 'gold', 'oz-silver': 'silver'
}

const cg: Fetcher = {
  id: 'coingecko', name: 'CoinGecko',
  async fetch(sym) {
    const cid = coingeckoMap[sym.sym]
    if (!cid) throw new Error('no coingecko id')
    const data = (await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${cid}&vs_currencies=${sym.currency === 'USD' ? 'usd' : 'try'}`)) as Record<string, Record<string, number>>
    const v = data[cid]?.usd ?? data[cid]?.try
    if (v === undefined) throw new Error('no value')
    return { symbol: sym.sym, source: 'coingecko', value: v, currency: sym.currency === 'USD' ? 'USD' : 'TRY', ts: Date.now(), ok: true }
  }
}

// bonbast has no clean public JSON API; use proxy to scrape their page,
// or fall back to okapi which has JSON.
const okapi: Fetcher = {
  id: 'okapi', name: 'Okapi',
  async fetch(sym) {
    const data = (await getJSON(`https://api.okapi.com/v1/exchange-rates?symbol=${sym.sym}&currency=IRT`)) as { data?: { price?: number } }
    const v = data?.data?.price
    if (v === undefined) throw new Error('no okapi value')
    return { symbol: sym.sym, source: 'okapi', value: v, currency: 'TOMAN', ts: Date.now(), ok: true }
  }
}

// generic proxy fetcher: GET /api/proxy?url=<encoded> returns {value} or {html}
const proxyFetcher = (srcId: string, name: string): Fetcher => ({
  id: srcId, name,
  async fetch(sym) {
    const target = proxyUrlFor(srcId, sym)
    if (!target) throw new Error('no proxy url')
    const data = (await getJSON(`${PROXY}?url=${encodeURIComponent(target)}`)) as { value?: number; html?: string }
    if (data.value !== undefined) {
      return { symbol: sym.sym, source: srcId, value: data.value, currency: sym.currency, ts: Date.now(), ok: true }
    }
    if (data.html) {
      const v = scrapeNumber(data.html, sym.sym)
      if (v !== null) return { symbol: sym.sym, source: srcId, value: v, currency: sym.currency, ts: Date.now(), ok: true }
    }
    throw new Error('proxy no value')
  }
})

function proxyUrlFor(src: string, sym: SymbolDef): string | null {
  switch (src) {
    case 'bonbast':
      return `https://bonbast.ir/api/v1/rates?symbol=${sym.sym}`
    case 'tgju':
      return `https://tgju.org/api/${sym.sym}`
    case 'kitco':
      return `https://www.kitco.com/market/price/${sym.sym}`
    default:
      return null
  }
}

// very loose scraper: find first number near a keyword
function scrapeNumber(html: string, sym: string): number | null {
  const keys: Record<string, string[]> = {
    usd: ['dollar', 'دلار', 'usd'],
    'gold24': ['gold', 'طلای', '24'],
    'gold18': ['18'],
    'coin-imami': ['imami', 'امامی', 'skeh'],
  }
  const ks = keys[sym] ?? [sym]
  for (const k of ks) {
    const idx = html.toLowerCase().indexOf(k.toLowerCase())
    if (idx >= 0) {
      const slice = html.slice(idx, idx + 200)
      const m = slice.match(/(\d{2,}(?:[.,]\d{3})+(?:\.\d+)?)/)
      if (m) return parseFloat(m[1].replace(/,/g, ''))
    }
  }
  return null
}

const fetchers: Fetcher[] = [
  okapi,
  cg,
  proxyFetcher('bonbast', 'Bonbast'),
  proxyFetcher('tgju', 'TGJU'),
  proxyFetcher('kitco', 'Kitco'),
]

export function createProvider(): PriceProvider {
  return {
    async fetch(symbol: string): Promise<PriceQuote> {
      const def = SYMBOLS.find(s => s.sym === symbol)
      if (!def) return { symbol, source: '', value: 0, currency: 'IRR', ts: Date.now(), ok: false, error: 'unknown symbol' }
      let lastErr = ''
      for (const fid of def.sources) {
        const f = fetchers.find(x => x.id === fid)
        if (!f) continue
        try {
          const q = await f.fetch(def)
          if (q.ok && q.value > 0) return q
          lastErr = q.error ?? 'bad value'
        } catch (e) {
          lastErr = e instanceof Error ? e.message : String(e)
        }
      }
      return { symbol, source: '', value: 0, currency: def.currency, ts: Date.now(), ok: false, error: lastErr || 'all sources failed' }
    },
    async fetchAll(): Promise<PriceQuote[]> {
      const out: PriceQuote[] = []
      for (const s of SYMBOLS) {
        out.push(await this.fetch(s.sym))
      }
      return out
    },
    getHistory(symbol, history) {
      return history[symbol] ?? []
    }
  }
}

export function sourceStatus(quotes: PriceQuote[]): Record<string, { ok: number; fail: number }> {
  const st: Record<string, { ok: number; fail: number }> = {}
  for (const s of SOURCES) st[s.id] = { ok: 0, fail: 0 }
  for (const q of quotes) {
    const key = q.source || 'unknown'
    if (!st[key]) st[key] = { ok: 0, fail: 0 }
    if (q.ok) st[key].ok++
    else st[key].fail++
  }
  return st
}
