import { useEffect, useMemo, useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { PriceHistoryPoint } from '../types'
import { SYMBOLS } from '../data/priceSources'
import { OVERVIEW_SYMBOLS, COMMODITY_CATEGORIES, COMMODITIES } from '../data/commodities'
import {
  useQuotes, buildMarketRows, sliceHistory, backfillHistory, historyFreshAt, RANGES,
  fmtAgo, fmtClock, fmtNum, sourceName,
  type RangeKey, type MarketRow,
} from '../lib/marketData'
import { toFaDigits, dateToJalali, formatJalali, todayISO } from '../lib/jalali'
import { fmtRial } from '../lib/money'
import { downloadExcel, openPdfReport, downloadCSV } from '../lib/reportExport'
import { Icon, type IconName } from '../components/Icon'
import { QuoteCard } from '../components/QuoteCard'
import { AreaChart } from '../components/Charts'
import { toast } from '../components/Toast'
import ProductStudio from './market/ProductStudio'
import IranVsGlobal from './market/IranVsGlobal'
import RelationStudio from './market/RelationStudio'

type Section = 'overview' | 'explorer' | 'compare' | 'global' | 'relation'

const SECTIONS: { id: Section; label: string; ico: IconName }[] = [
  { id: 'overview', label: 'نمای کلی بازار', ico: 'dashboard' },
  { id: 'explorer', label: 'کاوش کامودیتی', ico: 'layers' },
  { id: 'compare', label: 'مقایسهٔ محصولات', ico: 'swap' },
  { id: 'global', label: 'ایران در برابر جهان', ico: 'globe' },
  { id: 'relation', label: 'رابطهٔ کالا و کامودیتی', ico: 'coins' },
]

function exportRowsOf(rows: MarketRow[]) {
  return rows.map(r => ({
    نماد: r.def.name,
    کد: r.def.sym,
    قیمت: r.ok ? Math.round((r.value ?? 0) * 100) / 100 : '—',
    واحد: r.def.unit,
    'تغییر ۲۴ ساعته (٪)': r.change24 ?? '—',
    منبع: r.ok ? sourceName(r.quote.source) : '—',
    'زمان به‌روزرسانی': r.ok ? new Date(r.quote.ts).toLocaleString('fa-IR') : '—',
    وضعیت: r.stale ? 'ذخیره‌شده' : r.ok ? 'زنده' : 'ناموجود',
  }))
}

export default function MarketView({ db }: { db: DBShape }) {
  const [section, setSection] = useState<Section>('overview')
  const { quotes, loading, lastFetch, refresh } = useQuotes()
  const history = (db.priceHistory ?? {}) as Record<string, PriceHistoryPoint[]>
  const [histAt, setHistAt] = useState<number>(() => historyFreshAt())

  // بارگذاری خودکار تاریخچهٔ واقعی (روزانه + درون‌روزی)
  useEffect(() => {
    let alive = true
    void backfillHistory().then(() => { if (alive) setHistAt(historyFreshAt()) })
    return () => { alive = false }
  }, [])

  const rows = useMemo(
    () => buildMarketRows(quotes, history, SYMBOLS.map(s => s.sym)),
    [quotes, history]
  )
  const rowMap = useMemo(() => {
    const m: Record<string, MarketRow> = {}
    for (const r of rows) m[r.def.sym] = r
    return m
  }, [rows])

  const okCount = rows.filter(r => r.ok && !r.stale).length
  const staleCount = rows.filter(r => r.stale).length
  const usdRate = rowMap['usd']?.ok ? rowMap['usd'].value : null

  const doRefresh = async () => {
    await refresh()
    await backfillHistory(true)
    setHistAt(historyFreshAt())
    if (quotes.some(q => q.ok)) toast('نرخ‌ها و تاریخچهٔ بازار به‌روزرسانی شد')
    else toast('دریافت نرخ زنده ناموفق بود؛ مقادیر ذخیره‌شده نمایش داده می‌شود', 'warn')
  }

  const exportMarket = async (kind: 'excel' | 'pdf' | 'csv') => {
    const data = exportRowsOf(rows)
    const file = `market-prices-${todayISO()}`
    if (kind === 'excel') {
      await downloadExcel(data, 'نرخ‌ها', `${file}.xlsx`)
      toast('خروجی اکسل نرخ‌ها آماده شد')
    } else if (kind === 'csv') {
      downloadCSV(data, `${file}.csv`)
      toast('خروجی CSV نرخ‌ها آماده شد')
    } else {
      const ok = openPdfReport({
        title: 'گزارش نرخ‌های بازار',
        subtitle: `منابع: نرخ‌آرا، نرخ‌سنج، Iran Market (TGJU)، CoinGecko — ${toFaDigits(okCount)} نرخ زنده`,
        kpis: OVERVIEW_SYMBOLS.filter(s => rowMap[s]?.ok).map(s => ({
          label: rowMap[s].def.name,
          value: `${fmtNum(rowMap[s].value ?? 0, (rowMap[s].value ?? 0) >= 1000 ? 0 : 2)} ${rowMap[s].def.unit}`,
        })),
        sections: [
          { title: 'جدول کامل نرخ‌ها', headers: Object.keys(data[0] ?? { پیام: '' }), rows: data.map(r => Object.values(r) as (string | number)[]) },
        ],
        footerNote: 'نرخ‌ها زنده و از منابع عمومی بازار هستند؛ در صورت قطع دسترسی، آخرین مقدار ذخیره‌شده نمایش داده می‌شود.',
      })
      if (!ok) toast('مرورگر اجازهٔ باز کردن پنجرهٔ چاپ را نداد', 'warn')
    }
  }

  return (
    <>
      <div className="market-top">
        <div>
          <h3 style={{ fontSize: 19, margin: 0 }}>داشبورد تحلیل بازار</h3>
          <p className="note">
            نرخ‌ها از چند منبع ایرانی و جهانی به‌صورت زنده و با جایگزینی خودکار دریافت می‌شوند: نرخ‌آرا، نرخ‌سنج، Iran Market (TGJU) و CoinGecko.
            تاریخچهٔ واقعی (روزانه و درون‌روزی) به‌صورت خودکار بارگذاری می‌شود.
            {histAt > 0 && <> آخرین بارگذاری تاریخچه: {fmtAgo(histAt)}.</>}
          </p>
        </div>
        <div className="btn-row">
          <div className="market-status">
            <span><span className={`dot ${okCount > 0 ? '' : 'off'}`} />{toFaDigits(okCount)} نرخ زنده</span>
            {staleCount > 0 && <span>{toFaDigits(staleCount)} نرخ ذخیره‌شده</span>}
            {lastFetch > 0 && <span>آخرین دریافت: {toFaDigits(new Date(lastFetch).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }))}</span>}
          </div>
          <button className="btn ac" onClick={() => void doRefresh()} disabled={loading}>
            {loading ? <span className="spinner" /> : <Icon name="refresh" size={16} />}
            {loading ? 'در حال دریافت…' : 'به‌روزرسانی نرخ‌ها'}
          </button>
          <button className="btn sm" onClick={() => void exportMarket('excel')} title="خروجی اکسل نرخ‌ها"><Icon name="download" size={14} /> اکسل</button>
          <button className="btn sm" onClick={() => void exportMarket('csv')} title="خروجی CSV">CSV</button>
          <button className="btn sm" onClick={() => void exportMarket('pdf')} title="خروجی PDF"><Icon name="report" size={14} /> PDF</button>
        </div>
      </div>

      <div className="seg" role="tablist">
        {SECTIONS.map(s => (
          <button key={s.id} role="tab" aria-selected={section === s.id} className={section === s.id ? 'on' : ''} onClick={() => setSection(s.id)}>
            <Icon name={s.ico} size={16} /> {s.label}
          </button>
        ))}
      </div>

      {section === 'overview' && (
        <MarketOverview rows={rows} rowMap={rowMap} loading={loading} usdRate={usdRate} />
      )}
      {section === 'explorer' && (
        <CommodityExplorer rows={rows} loading={loading} usdRate={usdRate} />
      )}
      {section === 'compare' && <ProductStudio db={db} rows={rows} />}
      {section === 'global' && <IranVsGlobal db={db} rows={rows} />}
      {section === 'relation' && <RelationStudio db={db} rows={rows} />}
    </>
  )
}

function FormulaCard({ rowMap }: { rowMap: Record<string, MarketRow> }) {
  const oz = rowMap['oz-gold']; const g18 = rowMap['gold18']; const g24 = rowMap['gold24']
  const usdRow = rowMap['usd']; const bourse = rowMap['bourse']; const eur = rowMap['eur']
  const ozUsd = oz?.ok ? oz.value : null
  const usd = usdRow?.ok ? usdRow.value : null
  const gramsPerOz = 31.1035
  const ozToman = ozUsd != null && usd != null ? ozUsd * usd : null
  const fair24 = ozToman != null ? ozToman / gramsPerOz : null
  const fair18 = fair24 != null ? fair24 * (18 / 24) : null
  const market18 = g18?.ok ? g18.value : null
  const market24 = g24?.ok ? g24.value : null
  const bubble18 = fair18 != null && market18 != null ? ((market18 - fair18) / fair18) * 100 : null
  const bubble24 = fair24 != null && market24 != null ? ((market24 - fair24) / fair24) * 100 : null
  const eurFromUsd = eur?.ok && eur.value != null && usd ? eur.value / usd : null
  const bourseUsd = bourse?.ok && bourse.value != null && usd ? bourse.value / usd : null
  const bourseGold = bourse?.ok && bourse.value != null && market24 ? bourse.value / market24 : null

  const pct = (v: number | null) => v == null ? '—' : `${v > 0 ? '+' : ''}${toFaDigits(v.toFixed(1))}٪`
  const tom = (v: number | null) => v == null ? '—' : fmtRial(Math.round(v) * 10, 'toman')

  const rowsUi: { label: string; formula: string; value: string; tone?: string }[] = [
    { label: 'ارزش یک اونس طلا به تومان', formula: 'اونس جهانی ($) × دلار آزاد', value: tom(ozToman) },
    { label: 'طلای ۲۴ عیار از انس جهانی', formula: 'اونس ($) × دلار ÷ ۳۱٫۱۰۳۵', value: `${tom(fair24)} / گرم` },
    { label: 'طلای ۱۸ عیار از انس جهانی', formula: 'طلای ۲۴ × ۱۸ ÷ ۲۴ (۰٫۷۵)', value: `${tom(fair18)} / گرم` },
    { label: 'حباب طلای ۱۸ عیار (بازار − واقعی)', formula: '(بازار − واقعی) ÷ واقعی × ۱۰۰', value: pct(bubble18), tone: bubble18 != null && bubble18 > 0 ? 'neg' : 'pos' },
    { label: 'حباب طلای ۲۴ عیار', formula: '(بازار − واقعی) ÷ واقعی × ۱۰۰', value: pct(bubble24), tone: bubble24 != null && bubble24 > 0 ? 'neg' : 'pos' },
    { label: 'یورو از دلار', formula: 'یورو آزاد ÷ دلار آزاد', value: eurFromUsd == null ? '—' : `${fmtNum(eurFromUsd, 4)} دلار` },
    { label: 'شاخص کل بورس به دلار', formula: 'شاخص بورس ÷ دلار آزاد', value: bourseUsd == null ? '—' : `${fmtNum(bourseUsd, 0)} دلار` },
    { label: 'شاخص کل بورس به گرم طلای ۲۴', formula: 'شاخص بورس ÷ طلای ۲۴ (گرم)', value: bourseGold == null ? '—' : `${fmtNum(bourseGold, 2)} گرم طلا` },
  ]

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3><Icon name="coins" size={18} /> فرمول‌ها و روابط بازار <span className="pill dim">اونس جهانی · طلای داخلی · دلار · بورس</span></h3>
      <p className="note">روابط بر پایهٔ نرخ‌های زندهٔ همین صفحه محاسبه می‌شوند؛ با تغییر نرخ دلار، اونس یا شاخص بورس، مقادیر بلافاصله تغییر می‌کنند.</p>
      <div className="table-wrap" style={{ marginTop: 10 }}>
        <table className="market-table">
          <thead>
            <tr><th>شاخص</th><th>فرمول</th><th>مقدار زنده</th></tr>
          </thead>
          <tbody>
            {rowsUi.map(r => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className="mono" style={{ opacity: 0.85 }}>{r.formula}</td>
                <td className={`mono ${r.tone ?? ''}`}>{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="help" style={{ marginTop: 8 }}>
        نکته: حباب مثبت یعنی قیمت بازار داخلی بالاتر از ارزش ذاتی طلا بر اساس انس جهانی و دلار است. شاخص بورس بر حسب «واحد» و از TGJU خوانده می‌شود.
      </p>
    </div>
  )
}

function MarketOverview({ rowMap, rows, loading, usdRate }: {
  rows: MarketRow[]
  rowMap: Record<string, MarketRow>
  loading: boolean
  usdRate: number | null
}) {
  const [selected, setSelected] = useState('usd')
  const [range, setRange] = useState<RangeKey>('1M')
  const sel = rowMap[selected] ?? rows[0]
  const current = sel?.ok && sel.value != null ? { ts: sel.quote.ts, value: sel.value } : null
  let points = sel ? sliceHistory(sel.history, range, current) : []
  let rangeNote = ''
  if (sel && range === '24H' && points.length < 2) {
    const fb = sliceHistory(sel.history, '7D', current)
    if (fb.length >= 2) {
      points = fb
      rangeNote = 'دادهٔ درون‌روزی ۲۴ ساعته برای این نماد موجود نیست؛ نمودار ۷ روز اخیر نمایش داده شده است.'
    }
  }
  const liveCards = OVERVIEW_SYMBOLS.map(s => rowMap[s]).filter(Boolean)

  return (
    <>
      <div className="quote-grid" style={{ marginBottom: 16 }}>
        {loading && liveCards.length === 0
          ? OVERVIEW_SYMBOLS.map(s => <div key={s} className="skeleton" style={{ height: 186, borderRadius: 'var(--r-lg)' }} />)
          : liveCards.map(r => (
            <QuoteCard key={r.def.sym} row={r} active={selected === r.def.sym} onClick={() => setSelected(r.def.sym)} usdRate={usdRate} />
          ))}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0 }}><Icon name="chart" size={18} /> نمودار تاریخی — {sel?.def.name ?? '—'}</h3>
            <p className="note">
              {sel?.ok && sel.value != null
                ? <>قیمت فعلی: <b className="mono">{fmtNum(sel.value, sel.value >= 1000 ? 0 : 2)} {sel.def.unit}</b> · آخرین به‌روزرسانی: {fmtClock(sel.quote.ts)} ({fmtAgo(sel.quote.ts)}) · منبع: {sourceName(sel.quote.source)}</>
                : 'قیمت زنده در دسترس نیست'}
            </p>
          </div>
          <div className="chip-row">
            {RANGES.map(r => (
              <button key={r.key} className={'chip' + (range === r.key ? ' on' : '')} onClick={() => setRange(r.key)}>{r.label}</button>
            ))}
          </div>
        </div>
        {rangeNote && <p className="help" style={{ color: 'var(--warn)' }}>{rangeNote}</p>}
        <AreaChart
          points={points.map(p => ({ ts: p.ts, value: p.value }))}
          height={230}
          color={sel && sel.change24 != null && sel.change24 < 0 ? 'var(--bad)' : 'var(--ok)'}
          formatValue={v => fmtNum(v, v >= 1000 ? 0 : 2)}
          emptyHint={`برای بازهٔ «${RANGES.find(r => r.key === range)?.label}» حداقل دو نقطهٔ تاریخی لازم است. تاریخچه به‌صورت خودکار از منابع بارگذاری می‌شود؛ چند لحظه بعد دوباره امتحان کن یا «به‌روزرسانی نرخ‌ها» را بزن.`}
        />
        {points.length >= 2 && (
          <p className="help" style={{ marginTop: 8 }}>
            بازهٔ نمایش: {formatJalali(dateToJalali(new Date(points[0].ts).toISOString().slice(0, 10)))} تا {formatJalali(dateToJalali(new Date(points[points.length - 1].ts).toISOString().slice(0, 10)))} · تعداد نقاط: {toFaDigits(points.length)}
          </p>
        )}
        <p className="help" style={{ marginTop: 6 }}>
          تاریخچهٔ روزانه از نرخ‌آرا و Iran Market (TGJU) و نقاط درون‌روزی ۲۴ ساعته از نرخ‌سنج و CoinGecko بارگذاری می‌شود. درصد تغییر ۲۴ ساعته از همین داده‌ها محاسبه می‌شود.
        </p>
      </div>

      <FormulaCard rowMap={rowMap} />
    </>
  )
}

function CommodityExplorer({ rows, loading, usdRate }: {
  rows: MarketRow[]
  loading: boolean
  usdRate: number | null
}) {
  const [cat, setCat] = useState('precious')
  const rowMap = useMemo(() => {
    const m: Record<string, MarketRow> = {}
    for (const r of rows) m[r.def.sym] = r
    return m
  }, [rows])
  const items = COMMODITIES.filter(c => c.category === cat)
  const activeCat = COMMODITY_CATEGORIES.find(c => c.id === cat)!

  return (
    <>
      <div className="cat-cards">
        {COMMODITY_CATEGORIES.map(c => {
          const count = COMMODITIES.filter(x => x.category === c.id).length
          return (
            <button key={c.id} className={'cat-card' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>
              <span className="cat-ico"><Icon name={c.icon as IconName} size={17} /></span>
              <span>
                <b>{c.nameFa}</b>
                <small>{c.nameEn}{count > 0 ? ` · ${toFaDigits(count)} کالا` : ''}</small>
              </span>
            </button>
          )
        })}
      </div>

      <div className="card">
        <div className="page-head" style={{ marginBottom: 8 }}>
          <div>
            <h3><Icon name="layers" size={18} /> {activeCat.nameFa} <span className="pill dim">{activeCat.nameEn}</span></h3>
            <p className="note">{activeCat.description} — همهٔ کالاها نرخ زندهٔ واقعی از منابع متصل دارند و در صورت خطای یک منبع، از منبع جایگزین خوانده می‌شوند.</p>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="empty">
            <div className="empty-ico"><Icon name="globe" size={20} /></div>
            <b>کالایی در این دسته نیست</b>
            دستهٔ دیگری را انتخاب کن.
          </div>
        ) : (
          <div className="quote-grid">
            {items.map(c => {
              const r = rowMap[c.symbol]
              if (!r) return null
              return <QuoteCard key={c.symbol} row={r} usdRate={usdRate} />
            })}
          </div>
        )}
        {loading && items.length > 0 && <p className="note" style={{ marginTop: 10 }}>در حال دریافت نرخ‌های زنده…</p>}
      </div>
    </>
  )
}

