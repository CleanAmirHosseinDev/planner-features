import { useEffect, useState, useCallback } from 'react'
import type { DBShape } from '../ports/storage'
import type { PriceQuote, PriceHistoryPoint, Asset } from '../types'
import type { Product } from '../types'
import { SYMBOLS, RETAIL_SOURCES, FX } from '../data/priceSources'
import { createProvider, sourceStatus } from '../ports/priceProvider'
import { toFaDigits } from '../lib/jalali'
import { fmtRial, rialToToman } from '../lib/money'
import { arbitrage, type CommodityDef } from '../lib/arbitrage'
import { updateDB } from '../store'
import { dateToJalali, formatJalali } from '../lib/jalali'

const provider = createProvider()

export default function MarketView({ db }: { db: DBShape }) {
  const [quotes, setQuotes] = useState<PriceQuote[]>([])
  const [loading, setLoading] = useState(false)
  const [lastFetch, setLastFetch] = useState<number>(0)
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const history = db.priceHistory as Record<string, PriceHistoryPoint[]>
  const products = (db.products as Product[]) ?? []
  const assets = (db.assets as Asset[]) ?? []

  const doFetch = useCallback(async () => {
    setLoading(true)
    const qs = await provider.fetchAll()
    setQuotes(qs)
    setLastFetch(Date.now())
    // record history
    const h = { ...(db.priceHistory as Record<string, PriceHistoryPoint[]>) }
    for (const q of qs) {
      if (q.ok && q.value > 0) {
        const arr = h[q.symbol] ?? []
        arr.push({ ts: q.ts, value: q.value, source: q.source })
        if (arr.length > 500) arr.splice(0, arr.length - 500)
        h[q.symbol] = arr
      }
    }
    updateDB({ priceHistory: h })
    setLoading(false)
  }, [db.priceHistory])

  useEffect(() => { void doFetch() }, [doFetch])

  const status = sourceStatus(quotes)

  // arbitrage state
  const [arItem, setArItem] = useState('')
  const [arDate, setArDate] = useState('')
  const [arPrice, setArPrice] = useState(0)
  const [arCom, setArCom] = useState('gold24')
  const [arNow] = useState(0)
  const [arResult, setArResult] = useState<ReturnType<typeof arbitrage> | null>(null)

  const comNow = quotes.find(q => q.symbol === arCom && q.ok)
  const comPriceNow = comNow ? comNow.value : arNow

  const runArb = () => {
    if (!arItem || !arDate || arPrice <= 0) return
    const def: CommodityDef = {
      symbol: arCom,
      name: SYMBOLS.find(s => s.sym === arCom)?.name ?? arCom,
      unit: ''
    }
    // commodity price at purchase: use history if available, else user input
    const hist = history[arCom] ?? []
    const atPurchase = hist.length ? hist.reduce((best, p) =>
      Math.abs(p.ts - new Date(arDate).getTime()) < Math.abs(best.ts - new Date(arDate).getTime()) ? p : best
    ).value : arPrice
    const res = arbitrage({
      purchasedItem: arItem,
      purchaseDateISO: arDate,
      purchasePriceToman: arPrice,
      commodity: def,
      commodityPriceAtPurchaseToman: atPurchase,
      commodityPriceNowToman: comPriceNow
    })
    setArResult(res)
  }

  return (
    <>
      <div className="nav">
        <button className="on" onClick={() => {}}>نرخ‌ها</button>
        <button onClick={() => document.getElementById('arb')?.scrollIntoView()}>آرбитراژ</button>
        <button onClick={() => document.getElementById('prod')?.scrollIntoView()}>کالا</button>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>بازار و نرخ‌ها</h3>
          <div>
            <button className="btn sm" onClick={() => void doFetch()} disabled={loading}>{loading ? '…' : '↻ به‌روزرسانی'}</button>
            {lastFetch > 0 && <span className="note" style={{ marginInlineStart: 8 }}>آخرین: {new Date(lastFetch).toLocaleTimeString('fa-IR')}</span>}
          </div>
        </div>
        <p className="note">منابع: {SYMBOLS.length} نماد · {Object.entries(status).filter(([, v]) => v.ok > 0).map(([k]) => k).join(', ') || 'در حال تلاش…'}</p>
        <table style={{ marginTop: 8 }}>
          <tr><th>نماد</th><th>قیمت</th><th>واحد</th><th>منبع</th><th>وضعیت</th></tr>
          {quotes.length === 0 && <tr><td colSpan={5} className="n">در حال بارگذاری…</td></tr>}
          {SYMBOLS.map(s => {
            const q = quotes.find(x => x.symbol === s.sym)
            return (
              <tr key={s.sym}>
                <td>{s.name}</td>
                <td className="mono">{q && q.ok ? toFaDigits(Math.round(q.value).toLocaleString('en-US')) : '—'}</td>
                <td>{s.unit}</td>
                <td>{q?.source ?? '—'}</td>
                <td>{q ? (q.ok ? <span className="pos">✓</span> : <span className="neg">✗ {q.error}</span>) : <span className="warn">…</span>}</td>
              </tr>
            )
          })}
        </table>
      </div>

      <div className="card" id="arb">
        <h3>ماشین‌حساب آرбитраژ (اگر… می‌خریدم)</h3>
        <p className="note">مثال: یخچال ۱۴۹ میلیون خریدم، اگر همان پول طلا می‌خریدم الان چقدر بود؟</p>
        <label className="f"><span>کالای خریداری‌شده</span><input type="text" value={arItem} onChange={e => setArItem(e.target.value)} placeholder="یخچال LG" style={{ maxWidth: 160 }} /></label>
        <label className="f"><span>تاریخ خرید</span><input type="date" value={arDate} onChange={e => setArDate(e.target.value)} /></label>
        <label className="f"><span>قیمت خرید (تومان)</span><input type="number" value={arPrice || ''} onChange={e => setArPrice(+e.target.value || 0)} /></label>
        <label className="f"><span>کامودیتی جایگزین</span>
          <select value={arCom} onChange={e => setArCom(e.target.value)}>
            {SYMBOLS.filter(s => ['gold24','gold18','silver','usd','tether','btc','eth','coin-imami'].includes(s.sym)).map(s => (
              <option key={s.sym} value={s.sym}>{s.name}</option>
            ))}
          </select>
        </label>
        <button className="btn ac" onClick={runArb}>محاسبه</button>
        {arResult && (
          <div className="k" style={{ margin: '10px 0 0' }}>
            <div><b>{fmtRial(arResult.commodityValueNow, unit)}</b><span>ارزش کامودیتی الان</span></div>
            <div><b className={arResult.gainPct >= 0 ? 'pos' : 'neg'}>{toFaDigits(arResult.gainPct)}٪</b><span>سود اگر آن را می‌خریدم</span></div>
            <div><b>{fmtRial(arResult.netComparison, unit)}</b><span>مقایسهٔ خالص با کالای فعلی</span></div>
            <div><b>{arResult.winner}</b><span>برنده</span></div>
          </div>
        )}
      </div>

      <div className="card" id="prod">
        <h3>مقایسهٔ قیمت کالا بین کشورها</h3>
        <p className="note">فهرست محصولات قابل‌افزودن: {products.length} · فروشگاه‌ها: {RETAIL_SOURCES.length}</p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
          {RETAIL_SOURCES.map(r => (
            <span key={r.id} className="tag">{r.name} · {r.country} · {FX[r.currency]?.symbol ?? r.currency}</span>
          ))}
        </div>
        <p className="note">برای هر محصول، قیمت را از هر فروشگاه به‌صورت دستی وارد کنید (خرید آنلاین مستقیم از سایت‌های خارجی نیاز به VPN/پروکسی دارد و از داخل مرورگر امکان‌پذیر نیست). بعد، سیستم با نرخ ارز فعلی همه را به تومان تبدیل و مقایسه می‌کند.</p>
        <ProductCompare products={products} quotes={quotes} unit={unit} />
      </div>

      {assets.length > 0 && (
        <div className="card">
          <h3>دارایی‌های ثبت‌شده</h3>
          <table>
            <tr><th>نام</th><th>مقدار</th><th>ارزش</th><th>تاریخ</th></tr>
            {assets.map(a => (
              <tr key={a.id}><td>{a.name}</td><td>{toFaDigits(a.quantity)} {a.unit}</td><td>{fmtRial(a.valueAt, unit)}</td><td>{formatJalali(dateToJalali(a.date))}</td></tr>
            ))}
          </table>
        </div>
      )}
    </>
  )
}

function ProductCompare({ products, quotes, unit }: { products: Product[]; quotes: PriceQuote[]; unit: 'toman'|'rial' }) {
  const [pid, setPid] = useState('')
  const [prices, setPrices] = useState<Record<string, { price: number; cur: string }>>({})
  const usd = quotes.find(q => q.symbol === 'usd' && q.ok)?.value ?? 0
  const eur = usd > 0 ? usd * 0.92 : 0 // approx, real would need EUR source
  const fxRate: Record<string, number> = { USD: usd, EUR: eur, JPY: usd / 155, CNY: usd / 7.2 }

  const rows = Object.entries(prices).map(([sid, p]) => {
    const src = RETAIL_SOURCES.find(r => r.id === sid)
    if (!src) return null
    const rate = fxRate[p.cur] ?? 1
    const toman = Math.round(p.price * rate)
    return { sid, name: src.name, country: src.country, cur: p.cur, foreign: p.price, toman }
  }).filter(Boolean) as { sid: string; name: string; country: string; cur: string; foreign: number; toman: number }[]

  const min = rows.length ? Math.min(...rows.map(r => r.toman)) : 0

  return (
    <div style={{ marginTop: 10 }}>
      <label className="f"><span>محصول</span>
        <select value={pid} onChange={e => { setPid(e.target.value); setPrices({}) }} style={{ maxWidth: 200 }}>
          <option value="">— انتخاب —</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <button className="btn sm" onClick={() => {
        const entry = RETAIL_SOURCES[Math.floor(Math.random() * RETAIL_SOURCES.length)]
        setPrices(prev => ({ ...prev, [entry.id]: { price: 0, cur: entry.currency } }))
      }}>+ افزودن فروشگاه</button>
      {pid && Object.keys(prices).length > 0 && (
        <table style={{ marginTop: 8 }}>
          <tr><th>فروشگاه</th><th>کشور</th><th>قیمت</th><th>ارز</th><th>معادل تومان</th></tr>
          {rows.map(r => (
            <tr key={r.sid}>
              <td>{r.name}</td>
              <td>{r.country}</td>
              <td className="mono">{toFaDigits(Math.round(r.foreign).toLocaleString('en-US'))}</td>
              <td>{r.cur}</td>
              <td className={r.toman === min ? 'pos' : ''}>{r.toman > 0 ? fmtRial(rialToToman(r.toman) * 10, unit) : '—'}{r.toman === min ? ' ← ارزان‌ترین' : ''}</td>
            </tr>
          ))}
        </table>
      )}
    </div>
  )
}
