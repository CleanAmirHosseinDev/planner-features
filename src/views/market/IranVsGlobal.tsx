import { useMemo, useState } from 'react'
import type { DBShape, ProductPriceEntry } from '../../ports/storage'
import type { Product } from '../../types'
import { RETAIL_SOURCES } from '../../data/priceSources'
import { convertToToman, usdToman, fmtNum, type MarketRow } from '../../lib/marketData'
import { fmtRial } from '../../lib/money'
import { toFaDigits } from '../../lib/jalali'
import { Icon } from '../../components/Icon'
import { BarList, CompareBars } from '../../components/Charts'

const WORLD_CURS = ['USD', 'EUR', 'GBP', 'TRY', 'AED', 'JPY', 'CNY']
const CUR_LABEL: Record<string, string> = { USD: 'دلار', EUR: 'یورو', GBP: 'پوند', TRY: 'لیر ترکیه', AED: 'درهم امارات', JPY: 'ین', CNY: 'یوان' }

export default function IranVsGlobal({ db, rows }: { db: DBShape; rows: MarketRow[] }) {
  const products = (db.products as Product[]) ?? []
  const entries = (db.productPrices ?? []) as ProductPriceEntry[]
  const usd = usdToman(rows)

  const [productName, setProductName] = useState('')
  const [unitDesc, setUnitDesc] = useState('هر دستگاه / یک واحد یکسان')
  const [iranPrice, setIranPrice] = useState(0)        // تومان
  const [globalPrice, setGlobalPrice] = useState(0)    // ارز جهانی
  const [globalCur, setGlobalCur] = useState('USD')
  const [refSource, setRefSource] = useState('')
  const [shipping, setShipping] = useState(0)          // تومان
  const [tax, setTax] = useState(0)                    // تومان
  const [tariff, setTariff] = useState(0)              // تومان

  const prefill = (id: string) => {
    const e = entries.find(x => x.id === id)
    if (!e) return
    const st = RETAIL_SOURCES.find(r => r.id === e.storeId)
    const pr = products.find(p => p.id === e.productId)
    if (pr) setProductName(pr.name)
    if (st) setRefSource(st.name)
    if (st && st.country === 'Iran') {
      setIranPrice(e.price)
    } else {
      setGlobalPrice(e.price)
      setGlobalCur(e.currency === 'TOMAN' ? 'USD' : e.currency)
    }
    setUnitDesc(e.unit)
  }

  const calc = useMemo(() => {
    if (iranPrice <= 0 || globalPrice <= 0) return null
    const worldToman = convertToToman(globalPrice, globalCur, rows)
    if (worldToman == null || worldToman <= 0) return null
    const iran = iranPrice
    const diffToman = iran - worldToman
    const diffPct = (diffToman / worldToman) * 100
    const extras = Math.max(0, shipping) + Math.max(0, tax) + Math.max(0, tariff)
    const landed = worldToman + extras
    const adjDiff = iran - landed
    const adjPct = landed > 0 ? (adjDiff / landed) * 100 : 0
    const iranUsd = usd && usd > 0 ? iran / usd : null
    const worldUsd = convertToToman(1, globalCur, rows) ? worldToman / (usd ?? 1) : null
    return {
      worldToman,
      diffToman,
      diffPct,
      extras,
      landed,
      adjDiff,
      adjPct,
      iranUsd,
      worldUsd,
      worldRial: worldToman * 10,
    }
  }, [iranPrice, globalPrice, globalCur, shipping, tax, tariff, rows, usd])

  const max = calc ? Math.max(iranPrice, calc.worldToman, calc.landed, 1) : 1
  const chartItems = calc ? [
    { label: 'قیمت در ایران', value: iranPrice, pct: (iranPrice / max) * 100, color: 'var(--ac)' },
    { label: 'قیمت مرجع جهانی', value: calc.worldToman, pct: (calc.worldToman / max) * 100, color: 'var(--info)' },
    ...(shipping > 0 ? [{ label: 'هزینهٔ حمل', value: shipping, pct: (shipping / max) * 100, color: 'var(--purple)' }] : []),
    ...(tax > 0 ? [{ label: 'مالیات', value: tax, pct: (tax / max) * 100, color: 'var(--warn)' }] : []),
    ...(tariff > 0 ? [{ label: 'تعرفهٔ واردات', value: tariff, pct: (tariff / max) * 100, color: 'var(--orange)' }] : []),
    ...(calc.extras > 0 ? [{ label: 'مجموع با هزینه‌های ورود', value: calc.landed, pct: (calc.landed / max) * 100, color: 'var(--ok)' }] : []),
  ] : []

  return (
    <>
      <div className="card">
        <div className="page-head" style={{ marginBottom: 10 }}>
          <div>
            <h3><Icon name="globe" size={18} /> ایران در برابر جهان</h3>
            <p className="note">
              قیمت یک محصول مشخص را در ایران و بازار مرجع جهانی وارد کن. درصد اختلاف فقط از همین اعداد واقعی و بر مبنای واحد یکسان محاسبه می‌شود — هیچ تخمینی در کار نیست.
            </p>
          </div>
        </div>

        {entries.length > 0 && (
          <label className="f">
            <span className="fl"><span>پرکردن سریع از قیمت‌های ذخیره‌شده</span>
              <select defaultValue="" onChange={e => { prefill(e.target.value); e.target.value = '' }}>
                <option value="">— انتخاب قیمت ذخیره‌شده —</option>
                {entries.map(e => {
                  const st = RETAIL_SOURCES.find(r => r.id === e.storeId)
                  const pr = products.find(p => p.id === e.productId)
                  return <option key={e.id} value={e.id}>{pr?.name ?? e.productId} · {st?.name ?? e.storeId} · {fmtNum(e.price)} {CUR_LABEL[e.currency] ?? e.currency}</option>
                })}
              </select>
            </span>
          </label>
        )}

        <div className="form-grid">
          <label className="f"><span className="fl"><span>نام محصول</span>
            <input type="text" value={productName} onChange={e => setProductName(e.target.value)} placeholder="مثلا: آیفون ۱۵ پرو ۲۵۶ گیگ" /></span></label>
          <label className="f"><span className="fl"><span>واحد مقایسه (یکسان برای هر دو)</span>
            <input type="text" value={unitDesc} onChange={e => setUnitDesc(e.target.value)} placeholder="هر دستگاه، ۵۵ اینچ" /></span></label>
          <label className="f"><span className="fl"><span>قیمت در ایران (تومان)</span>
            <input type="number" min={0} value={iranPrice || ''} onChange={e => setIranPrice(+e.target.value || 0)} placeholder="مثلا 85000000" /></span>
            <span className="help">مبلغ به تومان وارد شود.</span></label>
          <label className="f"><span className="fl"><span>قیمت مرجع جهانی</span>
            <input type="number" min={0} value={globalPrice || ''} onChange={e => setGlobalPrice(+e.target.value || 0)} placeholder="مثلا 1200" /></span></label>
          <label className="f"><span className="fl"><span>ارز قیمت جهانی</span>
            <select value={globalCur} onChange={e => setGlobalCur(e.target.value)}>
              {WORLD_CURS.map(c => <option key={c} value={c}>{CUR_LABEL[c]} ({c})</option>)}
            </select></span></label>
          <label className="f"><span className="fl"><span>مرجع قیمت جهانی</span>
            <input type="text" value={refSource} onChange={e => setRefSource(e.target.value)} placeholder="مثلا Amazon US یا قیمت رسمی سازنده" /></span></label>
        </div>

        <div className="subtle-box">
          <div className="section-title" style={{ marginBottom: 8 }}><Icon name="layers" size={15} /> هزینه‌های ورود (اختیاری — جداگانه نمایش داده می‌شوند)</div>
          <div className="form-grid">
            <label className="f"><span className="fl"><span>هزینهٔ حمل (تومان)</span>
              <input type="number" min={0} value={shipping || ''} onChange={e => setShipping(+e.target.value || 0)} placeholder="0" /></span></label>
            <label className="f"><span className="fl"><span>مالیات (تومان)</span>
              <input type="number" min={0} value={tax || ''} onChange={e => setTax(+e.target.value || 0)} placeholder="0" /></span></label>
            <label className="f"><span className="fl"><span>تعرفهٔ واردات (تومان)</span>
              <input type="number" min={0} value={tariff || ''} onChange={e => setTariff(+e.target.value || 0)} placeholder="0" /></span></label>
          </div>
        </div>
      </div>

      {!calc && (
        <div className="card">
          <div className="empty">
            <div className="empty-ico"><Icon name="globe" size={20} /></div>
            <b>برای محاسبه، قیمت ایران و قیمت جهانی را وارد کن</b>
            قیمت‌ها باید برای یک محصول با مشخصات و واحد یکسان باشند.
          </div>
        </div>
      )}

      {calc && (
        <>
          <div className={`verdict ${calc.diffPct > 0.5 ? 'over' : calc.diffPct < -0.5 ? 'under' : ''}`}>
            <div className="verdict-icon"><Icon name={calc.diffPct > 0 ? 'trendUp' : 'trendDown'} size={20} /></div>
            <div>
              <b>
                {productName || 'این محصول'} در ایران {toFaDigits(Math.abs(calc.diffPct).toFixed(1))}٪ {calc.diffPct > 0 ? 'گران‌تر' : calc.diffPct < 0 ? 'ارزان‌تر' : 'برابر'} از قیمت مرجع جهانی است.
              </b>
              <div className="note">
                اختلاف: <b className="mono">{fmtRial(calc.diffToman * 10, 'toman')}</b> برای {unitDesc}
                {refSource ? ` · مرجع: ${refSource}` : ''}
              </div>
            </div>
          </div>

          <div className="k">
            <div>
              <b>{fmtRial(iranPrice * 10, 'toman')}</b>
              <span>قیمت در ایران</span>
            </div>
            <div>
              <b>{fmtRial(iranPrice * 10, 'rial')}</b>
              <span>معادل ریالی قیمت ایران</span>
            </div>
            <div>
              <b>{calc.iranUsd != null ? `${fmtNum(calc.iranUsd, 2)} دلار` : '—'}</b>
              <span>معادل دلاری قیمت ایران</span>
            </div>
            <div>
              <b>{fmtNum(globalPrice, 2)} {globalCur}</b>
              <span>قیمت جهانی ({CUR_LABEL[globalCur]})</span>
            </div>
            <div>
              <b>{fmtRial(calc.worldToman * 10, 'toman')}</b>
              <span>معادل تومانی قیمت جهانی</span>
            </div>
            <div>
              <b>{fmtRial(calc.worldRial, 'rial')}</b>
              <span>معادل ریالی قیمت جهانی</span>
            </div>
          </div>

          {calc.extras > 0 && (
            <div className="k">
              <div><b className={calc.adjPct > 0 ? 'neg' : 'pos'}>{toFaDigits(Math.abs(calc.adjPct).toFixed(1))}٪</b><span>{calc.adjPct > 0 ? 'گران‌تر' : 'ارزان‌تر'} با احتساب هزینه‌های ورود</span></div>
              <div><b>{fmtRial(calc.landed * 10, 'toman')}</b><span>قیمت جهانی + حمل + مالیات + تعرفه</span></div>
              <div><b className={calc.adjDiff > 0 ? 'neg' : 'pos'}>{fmtRial(Math.abs(calc.adjDiff) * 10, 'toman')}</b><span>اختلاف با احتساب هزینه‌ها</span></div>
            </div>
          )}

          <div className="card">
            <h3><Icon name="chart" size={18} /> نمودار مقایسه</h3>
            <CompareBars
              a={{ label: `ایران — ${unitDesc}`, value: iranPrice, text: fmtRial(iranPrice * 10, 'toman') }}
              b={{ label: `جهان (${refSource || 'مرجع'}) — ${unitDesc}`, value: calc.worldToman, text: fmtRial(calc.worldToman * 10, 'toman') }}
            />
            <div className="divider" />
            <div className="section-title"><Icon name="layers" size={15} /> اجزای قیمت</div>
            <BarList items={chartItems.map(it => ({
              label: it.label,
              value: fmtRial(it.value * 10, 'toman'),
              pct: it.pct,
              color: it.color,
            }))} />
            {calc.extras === 0 && (
              <p className="help" style={{ marginTop: 10 }}>
                هزینهٔ حمل، مالیات و تعرفه وارد نشده است؛ در صورت وجود داده، آن‌ها را در فرم بالا وارد کن تا جداگانه نمایش داده شوند.
              </p>
            )}
          </div>

          <div className="card">
            <h3><Icon name="report" size={18} /> جزئیات عددی</h3>
            <div className="table-wrap">
              <table className="market-table">
                <thead>
                  <tr><th>شاخص</th><th>مقدار</th></tr>
                </thead>
                <tbody>
                  <tr><td>محصول / واحد</td><td>{productName || '—'} · {unitDesc}</td></tr>
                  <tr><td>قیمت ایران (تومان)</td><td className="mono">{fmtRial(iranPrice * 10, 'toman')}</td></tr>
                  <tr><td>قیمت ایران (ریال)</td><td className="mono">{fmtRial(iranPrice * 10, 'rial')}</td></tr>
                  <tr><td>قیمت جهانی (ارز اصلی)</td><td className="mono">{fmtNum(globalPrice, 2)} {globalCur}</td></tr>
                  <tr><td>معادل تومانی قیمت جهانی</td><td className="mono">{fmtRial(calc.worldToman * 10, 'toman')}</td></tr>
                  <tr><td>معادل ریالی قیمت جهانی</td><td className="mono">{fmtRial(calc.worldRial, 'rial')}</td></tr>
                  <tr><td>اختلاف ایران و جهان (تومان)</td><td className={`mono ${calc.diffToman > 0 ? 'neg' : 'pos'}`}>{fmtRial(calc.diffToman * 10, 'toman')}</td></tr>
                  <tr><td>درصد اختلاف</td><td className={`mono ${calc.diffPct > 0 ? 'neg' : 'pos'}`}>{calc.diffPct > 0 ? '+' : ''}{toFaDigits(calc.diffPct.toFixed(1))}٪</td></tr>
                  {shipping > 0 && <tr><td>هزینهٔ حمل</td><td className="mono">{fmtRial(shipping * 10, 'toman')}</td></tr>}
                  {tax > 0 && <tr><td>مالیات</td><td className="mono">{fmtRial(tax * 10, 'toman')}</td></tr>}
                  {tariff > 0 && <tr><td>تعرفهٔ واردات</td><td className="mono">{fmtRial(tariff * 10, 'toman')}</td></tr>}
                </tbody>
              </table>
            </div>
            <p className="help" style={{ marginTop: 10 }}>
              نرخ تبدیل از بخش نرخ‌های زنده خوانده می‌شود؛ اگر نرخ ارز معدنی در دسترس نباشد، محاسبه انجام نمی‌شود. تفاوت مدل و نسخهٔ محصول باید در انتخاب «واحد مقایسه» لحاظ شود.
            </p>
          </div>
        </>
      )}
    </>
  )
}
