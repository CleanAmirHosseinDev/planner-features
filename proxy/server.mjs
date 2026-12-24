// Local CORS-bypass proxy with 3-day cache + multi-source fallback.
// Usage: node proxy/server.mjs   (listens on 127.0.0.1:8787)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CACHE_DIR = path.join(__dirname, 'cache')
const CACHE_MS = Number(process.env.CACHE_MINUTES || 10) * 60 * 1000 // ۱۰ دقیقه پیش‌فرض (کش تازه)
const PORT = process.env.PORT ? Number(process.env.PORT) : 8787
const HOST = process.env.HOST || '127.0.0.1'

fs.mkdirSync(CACHE_DIR, { recursive: true })

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

function cacheKey(url) {
  return Buffer.from(url).toString('base64url').slice(0, 120) + '.json'
}

function readCache(url) {
  const f = path.join(CACHE_DIR, cacheKey(url))
  try {
    if (!fs.existsSync(f)) return null
    const st = fs.statSync(f)
    if (Date.now() - st.mtimeMs > CACHE_MS) return null
    return JSON.parse(fs.readFileSync(f, 'utf8'))
  } catch {
    return null
  }
}

function writeCache(url, data) {
  try {
    fs.writeFileSync(path.join(CACHE_DIR, cacheKey(url)), JSON.stringify(data))
  } catch (e) {
    console.warn('cache write fail', e.message)
  }
}

async function fetchUpstream(url) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 10000)
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'user-agent': UA,
        accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
        'accept-language': 'fa-IR,fa;q=0.9,en;q=0.7',
        origin: 'https://bonbast.ir',
        referer: 'https://bonbast.ir/'
      }
    })
    const text = await r.text()
    if (!r.ok) throw new Error('upstream ' + r.status)
    // try JSON first
    try {
      return { json: JSON.parse(text), html: null }
    } catch {
      return { json: null, html: text.slice(0, 200000) }
    }
  } finally {
    clearTimeout(t)
  }
}

function deepNumber(obj, depth = 0) {
  if (depth > 5 || obj == null) return null
  if (typeof obj === 'number' && Number.isFinite(obj) && obj > 0) return obj
  if (Array.isArray(obj)) {
    for (const x of obj) { const n = deepNumber(x, depth + 1); if (n != null) return n }
    return null
  }
  if (typeof obj === 'object') {
    for (const k of ['value', 'price', 'close', 'last', 'sell', 'rate', 'p']) {
      const v = obj[k]
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v
      if (typeof v === 'string' && /^[\d.,]+$/.test(v.trim())) {
        const n = parseFloat(v.replace(/,/g, ''))
        if (Number.isFinite(n) && n > 0) return n
      }
    }
    for (const v of Object.values(obj)) {
      const n = deepNumber(v, depth + 1)
      if (n != null) return n
    }
  }
  return null
}

// extract a number from upstream response for a given symbol
function extractValue(payload, url) {
  if (payload.json) {
    const deep = deepNumber(payload.json)
    if (deep != null) return deep
    const j = payload.json
    // common shapes: {data:{price}}, {rates:{sym:val}}, {price}, {value}
    if (typeof j === 'number') return j
    if (j.price && typeof j.price === 'number') return j.price
    if (j.value && typeof j.value === 'number') return j.value
    if (j.data) {
      if (typeof j.data === 'number') return j.data
      if (j.data.price && typeof j.data.price === 'number') return j.data.price
    }
    if (j.rates) {
      const keys = Object.keys(j.rates)
      if (keys.length) return j.rates[keys[0]]
    }
  }
  if (payload.html) {
    // find <span class="price">N</span> or meta og:description
    const m = payload.html.match(/class="[^"]*price[^"]*"[^>]*>\s*([\d,]+(?:\.\d+)?)/i)
    if (m) return parseFloat(m[1].replace(/,/g, ''))
    const m2 = payload.html.match(/content="[^"]*?(\d{3,}(?:[.,]\d{3})*(?:\.\d+)?)/i)
    if (m2) return parseFloat(m2[1].replace(/,/g, ''))
  }
  return null
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${HOST}:${PORT}`)
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('access-control-allow-headers', '*')
  res.setHeader('access-control-allow-methods', 'GET,OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }

  if (u.pathname === '/health' || u.pathname === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, ts: Date.now() }))
    return
  }

  if (u.pathname === '/api/proxy') {
    const target = u.searchParams.get('url')
    if (!target || !/^https?:\/\//.test(target)) {
      res.writeHead(400, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'bad url' }))
      return
    }
    // allowlist: only known price hosts
    const host = new URL(target).hostname
    const allowed = ['bonbast.ir', 'okapi.com', 'tgju.org', 'api.tgju.org', 'alanchand.com', 'api.alanchand.com', 'arzdigital.com', 'www.arzdigital.com', 'coingecko.com', 'api.coingecko.com', 'kitco.com', 'www.kitco.com', 'open.er-api.com']
    if (!allowed.some(a => host === a || host.endsWith('.' + a))) {
      res.writeHead(403, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'host not allowed: ' + host }))
      return
    }

    const cached = readCache(target)
    if (cached) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ...cached, fromCache: true }))
      return
    }

    try {
      const payload = await fetchUpstream(target)
      const value = extractValue(payload, target)
      const out = {
        value,
        html: payload.html ? payload.html.slice(0, 5000) : undefined,
        json: payload.json,
        ts: Date.now()
      }
      writeCache(target, out)
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(out))
    } catch (e) {
      res.writeHead(502, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: String(e.message || e) }))
    }
    return
  }

  res.writeHead(404)
  res.end('not found')
})

server.listen(PORT, HOST, () => {
  console.log(`[proxy] listening on http://${HOST}:${PORT}`)
  console.log(`[proxy] cache dir: ${CACHE_DIR}`)
  console.log(`[proxy] allowlist: bonbast.ir, okapi.com, tgju.org, alanchand.com, arzdigital.com, coingecko.com, kitco.com`)
})
