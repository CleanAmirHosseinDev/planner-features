import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { Goal } from '../types'
import { fmtRial, tomanToRial } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits } from '../lib/jalali'
import { planGoal } from '../lib/goalPlanner'
import { updateDB } from '../store'

export default function GoalsView({ db }: { db: DBShape }) {
  const goals = (db.goals as Goal[]) ?? []
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const inf = (db.settings.inflation as number) ?? 0.8
  const [title, setTitle] = useState('')
  const [amt, setAmt] = useState(0)
  const [deadline, setDeadline] = useState('')

  const addGoal = () => {
    if (!title || !deadline || amt <= 0) return
    const g: Goal = {
      id: 'goal-' + Date.now(),
      title,
      targetAmount: tomanToRial(amt),
      createdAt: todayISO(),
      deadline,
      priority: goals.length + 1,
      category: 'سایر',
      savedSoFar: 0
    }
    updateDB({ goals: [...goals, g] })
    setTitle(''); setAmt(0); setDeadline('')
  }

  const removeGoal = (id: string) => {
    updateDB({ goals: goals.filter(g => g.id !== id) })
  }

  return (
    <>
      <div className="card">
        <h3>افزودن هدف</h3>
        <label className="f"><span>عنوان</span><input type="text" value={title} onChange={e => setTitle(e.target.value)} style={{ maxWidth: 220 }} /></label>
        <label className="f"><span>مبلغ هدف (تومان)</span><input type="number" value={amt || ''} onChange={e => setAmt(+e.target.value || 0)} /></label>
        <label className="f"><span>مهلت (تقویم میلادی)</span><input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></label>
        <button className="btn ac" onClick={addGoal}>افزودن</button>
        <p className="note" style={{ marginTop: 8 }}>تورم پیش‌فرض: {toFaDigits(Math.round(inf * 100))}٪ سالانه (در تنظیمات قابل‌ویرایش)</p>
      </div>

      {goals.map(g => {
        const p = planGoal(g, inf, 0)
        return (
          <div className="card" key={g.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>{g.title} <span className="pill dim">اولویت {toFaDigits(g.priority)}</span></h3>
              <button className="btn bad sm" onClick={() => removeGoal(g.id)}>حذف</button>
            </div>
            <div className="k" style={{ margin: '8px 0' }}>
              <div><b>{fmtRial(g.targetAmount, unit)}</b><span>هدف (اسمی)</span></div>
              <div><b>{fmtRial(p.targetInflationAdjusted, unit)}</b><span>اصلاح‌شده با تورم</span></div>
              <div><b>{toFaDigits(p.monthsLeft)} ماه</b><span>زمان باقی‌مانده</span></div>
              <div><b>{fmtRial(p.requiredMonthly, unit)}</b><span>پس‌انداز ماهانهٔ لازم</span></div>
            </div>
            <p className="note">مهلت: {formatJalali(dateToJalali(g.deadline))} · ذخیره‌شده: {fmtRial(g.savedSoFar, unit)}</p>
          </div>
        )
      })}
      {goals.length === 0 && <div className="empty"><b>هنوز هدفی ثبت نشده</b>هدف اول خودت را اضافه کن</div>}
    </>
  )
}
