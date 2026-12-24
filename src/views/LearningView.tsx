import { useMemo, useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { LearnStatus, LearnTopicState, MockInterview } from '../types'
import { todayISO, toFaDigits, formatJalali, dateToJalali } from '../lib/jalali'
import { updateLearning, setTopicState } from '../store'
import { Field } from '../components/Field'
import { DatePicker } from '../components/DatePicker'
import { RingChart } from '../components/RingChart'
import {
  LEARN_PATHS, STATUS_FA, STATUS_COLORS, getTopicState, topicScore,
  pathProgress, overallProgress, dueReviews, registerReview,
  midLevelReadiness, readinessMessage, weekMinutes, totalMinutes,
  topicKey, topicTasks, completedTasks, type MidLevelReadiness
} from '../lib/learningEngine'
import { weekStartISO } from '../lib/gymEngine'

const SUBTABS = [
  { id: 'dash', name: 'داشبورد', ico: '📈' },
  { id: 'topics', name: 'مباحث', ico: '📚' },
  { id: 'log', name: 'فعالیت', ico: '⏱️' },
  { id: 'assess', name: 'سنجش', ico: '🎤' }
] as const
type Sub = typeof SUBTABS[number]['id']

const PRIORITY_FA: Record<string, { text: string; cls: string }> = {
  must: { text: 'الزامی (Must-Know)', cls: 'pill' },
  should: { text: 'مهم (Should-Know)', cls: 'pill warn' },
  nice: { text: 'تکمیلی (Nice-to-Have)', cls: 'pill dim' }
}

export default function LearningView({ db }: { db: DBShape }) {
  const [sub, setSub] = useState<Sub>('dash')
  return (
    <>
      <div className="nav">
        {SUBTABS.map(t => (
          <button key={t.id} className={sub === t.id ? 'on' : ''} onClick={() => setSub(t.id)}>
            <span style={{ marginInlineEnd: 4 }}>{t.ico}</span>{t.name}
          </button>
        ))}
      </div>
      {sub === 'dash' && <DashboardTab db={db} />}
      {sub === 'topics' && <TopicsTab db={db} />}
      {sub === 'log' && <LogTab db={db} />}
      {sub === 'assess' && <AssessTab db={db} />}
    </>
  )
}

/* ============================ کارت آمادگی Mid-Level ============================ */
function ReadinessCard({ r }: { r: MidLevelReadiness }) {
  const msg = readinessMessage(r)
  const tone = msg.tone === 'ok' ? 'var(--ok)' : msg.tone === 'warn' ? 'var(--warn)' : 'var(--dim)'
  return (
    <div className="card" style={r.ready ? { borderColor: 'var(--ok)' } : undefined}>
      <h3>🎯 آمادگی سطح Mid-Level</h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <RingChart pct={r.pct} size={92} stroke={10} color={tone} label="آمادگی" />
        <div className="k" style={{ margin: 0, flex: 1, minWidth: 220 }}>
          <div><b className={r.ready ? 'pos' : r.level === 'near' ? 'warn' : ''}>{toFaDigits(r.pct)}٪</b><span>سطح: {r.level === 'mid-level' ? 'Mid-Level ✓' : r.level === 'near' ? 'نزدیک Mid-Level' : 'در حال رشد'}</span></div>
          <div><b>{toFaDigits(r.dotnetPct)}٪</b><span>پیشرفت مسیر .NET</span></div>
          <div><b>{toFaDigits(r.mustDone)}/{toFaDigits(r.mustTotal)}</b><span>Must-Know تکمیل‌شده</span></div>
          <div><b>{r.mockPct > 0 ? toFaDigits(r.mockPct) : '—'}</b><span>میانگین آخرین مصاحبه</span></div>
        </div>
      </div>
      <p className="note" style={{ marginTop: 8, background: 'var(--card2)', borderRadius: 10, padding: '8px 10px', color: tone }}>{msg.text}</p>
      <div style={{ marginTop: 8 }}>
        <b style={{ fontSize: 12.5 }}>معیارها:</b>
        {r.criteria.map((c, i) => (
          <p key={i} className="note" style={{ margin: '3px 0' }}>
            {c.ok ? '✅' : '⬜'} {c.label} — <span className="help">{c.detail}</span>
          </p>
        ))}
      </div>
    </div>
  )
}

/* ============================ داشبورد ============================ */
function DashboardTab({ db }: { db: DBShape }) {
  const data = db.learning
  const overall = useMemo(() => overallProgress(data), [data])
  const readiness = useMemo(() => midLevelReadiness(data), [data])
  const due = useMemo(() => dueReviews(data, todayISO()), [data])
  const wk = useMemo(() => weekMinutes(data, weekStartISO(todayISO())), [data])

  return (
    <>
      <div className="card">
        <h3>پیشرفت کل یادگیری</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <RingChart pct={overall.pct} size={96} stroke={10} color="var(--ac)" label="کل" />
          <div className="k" style={{ margin: 0, flex: 1, minWidth: 230 }}>
            <div><b className="pos">{toFaDigits(overall.learningPct)}٪</b><span>Learning Progress (دانش)</span></div>
            <div><b className="warn">{toFaDigits(overall.executionPct)}٪</b><span>Execution Progress (خروجی عملی)</span></div>
            <div><b>{toFaDigits(totalMinutes(data) / 60)} h</b><span>مجموع زمان ثبت‌شده</span></div>
            <div><b>{toFaDigits(due.length)}</b><span>مرورهای امروز/عقب‌افتاده</span></div>
          </div>
        </div>
        <p className="help" style={{ marginTop: 6 }}>
          درصد کل = ۴۰٪ دات‌نت + ۳۵٪ بلاکچین + ۱۵٪ کوانتوم + ۱۰٪ پایداری مرورها. Learning و Execution جداگانه محاسبه می‌شوند.
        </p>
      </div>

      {LEARN_PATHS.map(p => {
        const pr = pathProgress(p, data)
        return (
          <div className="card" key={p.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <h3 style={{ margin: 0 }}>{p.ico} {p.name} <span className="pill dim">وزن {toFaDigits(p.weight)}٪</span></h3>
              <span className="note">این هفته: {toFaDigits(wk[p.id] ?? 0)} دقیقه</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '10px 0', flexWrap: 'wrap' }}>
              <RingChart pct={pr.pct} size={84} stroke={9} color={p.color} label="پیشرفت" />
              <div className="k" style={{ margin: 0, flex: 1, minWidth: 230 }}>
                <div><b>{toFaDigits(pr.pct)}٪</b><span>کل مسیر ({toFaDigits(pr.total)} مبحث)</span></div>
                <div><b>{toFaDigits(pr.mastered)}</b><span>تسلط‌یافته · {toFaDigits(pr.completed)} تکمیل‌شده</span></div>
                <div><b className={pr.needsReview > 0 ? 'warn' : ''}>{toFaDigits(pr.needsReview)}</b><span>نیاز به مرور</span></div>
                <div><b>{toFaDigits(pr.mustDone)}/{toFaDigits(pr.mustTotal)}</b><span>Must-Know تکمیل</span></div>
              </div>
            </div>
          </div>
        )
      })}

      <ReadinessCard r={readiness} />

      <div className="card">
        <h3>🔁 مرورهای سررسید (Spaced Repetition)</h3>
        {due.length === 0 && <p className="note">موعد مروری عقب‌افتاده نداری. بعد از مطالعهٔ هر مبحث، مرورهای ۱/۳/۷/۱۴/۳۰ روز بعد خودکار زمان‌بندی می‌شوند.</p>}
        {due.map(d => {
          const s = getTopicState(data, d.pathId, d.topicId)
          return (
            <div className="row" key={d.pathId + d.topicId}>
              <div style={{ flex: 1 }}>
                <b>{d.topicFa}</b>
                <div className="note">
                  {LEARN_PATHS.find(p => p.id === d.pathId)?.name} · موعد: {formatJalali(dateToJalali(d.nextReview))}
                  {d.overdueDays > 0 && <span className="pill warn" style={{ marginInlineStart: 6 }}>{toFaDigits(d.overdueDays)} روز عقب</span>}
                </div>
              </div>
              <button className="btn ac sm" onClick={() => setTopicState(topicKey(d.pathId, d.topicId), registerReview(s, todayISO()))}>ثبت مرور</button>
            </div>
          )
        })}
        <p className="help" style={{ marginTop: 6 }}>هفته از شنبه شروع می‌شود. «ثبت مرور» یعنی مطلب را بازیابی کردی؛ شمارندهٔ مرور جلو می‌رود و موعد بعدی محاسبه می‌شود.</p>
      </div>
    </>
  )
}

/* ============================ مباحث ============================ */
function TopicsTab({ db }: { db: DBShape }) {
  const data = db.learning
  const [pathId, setPathId] = useState('dotnet')
  const [open, setOpen] = useState<string | null>(null)
  const path = LEARN_PATHS.find(p => p.id === pathId)!

  const setState = (t: { id: string }, patch: Partial<LearnTopicState>) => {
    const key = topicKey(path.id, t.id)
    const cur = getTopicState(data, path.id, t.id)
    setTopicState(key, { ...cur, ...patch })
  }

  return (
    <>
      <div className="card">
        <div className="filterbar" style={{ marginBottom: 0 }}>
          {LEARN_PATHS.map(p => (
            <button key={p.id} className={'btn sm' + (p.id === pathId ? ' ac' : '')} onClick={() => { setPathId(p.id); setOpen(null) }}>
              {p.ico} {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>{path.ico} {path.name}</h3>
        <p className="note">هر مبحث را باز کن و پنج معیار (درک، توضیح، مسئله، پیاده‌سازی، مرور) را ۰ تا ۱۰۰ ثبت کن؛ درصد مبحث خودکار محاسبه می‌شود.</p>
        {path.topics.map((t, i) => {
          const key = topicKey(path.id, t.id)
          const s = getTopicState(data, path.id, t.id)
          const sc = topicScore(s)
          const isOpen = open === key
          const pr = PRIORITY_FA[t.priority]
          return (
            <div key={key} style={{ borderBottom: '1px solid var(--bd)', padding: '8px 0' }}>
              <div className="row" style={{ border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => setOpen(isOpen ? null : key)}>
                <div style={{ flex: 1 }}>
                  <b>{toFaDigits(i + 1)}) {t.fa} <span className="note mono" style={{ fontSize: 11 }}>({t.en})</span></b>
                  <div style={{ marginTop: 3, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={pr.cls}>{pr.text}</span>
                    <span className="pill" style={{ background: STATUS_COLORS[s.status], color: '#fff' }}>{STATUS_FA[s.status]}</span>
                    {s.nextReview && <span className="note">مرور بعد: {formatJalali(dateToJalali(s.nextReview))}</span>}
                  </div>
                </div>
                <div style={{ textAlign: 'center', minWidth: 54 }}>
                  <b className={sc >= 75 ? 'pos' : sc >= 40 ? 'warn' : ''}>{toFaDigits(sc)}٪</b>
                  <div className="note" style={{ fontSize: 10 }}>{isOpen ? 'بستن ▲' : 'ویرایش ▼'}</div>
                </div>
              </div>
              {isOpen && (
                <div style={{ marginTop: 8 }}>
                  <Field label="وضعیت">
                    <select value={s.status} onChange={e => setState(t, { status: e.target.value as LearnStatus })}>
                      {(Object.keys(STATUS_FA) as LearnStatus[]).map(st => <option key={st} value={st}>{STATUS_FA[st]}</option>)}
                    </select>
                  </Field>
                  <div className="grid2">
                    <Field label="درک مفهومی (۲۵٪)" help="تعریف، علت پیدایش، عملکرد داخلی"><input type="number" min="0" max="100" value={s.concept || ''} onChange={e => setState(t, { concept: +e.target.value || 0 })} /></Field>
                    <Field label="توضیح شفاهی (۲۰٪)" help="توانایی توضیح‌دادن مثل مصاحبه"><input type="number" min="0" max="100" value={s.explain || ''} onChange={e => setState(t, { explain: +e.target.value || 0 })} /></Field>
                    <Field label="حل مسئله و تمرین (۲۰٪)"><input type="number" min="0" max="100" value={s.problem || ''} onChange={e => setState(t, { problem: +e.target.value || 0 })} /></Field>
                    <Field label="پیاده‌سازی عملی (۲۵٪)" help="کد واقعی، پروژه، تست"><input type="number" min="0" max="100" value={s.practice || ''} onChange={e => setState(t, { practice: +e.target.value || 0 })} /></Field>
                    <Field label="مرور و ماندگاری (۱۰٪)"><input type="number" min="0" max="100" value={s.review || ''} onChange={e => setState(t, { review: +e.target.value || 0 })} /></Field>
                    <Field label="یادداشت">
                      <input type="text" value={s.notes ?? ''} onChange={e => setState(t, { notes: e.target.value })} placeholder="نقطه ضعف، سؤال مصاحبه…" />
                    </Field>
                  </div>
                  {(() => {
                    const taskList = topicTasks(path.id, t.id)
                    if (!taskList.length) return null
                    const done = new Set(completedTasks(data, path.id, t.id))
                    return (
                      <div style={{ margin: '8px 0' }}>
                        <b style={{ fontSize: 12.5 }}>تسک‌های تمرینی این مبحث ({toFaDigits(done.size)} از {toFaDigits(taskList.length)} انجام‌شده):</b>
                        {taskList.map((task, ti) => (
                          <p key={ti} className="note" style={{ margin: '2px 0' }}>{done.has(task) ? '✅' : '⬜'} {task}</p>
                        ))}
                        <p className="help">تسک‌ها را در تب «فعالیت» با تیک‌زدن و ثبت جلسه انجام‌شده علامت بزن.</p>
                      </div>
                    )
                  })()}
                  <div className="filterbar" style={{ marginTop: 8, marginBottom: 0 }}>
                    <button className="btn ac sm" onClick={() => setState(t, registerReview(s, todayISO()))}>🔁 ثبت مرور امروز</button>
                    <span className="note">شمارندهٔ مرورها: {toFaDigits(s.reviewCount)} · امتیاز مبحث: {toFaDigits(sc)}٪</span>
                  </div>
                  {t.priority === 'must' && s.status !== 'completed' && s.status !== 'mastered' && (
                    <p className="help" style={{ marginTop: 6 }}>این مبحث Must-Know است تا تسلط کامل، شاخص‌های Mid-Level فعال نمی‌شود.</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ============================ فعالیت ============================ */
function LogTab({ db }: { db: DBShape }) {
  const data = db.learning
  const [pathId, setPathId] = useState('dotnet')
  const [topicId, setTopicId] = useState(LEARN_PATHS[0].topics[0].id)
  const [date, setDate] = useState(todayISO())
  const [minutes, setMinutes] = useState(60)
  const [output, setOutput] = useState('')
  const [mastery, setMastery] = useState(50)
  const [tasks, setTasks] = useState<string[]>([])
  const path = LEARN_PATHS.find(p => p.id === pathId)!
  const taskList = topicTasks(pathId, topicId)

  const pickPath = (id: string) => {
    setPathId(id)
    const np = LEARN_PATHS.find(p => p.id === id)!
    setTopicId(np.topics[0].id)
    setTasks([])
  }
  const pickTopic = (id: string) => { setTopicId(id); setTasks([]) }
  const toggleTask = (t: string) => setTasks(cur => cur.includes(t) ? cur.filter(x => x !== t) : [...cur, t])

  const add = () => {
    if (minutes <= 0) return
    const entry = {
      id: 'lg-' + Date.now(), date, pathId, topicId, minutes,
      output: output.trim(),
      tasks: tasks.length ? [...tasks] : undefined,
      mastery
    }
    updateLearning({ log: [entry, ...data.log] })
    setOutput('')
    setTasks([])
  }
  const remove = (id: string) => updateLearning({ log: data.log.filter(e => e.id !== id) })
  const wk = useMemo(() => weekMinutes(data, weekStartISO(todayISO())), [data])

  return (
    <>
      <div className="card">
        <h3>ثبت فعالیت یادگیری</h3>
        <div className="grid2">
          <Field label="تاریخ"><DatePicker value={date} max={todayISO()} onChange={v => setDate(v)} /></Field>
          <Field label="مسیر">
            <select value={pathId} onChange={e => pickPath(e.target.value)}>
              {LEARN_PATHS.map(p => <option key={p.id} value={p.id}>{p.ico} {p.name}</option>)}
            </select>
          </Field>
          <Field label="مبحث">
            <select value={topicId} onChange={e => pickTopic(e.target.value)}>
              {path.topics.map(t => <option key={t.id} value={t.id}>{t.fa}</option>)}
            </select>
          </Field>
          <Field label="مدت (دقیقه)"><input type="number" min="1" value={minutes || ''} onChange={e => setMinutes(+e.target.value || 0)} /></Field>
        </div>
        {taskList.length > 0 && (
          <div style={{ margin: '4px 0 10px' }}>
            <b style={{ fontSize: 12.5 }}>تسک‌های تمرینی مخصوص این مبحث — هرچه انجام دادی تیک بزن:</b>
            {taskList.map((t, i) => (
              <label className="row" key={i} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={tasks.includes(t)} onChange={() => toggleTask(t)} style={{ marginTop: 4 }} />
                <div style={{ flex: 1 }}><span style={{ fontSize: 13 }}>{t}</span></div>
              </label>
            ))}
            {tasks.length === 0 && <p className="help">حداقل یک تسک را تیک بزن تا جلسه به‌عنوان «دستاورد تمرینی» ثبت شود.</p>}
          </div>
        )}
        <Field label="یادداشت جلسه (اختیاری)" help="توضیح آزاد؛ دستاورد اصلی را با تیک‌زدن تسک‌های بالا ثبت کن">
          <input type="text" value={output} onChange={e => setOutput(e.target.value)} placeholder="مثلاً مشکل یا نکته‌ای که مانع شد…" />
        </Field>
        <Field label="میزان تسلط این جلسه (۰–۱۰۰)">
          <input type="number" min="0" max="100" value={mastery} onChange={e => setMastery(Math.max(0, Math.min(100, +e.target.value || 0)))} />
        </Field>
        <button className="btn ac" onClick={add}>＋ ثبت فعالیت</button>
      </div>

      <div className="card">
        <h3>این هفته (از شنبه)</h3>
        <div className="k" style={{ margin: '8px 0 0' }}>
          {LEARN_PATHS.map(p => (
            <div key={p.id}><b>{toFaDigits(wk[p.id] ?? 0)} د</b><span>{p.ico} {p.name}</span></div>
          ))}
          <div><b>{toFaDigits(Object.values(wk).reduce((a, b) => a + b, 0))} د</b><span>مجموع هفته</span></div>
        </div>
        <p className="help" style={{ marginTop: 6 }}>هفتهٔ جاری از {formatJalali(dateToJalali(weekStartISO(todayISO())))} شروع شده است.</p>
      </div>

      <div className="card">
        <h3>تاریخچهٔ فعالیت‌ها</h3>
        {data.log.length === 0 && <p className="note">هنوز فعالیتی ثبت نشده. هر جلسه یادگیری را با خروجی مشخص ثبت کن تا گزارش هفتگی واقعی باشد.</p>}
        {data.log.slice(0, 20).map(e => {
          const p = LEARN_PATHS.find(x => x.id === e.pathId)
          const t = p?.topics.find(x => x.id === e.topicId)
          return (
            <div className="row" key={e.id}>
              <div style={{ flex: 1 }}>
                <b>{formatJalali(dateToJalali(e.date))} · {toFaDigits(e.minutes)} دقیقه — {p?.ico} {t?.fa ?? e.topicId}</b>
                {e.tasks?.map((task, ti) => <div className="note" key={ti}>✅ {task}</div>)}
                {e.output && <div className="note">📝 {e.output}</div>}
                <div className="help">تسلط جلسه: {toFaDigits(e.mastery)}٪</div>
              </div>
              <button className="btn bad sm" onClick={() => remove(e.id)}>✕</button>
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ============================ سنجش ============================ */
function AssessTab({ db }: { db: DBShape }) {
  const data = db.learning
  const readiness = useMemo(() => midLevelReadiness(data), [data])
  const [date, setDate] = useState(todayISO())
  const [cto, setCto] = useState(0)
  const [lead, setLead] = useState(0)
  const [note, setNote] = useState('')

  const add = () => {
    if (cto <= 0 && lead <= 0) return
    const iv: MockInterview = { id: 'iv-' + Date.now(), date, cto: Math.max(0, Math.min(100, cto)), lead: Math.max(0, Math.min(100, lead)), note: note.trim() || undefined }
    updateLearning({ interviews: [...data.interviews, iv] })
    setCto(0); setLead(0); setNote('')
  }
  const remove = (id: string) => updateLearning({ interviews: data.interviews.filter(i => i.id !== id) })
  const sorted = [...data.interviews].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <>
      <ReadinessCard r={readiness} />

      <div className="card">
        <h3>🎤 ثبت مصاحبهٔ آزمایشی (CTO + Team Lead)</h3>
        <p className="note">CTO: عمق دانش، معماری و تصمیمات مهندسی · Team Lead: پیاده‌سازی، کدنویسی و حل مسئله. هرکدام ۰ تا ۱۰۰.</p>
        <div className="grid2">
          <Field label="تاریخ"><DatePicker value={date} onChange={v => setDate(v)} /></Field>
          <Field label="یادداشت (اختیاری)"><input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="سؤالاتی که جواب ندادی…" /></Field>
          <Field label="نمرهٔ CTO (۰–۱۰۰)"><input type="number" min="0" max="100" value={cto || ''} onChange={e => setCto(+e.target.value || 0)} /></Field>
          <Field label="نمرهٔ Team Lead (۰–۱۰۰)"><input type="number" min="0" max="100" value={lead || ''} onChange={e => setLead(+e.target.value || 0)} /></Field>
        </div>
        <button className="btn ac" onClick={add}>＋ ثبت مصاحبه</button>
      </div>

      <div className="card">
        <h3>تاریخچهٔ مصاحبه‌ها</h3>
        {sorted.length === 0 && <p className="note">هنوز مصاحبه‌ای ثبت نشده. وقتی شاخص‌ها کامل شد، همین سیستم به تو اعلان «رسیدن به سطح Mid-Level» می‌دهد.</p>}
        {sorted.map(iv => {
          const avg = Math.round((iv.cto + iv.lead) / 2)
          return (
            <div className="row" key={iv.id}>
              <div style={{ flex: 1 }}>
                <b>{formatJalali(dateToJalali(iv.date))} — میانگین {toFaDigits(avg)}</b>
                <div className="note">CTO: {toFaDigits(iv.cto)} · Lead: {toFaDigits(iv.lead)}</div>
                {iv.note && <div className="help">{iv.note}</div>}
              </div>
              <span className={'pill' + (avg >= 70 ? '' : ' warn')}>{avg >= 70 ? 'قبول' : 'نیاز به تقویت'}</span>
              <button className="btn bad sm" onClick={() => remove(iv.id)}>✕</button>
            </div>
          )
        })}
      </div>
    </>
  )
}