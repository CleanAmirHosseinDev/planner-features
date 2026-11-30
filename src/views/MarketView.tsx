import { useEffect, useState, useCallback } from 'react'
import type { DBShape } from '../ports/storage'
import type { PriceQuote, PriceHistoryPoint, Asset, Product } from '../types'
import { SYMBOLS, RETAIL_SOURCES } from '../data/priceSources'
import { createProvider } from '../ports/priceProvider'
import { toFaDigits, dateToJalali, formatJalali } from '../lib/jalali'
import { fmtRial, rialToToman } from '../lib/money'
import { arbitrage, type CommodityDef, type ArbitrageResult } from '../lib/arbitrage'
import { updateDB } from '../store'
import { Field } from '../components/Field'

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
    const h = { ...(db.priceHistory as Record<string, PriceHistoryPoint[]>) }
    for (const q of qs) {
      if (q.ok && q.value > 0) {
        const arr = h[q.symbol] ?? []
        // dedupe: only add if > 1 hour from last
        const last = arr[arr.length - 1]
        if (!last || q.ts - last.ts > 3600000) {
          arr.push({ ts: q.ts, value: q.value, source: q.source })
          if (arr.length > 1000) arr.splice(0, arr.length - 1000)
          h[q.symbol] = arr
        }
      }
    }
    updateDB({ priceHistory: h })
    setLoading(false)
  }, [db.priceHistory])

  useEffect(() => { void doFetch() }, [doFetch])

  // arbitrage state
  const [arItem, setArItem] = useState('')
  const [arDate, setArDate] = useState('')
  const [arPrice, setArPrice] = useState(0)
  const [arCom, setArCom] = useState('gold24')
  const [arNow, setArNow] = useState(0)
  const [arResult, setArResult] = useState<ArbitrageResult | null>(null)
  const [arHistory, setArHistory] = useState<{ ts: number; value: number; gainPct: number }[]>([])

  const comNow = quotes.find(q => q.symbol === arCom && q.ok)
  const comPriceNow = comNow ? comNow.value : arNow

  const runArb = () => {
    if (!arItem || !arDate || arPrice <= 0) return
    const def: CommodityDef = {
      symbol: arCom,
      name: SYMBOLS.find(s => s.sym === arCom)?.name ?? arCom,
      unit: ''
    }
    const hist = history[arCom] ?? []
    const purchaseTs = new Date(arDate).getTime()
    // find closest history point to purchase date
    const atPurchase = hist.length
      ? hist.reduce((best, p) =>
          Math.abs(p.ts - purchaseTs) < Math.abs(best.ts - purchaseTs) ? p : best
        ).value
      : arPrice // fallback: assume same as purchase price
    const res = arbitrage({
      purchasedItem: arItem,
      purchaseDateISO: arDate,
      purchasePriceToman: arPrice,
      commodity: def,
      commodityPriceAtPurchaseToman: atPurchase,
      commodityPriceNowToman: comPriceNow
    })
    setArResult(res)
    // build history P&L curve
    const qty = arPrice / atPurchase
    const curve = hist
      .filter(p => p.ts >= purchaseTs)
      .map(p => ({
        ts: p.ts,
        value: p.value,
        gainPct: atPurchase > 0 ? Math.round(((qty * p.value - arPrice) / arPrice) * 100) : 0
      }))
    if (comPriceNow > 0) curve.push({ ts: Date.now(), value: comPriceNow, gainPct: res.gainPct })
    setArHistory(curve)
  }

  return (
    <>
      <div className="nav">
        <button className="on">نرخ‌ها</button>
        <button onClick={() => document.getElementById('arb')?.scrollIntoView()}>آرбитраژ</button>
        <button onClick={() => document.getElementById('prod')?.scrollIntoView()}>کالا</button>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>بازار و نرخ‌ها</h3>
          <div>
            <button className="btn sm" onClick={() => void doFetch()} disabled={loading}>{loading ? 'در حال…' : '↻ به‌روزرسانی'}</button>
            {lastFetch > 0 && <span className="note" style={{ marginInlineStart: 8 }}>آخرین: {new Date(lastFetch).toLocaleTimeString('fa-IR')}</span>}
          </div>
        </div>
        <p className="help">مقادیر از چند منبع (okapi, coingecko, bonbast, tgju, kitco) با fallback. اگر همه افتاد، آخرین مقدار کش ۳روزه نمایش داده می‌شود.</p>
        <table style={{ marginTop: 8 }}>
          <tr><th>نماد</th><th>قیمت</th><th>واحد</th><th>منبع</th><th>وضعیت</th></tr>
          {SYMBOLS.map(s => {
            const q = quotes.find(x => x.symbol === s.sym)
            return (
              <tr key={s.sym}>
                <td>{s.name}</td>
                <td className="mono">{q && q.ok ? toFaDigits(Math.round(q.value).toLocaleString('en-US')) : '—'}</td>
                <td>{s.unit}</td>
                <td>{q?.source ?? '—'}</td>
                <td>{q ? (q.ok ? <span className="pos">✓</span> : <span className="neg">✗</span>) : <span className="warn">…</span>}</td>
              </tr>
            )
          })}
        </table>
      </div>

      <div className="card" id="arb">
        <h3>ماشین‌حساب آرбитраژ (اگر… می‌خریدم)</h3>
        <p className="help">مثال: یخچال ۱۴۹ میلیون در شهریور ۱۴۰۵ خریدم. اگر همان پول طلا می‌خریدم، از آن تاریخ تا امروز چقدر سود/ضرر بودم؟ نمودار P&L از تاریخ خرید تا امروز را می‌بینید.</p>
        <Field label="کالای خریداری‌شده" help="نام کالا (مثلا یخچال LG، ماشین لباسشویی بوش)">
          <input type="text" value={arItem} onChange={e => setArItem(e.target.value)} placeholder="یخچال LG" />
        </Field>
        <Field label="تاریخ خرید" help="متقویم میلادی؛ سیستم به شمسی تبدیل می‌کند">
          <input type="date" value={arDate} onChange={e => setArDate(e.target.value)} />
        </Field>
        <Field label="قیمت خرید (تومان)" help="مبلغی که برای این کالا پرداخت کردی">
          <input type="number" value={arPrice || ''} onChange={e => setArPrice(+e.target.value || 0)} placeholder="149000000" />
        </Field>
        <Field label="کامودیتی جایگزین" help="اگر به‌جای این کالا، فلان دارایی را می‌خریدم">
          <select value={arCom} onChange={e => setArCom(e.target.value)}>
            {SYMBOLS.filter(s => ['gold24','gold18','silver','usd','tether','btc','eth','coin-imami','oz-gold','oz-silver'].includes(s.sym)).map(s => (
              <option key={s.sym} value={s.sym}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="قیمت کامودیتی الان (تومان/واحد)" help="اگر قیمت زنده در بالا نبود، دستی وارد کن">
          <input type="number" value={arNow || ''} onChange={e => setArNow(+e.target.value || 0)} placeholder={comNow ? String(Math.round(comNow.value)) : ''} />
        </Field>
        <button className="btn ac" style={{ marginTop: 8 }} onClick={runArb}>محاسبه + نمودار</button>
        {arResult && (
          <>
            <div className="k" style={{ margin: '10px 0 0' }}>
              <div><b>{fmtRial(arResult.commodityValueNow, unit)}</b><span>ارزش کامودیتی الان</span></div>
              <div><b className={arResult.gainPct >= 0 ? 'pos' : 'neg'}>{toFaDigits(arResult.gainPct)}٪</b><span>سود از تاریخ خرید تا امروز</span></div>
              <div><b>{fmtRial(arResult.netComparison, unit)}</b><span>مقایسهٔ خالص با کالای فعلی</span></div>
              <div><b>{arResult.winner}</b><span>برنده</span></div>
            </div>
            {arHistory.length > 1 && <PnLChart data={arHistory} />}
            {arHistory.length <= 1 && (
              <p className="note">برای نمایش نمودار P&L، نیاز به دادهٔ قیمت تاریخی دارید. هر بار که «به‌روزرسانی» می‌زنید، یک نقطه در تاریخچه ذخیره می‌شود. بعد از چند روز/هفته نمودار پر می‌شود.</p>
            )}
          </>
        )}
      </div>

      <div className="card" id="prod">
        <h3>مقایسهٔ قیمت کالا بین کشورها</h3>
        <p className="help">نام و مشخصات کالا را می‌دهید، ما بر اساس هر کامودیتی/ارز، قیمت را از فروشگاه‌های مختلف می‌گیریم، مقایسه و به تومان تبدیل می‌کنیم. فعلا قیمت‌ها دستی وارد می‌شوند (خرید مستقیم از سایت‌های خارجی نیاز به VPN دارد).</p>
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

function PnLChart({ data }: { data: { ts: number; value: number; gainPct: number }[] }) {
  const W = 340, H = 140
  const n = data.length
  if (n < 2) return null
  const maxPct = Math.max(...data.map(d => Math.abs(d.gainPct)), 1)
  const pts = data.map((d, i) => {
    const x = 10 + (i / (n - 1)) * (W - 20)
    const y = H / 2 - (d.gainPct / maxPct) * (H / 2 - 10)
    return { x, y, d }
  })
  const path = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ')
  const area = `${path} L${pts[pts.length-1].x},${H/2} L${pts[0].x},${H/2} Z`
  const first = pts[0], last = pts[pts.length - 1]
  return (
    <div style={{ marginTop: 12 }}>
      <p className="note">روند سود/ضرر از تاریخ خرید تا امروز ({formatJalali(dateToJalali(new Date(first.d.ts).toISOString().slice(0,10)))} تا {formatJalali(dateToJalali(new Date(last.d.ts).toISOString().slice(0,10)))})</p>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', marginTop: 6 }}>
        <line x1="0" y1={H/2} x2={W} y2={H/2} stroke="var(--bd)" strokeDasharray="4 4" />
        <path d={area} fill={last.d.gainPct >= 0 ? 'var(--ring)' : 'rgba(248,113,113,0.1)'} />
        <path d={path} fill="none" stroke={last.d.gainPct >= 0 ? 'var(--ok)' : 'var(--bad)'} strokeWidth="2" />
        <circle cx={last.x} cy={last.y} r="3" fill={last.d.gainPct >= 0 ? 'var(--ok)' : 'var(--bad)'} />
        <text x={last.x} y={last.y - 8} fontSize="10" fill="var(--tx)" textAnchor="end">{toFaDigits(last.d.gainPct)}٪</text>
        <text x="4" y="12" fontSize="9" fill="var(--dim)">+{toFaDigits(maxPct)}٪</text>
        <text x="4" y={H-4} fontSize="9" fill="var(--dim)">-{toFaDigits(maxPct)}٪</text>
      </svg>
    </div>
  )
}

function ProductCompare({ products, quotes, unit }: { products: Product[]; quotes: PriceQuote[]; unit: 'toman'|'rial' }) {
  const [pid, setPid] = useState('')
  const [prices, setPrices] = useState<Record<string, { price: number; cur: string }>>({})
  const usd = quotes.find(q => q.symbol === 'usd' && q.ok)?.value ?? 0
  const fxRate: Record<string, number> = { USD: usd, EUR: usd * 0.92, JPY: usd / 155, CNY: usd / 7.2, IRR: 10 }

  const rows = Object.entries(prices).map(([sid, p]) => {
    const src = RETAIL_SOURCES.find(r => r.id === sid)
    if (!src) return null
    const rate = fxRate[p.cur] ?? 1
    const toman = Math.round(p.price * rate)
    return { sid, name: src.name, country: src.country, cur: p.cur, foreign: p.price, toman }
  }).filter(Boolean) as { sid: string; name: string; country: string; cur: string; foreign: number; toman: number }[]

  const min = rows.length ? Math.min(...rows.map(r => r.toman)) : 0
  const [prodName, setProdName] = useState('')
  const [prodSpec, setProdSpec] = useState('')
  const [prodCat, setProdCat] = useState('')

  return (
    <div style={{ marginTop: 10 }}>
      <Field label="نام کالا" help="مثلا: تلویزیون سونی ۵۵ اینچ">
        <input type="text" value={prodName} onChange={e => setProdName(e.target.value)} placeholder="تلویزیون سونی 55" />
      </Field>
      <Field label="مشخصات" help="اندازه، مدل، ظرفیت…">
        <input type="text" value={prodSpec} onChange={e => setProdSpec(e.target.value)} placeholder='55" 4K' />
      </Field>
      <Field label="دسته" help="یخچال، تلویزیون، گوشی، ماشین…">
        <input type="text" value={prodCat} onChange={e => setProdCat(e.target.value)} placeholder="تلویزیون" />
      </Field>
      <Field label="از فهرست محصولات (اختیاری)" help="محصولات پیش‌فرض یا ثبت‌شده">
        <select value={pid} onChange={e => setPid(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="">— انتخاب —</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <button className="btn sm" style={{ marginTop: 6 }} onClick={() => {
        const entry = RETAIL_SOURCES[Math.floor(Math.random() * RETAIL_SOURCES.length)]
        setPrices(prev => ({ ...prev, [entry.id]: { price: 0, cur: entry.currency } }))
      }}>+ افزودن فروشگاه</button>
      {Object.keys(prices).length > 0 && (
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
      <p className="help" style={{ marginTop: 8 }}>فروشگاه‌ها: {RETAIL_SOURCES.map(r => r.name).join('، ')}</p>
    </div>
  )
}
