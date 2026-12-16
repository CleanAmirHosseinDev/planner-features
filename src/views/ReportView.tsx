import { useMemo, useState } from 'react'
import type { DBShape } from '../ports/storage'
import { buildWeeklyStats, weeklyReportHTML } from '../lib/weeklyReport'
import { todayISO, toFaDigits } from '../lib/jalali'
import { fmtRial } from '../lib/money'
import { RingChart } from '../components/RingChart'

const STATE_FA: Record<string, string> = {
  done: 'رسیده ✓', ontrack: 'در مسیر', behind: 'عقب', overdue: 'مهلت گذشته'
}

export default function ReportView({ db }: { db: DBShape }) {
  const [off, setOff] = useState(0)
  const today = todayISO()
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const stats = useMemo(() => buildWeeklyStats(db, off, today), [db, off, today])

  const exportPDF = () => {
    const now = new Date()
    const gen = `${toFaDigits(now.getDate())}/${toFaDigits(now.getMonth() + 1)}/${toFaDigits(now.getFullYear())} ${toFaDigits(String(now.getHours()).padStart(2, '0'))}:${toFaDigits(String(now.getMinutes()).padStart(2, '0'))}`
    const html = weeklyReportHTML(stats, unit, gen)
    const w = window.open('', '_blank')
    if (!w) {
      alert('مرورگر اجازهٔ باز کردن پنجرهٔ جدید نداد.Popup را مجاز کن و دوباره بزن.')
      return
    }
    w.document.open()
    w.document.write(html)
    w.document.close()
  }

  return (
    <>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3>گزارش هفتگی — {stats.week.label}</h3>
            <span className="note">امار کلی از برنامه، باشگاه، مالی و اهداف — هر هفته جداگانه</span>
          </div>
          <div className="filterbar" style={{ marginBottom: 0 }}>
            <button className="btn sm" onClick={() => setOff(off - 1)}>◀ هفته قبل</button>
            <button className="btn sm" onClick={() => setOff(0)} disabled={off === 0}>این هفته</button>
            <button className="btn sm" onClick={() => setOff(off + 1)} disabled={off >= 0}>هفته بعد ▶</button>
          </div>
        </div>
        <div className="k" style={{ margin: '12px 0 0' }}>
          <div><b>{stats.planner.avgPct != null ? toFaDigits(stats.planner.avgPct) + '٪' : '—'}</b><span>میانگین انجام برنامه</span></div>
          <div><b>{toFaDigits(stats.gym.sessionCount)}</b><span>جلسه باشگاه</span></div>
          <div><b>{toFaDigits(stats.gym.vol)}</b><span>حجم تمرینی</span></div>
          <div><b className={stats.finance.net >= 0 ? 'pos' : 'neg'}>{fmtRial(stats.finance.net, unit)}</b><span>تراز مالی هفته</span></div>
        </div>
        <button className="btn ac" style={{ marginTop: 12 }} onClick={exportPDF}>🖨 خروجی PDF گزارش هفتگی</button>
        <p className="help" style={{ marginTop: 6 }}>
          در پنجرهٔ باز شده «چاپ / ذخیرهٔ PDF» را بزن. روی آیفون: Share ← Print ← Save as PDF.
        </p>
      </div>

      <div className="card">
        <h3>نمای هفته</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-around', marginTop: 8 }}>
          <div style={{ textAlign: 'center' }}>
            <RingChart pct={stats.planner.totalCount > 0 ? Math.min(100, Math.round(stats.planner.totalDone / stats.planner.totalCount * 100)) : null} size={86} stroke={9.5} color="var(--info)" label="آیتم‌های انجام‌شده" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <RingChart pct={stats.gym.mealsPct} size={86} stroke={9.5} color="var(--orange)" label="رعایت وعده‌ها" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <RingChart pct={stats.gym.recAvg} size={86} stroke={9.5} color="var(--purple)" label="آمادگی تمرینی" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <RingChart pct={stats.goals.length ? Math.round(stats.goals.reduce((a, g) => a + g.pct, 0) / stats.goals.length) : null} size={86} stroke={9.5} color="var(--ac)" label="میانگین پیشرفت اهداف" />
          </div>
        </div>
        <p className="help" style={{ marginTop: 8 }}>همین نمودارها در خروجی PDF گزارش هفتگی هم چاپ می‌شوند.</p>
      </div>

      <div className="card">
        <h3>روز به روز این هفته</h3>
        <table>
          <tr><th>روز</th><th>تاریخ</th><th>برنامه</th><th>باشگاه</th><th>حجم</th><th>وعده‌ها</th><th>آمادگی</th></tr>
          {stats.days.map(d => (
            <tr key={d.date}>
              <td>{d.weekday}</td>
              <td className="mono">{toFaDigits(d.date.slice(8))}/{toFaDigits(d.date.slice(5, 7))}</td>
              <td>{d.plannerPct != null ? toFaDigits(d.plannerPct) + '٪' : '—'}</td>
              <td>{d.sessionDone ? 'انجام شد' : d.sessionPlanned ? 'انجام نشد' : 'استراحت'}</td>
              <td className="mono">{d.vol ? toFaDigits(d.vol) : '—'}</td>
              <td>{d.mealsPct != null ? toFaDigits(d.mealsPct) + '٪' : '—'}</td>
              <td>{d.rec != null ? toFaDigits(d.rec) + '٪' : '—'}</td>
            </tr>
          ))}
        </table>
        <p className="note" style={{ marginTop: 8 }}>
          برنامه: {toFaDigits(stats.planner.totalDone)} از {toFaDigits(stats.planner.totalCount)} آیتم در {toFaDigits(stats.planner.daysTracked)} روز ثبت‌شده.
        </p>
      </div>

      <div className="card">
        <h3>باشگاه و مالی — جزئیات</h3>
        <div className="k" style={{ margin: '8px 0' }}>
          <div><b>{stats.gym.mealsPct != null ? toFaDigits(stats.gym.mealsPct) + '٪' : '—'}</b><span>میانگین رعایت وعده</span></div>
          <div><b>{stats.gym.recAvg != null ? toFaDigits(stats.gym.recAvg) + '٪' : '—'}</b><span>میانگین آمادگی</span></div>
          <div><b>{stats.gym.best1rm > 0 ? toFaDigits(stats.gym.best1rm) + ' kg' : '—'}</b><span>بیشترین ۱RM تخمینی</span></div>
          <div><b className={stats.gym.weightDelta != null && stats.gym.weightDelta < 0 ? 'neg' : 'pos'}>{stats.gym.weightDelta != null ? (stats.gym.weightDelta >= 0 ? '+' : '') + toFaDigits(stats.gym.weightDelta) + ' kg' : '—'}</b><span>تغییر وزن هفته</span></div>
          <div><b className="pos">{fmtRial(stats.finance.income, unit)}</b><span>ورودی مالی</span></div>
          <div><b className="neg">{fmtRial(stats.finance.expense, unit)}</b><span>خروجی مالی ({toFaDigits(stats.finance.count)} تراکنش)</span></div>
        </div>
      </div>

      <div className="card">
        <h3>اهداف — درصد پیشرفت</h3>
        {stats.goals.length === 0 && <p className="note">هنوز هدفی ثبت نشده.</p>}
        {stats.goals.map((g, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0' }}>
            <span style={{ width: 110, fontSize: 12, flexShrink: 0 }}>{g.title}</span>
            <div style={{ flex: 1, height: 8, background: 'var(--bd)', borderRadius: 9, overflow: 'hidden' }}>
              <div style={{ width: g.pct + '%', height: '100%', background: 'var(--ac)' }} />
            </div>
            <span className="mono" style={{ width: 40, textAlign: 'left', fontSize: 12 }}>{toFaDigits(g.pct)}٪</span>
            <span className="note" style={{ width: 80, fontSize: 11 }}>{STATE_FA[g.state]}</span>
          </div>
        ))}
      </div>
    </>
  )
}