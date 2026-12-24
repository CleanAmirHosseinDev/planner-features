import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { Goal } from '../types'
import { fmtRial, tomanToRial } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits } from '../lib/jalali'
import { goalProgress, type GoalState } from '../lib/goalPlanner'
import { updateDB, updateGoal } from '../store'
import { Field } from '../components/Field'
import { DatePicker } from '../components/DatePicker'
import { RingChart } from '../components/RingChart'

const STATE_COLOR: Record<GoalState, string> = {
  done: 'var(--ok)', ontrack: 'var(--ac)', behind: 'var(--warn)', overdue: 'var(--bad)'
}

const STATE_META: Record<GoalState, { text: string; pill: string; help: string }> = {
  done: { text: 'رسیدیم ✓', pill: 'pill', help: 'آفرین — به هدف رسیدی.' },
  ontrack: { text: 'در مسیریم', pill: 'pill', help: 'ریتم پس‌اندازت با زمان هم‌خوانی داره — شانس رسیدن به هدف زیاده.' },
  behind: { text: 'عقب از برنامه', pill: 'pill warn', help: 'از ریتم زمان عقب‌تری؛ برای رسیدن به هدف، واریزهای بزرگ‌تر یا مهلت واقع‌بینانه‌تر لازم داری.' },
  overdue: { text: 'مهلتش گذشت', pill: 'pill bad', help: 'مهلت هدف گذشته؛ مبلغ یا تاریخ رو بازبینی کن.' }
}

export default function GoalsView({ db }: { db: DBShape }) {
  const goals = (db.goals as Goal[]) ?? []
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const today = todayISO()
  const [title, setTitle] = useState('')
  const [amt, setAmt] = useState(0)
  const [deadline, setDeadline] = useState('')
  const [prio, setPrio] = useState(1)
  const [deposits, setDeposits] = useState<Record<string, string>>({})

  const addGoal = () => {
    if (!title || !deadline || amt <= 0) return
    const g: Goal = {
      id: 'goal-' + Date.now(),
      title, targetAmount: tomanToRial(amt),
      createdAt: today, deadline,
      priority: prio, category: 'سایر', savedSoFar: 0
    }
    updateDB({ goals: [...goals, g] })
    setTitle(''); setAmt(0); setDeadline(''); setPrio(1)
  }

  const removeGoal = (id: string) => updateDB({ goals: goals.filter(g => g.id !== id) })

  const deposit = (g: Goal, sign: 1 | -1) => {
    const v = Math.round(+(deposits[g.id] ?? '') || 0)
    if (!v) return
    updateGoal(g.id, { savedSoFar: Math.max(0, g.savedSoFar + sign * tomanToRial(v)) })
    setDeposits({ ...deposits, [g.id]: '' })
  }

  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0)
  const totalSaved = goals.reduce((s, g) => s + g.savedSoFar, 0)
  const totalPct = totalTarget > 0 ? Math.min(100, Math.round(totalSaved / totalTarget * 100)) : 0

  return (
    <>
      <div className="k">
        <div><b>{toFaDigits(goals.length)}</b><span>تعداد هدف</span></div>
        <div><b>{fmtRial(totalSaved, unit)}</b><span>مجموع پس‌انداز</span></div>
        <div><b>{fmtRial(totalTarget, unit)}</b><span>مجموع هدف‌ها</span></div>
        <div><b className={totalPct >= 100 ? 'pos' : ''}>{toFaDigits(totalPct)}٪</b><span>پیشرفت کلی</span></div>
      </div>

      {goals.length > 0 && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <RingChart pct={totalPct} size={96} stroke={10} color={totalPct >= 100 ? 'var(--ok)' : 'var(--ac)'} label="پیشرفت کلی" />
          <p className="note" style={{ flex: 1, minWidth: 200 }}>
            درصد پیشرفت کلی = مجموع پس‌انداز ÷ مجموع هدفِ همهٔ هدف‌ها. نمودار هر هدف جداگانه پایین‌تر نشان داده می‌شود.
          </p>
        </div>
      )}

      <div className="card">
        <h3>افزودن هدف</h3>
        <Field label="عنوان" help="مثلا: خرید خودرو، صندوق اضطراری">
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="خرید خودرو" />
        </Field>
        <Field label="مبلغ هدف (تومان)" help="هرچی هست — بدون محاسبهٔ تورم یا قسط ماهانه">
          <input type="number" value={amt || ''} onChange={e => setAmt(+e.target.value || 0)} placeholder="1000000000" />
        </Field>
        <Field label="مهلت" help="تاریخ می‌خواهید به این هدف برسید">
          <DatePicker value={deadline} min={today} onChange={v => setDeadline(v)} placeholder="انتخاب مهلت" />
        </Field>
        <Field label="اولویت" help="۱ = مهم‌ترین">
          <input type="number" value={prio} onChange={e => setPrio(+e.target.value || 1)} min={1} style={{ maxWidth: 60 }} />
        </Field>
        <button className="btn ac" style={{ marginTop: 8 }} onClick={addGoal}>＋ افزودن</button>
        <p className="help" style={{ marginTop: 6 }}>هدف فقط ثبت می‌شه. هر وقت پول پس‌انداز کردی با «واریز/برداشت» ثبتش کن؛ درصد پیشرفت و این که به هدف می‌رسی یا نه خودکار محاسبه می‌شه.</p>
      </div>

      {goals.length === 0 && (
        <div className="empty"><b>هنوز هدفی ثبت نشده</b>یک هدف مالی بساز تا درصد پیشرفت‌اش اینجا ببینی</div>
      )}

      {goals.map(g => {
        const p = goalProgress(g, today)
        const st = STATE_META[p.state]
        return (
          <div className="card" key={g.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <h3 style={{ margin: 0 }}>
                {g.title}
                <span className={st.pill}>{st.text}</span>
                {g.priority > 1 && <span className="pill dim">اولویت {toFaDigits(g.priority)}</span>}
              </h3>
              <button className="btn bad sm" onClick={() => removeGoal(g.id)}>✕</button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '10px 0', flexWrap: 'wrap' }}>
              <RingChart pct={p.pct} size={88} stroke={9.5} color={STATE_COLOR[p.state]} label="پیشرفت" />
              <div className="k" style={{ margin: 0, flex: 1, minWidth: 230 }}>
                <div><b className={p.state === 'ontrack' || p.state === 'done' ? 'pos' : p.state === 'behind' ? 'warn' : 'neg'}>{toFaDigits(p.pct)}٪</b><span>رسیده به هدف (زمان: {toFaDigits(p.timePct)}٪ گذشته)</span></div>
                <div><b>{fmtRial(g.savedSoFar, unit)}</b><span>پس‌انداز شده</span></div>
                <div><b>{fmtRial(g.targetAmount, unit)}</b><span>هدف</span></div>
                <div><b className={p.remaining > 0 ? 'warn' : 'pos'}>{fmtRial(p.remaining, unit)}</b><span>باقی‌مانده</span></div>
              </div>
            </div>
            <p className="note">مهلت: {formatJalali(dateToJalali(g.deadline))}</p>
            <div className="filterbar" style={{ marginTop: 8, marginBottom: 0 }}>
              <input
                type="number"
                placeholder="مبلغ (تومان)"
                value={deposits[g.id] ?? ''}
                onChange={e => setDeposits({ ...deposits, [g.id]: e.target.value })}
                style={{ maxWidth: 140 }}
              />
              <button className="btn ac sm" onClick={() => deposit(g, 1)}>＋ واریز</button>
              <button className="btn sm" onClick={() => deposit(g, -1)}>− برداشت</button>
            </div>
            <p className="help" style={{ marginTop: 6 }}>{st.help}</p>
          </div>
        )
      })}
    </>
  )
}