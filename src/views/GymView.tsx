import { useEffect, useMemo, useRef, useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { GymExercise, SessionRecord, Measurement, Recovery, GymTest } from '../types'
import { toFaDigits, todayISO, dateToJalali, formatJalali, jalaliWeekdayName, jalaliToISO, addDaysISO, isoWeekday } from '../lib/jalali'
import { updateDB, updateGym, patchSession } from '../store'
import { Field } from '../components/Field'
import { DatePicker } from '../components/DatePicker'
import { RingChart } from '../components/RingChart'
import { toast } from '../components/Toast'
import {
  MINI, MEALS_GYM, MEALS_REST,
  SUPPLEMENTS, INJECTIONS, buildSession, recomputeSession,
  exTime, est1rm, lastWeight, bmi, estFat, nutrition, recScore,
  progressionIntel, bodyAnalysis, gymAgg, aggSummary, type AggGran,
  type SessionTemplate, type MealPlan, type GymProgram,
  GYM_PROGRAMS, getProgram,
  BLOOD_REFS, URINE_REFS, extractPdfText, parseBloodTestText, analyzeItems, testSummary, type TestFlag
} from '../lib/gymEngine'

const DAY_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']

const SUBTABS = [
  { id: 'session', name: 'سشن', ico: '🏋️' },
  { id: 'programs', name: 'برنامه‌ها', ico: '🗂️' },
  { id: 'body', name: 'بدن', ico: '📏' },
  { id: 'food', name: 'تغذیه', ico: '🍽️' },
  { id: 'recovery', name: 'ریکاوری', ico: '🛌' },
  { id: 'supp', name: 'مکمل و تزریق', ico: '💉' },
  { id: 'tests', name: 'آزمایش', ico: '🧪' },
  { id: 'stats', name: 'آمار', ico: '📊' }
] as const
type Sub = typeof SUBTABS[number]['id']

export default function GymView({ db }: { db: DBShape }) {
  const [sub, setSub] = useState<Sub>('session')
  const [sel, setSel] = useState(todayISO())
  const g = db.gym
  const program = getProgram(g.activeProgram)
  const hasData = (d: string) => !!(g.sessions[d] || g.recovery[d] || g.measurements.some(m => m.date === d))
  const showNav = sub === 'session' || sub === 'food' || sub === 'recovery'
  return (
    <>
      <div className="nav">
        {SUBTABS.map(t => (
          <button key={t.id} className={sub === t.id ? 'on' : ''} onClick={() => setSub(t.id)}>
            <span style={{ marginInlineEnd: 4 }}>{t.ico}</span>{t.name}
          </button>
        ))}
      </div>
      {showNav && <DateNav sel={sel} setSel={setSel} hasData={hasData} />}
      {sub === 'session' && <SessionTab db={db} sel={sel} program={program} />}
      {sub === 'programs' && <ProgramsTab db={db} />}
      {sub === 'body' && <BodyTab db={db} />}
      {sub === 'food' && <FoodTab db={db} sel={sel} program={program} />}
      {sub === 'recovery' && <RecoveryTab key={sel} db={db} sel={sel} />}
      {sub === 'supp' && <SuppTab db={db} />}
      {sub === 'tests' && <TestsTab db={db} />}
      {sub === 'stats' && <StatsTab db={db} />}
    </>
  )
}

function DateNav({ sel, setSel, hasData }: { sel: string; setSel: (d: string) => void; hasData: (d: string) => boolean }) {
  const today = todayISO()
  const shift = (n: number) => {
    const next = addDaysISO(sel, n)
    if (next > today) return
    setSel(next)
  }
  const j = dateToJalali(sel)
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="filterbar" style={{ marginBottom: 6 }}>
        <button className="btn sm" onClick={() => shift(-1)}>◀ روز قبل</button>
        <button className="btn sm" onClick={() => setSel(today)} disabled={sel === today}>امروز</button>
        <button className="btn sm" onClick={() => shift(1)} disabled={sel === today}>روز بعد ▶</button>
        <DatePicker value={sel} max={today} onChange={v => { if (v && v <= today) setSel(v) }} />
        <b style={{ fontSize: 13 }}>{jalaliWeekdayName(j)}، {formatJalali(j)}</b>
        {sel !== today && <span className="pill dim">بازبینی روز قبل</span>}
      </div>
      <div className="filterbar" style={{ marginBottom: 0 }}>
        {Array.from({ length: 14 }, (_, i) => {
          const d = addDaysISO(today, i - 13)
          const has = hasData(d)
          return (
            <button
              key={d}
              className={'btn sm' + (d === sel ? ' ac' : '')}
              onClick={() => setSel(d)}
              title={formatJalali(dateToJalali(d))}
              style={{ minWidth: 34, padding: '3px 5px', opacity: has ? 1 : 0.5 }}
            >
              {DAY_SHORT[(isoWeekday(d) + 1) % 7]}{has ? ' ●' : ''}
            </button>
          )
        })}
      </div>
      <p className="note" style={{ marginTop: 6 }}>● = آن روز داده ثبت شده — بزن تا ببینی/ویرایش کنی. روزهای قبل هم قابل ثبت‌اند.</p>
    </div>
  )
}

/* ============================ سشن ============================ */
function SessionTab({ db, sel, program }: { db: DBShape; sel: string; program: GymProgram }) {
  const g = db.gym
  const today = todayISO()
  const wd = isoWeekday(sel)
  const isGym = program.days.includes(wd)
  const rec = g.sessions[sel]
  const template = program.sessions[wd] ?? null
  const meals = isGym ? MEALS_GYM : MEALS_REST

  const start = () => {
    if (rec) return
    const r = buildSession(sel, wd, program.sessions)
    updateGym({ sessions: { ...g.sessions, [sel]: r } })
  }

  const setRow = (ei: number, ri: number, field: 'w' | 'r' | 'rir', val: number) => {
    patchSession(sel, r => {
      r.ex[ei].rows[ri][field] = val
      recomputeSession(r)
    })
  }
  const setWt = (key: 't0' | 't1', val: number) => {
    patchSession(sel, r => { r[key] = val || undefined })
  }
  const toggleMeal = (i: number) => {
    patchSession(sel, r => {
      const f = r.food ?? { meals: {} }
      f.meals = { ...f.meals, [i]: !f.meals[i] }
      r.food = f
    })
  }
  const setWater = (v: number) => {
    patchSession(sel, r => { const f = r.food ?? { meals: {} }; f.water = v || undefined; r.food = f })
  }
  const addMini = (i: number) => {
    const m = MINI[i]
    patchSession(sel, r => {
      r.mini.push({ name: m.name, muscle: m.muscle, sets: m.sets, range: m.range, time: exTime(m.sets, m.muscle), rest: m.rest, desc: m.desc })
    })
  }
  const rmMini = (i: number) => {
    patchSession(sel, r => { r.mini.splice(i, 1) })
  }

  return (
    <>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <div>
            <h3>
              {jalaliWeekdayName(dateToJalali(sel))}، {formatJalali(dateToJalali(sel))}
              {sel !== today && <span className="pill dim">بازبینی</span>}
            </h3>
            <span className="note">{isGym ? 'روز باشگاه' : 'بدون باشگاه (ورود وزن و تغذیه می‌توانی ثبت کنی)'}</span>
          </div>
          {isGym && <span className="pill">{template?.name}</span>}
        </div>
        {!rec ? (
          isGym ? <button className="btn ac" style={{ marginTop: 10 }} onClick={start}>＋ شروع سشن {template?.name}</button>
            : <div className="empty"><b>این روز جلسهٔ باشگاه نیست</b>برای ورودی/خروجی وزن و تغذیه دکمهٔ «ثبت وزن و تغذیه» بزن</div>
        ) : (
          <SessionEditor rec={rec} template={template} onRow={setRow} onWt={setWt} onMeal={toggleMeal} onWater={setWater} onMini={addMini} onRmMini={rmMini} meals={meals} />
        )}
        {!rec && !isGym && (
          <button className="btn" style={{ marginTop: 8 }} onClick={start}>ثبت وزن و تغذیه</button>
        )}
      </div>

      {isGym && template && (
        <div className="card">
          <h3>{template.name}</h3>
          <p className="note" style={{ margin: '2px 0 4px' }}>بخش‌ها: {template.parts}</p>
          <p className="note" style={{ background: 'var(--card2)', borderRadius: 10, padding: '8px 10px' }}>منطق روز: {template.focus}</p>
          {template.ex.map((e, i) => (
            <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--bd)' }}>
              <b style={{ fontSize: 13.5 }}>{toFaDigits(i + 1)}) {e.name} ({e.en})</b>
              {e.group && <span className="pill" style={{ marginInlineStart: 6 }}>⚡ {e.group}</span>}
              <div className="note mono" style={{ marginTop: 2 }}>
                {e.typeText} · {toFaDigits(e.sets)} ست × {toFaDigits(e.range[0])}–{toFaDigits(e.range[1])} تکرار{e.setsNote ? ` ${e.setsNote}` : ''} · استراحت {e.restText}
              </div>
              <div className="note" style={{ marginTop: 2 }}>🎯 هدف: {e.target}</div>
              <div className="note">📖 {e.desc}</div>
              {e.alt && <div className="help">🔄 جایگزین: {e.alt}</div>}
              {e.superset && <div className="help">⚡ سوپرست: {e.superset}</div>}
            </div>
          ))}
          <p className="note" style={{ marginTop: 8 }}>
            تایم مستقیم کل ≈ {toFaDigits(Math.round(template.ex.reduce((s, e) => s + exTime(e.sets, e.muscle), 0)))} دقیقه
          </p>
        </div>
      )}

      <div className="card">
        <h3>📜 {program.name} <span className="pill">برنامهٔ فعال</span></h3>
        <p className="note">{program.subtitle}</p>
        <p className="note" style={{ marginTop: 4 }}>{program.goal}</p>
        <p className="note" style={{ marginTop: 4 }}>{program.layout}</p>
      </div>

      <div className="card">
        <h3>📋 قوانین اجرای برنامه</h3>
        {program.rules.map((r, i) => <p key={i} className="note" style={{ margin: '3px 0' }}>• {r}</p>)}
        <h4 style={{ fontSize: 13.5, margin: '14px 0 4px', color: 'var(--ac)' }}>اصول پیشرفت و اجرای برنامه</h4>
        {program.principles.map(p => (
          <div key={p.title} style={{ margin: '8px 0' }}>
            <b style={{ fontSize: 12.5 }}>{p.title}</b>
            {p.lines.map((l, i) => <p key={i} className="note" style={{ margin: '2px 0' }}>• {l}</p>)}
          </div>
        ))}
        <p className="note" style={{ marginTop: 10, background: 'var(--card2)', borderRadius: 10, padding: '8px 10px' }}>{program.finalGoal}</p>
      </div>
    </>
  )
}

/* ============================ برنامه‌ها ============================ */
function ProgramsTab({ db }: { db: DBShape }) {
  const active = getProgram(db.gym.activeProgram)
  const select = (p: GymProgram) => {
    if (p.id === active.id) return
    updateGym({ activeProgram: p.id })
  }
  return (
    <>
      <div className="card">
        <h3>🗂️ انتخاب برنامهٔ تمرینی</h3>
        <p className="note">
          یک برنامه را انتخاب کن؛ از آن به بعد سشن‌ها، قوانین و چیدمان هفته بر اساس همان برنامه ساخته می‌شود.
          سشن‌های گذشته با تغییر برنامه حفظ می‌شوند و می‌توانی هر وقت خواستی برنامه را عوض کنی.
        </p>
      </div>
      {GYM_PROGRAMS.map(p => {
        const isActive = p.id === active.id
        const exCount = Object.values(p.sessions).reduce((s, t) => s + t.ex.length, 0)
        const supersetCount = Object.values(p.sessions).reduce((s, t) => s + t.ex.filter(e => e.group).length, 0)
        return (
          <div className="card" key={p.id} style={isActive ? { borderColor: 'var(--ac)' } : undefined}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <h3 style={{ margin: 0 }}>
                {p.name}
                {isActive && <span className="pill">✓ برنامهٔ فعال</span>}
              </h3>
              {!isActive && <button className="btn ac sm" onClick={() => select(p)}>انتخاب این برنامه</button>}
            </div>
            <p className="note" style={{ marginTop: 4 }}>{p.subtitle}</p>
            <p className="note" style={{ marginTop: 4 }}>{p.goal}</p>
            <p className="note" style={{ marginTop: 4 }}>{p.layout}</p>
            <div className="k" style={{ margin: '10px 0 0' }}>
              <div><b>{toFaDigits(Object.keys(p.sessions).length)}</b><span>روز تمرین در هفته</span></div>
              <div><b>{toFaDigits(exCount)}</b><span>حرکت در برنامه</span></div>
              <div><b>{toFaDigits(supersetCount)}</b><span>حرکت در سوپرست/تریپ‌ست</span></div>
            </div>
            <div style={{ marginTop: 8 }}>
              <b style={{ fontSize: 12.5 }}>قوانین اجرای برنامه:</b>
              {p.rules.map((r, i) => <p key={i} className="note" style={{ margin: '2px 0' }}>• {r}</p>)}
            </div>
            <div style={{ marginTop: 6 }}>
              <b style={{ fontSize: 12.5 }}>جلسات:</b>
              {Object.values(p.sessions).map((t, i) => (
                <p key={i} className="note" style={{ margin: '2px 0' }}>
                  • {t.name} — {t.parts} ({toFaDigits(t.ex.length)} حرکت)
                </p>
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}

function SessionEditor({ rec, template, onRow, onWt, onMeal, onWater, onMini, onRmMini, meals }: {
  rec: SessionRecord
  template: SessionTemplate | null
  onRow: (ei: number, ri: number, f: 'w' | 'r' | 'rir', v: number) => void
  onWt: (k: 't0' | 't1', v: number) => void
  onMeal: (i: number) => void
  onWater: (v: number) => void
  onMini: (i: number) => void
  onRmMini: (i: number) => void
  meals: MealPlan[]
}) {
  const food = rec.food ?? { meals: {} }
  const mealsDone = meals.filter((_, i) => food.meals[i]).length
  const mealsPct = meals.length ? Math.round(mealsDone / meals.length * 100) : 0
  const totalRows = rec.ex.reduce((s, e) => s + e.rows.length, 0)
  const doneRows = rec.ex.reduce((s, e) => s + e.rows.filter(r => r.w > 0 && r.r > 0).length, 0)
  const setPct = totalRows ? Math.round(doneRows / totalRows * 100) : null
  return (
    <>
      <div className="card" style={{ display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap' }}>
        <div style={{ textAlign: 'center' }}>
          <RingChart pct={mealsPct} size={90} stroke={10} color="var(--orange)" label="رعایت وعده‌ها" />
        </div>
        {setPct != null && (
          <div style={{ textAlign: 'center' }}>
            <RingChart pct={setPct} size={90} stroke={10} color="var(--ac)" label="تکمیل ست‌ها" />
          </div>
        )}
      </div>
      <div className="k">
        <div><b>{toFaDigits(rec.t0 ?? '—')}→{toFaDigits(rec.t1 ?? '—')}</b><span>وزن ورودی/خروجی kg</span></div>
        <div><b>{toFaDigits(mealsPct)}٪</b><span>رعایت وعده‌ها</span></div>
        <div><b>{toFaDigits(rec.vol ?? 0)}</b><span>حجم (وزن×ست)</span></div>
        <div><b>{toFaDigits(rec.dur ?? 0)}</b><span>تایم مستقیم (دقیقه)</span></div>
      </div>

      <div className="card">
        <h3>وزن</h3>
        <div className="grid2">
          <Field label="ورودی (kg)"><input type="number" step="0.1" value={rec.t0 ?? ''} onChange={e => onWt('t0', +e.target.value)} placeholder="مثلا ۶۹" /></Field>
          <Field label="خروجی (kg)"><input type="number" step="0.1" value={rec.t1 ?? ''} onChange={e => onWt('t1', +e.target.value)} placeholder="مثلا ۶۹٫۲" /></Field>
        </div>
      </div>

      {rec.ex.map((e, ei) => (
        <ExerciseCard key={ei} e={e} info={template?.ex.find(x => x.name === e.name)} onRow={(ri, f, v) => onRow(ei, ri, f, v)} />
      ))}

      <div className="card">
        <h3>حرکات تکمیلی (زیبایی) — زیربغل/فیله/ساعد/کول/گردن/ریز</h3>
        {rec.mini.length === 0 && <p className="note">از فهرست پایین اضافه کن؛ تایم مستقیم دارند و هرکدام توضیح علمی خودش را دارد.</p>}
        {rec.mini.map((m, i) => {
          const info = MINI.find(x => x.name === m.name)
          return (
            <div key={i} className="row">
              <div style={{ flex: 1 }}>
                <b>{m.name}</b>
                <div className="note">{toFaDigits(m.sets)}×{toFaDigits(m.range[0])}–{toFaDigits(m.range[1])} · {toFaDigits(Math.round(m.time))} دقیقه</div>
                {(m.desc ?? info?.desc) && <div className="help">{m.desc ?? info?.desc}</div>}
              </div>
              <button className="btn bad sm" onClick={() => onRmMini(i)}>✕</button>
            </div>
          )
        })}
        <div className="filterbar" style={{ marginTop: 8 }}>
          {MINI.map((m, i) => <button key={i} className="btn sm" title={m.desc} onClick={() => onMini(i)}>+ {m.name}</button>)}
        </div>
      </div>

      <div className="card">
        <h3>تغذیه این روز — تیک بزن وعده‌هایی که خوردی و رعایت کردی</h3>
        {meals.map((m, i) => (
          <label className="row" key={i} style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={!!food.meals[i]} onChange={() => onMeal(i)} style={{ marginTop: 4 }} />
            <div style={{ flex: 1 }}>
              <b>{m.name}</b>
              <div className="note">{m.why}</div>
              <div className="help">＋ برای بهترشدنش: {m.add}</div>
            </div>
          </label>
        ))}
        <Field label="آب (لیتر)"><input type="number" step="0.25" value={food.water ?? ''} onChange={e => onWater(+e.target.value)} placeholder="مثلا ۳" /></Field>
      </div>
    </>
  )
}

function ExerciseCard({ e, info, onRow }: { e: GymExercise; info?: SessionTemplate['ex'][number]; onRow: (ri: number, f: 'w' | 'r' | 'rir', v: number) => void }) {
  const best = e.rows.reduce((m, r) => Math.max(m, est1rm(r.w, r.r)), 0)
  const isPR = best > (e.pr ?? 0)
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <b>
          {e.name}{e.en ? ` (${e.en})` : ''} {isPR && <span className="pill" style={{ background: 'var(--warn)', color: '#fff' }}>PR</span>}
          {e.group && <span className="pill" style={{ marginInlineStart: 6 }}>⚡ {e.group}</span>}
        </b>
        <span className="note">{e.typeText ?? (e.type === 'compound' ? 'Compound' : 'Iso')} · استراحت {e.restText ?? toFaDigits(e.rest) + ' ثانیه'}</span>
      </div>
      {info && (
        <>
          <div className="note" style={{ marginTop: 4 }}>🎯 هدف: {info.target}</div>
          <div className="note">{info.desc}</div>
          {info.alt && <div className="help">🔄 جایگزین: {info.alt}</div>}
          {info.superset && <div className="help">⚡ سوپرست: {info.superset}</div>}
        </>
      )}
      <table style={{ minWidth: 320 }}>
        <tr><th>#</th><th>وزن kg</th><th>تکرار</th><th>RIR</th><th>۱RM</th><th>استراحت</th></tr>
        {e.rows.map((r, i) => (
          <tr key={i}>
            <td className="mono">{toFaDigits(i + 1)}</td>
            <td><input type="number" step="0.5" value={r.w || ''} onChange={ev => onRow(i, 'w', +ev.target.value)} style={{ width: 64, textAlign: 'center' }} /></td>
            <td><input type="number" value={r.r || ''} onChange={ev => onRow(i, 'r', +ev.target.value)} style={{ width: 56, textAlign: 'center' }} /></td>
            <td><input type="number" min="0" max="10" value={r.rir} onChange={ev => onRow(i, 'rir', +ev.target.value)} style={{ width: 48, textAlign: 'center' }} /></td>
            <td className="mono">{r.w > 0 && r.r > 0 ? toFaDigits(est1rm(r.w, r.r)) : '—'}</td>
            <td><RestBtn sec={e.rest} /></td>
          </tr>
        ))}
      </table>
    </div>
  )
}

function RestBtn({ sec }: { sec: number }) {
  const [left, setLeft] = useState<number | null>(null)
  const ref = useRef<number | null>(null)
  useEffect(() => () => { if (ref.current) clearInterval(ref.current) }, [])
  const start = () => {
    if (ref.current) { clearInterval(ref.current); ref.current = null; setLeft(null); return }
    let n = sec
    setLeft(n)
    ref.current = window.setInterval(() => {
      n -= 1
      setLeft(n)
      if (n <= 0) { if (ref.current) clearInterval(ref.current); ref.current = null; setLeft(null) }
    }, 1000)
  }
  return (
    <button className={'btn sm' + (left != null ? ' ac' : '')} onClick={start} style={{ direction: 'ltr' }}>
      ⏱ {toFaDigits(left ?? sec)}s
    </button>
  )
}

/* ============================ بدن ============================ */
function BodyTab({ db }: { db: DBShape }) {
  const g = db.gym
  const [b, setB] = useState({ ...g.base })
  const [m, setM] = useState<Partial<Measurement>>({
    wt: g.measurements[g.measurements.length - 1]?.wt,
    belly: g.measurements[g.measurements.length - 1]?.belly,
    waist: g.measurements[g.measurements.length - 1]?.waist,
    chest: g.measurements[g.measurements.length - 1]?.chest,
    arm: g.measurements[g.measurements.length - 1]?.arm,
    fore: g.measurements[g.measurements.length - 1]?.fore,
    thigh: g.measurements[g.measurements.length - 1]?.thigh,
    calf: g.measurements[g.measurements.length - 1]?.calf,
    fat: g.measurements[g.measurements.length - 1]?.fat
  })
  const saveBase = () => { updateGym({ base: { ...g.base, ...b } }) }
  const saveMeas = () => {
    const date = todayISO()
    const nm: Measurement = { date, ...m }
    const list = g.measurements.filter(x => x.date !== date)
    list.push(nm)
    list.sort((a, c) => a.date.localeCompare(c.date))
    updateGym({ measurements: list })
  }
  const bm = bmi(b)
  const fat = m.fat ?? estFat(b)
  const wt = lastWeight(b, g.measurements)

  return (
    <>
      <div className="card">
        <h3>اطلاعات پایه</h3>
        <div className="grid2">
          <Field label="سن"><input type="number" value={b.age ?? ''} onChange={e => setB({ ...b, age: +e.target.value || undefined })} /></Field>
          <Field label="قد (cm)"><input type="number" value={b.ht ?? ''} onChange={e => setB({ ...b, ht: +e.target.value || undefined })} /></Field>
          <Field label="وزن پایه (kg)"><input type="number" step="0.1" value={b.wt ?? ''} onChange={e => setB({ ...b, wt: +e.target.value || undefined })} /></Field>
          <Field label="جنسیت">
            <select value={b.sex ?? 'male'} onChange={e => setB({ ...b, sex: e.target.value as 'male' | 'female' })}>
              <option value="male">مرد</option><option value="female">زن</option>
            </select>
          </Field>
          <Field label="سابقهٔ تمرین">
            <select value={b.exp ?? 'intermediate'} onChange={e => setB({ ...b, exp: e.target.value as 'novice' | 'intermediate' | 'advanced' })}>
              <option value="novice">آغازین</option><option value="intermediate">متوسط</option><option value="advanced">پیشرفته</option>
            </select>
          </Field>
          <Field label="هدف ورزشی">
            <select value={b.goal ?? 'bulking'} onChange={e => setB({ ...b, goal: e.target.value as 'bulking' | 'cutting' | 'maintain' })}>
              <option value="bulking">حجم‌گیری</option><option value="cutting">کات</option><option value="maintain">حفظ</option>
            </select>
          </Field>
          <Field label="روزهای باشگاه در هفته"><input type="number" value={b.days ?? ''} onChange={e => setB({ ...b, days: +e.target.value || undefined })} /></Field>
          <Field label="سطح فعالیت روزانه">
            <select value={String(b.act ?? 1.55)} onChange={e => setB({ ...b, act: +e.target.value })}>
              <option value="1.375">کم‌تحرک</option><option value="1.55">متوسط</option><option value="1.725">زیاد</option>
            </select>
          </Field>
          <Field label="ساعت خواب (میانگین)"><input type="number" step="0.5" value={b.sleep ?? ''} onChange={e => setB({ ...b, sleep: +e.target.value || undefined })} /></Field>
          <Field label="محدودیت/آسیب (اختیاری)"><input type="text" value={b.injury ?? ''} onChange={e => setB({ ...b, injury: e.target.value })} /></Field>
        </div>
        <button className="btn ac" style={{ marginTop: 10 }} onClick={saveBase}>ذخیرهٔ اطلاعات پایه</button>
      </div>

      <div className="card">
        <h3>اندازه‌گیری بدن (امروز)</h3>
        <div className="grid2">
          <Field label="وزن (kg)"><input type="number" step="0.1" value={m.wt ?? ''} onChange={e => setM({ ...m, wt: +e.target.value || undefined })} /></Field>
          <Field label="دور شکم (cm)"><input type="number" step="0.1" value={m.belly ?? ''} onChange={e => setM({ ...m, belly: +e.target.value || undefined })} /></Field>
          <Field label="دور کمر (cm)"><input type="number" step="0.1" value={m.waist ?? ''} onChange={e => setM({ ...m, waist: +e.target.value || undefined })} /></Field>
          <Field label="دور سینه (cm)"><input type="number" step="0.1" value={m.chest ?? ''} onChange={e => setM({ ...m, chest: +e.target.value || undefined })} /></Field>
          <Field label="دور بازو (cm)"><input type="number" step="0.1" value={m.arm ?? ''} onChange={e => setM({ ...m, arm: +e.target.value || undefined })} /></Field>
          <Field label="دور ساعد (cm)"><input type="number" step="0.1" value={m.fore ?? ''} onChange={e => setM({ ...m, fore: +e.target.value || undefined })} /></Field>
          <Field label="دور ران (cm)"><input type="number" step="0.1" value={m.thigh ?? ''} onChange={e => setM({ ...m, thigh: +e.target.value || undefined })} /></Field>
          <Field label="دور ساق (cm)"><input type="number" step="0.1" value={m.calf ?? ''} onChange={e => setM({ ...m, calf: +e.target.value || undefined })} /></Field>
          <Field label="چربی تخمینی (٪)"><input type="number" step="0.1" value={m.fat ?? ''} onChange={e => setM({ ...m, fat: +e.target.value || undefined })} /></Field>
        </div>
        <div className="k" style={{ margin: '10px 0' }}>
          <div><b>{bm ? toFaDigits(bm.toFixed(1)) : '—'}</b><span>BMI {bm ? (bm < 18.5 ? '· لاغر' : bm < 25 ? '· عادی' : bm < 30 ? '· اضافه‌وزن' : '· چاق') : ''}</span></div>
          <div><b>{wt ? toFaDigits(wt) + ' kg' : '—'}</b><span>آخرین وزن</span></div>
          <div><b>{fat ? toFaDigits(Math.round(fat)) + '٪' : '—'}</b><span>چربی تخمینی</span></div>
          <div><b>{m.waist ? toFaDigits(m.waist) + ' cm' : '—'}</b><span>دور کمر</span></div>
        </div>
        <button className="btn ac" onClick={saveMeas}>ذخیرهٔ اندازه‌گیری</button>
        <p className="help" style={{ marginTop: 6 }}>هر هفته یا دو هفته یک‌بار ثبت کن تا تغییرات تحلیل شود.</p>
      </div>

      <div className="card">
        <h3>تحلیل تغییرات (۴ هفته اخیر)</h3>
        <p className="note">{bodyAnalysis(g.measurements, b.goal ?? 'bulking')}</p>
      </div>

      <div className="card">
        <h3>تاریخچهٔ اندازه‌گیری (روزهای قبل)</h3>
        {g.measurements.length === 0 && <p className="note">هنوز اندازه‌گیری‌ای ثبت نشده.</p>}
        {g.measurements.length > 0 && (
          <table>
            <tr><th>تاریخ</th><th>وزن kg</th><th>کمر</th><th>شکم</th><th>بازو</th><th>ران</th><th>چربی٪</th></tr>
            {[...g.measurements].reverse().map((m, i) => (
              <tr key={i}>
                <td>{formatJalali(dateToJalali(m.date))}</td>
                <td className="mono">{m.wt ? toFaDigits(m.wt) : '—'}</td>
                <td className="mono">{m.waist ? toFaDigits(m.waist) : '—'}</td>
                <td className="mono">{m.belly ? toFaDigits(m.belly) : '—'}</td>
                <td className="mono">{m.arm ? toFaDigits(m.arm) : '—'}</td>
                <td className="mono">{m.thigh ? toFaDigits(m.thigh) : '—'}</td>
                <td className="mono">{m.fat ? toFaDigits(m.fat) : '—'}</td>
              </tr>
            ))}
          </table>
        )}
      </div>
    </>
  )
}

/* ============================ تغذیه ============================ */
function FoodTab({ db, sel, program }: { db: DBShape; sel: string; program: GymProgram }) {
  const g = db.gym
  const n = useMemo(() => nutrition(g.base), [g.base])
  const today = todayISO()
  const rec = g.sessions[sel]
  const food = rec?.food ?? { meals: {} }
  const wd = isoWeekday(sel)
  const isGym = program.days.includes(wd)
  const meals = isGym ? MEALS_GYM : MEALS_REST
  const done = meals.filter((_, i) => food.meals[i]).length
  const pct = meals.length ? Math.round(done / meals.length * 100) : 0

  const toggleMeal = (i: number) => {
    if (!rec) return
    patchSession(sel, r => { const f = r.food ?? { meals: {} }; f.meals = { ...f.meals, [i]: !f.meals[i] }; r.food = f })
  }
  const setWater = (v: number) => {
    if (!rec) return
    patchSession(sel, r => { const f = r.food ?? { meals: {} }; f.water = v || undefined; r.food = f })
  }

  return (
    <>
      <div className="card">
        <h3>اهداف روزانه (بر اساس قد/وزن پایه)</h3>
        <div className="k" style={{ margin: '8px 0' }}>
          <div><b>{toFaDigits(n.cal)}</b><span>کالری (هدف)</span></div>
          <div><b>{toFaDigits(n.tdee)}</b><span>مقدار نگهداری (TDEE)</span></div>
          <div><b>{toFaDigits(n.prot)} g</b><span>پروتئین</span></div>
          <div><b>{toFaDigits(n.fat)} g</b><span>چربی</span></div>
          <div><b>{toFaDigits(n.carb)} g</b><span>کربوهیدرات</span></div>
          <div><b>{toFaDigits(pct)}٪</b><span>رعایت وعده‌های این روز</span></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
          <RingChart pct={rec ? pct : null} size={86} stroke={9.5} color="var(--orange)" label="رعایت وعده‌های این روز" />
        </div>
        <p className="help">تخمین بر پایهٔ فرمول Mifflin-St Jeor + ضریب فعالیت. با روند وزن و قدرت اصلاحش کن.</p>
      </div>

      <div className="card">
        <h3>وعده‌های {sel !== today ? 'این روز' : 'امروز'} — تیک بزن</h3>
        {!rec && <p className="note">برای این روز جلسه‌ای ثبت نشده. از تب «سشن» یک روز بساز (حتی برای روزهای قبل) تا اینجا فعال شود.</p>}
        {rec && meals.map((mm, i) => (
          <label className="row" key={i} style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={!!food.meals[i]} onChange={() => toggleMeal(i)} style={{ marginTop: 4 }} />
            <div style={{ flex: 1 }}>
              <b>{mm.name}</b>
              <div className="note">{mm.why}</div>
              <div className="help">＋ برای بهترشدنش: {mm.add}</div>
            </div>
          </label>
        ))}
        {rec && <Field label="آب (لیتر)"><input type="number" step="0.25" value={food.water ?? ''} onChange={e => setWater(+e.target.value)} placeholder="مثلا ۳" /></Field>}
      </div>
    </>
  )
}

/* ============================ ریکاوری ============================ */
function RecoveryTab({ db, sel }: { db: DBShape; sel: string }) {
  const g = db.gym
  const r = g.recovery[sel] ?? {}
  const [v, setV] = useState<Recovery>({ ...r })
  const sc = recScore(v)
  const save = () => { updateGym({ recovery: { ...g.recovery, [sel]: v } }) }

  const field = (k: keyof Recovery, label: string) => (
    <Field label={label}><input type="number" min="0" max="10" value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: +e.target.value || undefined })} /></Field>
  )

  return (
    <>
      <div className="card">
        <h3>ریکاوری و آب‌درمانی</h3>
        <ul style={{ paddingInlineStart: 18, fontSize: 13 }}>
          <li>۷ تا ۱۰ هزار قدم در روز؛ پیاده‌روی پنجشنبه و جمعه</li>
          <li>کشش و تحرک مفاصل ۱۰ دقیقه بعد تمرین یا شب</li>
          <li>دیلود: هر ۵ تا ۸ هفته — اگر افت عملکرد یا خستگی انباشته ایجاد شد، یک هفته حجم تمرین را حدود ۳۰ تا ۵۰٪ کاهش بده (طبق اصول برنامه)</li>
          <li><b>آب‌درمانی:</b> بعد از جلسهٔ سنگین پا (یکشنبه/چهارشنبه) → دوش <u>سرد</u> ۱۰–۲۰ ثانیه برای کاهش التهاب؛ بعد از بالاتنه → حمام <u>داغ</u> کوتاه برای ریلکس و خواب بهتر. در دوران استرویید به‌خاطر حساسیت عروقی ملایم باش.</li>
          <li>درد تیز مفصل یا تاندون = توقف و استراحت</li>
        </ul>
      </div>
      <div className="card">
        <h3>ثبت ریکاوری این روز</h3>
        <div className="grid2">
          {field('sleep', 'کیفیت خواب (۱–۱۰)')}
          {field('energy', 'میزان انرژی (۱–۱۰)')}
          {field('fatigue', 'خستگی (۱ کم – ۱۰ زیاد)')}
          {field('sore', 'درد عضلانی (۱–۱۰)')}
          {field('stress', 'استرس (۱–۱۰)')}
          {field('motiv', 'انگیزه (۱–۱۰)')}
          {field('hrv', 'ضربان قلب استراحت (اختیاری)')}
        </div>
        <button className="btn ac" style={{ marginTop: 10 }} onClick={save}>ذخیرهٔ ریکاوری</button>
        <div className="k" style={{ margin: '12px 0 0' }}>
          <div><b className={sc != null ? (sc >= 70 ? 'pos' : sc >= 45 ? 'warn' : 'neg') : ''}>{sc != null ? toFaDigits(sc) + '٪' : '—'}</b><span>آمادگی تمرینی امروز</span></div>
          <div><b>{sc != null ? (sc >= 70 ? 'مناسب' : sc >= 45 ? 'متوسط' : 'کم') : '—'}</b><span>{sc == null ? '' : sc >= 70 ? 'تمرین طبق برنامه' : sc >= 45 ? 'شدت ست‌های پایانی را تنظیم کن' : 'سبک‌تر تمرین کن'}</span></div>
        </div>
      </div>
      <div className="card">
        <h3>آزمایش و علائم هشدار</h3>
        <ul style={{ paddingInlineStart: 18, fontSize: 13 }}>
          <li>آزمایش پایه و دوره‌ای با پزشک: چربی خون، آنزیم کبد، هماتوکریت، هورمون‌ها، فشار خون</li>
          <li>فوری به پزشک: سینه‌درد، سردرد شدید، تنگی نفس، تورم یا درد یک ساق، زردی چشم و پوست، تغییر خلق شدید</li>
        </ul>
      </div>
    </>
  )
}

/* ============================ مکمل و تزریق ============================ */
function SuppTab({ db }: { db: DBShape }) {
  const g = db.gym
  const wkStart = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - ((d.getDay() + 1) % 7))
    return jalaliToISO(d.getFullYear(), d.getMonth() + 1, d.getDate())
  }, [])
  const weeks = useMemo(() => {
    return [0, 1, 2, 3].map(w => {
      const days = []
      for (let i = 0; i < 7; i++) {
        const ws = new Date(wkStart)
        ws.setDate(ws.getDate() + w * 7 + i)
        const dow = ws.getDay()
        const inj = g.injections.filter(x => x.days.includes(dow)).map(x => `${x.name} ${x.time}`)
        days.push({ date: jalaliToISO(ws.getFullYear(), ws.getMonth() + 1, ws.getDate()), name: ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'][dow], inj })
      }
      return { n: w + 1, days }
    })
  }, [wkStart, g.injections])

  return (
    <>
      <div className="card" style={{ borderColor: 'var(--bad)', background: 'color-mix(in srgb, var(--bad) 6%, var(--card))' }}>
        <h3 style={{ color: 'var(--bad)' }}>هشدار پزشکی</h3>
        <p className="note">سوستانون، استرویید‌ها (مثل M10) و وینستروزول ترکیبات دارویی/استروئیدی هستند. برنامهٔ دقیق <b>دوز، روز و ساعت</b> تزریق را فقط با پزشک ورزشی یا متخصص غدد و بر اساس آزمایش خون تنظیم و پیگیری کن. برنامه‌های زیر «الگوی پیشنهادی و رایج برای شروع» هستند نه دستور پزشکی.</p>
      </div>

      <div className="card">
        <h3>مکمل‌های روزانه (چه روز / چه وعده / چه ساعت)</h3>
        <table>
          <tr><th>مکمل</th><th>روز</th><th>وعده / ساعت</th><th>مقدار</th><th>نکته</th></tr>
          {(g.supplements.length ? g.supplements : SUPPLEMENTS).map((s, i) => (
            <tr key={i}><td>{s.name}</td><td className="mono">{s.day}</td><td className="n">{s.slot}</td><td className="mono">{s.dose}</td><td className="n">{s.note}</td></tr>
          ))}
        </table>
        <p className="help" style={{ marginTop: 6 }}>پروتئین وی فقط برای تکمیل پروتئین روز (به‌خصوص بعد تمرین ۱۹:۳۰).</p>
      </div>

      <div className="card">
        <h3>الگوی تزریق (پیشنهادی — حتماً با پزشک نهایی کن)</h3>
        <table>
          <tr><th>ترکیب</th><th>الگو</th><th>روز/ساعت</th><th>دوز</th><th>نکته</th></tr>
          {(g.injections.length ? g.injections : INJECTIONS).map((s, i) => (
            <tr key={i}><td>{s.name}</td><td className="mono">{s.pattern}</td><td className="n">{['ش','ی','د','س','چ','پ','ج'].filter((_, j) => s.days.includes(j)).join('، ')} — {s.time}</td><td className="n">{s.dose}</td><td className="n">{s.note}</td></tr>
          ))}
        </table>
        <p className="help" style={{ marginTop: 6 }}>سوزن جدید و استریل برای هر تزریق؛ محل‌ها را بچرخان؛ پوست را ضدعفونی کن؛ بعد از تزریق ۵ دقیقه فشار ملایم؛ تورم/درد شدید/عفونت = توقف. ترتیب/فاصله‌ها الگوست، دوز نهایی با پزشک.</p>
      </div>

      <div className="card">
        <h3>تقویم تزریق ۴ هفته‌ای (از این هفته)</h3>
        {weeks.map(wk => (
          <div key={wk.n} style={{ marginBottom: 10 }}>
            <b style={{ fontSize: 13 }}>هفتهٔ {toFaDigits(wk.n)}</b>
            <table style={{ minWidth: 420 }}>
              <tr><th>روز</th><th>تاریخ</th><th>تزریق</th></tr>
              {wk.days.map((d, i) => (
                <tr key={i}><td>{d.name}</td><td className="mono">{toFaDigits(d.date.slice(8))}/{toFaDigits(d.date.slice(5, 7))}</td><td className="n">{d.inj.length ? d.inj.join(' · ') : '—'}</td></tr>
              ))}
            </table>
          </div>
        ))}
      </div>
    </>
  )
}

/* ============================ آزمایش ============================ */
function flagColor(s: TestFlag['status']): string {
  if (s === 'ok') return 'var(--ok)'
  if (s === 'crit-high' || s === 'crit-low') return 'var(--bad)'
  return 'var(--warn)'
}
function flagLabel(s: TestFlag['status']): string {
  return s === 'ok' ? 'طبیعی' : s === 'low' ? 'پایین' : s === 'high' ? 'بالا' : s === 'crit-high' ? 'بالا (بحرانی)' : 'پایین (بحرانی)'
}

function TestsTab({ db }: { db: DBShape }) {
  const tests = db.gymTest ?? []
  const [kind, setKind] = useState<'blood' | 'urine' | 'other'>('blood')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const refs = kind === 'urine' ? URINE_REFS : BLOOD_REFS
  const [items, setItems] = useState<{ name: string; value: number; unit?: string }[]>(refs.map(r => ({ name: r.name, value: 0, unit: r.unit })))
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')

  const switchKind = (k: 'blood' | 'urine' | 'other') => {
    setKind(k)
    const r = k === 'urine' ? URINE_REFS : BLOOD_REFS
    setItems(r.map(x => ({ name: x.name, value: 0, unit: x.unit })))
  }

  const onPdf = async (f: File) => {
    setBusy(true)
    try {
      const text = await extractPdfText(f)
      const parsed = parseBloodTestText(text)
      if (parsed.length) {
        setItems(parsed)
      } else {
        toast('متن قابل‌شناسایی از PDF استخراج نشد (احتمالاً PDF تصویر/اسکن است). لطفاً نتایج را دستی وارد کن.', 'warn')
      }
    } catch (e) {
      toast('خواندن PDF ناموفق بود: ' + String(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    const valid = items.filter(i => i.value > 0)
    if (!valid.length) { toast('حداقل یک نتیجه‌ای که مقدار دارد وارد کن.', 'warn') ; return }
    const t: GymTest = { id: 'test-' + Date.now(), date, kind, items: valid, pdfName: undefined, note: note || undefined }
    updateDB({ gymTest: [t, ...tests] })
    setItems(refs.map(r => ({ name: r.name, value: 0, unit: r.unit })))
    setNote('')
  }
  const remove = (id: string) => updateDB({ gymTest: tests.filter(t => t.id !== id) })

  return (
    <>
      <div className="card">
        <h3>آزمایش خون / ادرار / چکاب</h3>
        <p className="note">PDF نمونهٔ آزمایش را آپلود کن تا نتایج دیجیتال استخراج شوند، یا دستی وارد کن. سیستم بر اساس محدودهٔ مرجع و با توجه به مصرف استروئید/کراتین، تحلیل و هشدار می‌دهد.</p>
        <div className="filterbar">
          <button className={'btn sm' + (kind === 'blood' ? ' ac' : '')} onClick={() => switchKind('blood')}>خون</button>
          <button className={'btn sm' + (kind === 'urine' ? ' ac' : '')} onClick={() => switchKind('urine')}>ادرار</button>
          <button className={'btn sm' + (kind === 'other' ? ' ac' : '')} onClick={() => switchKind('other')}>سایر</button>
          <button className={'btn sm' + (busy ? '' : '')} onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'در حال خواندن…' : '📄 آپلود PDF'}</button>
          <input ref={fileRef} type="file" accept="application/pdf" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void onPdf(f); e.target.value = '' }} />
          <DatePicker value={date} onChange={v => setDate(v)} />
        </div>
      </div>

      <div className="card">
        <h3>نتایج (مقدار + محدودهٔ مرجع)</h3>
        <table style={{ minWidth: 380 }}>
          <tr><th>شاخص</th><th>مقدار</th><th>واحد</th><th>محدودهٔ مرجع</th><th>وضعیت</th></tr>
          {(kind === 'other' ? [] : refs).map((r, i) => {
            const it = items[i]
            const val = it?.value ?? 0
            const st = val > 0 ? (val > r.hi ? (r.critical ? 'crit-high' : 'high') : val < r.lo ? (r.critical ? 'crit-low' : 'low') : 'ok') : null
            return (
              <tr key={i}>
                <td>{r.fa}</td>
                <td><input type="number" step="0.1" value={it?.value || ''} onChange={e => setItems(items.map((x, j) => j === i ? { ...x, value: +e.target.value || 0 } : x))} style={{ width: 80, textAlign: 'center' }} /></td>
                <td className="mono">{r.unit}</td>
                <td className="mono">{toFaDigits(r.lo)}–{toFaDigits(r.hi)}</td>
                <td><span style={{ color: st ? flagColor(st) : 'var(--dim)', fontWeight: 600, fontSize: 12 }}>{st ? flagLabel(st) : '—'}</span></td>
              </tr>
            )
          })}
          {kind === 'other' && <tr><td className="n" colSpan={5}>برای «سایر» فقط تاریخ/نوت ثبت می‌شود؛ شاخص‌های مرجع خون/ادرار را استفاده کن.</td></tr>}
        </table>
        <Field label="یادداشت (اختیاری)"><input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="مثلاً: قبل از شروع دوره" style={{ maxWidth: 320 }} /></Field>
        <button className="btn ac" style={{ marginTop: 10 }} onClick={save}>＋ ذخیرهٔ این آزمایش</button>
      </div>

      <div className="card">
        <h3>آزمایش‌های ثبت‌شده و تحلیل</h3>
        {tests.length === 0 && <p className="note">هنوز آزمایشی ثبت نشده.</p>}
        {tests.map(t => {
          const flags = analyzeItems(t.items)
          const sum = testSummary(flags)
          return (
            <div key={t.id} style={{ borderBottom: '1px solid var(--bd)', padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{toFaDigits(t.date)} · {t.kind === 'blood' ? 'خون' : t.kind === 'urine' ? 'ادرار' : 'سایر'}{t.note ? ` · ${t.note}` : ''}</b>
                <button className="btn bad sm" onClick={() => remove(t.id)}>✕</button>
              </div>
              {flags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '6px 0' }}>
                  {flags.map((f, i) => (
                    <span key={i} style={{ fontSize: 12, padding: '1px 8px', borderRadius: 99, background: 'var(--card2)', border: '1px solid ' + flagColor(f.status), color: flagColor(f.status) }}>
                      {f.fa}: {toFaDigits(f.value)} {flagLabel(f.status)}
                    </span>
                  ))}
                </div>
              )}
              <div>{sum.map((s, i) => <p key={i} className="note" style={{ margin: '3px 0' }}>{s}</p>)}</div>
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ============================ آمار ============================ */
function LineChart({ pts, color = 'var(--ac)', unit = '' }: { pts: [number, number][]; color?: string; unit?: string }) {
  const W = 300, H = 110
  if (!pts.length) return <p className="note">هنوز داده‌ای نیست</p>
  const ys = pts.map(p => p[1])
  const yMin = Math.min(...ys)
  let yMax = Math.max(...ys)
  if (yMax === yMin) yMax = yMin + 1
  const X = (i: number) => 8 + i * ((W - 16) / Math.max(1, pts.length - 1))
  const Y = (v: number) => (H - 18) - ((v - yMin) / (yMax - yMin)) * (H - 36)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%">
      <line x1="0" y1={H - 18} x2={W} y2={H - 18} stroke="var(--bd)" />
      <line x1="0" y1={Y(yMax)} x2={W} y2={Y(yMax)} stroke="var(--bd)" strokeDasharray="3" />
      <text x="4" y={Y(yMax) - 3} fontSize="9" fill="var(--dim)">{toFaDigits(Math.round(yMax))}{unit}</text>
      {pts.length > 1 && <polyline fill="none" stroke={color} strokeWidth="2" points={pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} />}
      {pts.map((p, i) => <circle key={i} cx={X(p[0]).toFixed(1)} cy={Y(p[1]).toFixed(1)} r="2.6" fill={color} />)}
    </svg>
  )
}

function StatsTab({ db }: { db: DBShape }) {
  const g = db.gym
  const sess = Object.values(g.sessions).filter(s => (s.vol ?? 0) > 0).sort((a, b) => a.day.localeCompare(b.day))
  const weightPts: [number, number][] = g.measurements.filter(m => m.wt).map((m, i) => [i, m.wt as number])
  const volPts: [number, number][] = sess.map((s, i) => [i, s.vol ?? 0])
  const recKeys = Object.keys(g.recovery).sort()
  const recSorted: [number, number][] = recKeys.map((k, i) => [i, recScore(g.recovery[k]) ?? 0])
  const foodPts: [number, number][] = sess.map((s, i) => [i, s.food ? Math.round(Object.values(s.food.meals).filter(Boolean).length / 6 * 100) : 0])
  const best1rm = sess.reduce((m, s) => s.ex.reduce((mm, e) => Math.max(mm, est1rm(e.rows.reduce((x, r) => Math.max(x, r.w), 0), e.rows.reduce((x, r) => Math.max(x, r.r), 0))), m), 0)
  const intel = progressionIntel(sess)
  const last = g.measurements[g.measurements.length - 1]

  return (
    <>
      <div className="card">
        <h3>Body Composition — وضعیت و تغییرات بدن</h3>
        <LineChart pts={weightPts} color="var(--cyan)" unit=" kg" />
        <p className="note" style={{ marginTop: 6 }}>
          {last ? `آخرین: وزن ${toFaDigits(last.wt ?? '—')} kg · کمر ${toFaDigits(last.waist ?? '—')} cm · چربی ${toFaDigits(last.fat ?? '—')}٪` : 'اندازه‌گیری را در تب «بدن» ثبت کن.'}
        </p>
        {last?.photo && (
          <div className="grid2" style={{ marginTop: 8 }}>
            {(['f', 's', 'b'] as const).map(k => last.photo![k] ? <img key={k} src={last.photo![k]} alt={k} style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--bd)' }} /> : null)}
          </div>
        )}
      </div>

      <div className="card">
        <h3>Performance — عملکرد و قدرت</h3>
        <LineChart pts={volPts} color="var(--ac)" unit="" />
        <p className="note" style={{ marginTop: 6 }}>
          {sess.length} جلسه ثبت شده · بیشترین ۱RM تخمینی: {toFaDigits(best1rm)} kg
        </p>
      </div>

      <div className="card">
        <h3>Nutrition — تغذیه و مدیریت انرژی</h3>
        <LineChart pts={foodPts} color="var(--orange)" unit="٪" />
        <p className="note" style={{ marginTop: 6 }}>روند درصد رعایت وعده‌ها در جلسات</p>
      </div>

      <div className="card">
        <h3>Recovery — ریکاوری و آمادگی</h3>
        <LineChart pts={recSorted} color="var(--purple)" unit="٪" />
        <p className="note" style={{ marginTop: 6 }}>روند «آمادگی تمرینی» بر پایهٔ خواب/خستگی/انرژی</p>
      </div>

      <div className="card">
        <h3>هوش پیشرفت (Progression Intelligence)</h3>
        {intel.map((t, i) => <p key={i} className="note" style={{ margin: '4px 0' }}>{t}</p>)}
      </div>

      <AggCard db={db} />
    </>
  )
}

function AggCard({ db }: { db: DBShape }) {
  const g = db.gym
  const [gran, setGran] = useState<AggGran>('daily')
  const count = gran === 'daily' ? 14 : gran === 'weekly' ? 8 : 6
  const pts = useMemo(() => gymAgg(g, gran, count, todayISO()), [g, gran, count])
  const sum = aggSummary(pts)
  const volPts: [number, number][] = pts.map((p, i) => [i, p.vol])
  const mealsPts: [number, number][] = pts.map((p, i) => [i, p.mealsPct ?? 0])
  const recPts: [number, number][] = pts.map((p, i) => [i, p.rec ?? 0])
  const granName = gran === 'daily' ? 'روزانه' : gran === 'weekly' ? 'هفتگی' : 'ماهانه'
  return (
    <div className="card">
      <h3>آمار و نمودار {granName}</h3>
      <div className="filterbar">
        <button className={'btn sm' + (gran === 'daily' ? ' ac' : '')} onClick={() => setGran('daily')}>روزانه (۱۴ روز)</button>
        <button className={'btn sm' + (gran === 'weekly' ? ' ac' : '')} onClick={() => setGran('weekly')}>هفتگی (۸ هفته)</button>
        <button className={'btn sm' + (gran === 'monthly' ? ' ac' : '')} onClick={() => setGran('monthly')}>ماهانه (۶ ماه)</button>
      </div>
      <div className="k" style={{ margin: '8px 0' }}>
        <div><b>{toFaDigits(sum.sessions)}</b><span>جلسه در بازه</span></div>
        <div><b>{toFaDigits(sum.vol)}</b><span>حجم کل</span></div>
        <div><b>{sum.mealsPct != null ? toFaDigits(sum.mealsPct) + '٪' : '—'}</b><span>میانگین رعایت وعده</span></div>
        <div><b>{sum.rec != null ? toFaDigits(sum.rec) + '٪' : '—'}</b><span>میانگین آمادگی</span></div>
      </div>
      <p className="note" style={{ marginTop: 4 }}>نمودار {granName} — درصد رعایت وعده‌ها در هر {gran === 'daily' ? 'روز' : gran === 'weekly' ? 'هفته' : 'ماه'}</p>
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
        {pts.map(p => (
          <div key={p.key} style={{ textAlign: 'center', minWidth: 76, flexShrink: 0 }}>
            <RingChart
              pct={p.mealsPct}
              size={58}
              stroke={7}
              centerFont={12}
              color={gran === 'daily' ? 'var(--orange)' : gran === 'weekly' ? 'var(--ac)' : 'var(--purple)'}
            />
            <div className="note" style={{ fontSize: 10.5, marginTop: 3 }}>{p.label}</div>
          </div>
        ))}
      </div>
      <p className="note" style={{ marginTop: 8 }}>حجم تمرینی — هر {gran === 'daily' ? 'روز' : gran === 'weekly' ? 'هفته' : 'ماه'}</p>
      <LineChart pts={volPts} color="var(--ac)" />
      <p className="note" style={{ marginTop: 8 }}>میانگین رعایت وعده‌ها (٪)</p>
      <LineChart pts={mealsPts} color="var(--orange)" unit="٪" />
      <p className="note" style={{ marginTop: 8 }}>میانگین آمادگی تمرینی (٪)</p>
      <LineChart pts={recPts} color="var(--purple)" unit="٪" />
      <table style={{ marginTop: 10 }}>
        <tr><th>بازه</th><th>جلسه</th><th>حجم</th><th>وعده٪</th><th>آمادگی٪</th></tr>
        {[...pts].reverse().map((p, i) => (
          <tr key={i}>
            <td>{p.label}</td>
            <td className="mono">{toFaDigits(p.sessions)}</td>
            <td className="mono">{toFaDigits(p.vol)}</td>
            <td className="mono">{p.mealsPct != null ? toFaDigits(p.mealsPct) : '—'}</td>
            <td className="mono">{p.rec != null ? toFaDigits(p.rec) : '—'}</td>
          </tr>
        ))}
      </table>
      <p className="help" style={{ marginTop: 6 }}>در نمودارها مقدار ۰ یعنی در آن بازه داده‌ای ثبت نشده. هفته‌ها از شنبه شروع می‌شوند و ماه‌ها بر پایهٔ تقویم شمسی‌اند.</p>
    </div>
  )
}
