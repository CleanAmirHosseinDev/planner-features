import { useState } from 'react'
import type { DBShape, DailyItem } from '../ports/storage'
import {
  toFaDigits, todayISO, dateToJalali, formatJalali, jalaliWeekdayName, addDaysISO, isoWeekday,
  MONTHS_FA, jalaliToISO, jalaliMonthDays, addMonthsJalali
} from '../lib/jalali'
import { weekStartISO } from '../lib/gymEngine'
import { updateDB, addDailyItem, removeDailyItem } from '../store'
import { Field } from '../components/Field'
import { Donut } from '../components/Donut'

const CATEGORIES = [
  { id: 'work', name: 'کار', cls: 'cat-w' },
  { id: 'gym', name: 'باشگاه', cls: 'cat-g' },
  { id: 'uni', name: 'دانشگاه', cls: 'cat-u' },
  { id: 'study', name: 'یادگیری', cls: 'cat-l' },
  { id: 'family', name: 'خانواده', cls: 'cat-f' },
  { id: 'health', name: 'تغذیه/سلامت', cls: 'cat-h' },
  { id: 'rest', name: 'استراحت/خواب', cls: 'cat-r' },
]

const DAY_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']

interface DayRecord { done: Record<string, boolean> }

export default function PlannerView({ db }: { db: DBShape }) {
  const today = todayISO()
  const [sel, setSel] = useState(today)
  const j = dateToJalali(sel)
  const allItems = (db.dailyTemplate as DailyItem[]) ?? []
  const records = (db.planner.records as Record<string, DayRecord>) ?? {}
  const dayRec = records[sel] ?? { done: {} }
  const streak = (db.planner.streak as number) ?? 0
  // روزهای گذشته فقط-مشاهده‌اند: می‌توان دید چه کارهایی کرده‌ام، ولی دیگر قابل تغییر نیستند
  const isPast = sel < today

  // هر آیتم فقط مخصوص روزِ خودش است — هیچ آیتمی بین روزها مشترک نیست
  const itemsFor = (day: string) => allItems.filter(it => it.date === day)

  // درصد یک روز: اگر آن روز آیتمی ندارد null (آن روز اصلاً برنامه نداشته)
  const dayPct = (day: string): number | null => {
    const items = itemsFor(day)
    if (!items.length) return null
    const rec = records[day]
    const done = rec ? items.filter(t => rec.done[t.id]).length : 0
    return Math.round(done / items.length * 100)
  }

  const [newTitle, setNewTitle] = useState('')
  const [newCat, setNewCat] = useState('work')
  const [newTime, setNewTime] = useState('')

  const shift = (n: number) => {
    const next = addDaysISO(sel, n)
    if (next > today) return
    setSel(next)
  }

  const addItem = () => {
    if (!newTitle.trim()) return
    addDailyItem({
      id: 'di-' + Date.now(), title: newTitle.trim(), category: newCat,
      time: newTime || undefined, recurring: false,
      date: sel
    })
    setNewTitle(''); setNewTime('')
  }

  const toggle = (id: string) => {
    if (isPast) return
    const next = { ...dayRec.done, [id]: !dayRec.done[id] }
    updateDB({ planner: { ...db.planner, records: { ...records, [sel]: { done: next } } } })
  }

  const selItems = itemsFor(sel)
  const doneCount = selItems.filter(t => dayRec.done[t.id]).length
  const pct = dayPct(sel)

  // per-category (selected day)
  const byCat = CATEGORIES.map(c => {
    const items = selItems.filter(t => t.category === c.id)
    const done = items.filter(t => dayRec.done[t.id]).length
    return { ...c, total: items.length, done, pct: items.length ? Math.round(done / items.length * 100) : 0 }
  }).filter(c => c.total > 0)

  // last 7 days strip (today included)
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const dISO = addDaysISO(today, i - 6)
    return { dISO, pct: dayPct(dISO) }
  })

  // weeks (Saturday-start), oldest first — average of the days that had items
  const weeks = Array.from({ length: 6 }, (_, k) => {
    const start = addDaysISO(weekStartISO(today), -(5 - k) * 7)
    const end = addDaysISO(start, 6)
    const js = dateToJalali(start)
    const je = dateToJalali(end)
    const label = js.month === je.month
      ? `${toFaDigits(js.day)}–${toFaDigits(je.day)} ${MONTHS_FA[js.month - 1]}`
      : `${toFaDigits(js.day)} ${MONTHS_FA[js.month - 1]} – ${toFaDigits(je.day)} ${MONTHS_FA[je.month - 1]}`
    const vals: number[] = []
    for (let i = 0; i < 7; i++) {
      const d = addDaysISO(start, i)
      if (d > today) break
      const p = dayPct(d)
      if (p != null) vals.push(p)
    }
    return { key: start, label, isCurrent: k === 5, pct: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null }
  })

  // months (Jalali), oldest first — average of the days that had items
  const months = Array.from({ length: 6 }, (_, k) => {
    const endJ = dateToJalali(today)
    const mj = addMonthsJalali({ year: endJ.year, month: endJ.month, day: 1 }, -(5 - k))
    const dim = jalaliMonthDays(mj.year, mj.month)
    const vals: number[] = []
    for (let d = 1; d <= dim; d++) {
      const iso = jalaliToISO(mj.year, mj.month, d)
      if (iso > today) break
      const p = dayPct(iso)
      if (p != null) vals.push(p)
    }
    return { key: `${mj.year}-${mj.month}`, label: `${MONTHS_FA[mj.month - 1]} ${toFaDigits(mj.year % 100)}`, isCurrent: k === 5, pct: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null }
  })

  return (
    <>
      <div className="card" style={{ margin: '0 14px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3>
              {jalaliWeekdayName(j)}، {formatJalali(j)}
              {isPast && <span className="pill dim">فقط مشاهده — روز گذشته</span>}
              {sel === today && <span className="pill">امروز</span>}
            </h3>
            <span className="note">
              {isPast
                ? 'این روز گذشته و قفل است — می‌توانی کارهایی که انجام دادی را ببینی، ولی چیزی در آن تغییر نمی‌کند'
                : 'تیک بزن روی کارهایی که انجام دادی — هر روز آیتم‌های خودش را دارد، جدا از روز قبل و بعد'}
            </span>
          </div>
          <Donut pct={pct} size={96} stroke={10} label={selItems.length ? `${toFaDigits(doneCount)} از ${toFaDigits(selItems.length)} آیتم` : undefined} />
        </div>

        <div className="filterbar" style={{ marginTop: 10, marginBottom: 4 }}>
          <button className="btn sm" onClick={() => shift(-1)}>◀ روز قبل</button>
          <button className="btn sm" onClick={() => setSel(today)} disabled={sel === today}>امروز</button>
          <button className="btn sm" onClick={() => shift(1)} disabled={sel === today}>روز بعد ▶</button>
          <input type="date" value={sel} max={today} onChange={e => { if (e.target.value && e.target.value <= today) setSel(e.target.value) }} style={{ maxWidth: 150 }} />
        </div>

        <div className="filterbar" style={{ marginBottom: 10 }}>
          {last7.map(d => (
            <button
              key={d.dISO}
              className={'btn sm' + (d.dISO === sel ? ' ac' : '')}
              onClick={() => setSel(d.dISO)}
              title={formatJalali(dateToJalali(d.dISO))}
              style={{ minWidth: 52, padding: '5px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}
            >
              <Donut pct={d.pct} size={34} stroke={4.5} centerFont={9} color={d.dISO === sel ? 'var(--ac-fg)' : 'var(--ac)'} />
              <span style={{ fontSize: 10 }}>{DAY_SHORT[(isoWeekday(d.dISO) + 1) % 7]}</span>
            </button>
          ))}
        </div>

        {selItems.length === 0 && (
          <div className="empty">
            <b>برای این روز آیتمی ثبت نشده</b>
            {isPast ? 'این روز گذشته و فقط-مشاهده است' : 'از فرم «افزودن آیتم» پایین اضافه کن — آیتم فقط برای همین روز ساخته می‌شود'}
          </div>
        )}
        {selItems.length > 0 && !records[sel] && isPast && (
          <p className="note" style={{ marginBottom: 6 }}>در این روز تیکي ثبت نشده — برای مشاهدهٔ همین است، چون روز گذشته قفل است.</p>
        )}
        {selItems.map(it => {
          const cat = CATEGORIES.find(c => c.id === it.category)
          const done = !!dayRec.done[it.id]
          return (
            <label className="row" key={it.id} style={{ opacity: done ? 0.5 : 1, cursor: isPast ? 'default' : 'pointer' }}>
              <input type="checkbox" checked={done} disabled={isPast} onChange={() => toggle(it.id)} style={{ marginTop: 4 }} />
              <div style={{ flex: 1 }}>
                <b style={{ textDecoration: done ? 'line-through' : 'none' }}>{it.title}</b>
                <div className="note">{cat?.name}{it.time ? ` · ${toFaDigits(it.time)}` : ''}</div>
              </div>
              {!isPast && <button className="btn bad sm" onClick={e => { e.preventDefault(); removeDailyItem(it.id) }}>✕</button>}
            </label>
          )
        })}
      </div>

      <div className="k">
        <div><b>{toFaDigits(doneCount)}/{toFaDigits(selItems.length)}</b><span>انجام این روز</span></div>
        <div><b>{toFaDigits(streak)} روز</b><span>استریک (روزهای کامل)</span></div>
      </div>

      <div className="card">
        <h3>دونات روزانه‌ها — ۷ روز اخیر</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-around', marginTop: 8 }}>
          {last7.map(d => (
            <div key={d.dISO} style={{ textAlign: 'center', width: 76 }}>
              <Donut pct={d.pct} size={62} stroke={7} centerFont={13} color={d.dISO === today ? 'var(--ac)' : 'var(--cyan)'} />
              <div className="note" style={{ fontSize: 11, marginTop: 4 }}>
                {DAY_SHORT[(isoWeekday(d.dISO) + 1) % 7]} {toFaDigits(dateToJalali(d.dISO).day)}
                {d.dISO === today ? ' · امروز' : ''}
              </div>
            </div>
          ))}
        </div>
        <p className="help" style={{ marginTop: 8 }}>درصد هر روز = آیتم‌های تیک‌خوردهٔ همان روز. روزی که آیتمی ندارد حساب نمی‌شود (—).</p>
      </div>

      <div className="card">
        <h3>دونات هفته‌ها — ۶ هفتهٔ اخیر</h3>
        <p className="note">میانگین درصد روزهایی که آیتم داشتند — هفته از شنبه شروع می‌شود</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-around', marginTop: 8 }}>
          {weeks.map(w => (
            <div key={w.key} style={{ textAlign: 'center', width: 88 }}>
              <Donut pct={w.pct} size={70} stroke={8} color={w.isCurrent ? 'var(--ac)' : 'var(--info)'} centerFont={14} />
              <div className="note" style={{ fontSize: 11, marginTop: 4 }}>{w.label}{w.isCurrent ? ' · این هفته' : ''}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>دونات ماه‌ها — ۶ ماه اخیر</h3>
        <p className="note">میانگین درصد روزهایی که آیتم داشتند — بر پایهٔ تقویم شمسی</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-around', marginTop: 8 }}>
          {months.map(m => (
            <div key={m.key} style={{ textAlign: 'center', width: 88 }}>
              <Donut pct={m.pct} size={70} stroke={8} color={m.isCurrent ? 'var(--ac)' : 'var(--purple)'} centerFont={14} />
              <div className="note" style={{ fontSize: 11, marginTop: 4 }}>{m.label}{m.isCurrent ? ' · این ماه' : ''}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>پیشرفت به تفکیک دسته (روز انتخاب‌شده)</h3>
        {byCat.length === 0 && <p className="note">هنوز آیتمی ثبت نشده.</p>}
        {byCat.map(c => (
          <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0' }}>
            <span className={c.cls} style={{ width: 80, fontSize: 12 }}>{c.name}</span>
            <div style={{ flex: 1, height: 8, background: 'var(--bd)', borderRadius: 9, overflow: 'hidden' }}>
              <div style={{ width: c.pct + '%', height: '100%', background: 'var(--ac)' }} />
            </div>
            <span className="mono" style={{ width: 40, textAlign: 'left', fontSize: 12, color: 'var(--dim)' }}>{toFaDigits(c.done)}/{toFaDigits(c.total)}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>هفتهٔ جاری</h3>
        <table>
          <tr><th>روز</th><th>باشگاه</th><th>دانشگاه</th><th>کار</th><th>یادگیری</th></tr>
          {['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'].map((d, i) => (
            <tr key={i}>
              <td>{d}</td>
              <td>{['●','●','—','●','●','—','—'][i]}</td>
              <td>{['—','—','●●●','●●','—','—','—'][i]}</td>
              <td>{['●','●','●*','●*','●','—','—'][i]}</td>
              <td>{['●','●','—','—','●','●','●'][i]}</td>
            </tr>
          ))}
        </table>
        <p className="note" style={{ marginTop: 8 }}>
          ● = برنامه دارد · * = تداخل با کلاس دانشگاه (دوشنبه/سه‌شنبه) — نیاز به هماهنگی ساعت کاری · باشگاه: شنبه/یکشنبه/سه‌شنبه/چهارشنبه
        </p>
      </div>

      {isPast ? (
        <div className="card">
          <h3>🔒 روز گذشته قفل است</h3>
          <p className="note">
            این روز فقط برای مشاهده مانده — نه می‌توانی تیکی بزنی، نه آیتمی اضافه یا پاک کنی.
            برای ثبت کارهای جدید، دکمهٔ «امروز» را بزن و آیتم‌ها را برای همان روز اضافه کن.
          </p>
        </div>
      ) : (
      <div className="card">
        <h3>افزودن آیتم — فقط برای روزِ انتخاب‌شده</h3>
        <Field label="عنوان" help="کاری که می‌خواهی در این روز انجام بدهی">
          <input type="text" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="مثلا: ۱ ساعت مطالعه بلاکچین" />
        </Field>
        <Field label="دسته" help="برای آمار و رنگ‌بندی">
          <select value={newCat} onChange={e => setNewCat(e.target.value)}>
            {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="ساعت (اختیاری)" help="مثلا ۱۶:۰۰">
          <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} />
        </Field>
        <button className="btn ac" onClick={addItem}>＋ افزودن</button>
        <p className="help" style={{ marginTop: 6 }}>
          آیتم فقط به روزِ انتخاب‌شدهٔ بالا ({formatJalali(j)}) اضافه می‌شود و در هیچ روزِ دیگری (نه قبل، نه بعد) نمایش داده نمی‌شود. برای روزِ دیگر، آن روز را باز کن و آیتم را دوباره اضافه کن.
        </p>
      </div>
      )}
    </>
  )
}