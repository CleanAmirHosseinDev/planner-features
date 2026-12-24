import { useMemo, useState } from 'react'
import type { DBShape, ProductPriceEntry } from '../../ports/storage'
import type { Product } from '../../types'
import { RETAIL_SOURCES } from '../../data/priceSources'
import { RELATION_COMMODITIES, type CommodityInfo, type RelationUnit } from '../../data/commodities'
import { usdToman, rowValueToman, fmtNum, type MarketRow } from '../../lib/marketData'
import { fmtRial } from '../../lib/money'
import { toFaDigits } from '../../lib/jalali'
import { Icon } from '../../components/Icon'
import { BarList } from '../../components/Charts'

const UNIT_FA: Record<RelationUnit, string> = {
  gram: 'گرم',
  ounce: 'اونس تروی',
  kg: 'کیلوگرم',
  ton: 'تن',
  barrel: 'بشکه',
  coin: 'سکه',
  count: 'واحد',
}

interface BasePrice { tomanPerUnit: number; unitLabel: string; relationUnit: RelationUnit }

function basePriceFor(info: CommodityInfo, rows: MarketRow[], usd: number | null): BasePrice | null {
  const ru = info.relationUnit
  if (!ru) return null
  const row = rows.find(r => r.def.sym === info.symbol)
  if (!row) return null
  const toman = rowValueToman(row, usd)
  if (toman == null) return null
  if (ru === 'kg') return { tomanPerUnit: toman / 1000, unitLabel: 'کیلوگرم', relationUnit: 'kg' }
  return { tomanPerUnit: toman, unitLabel: UNIT_FA[ru], relationUnit: ru }
}

function fmtQty(q: number): string {
  if (q >= 1000) return fmtNum(q, 0)
  if (q >= 1) return fmtNum(q, 2)
  return fmtNum(q, 4)
}


function FormulaBlock({ rows }: { rows: MarketRow[] }) {
  const get = (sym: string) => rows.find(r => r.def.sym === sym)
  const usdRow = get('usd'); const oz = get('oz-gold'); const g18 = get('gold18'); const g24 = get('gold24')
  const bourse = get('bourse'); const eur = get('eur')
  const usd = usdRow?.ok ? usdRow.value : null
  const ozUsd = oz?.ok ? oz.value : null
  const ozToman = ozUsd != null && usd != null ? ozUsd * usd : null
  const fair24 = ozToman != null ? ozToman / 31.1035 : null
  const fair18 = fair24 != null ? fair24 * 0.75 : null
  const m18 = g18?.ok ? g18.value : null
  const m24 = g24?.ok ? g24.value : null
  const bubble18 = fair18 != null && m18 != null ? ((m18 - fair18) / fair18) * 100 : null
  const bubble24 = fair24 != null && m24 != null ? ((m24 - fair24) / fair24) * 100 : null
  const bourseUsd = bourse?.ok && bourse.value != null && usd ? bourse.value / usd : null
  const bourseGold = bourse?.ok && bourse.value != null && m24 ? bourse.value / m24 : null
  const eurFromUsd = eur?.ok && eur.value != null && usd ? eur.value / usd : null
  const tom = (v: number | null) => v == null ? '—' : fmtRial(Math.round(v) * 10, 'toman')
  const pct = (v: number | null) => v == null ? '—' : `${v > 0 ? '+' : ''}${toFaDigits(v.toFixed(1))}٪`
  const items: { label: string; formula: string; value: string; tone?: string }[] = [
    { label: 'یک اونس طلای جهانی به تومان', formula: 'اونس ($) × دلار آزاد', value: tom(ozToman) },
    { label: 'طلای ۲۴ عیار از انس جهانی', formula: 'اونس ($) × دلار ÷ ۳۱٫۱۰۳۵', value: fair24 == null ? '—' : `${tom(fair24)} / گرم` },
    { label: 'طلای ۱۸ عیار از انس جهانی', formula: 'طلای ۲۴ × ۱۸ ÷ ۲۴', value: fair18 == null ? '—' : `${tom(fair18)} / گرم` },
    { label: 'حباب طلای ۱۸ عیار', formula: '(بازار − واقعی) ÷ واقعی × ۱۰۰', value: pct(bubble18), tone: bubble18 != null && bubble18 > 0 ? 'neg' : 'pos' },
    { label: 'حباب طلای ۲۴ عیار', formula: '(بازار − واقعی) ÷ واقعی × ۱۰۰', value: pct(bubble24), tone: bubble24 != null && bubble24 > 0 ? 'neg' : 'pos' },
    { label: 'یورو از دلار', formula: 'یورو آزاد ÷ دلار آزاد', value: eurFromUsd == null ? '—' : `${fmtNum(eurFromUsd, 4)} دلار` },
    { label: 'شاخص کل بورس به دلار', formula: 'شاخص بورس ÷ دلار آزاد', value: bourseUsd == null ? '—' : `${fmtNum(bourseUsd, 0)} دلار` },
    { label: 'شاخص کل بورس به گرم طلای ۲۴', formula: 'شاخص بورس ÷ طلای ۲۴', value: bourseGold == null ? '—' : `${fmtNum(bourseGold, 2)} گرم طلا` },
  ]
  return (
    <div className="card">
      <h3><Icon name="coins" size={17} /> فرمول‌های جهانی: اونس، طلا، دلار و بورس</h3>
      <p className="note">محاسبهٔ زنده بر اساس نرخ‌های همین صفحه؛ حباب مثبت یعنی قیمت بازار داخلی بالاتر از ارزش ذاتی است.</p>
      <div className="table-wrap">
        <table className="market-table">
          <thead><tr><th>شاخص</th><th>فرمول</th><th>مقدار زنده</th></tr></thead>
          <tbody>
            {items.map(it => (
              <tr key={it.label}>
                <td>{it.label}</td>
                <td className="mono" style={{ opacity: .85 }}>{it.formula}</td>
                <td className={`mono ${it.tone ?? ''}`}>{it.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function RelationStudio({ db, rows }: { db: DBShape; rows: MarketRow[] }) {
  const products = (db.products as Product[]) ?? []
  const entries = (db.productPrices ?? []) as ProductPriceEntry[]
  const usd = usdToman(rows)

  const [productName, setProductName] = useState('')
  const [priceToman, setPriceToman] = useState(0)
  const [symbol, setSymbol] = useState('gold18')
  const [override, setOverride] = useState(0)

  const prefillFromEntry = (id: string) => {
    const e = entries.find(x => x.id === id)
    if (!e) return
    const pr = products.find(p => p.id === e.productId)
    const st = RETAIL_SOURCES.find(r => r.id === e.storeId)
    if (pr) setProductName(pr.name)
    if (st && st.country === 'Iran') setPriceToman(e.price)
    else setOverride(0)
  }

  const selectedInfo = RELATION_COMMODITIES.find(c => c.symbol === symbol) ?? RELATION_COMMODITIES[0]
  const selectedBase = basePriceFor(selectedInfo, rows, usd)

  const results = useMemo(() => {
    if (priceToman <= 0) return []
    return RELATION_COMMODITIES.map(info => {
      const base = basePriceFor(info, rows, usd)
      const perUnit = info.symbol === symbol && override > 0 ? override : base?.tomanPerUnit ?? null
      if (perUnit == null || perUnit <= 0) return null
      const qty = priceToman / perUnit
      return {
        info,
        perUnit,
        qty,
        unitLabel: UNIT_FA[info.relationUnit ?? 'count'],
        live: !(info.symbol === symbol && override > 0),
      }
    }).filter(Boolean) as { info: CommodityInfo; perUnit: number; qty: number; unitLabel: string; live: boolean }[]
  }, [priceToman, rows, usd, symbol, override])

  const main = results.find(r => r.info.symbol === symbol)
  const maxPerUnit = results.length ? Math.max(...results.map(r => r.perUnit)) : 1

  const statement = () => {
    if (!main) return ''
    const name = productName.trim() || 'این محصول'
    if (main.info.relationUnit === 'gram') return `${name} معادل ${fmtQty(main.qty)} گرم ${main.info.nameFa} است.`
    if (main.info.relationUnit === 'ounce') return `${name} معادل ${fmtQty(main.qty)} اونس ${main.info.nameFa} است.`
    if (main.info.relationUnit === 'kg') return `${name} معادل ${fmtQty(main.qty)} کیلوگرم ${main.info.nameFa} است.`
    if (main.info.relationUnit === 'barrel') return `${name} معادل ${fmtQty(main.qty)} بشکه ${main.info.nameFa} است.`
    if (main.info.relationUnit === 'coin') return `${name} معادل ${fmtQty(main.qty)} ${main.info.nameFa} است.`
    return `${name} معادل ${fmtQty(main.qty)} ${main.info.unitLabel} ${main.info.nameFa} است.`
  }

  return (
    <>
      <div className="card">
        <div className="page-head" style={{ marginBottom: 10 }}>
          <div>
            <h3><Icon name="coins" size={18} /> رابطهٔ کالا با کامودیتی</h3>
            <p className="note">
              قیمت یک کالا را وارد کن تا ببینی معادل چند گرم طلا، چند کیلوگرم مس، چند اونس طلا یا چند واحد از هر کامودیتی دیگر است. قیمت کامودیتی‌ها از نرخ‌های زنده خوانده می‌شود.
            </p>
          </div>
        </div>

        {entries.length > 0 && (
          <label className="f">
            <span className="fl"><span>پرکردن سریع از قیمت‌های ذخیره‌شده</span>
              <select defaultValue="" onChange={e => { prefillFromEntry(e.target.value); e.target.value = '' }}>
                <option value="">— انتخاب —</option>
                {entries.filter(e => RETAIL_SOURCES.find(r => r.id === e.storeId)?.country === 'Iran').map(e => {
                  const pr = products.find(p => p.id === e.productId)
                  return <option key={e.id} value={e.id}>{pr?.name ?? e.productId} · {fmtRial(e.price * 10, 'toman')}</option>
                })}
              </select>
            </span>
          </label>
        )}

        <div className="form-grid">
          <label className="f"><span className="fl"><span>نام کالا</span>
            <input type="text" value={productName} onChange={e => setProductName(e.target.value)} placeholder="مثلا: گوشی آیفون یا خودرو" /></span></label>
          <label className="f"><span className="fl"><span>قیمت کالا (تومان)</span>
            <input type="number" min={0} value={priceToman || ''} onChange={e => setPriceToman(+e.target.value || 0)} placeholder="مثلا 85000000" /></span>
            <span className="help">مبلغ به تومان وارد شود.</span></label>
          <label className="f"><span className="fl"><span>کامودیتی مبنا</span>
            <select value={symbol} onChange={e => { setSymbol(e.target.value); setOverride(0) }}>
              {RELATION_COMMODITIES.map(c => <option key={c.symbol} value={c.symbol}>{c.nameFa} ({c.nameEn})</option>)}
            </select></span></label>
          <label className="f"><span className="fl"><span>قیمت دستی کامودیتی (اختیاری)</span>
            <input type="number" min={0} value={override || ''} onChange={e => setOverride(+e.target.value || 0)}
              placeholder={selectedBase ? fmtNum(selectedBase.tomanPerUnit, selectedBase.tomanPerUnit < 1000 ? 2 : 0) : 'در دسترس نیست'} />
          </span>
            <span className="help">
              قیمت هر {selectedBase?.unitLabel ?? UNIT_FA[selectedInfo.relationUnit ?? 'count']} به تومان. اگر خالی باشد از نرخ زنده استفاده می‌شود.
            </span>
          </label>
        </div>
      </div>

      {priceToman <= 0 && (
        <div className="card">
          <div className="empty">
            <div className="empty-ico"><Icon name="coins" size={20} /></div>
            <b>قیمت کالا را وارد کن</b>
            بعد از ورود قیمت، معادل آن بر حسب طلا، نقره، مس، نفت و دیگر کامودیتی‌ها محاسبه می‌شود.
          </div>
        </div>
      )}

      {priceToman > 0 && results.length === 0 && (
        <div className="card">
          <div className="empty error">
            <div className="empty-ico"><Icon name="globe" size={20} /></div>
            <b>قیمت زندهٔ کامودیتی‌ها در دسترس نیست</b>
            اتصال اینترنت یا پروکسی محلی را بررسی کن، یا قیمت کامودیتی را دستی وارد کن.
          </div>
        </div>
      )}

      {priceToman > 0 && results.length > 0 && (
        <>
          {main && (
            <div className="verdict">
              <div className="verdict-icon"><Icon name="coins" size={20} /></div>
              <div>
                <b>{statement()}</b>
                <div className="note">
                  مبنای محاسبه: قیمت {main.info.nameFa} = <span className="mono">{fmtRial(main.perUnit * 10, 'toman')}</span> برای هر {main.unitLabel}
                  {main.live ? ' (نرخ زنده)' : ' (ورودی دستی)'}
                </div>
              </div>
            </div>
          )}

          <div className="rel-grid">
            {results.map(r => (
              <div key={r.info.symbol} className={'rel-card' + (r.info.symbol === symbol ? ' main' : '')}>
                <div className="rc-top">
                  <span>{r.info.nameFa}</span>
                  <span className="ltr">{r.info.nameEn}</span>
                </div>
                <div className="rc-val mono">{fmtQty(r.qty)} <small>{r.unitLabel}</small></div>
                <div className="note">هر {r.unitLabel}: {fmtRial(r.perUnit * 10, 'toman')}</div>
              </div>
            ))}
          </div>

          <div className="grid2">
            <div className="card" style={{ margin: 0 }}>
              <h3><Icon name="chart" size={17} /> نمودار مقایسهٔ قیمت هر واحد</h3>
              <p className="note">میزان نسبی قیمت یک واحد از هر کامودیتی به تومان.</p>
              <BarList items={results.map(r => ({
                label: `${r.info.nameFa} (${r.unitLabel})`,
                value: fmtRial(r.perUnit * 10, 'toman'),
                pct: maxPerUnit > 0 ? (r.perUnit / maxPerUnit) * 100 : 0,
                color: r.info.symbol === symbol ? 'var(--ac)' : 'var(--purple)',
              }))} />
            </div>
            <div className="card" style={{ margin: 0 }}>
              <h3><Icon name="report" size={17} /> جدول معادل‌ها</h3>
              <div className="table-wrap">
                <table className="market-table">
                  <thead>
                    <tr><th>کامودیتی</th><th>قیمت هر واحد</th><th>معادل</th></tr>
                  </thead>
                  <tbody>
                    {results.map(r => (
                      <tr key={r.info.symbol}>
                        <td>{r.info.nameFa}</td>
                        <td className="mono">{fmtRial(r.perUnit * 10, 'toman')}</td>
                        <td className={`mono ${r.info.symbol === symbol ? 'pos' : ''}`}>{fmtQty(r.qty)} {r.unitLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="table-scroll-hint">برای دیدن ستون‌های بیشتر جدول را افقی بکش.</p>
            </div>
          </div>

          <FormulaBlock rows={rows} />

          <div className="card">
            <h3><Icon name="report" size={17} /> معادل ریالی</h3>
            <div className="k" style={{ margin: 0 }}>
              <div><b>{fmtRial(priceToman * 10, 'toman')}</b><span>قیمت کالا (تومان)</span></div>
              <div><b>{fmtRial(priceToman * 10, 'rial')}</b><span>قیمت کالا (ریال)</span></div>
              <div><b>{toFaDigits(RELATION_COMMODITIES.length)}</b><span>کامودیتی پشتیبانی‌شده برای مقایسه</span></div>
            </div>
            <p className="help" style={{ marginTop: 10 }}>
              محاسبه بر اساس قیمت زندهٔ هر کامودیتی و قیمت واردشده برای کالا است. نوسان نرخ‌ها نتیجه را تغییر می‌دهد.
            </p>
          </div>
        </>
      )}
    </>
  )
}
