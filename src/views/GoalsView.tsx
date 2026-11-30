import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { Goal } from '../types'
import { fmtRial, tomanToRial } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits } from '../lib/jalali'
import { planGoal } from '../lib/goalPlanner'
import { updateDB } from '../store'
import { useFilter, type Col } from '../components/useFilter'
import { Field } from '../components/Field'

export default function GoalsView({ db }: { db: DBShape }) {
  const goals = (db.goals as Goal[]) ?? []
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const inf = (db.settings.inflation as number) ?? 0.8
  const [title, setTitle] = useState('')
  const [amt, setAmt] = useState(0)
  const [deadline, setDeadline] = useState('')
  const [prio, setPrio] = useState(1)

  const cols: Col<Goal>[] = [
    { key: 'title', label: 'هدف', value: g => g.title, sortable: true },
    { key: 'priority', label: 'اولویت', value: g => g.priority, sortable: true, numeric: true },
    { key: 'target', label: 'مبلغ', value: g => g.targetAmount, sortable: true, numeric: true },
    { key: 'deadline', label: 'مهلت', value: g => g.deadline, sortable: true },
  ]
  const { q, setQ, sortKey, sortDir, toggleSort, filtered } = useFilter(goals, cols)

  const addGoal = () => {
    if (!title || !deadline || amt <= 0) return
    const g: Goal = {
      id: 'goal-' + Date.now(),
      title, targetAmount: tomanToRial(amt),
      createdAt: todayISO(), deadline,
      priority: prio, category: 'سایر', savedSoFar: 0
    }
    updateDB({ goals: [...goals, g] })
    setTitle(''); setAmt(0); setDeadline(''); setPrio(1)
  }

  const removeGoal = (id: string) => updateDB({ goals: goals.filter(g => g.id !== id) })

  return (
    <>
      <div className="card">
        <h3>افزودن هدف</h3>
        <Field label="عنوان" help="مثلا: خرید خودرو، صندوق اضطراری">
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="خرید خودرو" />
        </Field>
        <Field label="مبلغ هدف (تومان)" help="مبلغ موردنیاز بدون در نظر گرفتن تورم">
          <input type="number" value={amt || ''} onChange={e => setAmt(+e.target.value || 0)} placeholder="1000000000" />
        </Field>
        <Field label="مهلت" help="تاریخ می‌خواهید به این هدف برسید">
          <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} />
        </Field>
        <Field label="اولویت" help="۱ = مهم‌ترین">
          <input type="number" value={prio} onChange={e => setPrio(+e.target.value || 1)} min={1} style={{ maxWidth: 60 }} />
        </Field>
        <button className="btn ac" style={{ marginTop: 8 }} onClick={addGoal}>＋ افزودن</button>
        <p className="help" style={{ marginTop: 6 }}>تورم {toFaDigits(Math.round(inf * 100))}٪ سالانه در محاسبهٔ «مبلغ اصلاح‌شده» اعمال می‌شود (در تنظیمات قابل‌ویرایش).</p>
      </div>

      <div className="card">
        <h3>اهداف ({toFaDigits(goals.length)})</h3>
        <div className="filterbar">
          <input type="search" placeholder="جستجو…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <table>
          <tr>
            {cols.map(c => (
              <th key={c.key} onClick={() => c.sortable && toggleSort(c.key)}>
                {c.label}{sortKey === c.key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
              </th>
            ))}
            <th>پس‌انداز ماهانهٔ لازم</th>
          </tr>
          {filtered.map(g => {
            const p = planGoal(g, inf, 0)
            return (
              <tr key={g.id}>
                <td>{g.title} <button className="btn bad sm" onClick={() => removeGoal(g.id)}>✕</button></td>
                <td>{toFaDigits(g.priority)}</td>
                <td>{fmtRial(g.targetAmount, unit)}</td>
                <td>{formatJalali(dateToJalali(g.deadline))}</td>
                <td className={p.onTrack ? 'pos' : 'warn'}>{fmtRial(p.requiredMonthly, unit)}/ماه</td>
              </tr>
            )
          })}
          {filtered.length === 0 && <tr><td colSpan={5} className="n">موردی یافت نشد</td></tr>}
        </table>
      </div>

      {filtered.map(g => {
        const p = planGoal(g, inf, 0)
        return (
          <div className="card" key={'detail-' + g.id}>
            <h3>{g.title} <span className="pill dim">اصلاح‌شده با تورم</span></h3>
            <div className="k" style={{ margin: '8px 0' }}>
              <div><b>{fmtRial(g.targetAmount, unit)}</b><span>هدف (اسمی)</span></div>
              <div><b>{fmtRial(p.targetInflationAdjusted, unit)}</b><span>اصلاح‌شده با تورم</span></div>
              <div><b>{toFaDigits(p.monthsLeft)} ماه</b><span>زمان باقی‌مانده</span></div>
              <div><b>{fmtRial(p.requiredMonthly, unit)}</b><span>پس‌انداز ماهانهٔ لازم</span></div>
            </div>
            <p className="help">با پس‌انداز فعلی ({fmtRial(p.currentMonthly, unit)}/ماه) تاریخ رسیدن پیش‌بینی‌شده: {formatJalali(dateToJalali(p.projectedDateISO))}</p>
          </div>
        )
      })}
    </>
  )
}
