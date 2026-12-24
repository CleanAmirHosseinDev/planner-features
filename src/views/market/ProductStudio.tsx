import { useMemo, useState } from 'react'
import type { DBShape, ProductPriceEntry } from '../../ports/storage'
import type { Product } from '../../types'
import { RETAIL_SOURCES } from '../../data/priceSources'
import { STORE_CATEGORIES, CATEGORY_TO_PRODUCT_CATS, MEASURE_UNITS } from '../../data/commodities'
import { convertToToman, convertFromToman, fmtNum, type MarketRow } from '../../lib/marketData'
import { fmtRial } from '../../lib/money'
import { todayISO, toFaDigits } from '../../lib/jalali'
import { CATALOG_PRODUCTS } from '../../data/seed'
import { updateDB } from '../../store'
import { Icon } from '../../components/Icon'
import { toast } from '../../components/Toast'

const CURRENCIES = ['TOMAN', 'USD', 'EUR', 'TRY', 'AED', 'GBP', 'JPY', 'CNY']
const CUR_LABEL: Record<string, string> = { TOMAN: 'تومان', USD: 'دلار', EUR: 'یورو', TRY: 'لیر ترکیه', AED: 'درهم امارات', GBP: 'پوند انگلیس', JPY: 'ین ژاپن', CNY: 'یوان چین' }

function storeCurrency(country: string, currency: string): string {
  return country === 'Iran' ? 'TOMAN' : currency
}

export default function ProductStudio({ db, rows }: { db: DBShape; rows: MarketRow[] }) {
  const products = useMemo(() => {
    const own = (db.products as Product[]) ?? []
    return [...own, ...CATALOG_PRODUCTS.filter(p => !own.some(x => x.id === p.id))]
  }, [db.products])
  const saved = (db.productPrices ?? []) as ProductPriceEntry[]

  const [countries, setCountries] = useState<string[]>([])
  const [stores, setStores] = useState<string[]>([])
  const [cat, setCat] = useState('')
  const [prods, setProds] = useState<string[]>([])
  const [displayCur, setDisplayCur] = useState('TOMAN')
  const [unit, setUnit] = useState(MEASURE_UNITS[0])
  const [prices, setPrices] = useState<Record<string, { price: number; currency: string }>>(() => {
    const init: Record<string, { price: number; currency: string }> = {}
    for (const e of saved) init[`${e.storeId}::${e.productId}`] = { price: e.price, currency: e.currency }
    return init
  })
  const [search, setSearch] = useState('')

  const allCountries = useMemo(() => Array.from(new Set(RETAIL_SOURCES.map(r => r.country))), [])
  const storeList = RETAIL_SOURCES.filter(r => countries.includes(r.country))

  const toggleCountry = (c: string) => {
    const next = countries.includes(c) ? countries.filter(x => x !== c) : [...countries, c]
    setCountries(next)
    setStores(s => s.filter(id => {
      const st = RETAIL_SOURCES.find(r => r.id === id)
      return st ? next.includes(st.country) : false
    }))
  }
  const toggleStore = (id: string) => {
    setStores(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const sid of stores) {
      const st = RETAIL_SOURCES.find(r => r.id === sid)
      if (!st) continue
      const list = STORE_CATEGORIES[st.country === 'Iran' ? 'iran' : 'global'] ?? []
      for (const c of list) set.add(c)
    }
    return Array.from(set)
  }, [stores])

  const selectCat = (c: string) => { setCat(c); setProds([]) }

  const productOptions = useMemo(() => {
    if (!cat) return []
    const cats = CATEGORY_TO_PRODUCT_CATS[cat] ?? []
    return products.filter(p => cats.includes(p.category))
  }, [cat, products])

  const toggleProduct = (id: string) => {
    setProds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      return prev.length >= 3 ? prev : [...prev, id]
    })
  }

  const combos = useMemo(() => {
    const out: { key: string; storeId: string; productId: string }[] = []
    for (const sid of stores) {
      for (const pid of prods) out.push({ key: `${sid}::${pid}`, storeId: sid, productId: pid })
    }
    return out
  }, [stores, prods])

  const setPrice = (key: string, currency: string, value: number) => {
    setPrices(prev => ({ ...prev, [key]: { price: value, currency } }))
  }

  const resultRows = useMemo(() => {
    return combos.map(c => {
      const st = RETAIL_SOURCES.find(r => r.id === c.storeId)
      const pr = products.find(p => p.id === c.productId)
      const entry = prices[c.key]
      if (!st || !pr || !entry || !(entry.price > 0)) return null
      const cur = entry.currency || storeCurrency(st.country, st.currency)
      const toman = convertToToman(entry.price, cur, rows)
      const rial = toman != null ? toman * 10 : null
      const shown = toman != null ? convertFromToman(toman, displayCur, rows) : null
      return { ...c, store: st, product: pr, cur, price: entry.price, toman, rial, shown }
    }).filter(Boolean) as {
      key: string
      store: typeof RETAIL_SOURCES[number]
      product: Product
      cur: string
      price: number
      toman: number | null
      rial: number | null
      shown: number | null
    }[]
  }, [combos, prices, products, rows, displayCur])

  const cheapestByProduct = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of resultRows) {
      if (r.toman == null) continue
      if (m[r.product.id] == null || r.toman < m[r.product.id]) m[r.product.id] = r.toman
    }
    return m
  }, [resultRows])

  const saveAll = () => {
    const entries = combos
      .map(c => {
        const e = prices[c.key]
        const st = RETAIL_SOURCES.find(r => r.id === c.storeId)
        if (!e || !(e.price > 0) || !st) return null
        const rec: ProductPriceEntry = {
          id: c.key,
          productId: c.productId,
          storeId: c.storeId,
          price: e.price,
          currency: e.currency || storeCurrency(st.country, st.currency),
          unit,
          updatedAt: todayISO(),
        }
        return rec
      })
      .filter(Boolean) as ProductPriceEntry[]
    if (!entries.length) { toast('برای ذخیره، حداقل یک قیمت معتبر وارد کن', 'warn'); return }
    const rest = saved.filter(s => !entries.some(e => e.id === s.id))
    updateDB({ productPrices: [...entries, ...rest] })
    toast(`${toFaDigits(entries.length)} قیمت ذخیره شد`)
  }

  const usd = rows.find(r => r.def.sym === 'usd')

  return (
    <>
      <div className="card">
        <div className="page-head" style={{ marginBottom: 10 }}>
          <div>
            <h3><Icon name="swap" size={18} /> استودیوی مقایسهٔ محصولات</h3>
            <p className="note">کشور، فروشگاه، دسته‌بندی، محصول، ارز نمایش و واحد را انتخاب کن؛ قیمت‌ها را وارد کن و مقایسه را ببین. قیمت‌ها به تومان و ریال (جداگانه) و ارز انتخابی تبدیل می‌شوند.</p>
          </div>
        </div>

        <div className="studio-steps">
          <div className="step-block">
            <div className="step-head"><span className="step-num">۱</span><b>کشور</b><small>می‌توانی چند کشور انتخاب کنی</small></div>
            <div className="chip-row">
              {allCountries.map(c => (
                <button key={c} className={'chip' + (countries.includes(c) ? ' on' : '')} onClick={() => toggleCountry(c)}>{c}</button>
              ))}
            </div>
          </div>

          <div className="step-block">
            <div className="step-head"><span className="step-num">۲</span><b>فروشگاه یا وب‌سایت</b><small>{stores.length ? `${toFaDigits(stores.length)} فروشگاه انتخاب شده` : 'اول کشور را انتخاب کن'}</small></div>
            {storeList.length === 0
              ? <p className="note">فروشگاهی برای نمایش نیست؛ ابتدا کشور را انتخاب کن.</p>
              : (
                <div className="chip-row">
                  {storeList.map(s => (
                    <button key={s.id} className={'chip' + (stores.includes(s.id) ? ' on' : '')} onClick={() => toggleStore(s.id)}>
                      {s.name} <small style={{ opacity: 0.65 }}>({s.country})</small>
                    </button>
                  ))}
                </div>
              )}
          </div>

          <div className="step-block">
            <div className="step-head"><span className="step-num">۳</span><b>دسته‌بندی فروشگاه</b><small>{stores.length ? 'دستهٔ واقعی فروشگاه‌های انتخابی' : 'منتظر انتخاب فروشگاه'}</small></div>
            {categories.length === 0
              ? <p className="note">بعد از انتخاب فروشگاه، دسته‌بندی‌های همان فروشگاه اینجا نمایش داده می‌شود.</p>
              : (
                <div className="chip-row">
                  {categories.map(c => (
                    <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => selectCat(c)}>{c}</button>
                  ))}
                </div>
              )}
          </div>

          <div className="step-block">
            <div className="step-head"><span className="step-num">۴</span><b>محصول</b><small>حداکثر ۳ محصول برای مقایسه</small></div>
            {!cat
              ? <p className="note">ابتدا دسته‌بندی را انتخاب کن.</p>
              : productOptions.length === 0
                ? <div className="empty"><b>محصولی در این دسته ثبت نشده</b>دستهٔ دیگری را امتحان کن.</div>
                : (
                  <>
                    <div className="filterbar" style={{ marginBottom: 8 }}>
                      <input type="search" placeholder="جستجوی محصول…" value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 220 }} />
                    </div>
                    <div className="chip-row">
                      {productOptions.filter(p => {
                        const q = search.trim()
                        return !q || p.name.includes(q) || (p.brand ?? '').toLowerCase().includes(q.toLowerCase()) || (p.category ?? '').includes(q)
                      }).map(p => (
                        <button key={p.id} className={'chip' + (prods.includes(p.id) ? ' on' : '')} onClick={() => toggleProduct(p.id)}>
                          {p.name}{p.brand ? ` · ${p.brand}` : ''}
                        </button>
                      ))}
                    </div>
                  </>
                )}
          </div>

          <div className="step-block">
            <div className="step-head"><span className="step-num">۵</span><b>ارز نمایش و واحد اندازه‌گیری</b><small>نمایش نتایج</small></div>
            <div className="form-grid">
              <label className="f">
                <span className="fl"><span>ارز نمایش</span>
                  <select value={displayCur} onChange={e => setDisplayCur(e.target.value)}>
                    {CURRENCIES.map(c => <option key={c} value={c}>{CUR_LABEL[c]} ({c})</option>)}
                  </select>
                </span>
              </label>
              <label className="f">
                <span className="fl"><span>واحد اندازه‌گیری</span>
                  <select value={unit} onChange={e => setUnit(e.target.value)}>
                    {MEASURE_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </span>
              </label>
            </div>
            <p className="help">
              نرخ تبدیل دلار: {usd && usd.ok && usd.value ? <b className="mono">{fmtRial(usd.value * 10, 'toman')}</b> : 'در دسترس نیست'} — نرخ‌ها از بخش «نرخ‌ها» به‌صورت زنده خوانده می‌شوند.
            </p>
          </div>

          <div className="step-block">
            <div className="step-head"><span className="step-num">۶</span><b>ورود قیمت و مقایسه</b><small>{combos.length ? `${toFaDigits(combos.length)} ترکیب فروشگاه × محصول` : 'ترکیبی انتخاب نشده'}</small></div>
            {combos.length === 0 ? (
              <div className="empty"><div className="empty-ico"><Icon name="swap" size={20} /></div><b>هنوز ترکیبی برای مقایسه نیست</b>فروشگاه و محصول را انتخاب کن.</div>
            ) : (
              <div className="price-entry-grid">
                {combos.map(c => {
                  const st = RETAIL_SOURCES.find(r => r.id === c.storeId)!
                  const pr = products.find(p => p.id === c.productId)!
                  const cur = storeCurrency(st.country, st.currency)
                  const entry = prices[c.key] ?? { price: 0, currency: cur }
                  return (
                    <div className="price-entry" key={c.key}>
                      <div className="pe-head">
                        <div>
                          <b>{pr.name}</b>
                          <span>{pr.brand ? `برند: ${pr.brand} · ` : ''}{st.name} · {st.country} · واحد: {unit}</span>
                        </div>
                        <span className="badge-soft">{cur === 'TOMAN' ? 'تومان' : cur}</span>
                      </div>
                      <div className="pe-row">
                        <input
                          type="number"
                          min={0}
                          placeholder={cur === 'TOMAN' ? 'قیمت به تومان' : `قیمت به ${cur}`}
                          value={entry.price || ''}
                          onChange={e => setPrice(c.key, cur, +e.target.value || 0)}
                        />
                        <span className="note" style={{ flexShrink: 0 }}>{cur === 'TOMAN' ? 'تومان' : cur}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button className="btn ac" onClick={saveAll} disabled={combos.length === 0}>
                <Icon name="download" size={15} /> ذخیرهٔ قیمت‌ها
              </button>
              <span className="note">قیمت‌های ذخیره‌شده برای دفعهٔ بعد پر می‌شوند.</span>
            </div>
          </div>
        </div>
      </div>

      {resultRows.length > 0 && (
        <>
          <div className="card">
            <h3><Icon name="chart" size={18} /> جدول مقایسه</h3>
            <p className="note">قیمت‌ها به تومان، ریال و {CUR_LABEL[displayCur]} نمایش داده می‌شوند. ارزان‌ترین فروشگاه هر محصول مشخص شده است.</p>
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="market-table">
                <thead>
                  <tr>
                    <th>محصول</th><th>برند</th><th>فروشگاه</th><th>کشور</th><th>قیمت اصلی</th>
                    <th>معادل تومان</th><th>معادل ریال</th><th>نمایش ({CUR_LABEL[displayCur]})</th><th>واحد</th>
                  </tr>
                </thead>
                <tbody>
                  {resultRows.map(r => {
                    const best = r.toman != null && r.toman === cheapestByProduct[r.product.id]
                    return (
                      <tr key={r.key} className={best ? 'best-row' : ''}>
                        <td>{r.product.name}</td>
                        <td>{r.product.brand || '—'}</td>
                        <td>{r.store.name}{best && <span className="mini-tag">ارزان‌ترین</span>}</td>
                        <td>{r.store.country}</td>
                        <td className="mono">{fmtNum(r.price, r.cur === 'TOMAN' ? 0 : 2)} {CUR_LABEL[r.cur] ?? r.cur}</td>
                        <td className="mono">{r.toman != null ? fmtRial(r.toman * 10, 'toman') : <span className="warn">نرخ ارز در دسترس نیست</span>}</td>
                        <td className="mono">{r.rial != null ? fmtRial(r.rial, 'rial') : '—'}</td>
                        <td className="mono">{r.shown != null ? `${fmtNum(r.shown, displayCur === 'TOMAN' ? 0 : 2)} ${CUR_LABEL[displayCur]}` : '—'}</td>
                        <td>{unit}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="table-scroll-hint">برای دیدن ستون‌های بیشتر جدول را افقی بکش.</p>
          </div>

          <div className="cmp-cards">
            {prods.map(pid => {
              const pr = products.find(p => p.id === pid)
              if (!pr) return null
              const list = resultRows.filter(r => r.product.id === pid && r.toman != null)
              if (!list.length) return null
              const min = Math.min(...list.map(r => r.toman as number))
              const max = Math.max(...list.map(r => r.toman as number))
              return (
                <div className="cmp-card" key={pid}>
                  <h4>{pr.name}{pr.brand ? <span className="note" style={{ fontWeight: 400 }}> · {pr.brand}</span> : null}</h4>
                  <div className="cmp-cheapest">
                    ارزان‌ترین: {list.find(r => r.toman === min)?.store.name} — {fmtRial(min * 10, 'toman')}
                  </div>
                  {list.map(r => (
                    <div className="cmp-row" key={r.key}>
                      <span>{r.store.name} ({r.store.country})</span>
                      <b className="mono">{fmtRial((r.toman as number) * 10, 'toman')}</b>
                    </div>
                  ))}
                  {list.length > 1 && (
                    <div className="note">اختلاف ارزان‌ترین و گران‌ترین: <b className="mono">{fmtRial((max - min) * 10, 'toman')}</b></div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
