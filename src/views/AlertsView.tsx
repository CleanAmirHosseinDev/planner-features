import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { ReminderRule, FiredAlert } from '../lib/reminderEngine'
import { alertsForDay, snooze } from '../lib/reminderEngine'
import { toICS } from '../lib/ics'
import { todayISO, formatJalali, dateToJalali } from '../lib/jalali'
import { updateDB } from '../store'
import { DatePicker } from '../components/DatePicker'
import { Field } from '../components/Field'

const SEV_LABEL: Record<string, string> = { info: 'اطلاع', warning: 'هشدار', critical: 'بحرانی' }
const SEV_CLASS: Record<string, string> = { info: 'sev-info', warning: 'sev-warning', critical: 'sev-critical' }

export default function AlertsView({ db }: { db: DBShape }) {
  const rules = (db.planner.rules as ReminderRule[]) ?? []
  const snoozed = db.snoozed as Record<string, string>
  const today = todayISO()
  const [alerts, setAlerts] = useState<FiredAlert[]>(() => alertsForDay(rules, today))

  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [sev, setSev] = useState<'info'|'warning'|'critical'>('warning')

  const addRule = () => {
    if (!title || !date) return
    const r: ReminderRule = {
      id: 'rule-' + Date.now(),
      title, dateISO: date, severity: sev, preDays: [3, 1, 0]
    }
    updateDB({ planner: { ...db.planner, rules: [...rules, r] } })
    setAlerts(alertsForDay([...rules, r], today))
    setTitle(''); setDate('')
  }

  const removeRule = (id: string) => {
    const next = rules.filter(r => r.id !== id)
    updateDB({ planner: { ...db.planner, rules: next } })
    setAlerts(alertsForDay(next, today))
  }

  const doSnooze = (a: FiredAlert) => {
    const until = snooze(a, 1)
    updateDB({ snoozed: { ...snoozed, [a.ruleId + '|' + a.fireDateISO]: until } })
  }

  const exportICS = () => {
    const ics = toICS(rules)
    const blob = new Blob([ics], { type: 'text/calendar' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'lifesystem.ics'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="card">
        <h3>هشدارهای امروز</h3>
        {alerts.length === 0 && <div className="empty"><b>هشداری برای امروز نیست</b>قوانین یادآوری را از پایین اضافه کن</div>}
        {alerts.map((a, i) => (
          <div className="row" key={i}>
            <span className={SEV_CLASS[a.severity]}>●</span>
            <div style={{ flex: 1 }}>
              <b>{a.title}</b>
              <div className="note">{a.message}</div>
              <div className="note">{SEV_LABEL[a.severity]}</div>
            </div>
            <button className="btn sm" onClick={() => doSnooze(a)}>۱ روز بعد</button>
          </div>
        ))}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>قوانین یادآوری</h3>
          <button className="btn ac sm" onClick={exportICS}>⬇ خروجی ICS</button>
        </div>
        <p className="note">ICS وارد Calendar آیفون شود (برای اعلان قابل‌اتکا بدون سرور).</p>
        {rules.map(r => (
          <div className="row" key={r.id}>
            <span className={SEV_CLASS[r.severity]}>●</span>
            <div style={{ flex: 1 }}>
              <b>{r.title}</b>
              {r.dateISO && <div className="note">سررسید: {formatJalali(dateToJalali(r.dateISO))} · ۳/۱ روز قبل + روز سررسید</div>}
            </div>
            <button className="btn bad sm" onClick={() => removeRule(r.id)}>حذف</button>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>افزودن یادآوری</h3>
        <Field label="عنوان"><input type="text" value={title} onChange={e => setTitle(e.target.value)} style={{ maxWidth: 260 }} /></Field>
        <Field label="تاریخ سررسید"><DatePicker value={date} onChange={v => setDate(v)} clearable /></Field>
        <Field label="شدت">
          <select value={sev} onChange={e => setSev(e.target.value as typeof sev)}>
            <option value="info">اطلاع</option>
            <option value="warning">هشدار</option>
            <option value="critical">بحرانی</option>
          </select>
        </Field>
        <button className="btn ac" onClick={addRule}>افزودن</button>
      </div>

      <div className="card">
        <h3>محدودیت‌های اعلان (مهم)</h3>
        <p className="note">
          روی iOS (iPhone 12 Pro / Safari)، اعلان درون‌برنامه‌ای فقط وقتی کار می‌کند که برنامه به Home Screen اضافه شده باشد (iOS 16.4+).<br/>
          بدون سرور Push، وقتی برنامه کاملاً بسته است، یادآوری قابل‌اتکا نیست.<br/>
          <b>راه‌حل مکمل قابل‌اتکا:</b> خروجی ICS بالا را در Calendar آیفون وارد کنید — اعلان‌های VALARM مستقل از app کار می‌کنند.<br/>
          ساختار reminderEngine طوری است که بعداً یک Job سرور (cron + Web Push) اضافه شود بدون تغییر منطق.
        </p>
      </div>
    </>
  )
}
