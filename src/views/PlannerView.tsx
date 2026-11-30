import { useState } from 'react'
import type { DBShape, DailyItem } from '../ports/storage'
import { toFaDigits, todayISO, dateToJalali, formatJalali, jalaliWeekdayName } from '../lib/jalali'
import { updateDB, addDailyItem, removeDailyItem } from '../store'
import { Field } from '../components/Field'

const CATEGORIES = [
  { id: 'work', name: 'کار', cls: 'cat-w' },
  { id: 'gym', name: 'باشگاه', cls: 'cat-g' },
  { id: 'uni', name: 'دانشگاه', cls: 'cat-u' },
  { id: 'study', name: 'یادگیری', cls: 'cat-l' },
  { id: 'family', name: 'خانواده', cls: 'cat-f' },
  { id: 'health', name: 'تغذیه/سلامت', cls: 'cat-h' },
  { id: 'rest', name: 'استراحت/خواب', cls: 'cat-r' },
]

interface DayRecord { done: Record<string, boolean> }

export default function PlannerView({ db }: { db: DBShape }) {
  const today = todayISO()
  const j = dateToJalali(today)
  const template = (db.dailyTemplate as DailyItem[]) ?? []
  const records = (db.planner.records as Record<string, DayRecord>) ?? {}
  const dayRec = records[today] ?? { done: {} }
  const streak = (db.planner.streak as number) ?? 0

  const [newTitle, setNewTitle] = useState('')
  const [newCat, setNewCat] = useState('work')
  const [newTime, setNewTime] = useState('')
  const [newRecur, setNewRecur] = useState(true)

  const addItem = () => {
    if (!newTitle.trim()) return
    addDailyItem({
      id: 'di-' + Date.now(), title: newTitle.trim(), category: newCat,
      time: newTime || undefined, recurring: newRecur
    })
    setNewTitle(''); setNewTime('')
  }

  const toggle = (id: string) => {
    const next = { ...dayRec.done, [id]: !dayRec.done[id] }
    updateDB({ planner: { ...db.planner, records: { ...records, [today]: { done: next } } } })
  }

  const doneCount = template.filter(t => dayRec.done[t.id]).length
  const pct = template.length ? Math.round(doneCount / template.length * 100) : 0

  // per-category
  const byCat = CATEGORIES.map(c => {
    const items = template.filter(t => t.category === c.id)
    const done = items.filter(t => dayRec.done[t.id]).length
    return { ...c, total: items.length, done, pct: items.length ? Math.round(done / items.length * 100) : 0 }
  }).filter(c => c.total > 0)

  return (
    <>
      <div className="card" style={{ margin: '0 14px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3>{jalaliWeekdayName(j)}، {formatJalali(j)}</h3>
            <span className="note">تیک بزن روی کارهایی که انجام دادی</span>
          </div>
          <span className="pill">{toFaDigits(pct)}٪</span>
        </div>
        <div className="bar"><i style={{ width: pct + '%' }} /></div>
        {template.length === 0 && (
          <div className="empty"><b>قالب روزانه خالی است</b>آیتم‌ها را از پایین اضافه کن</div>
        )}
        {template.map(it => {
          const cat = CATEGORIES.find(c => c.id === it.category)
          const done = !!dayRec.done[it.id]
          return (
            <label className="row" key={it.id} style={{ opacity: done ? 0.5 : 1, cursor: 'pointer' }}>
              <input type="checkbox" checked={done} onChange={() => toggle(it.id)} style={{ marginTop: 4 }} />
              <div style={{ flex: 1 }}>
                <b style={{ textDecoration: done ? 'line-through' : 'none' }}>{it.title}</b>
                <div className="note">{cat?.name}{it.time ? ` · ${toFaDigits(it.time)}` : ''}{it.recurring ? ' · تکراری' : ''}</div>
              </div>
              <button className="btn bad sm" onClick={e => { e.preventDefault(); removeDailyItem(it.id) }}>✕</button>
            </label>
          )
        })}
      </div>

      <div className="k">
        <div><b>{toFaDigits(doneCount)}/{toFaDigits(template.length)}</b><span>انجام امروز</span></div>
        <div><b>{toFaDigits(streak)} روز</b><span>استریک (روزهای کامل)</span></div>
      </div>

      <div className="card">
        <h3>پیشرفت به تفکیک دسته</h3>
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
              <td>{['●','●','●','●','—','—','—'][i]}</td>
              <td>{['—','—','●●●','●●','—','—','—'][i]}</td>
              <td>{['●','●','●*','●*','●','—','—'][i]}</td>
              <td>{['●','●','—','—','●','●','●'][i]}</td>
            </tr>
          ))}
        </table>
        <p className="note" style={{ marginTop: 8 }}>
          ● = برنامه دارد · * = تداخل با کلاس دانشگاه (دوشنبه/سه‌شنبه) — نیاز به هماهنگی ساعت کاری
        </p>
      </div>

      <div className="card">
        <h3>افزودن آیتم روزانه</h3>
        <Field label="عنوان" help="کاری که می‌خواهی امروز انجام بدهی">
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
          <input type="checkbox" id="recur" checked={newRecur} onChange={e => setNewRecur(e.target.checked)} />
          <label htmlFor="recur" style={{ fontSize: 13 }}>تکراری (هر روز)</label>
        </div>
        <button className="btn ac" onClick={addItem}>＋ افزودن</button>
      </div>
    </>
  )
}
