import type { DBShape } from '../ports/storage'
import { todayISO, dateToJalali, formatJalali, jalaliWeekdayName, toFaDigits } from '../lib/jalali'

export default function PlannerView({ db }: { db: DBShape }) {
  const today = todayISO()
  const j = dateToJalali(today)
  const checks = (db.planner.checks as Record<string, Record<string, boolean>>) ?? {}
  const dayChecks = checks[today] ?? {}
  const template = (db.planner.template as { t: string; c: string; x: string }[]) ?? []
  const done = template.filter(x => dayChecks[x.t + '|' + x.x]).length
  const pct = template.length ? Math.round(done / template.length * 100) : 0
  const streak = (db.planner.streak as number) ?? 0

  return (
    <>
      <div className="card" style={{ margin: '0 14px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3>{jalaliWeekdayName(j)}، {formatJalali(j)}</h3>
            <span className="note">حلقهٔ پیشرفت روزانه</span>
          </div>
          <button className="btn sm" onClick={() => { /* TODO: add item */ }}>＋ افزودن</button>
        </div>
        <div className="bar"><i style={{ width: pct + '%' }} /></div>
        <div className="note" style={{ marginBottom: 8 }}>{toFaDigits(done)} از {toFaDigits(template.length)} انجام شد ({toFaDigits(pct)}٪)</div>
        {template.length === 0 && (
          <div className="empty"><b>قالب روزانه خالی است</b>از تنظیمات «قالب روز» آیتم اضافه کن</div>
        )}
        {template.map((it, i) => (
          <label className="row" key={i} style={{ opacity: dayChecks[it.t + '|' + it.x] ? 0.5 : 1 }}>
            <input type="checkbox" checked={!!dayChecks[it.t + '|' + it.x]} />
            <div style={{ flex: 1 }}><b>{it.x}</b><div className="note">{it.c}</div></div>
            <div className="t mono">{it.t}</div>
          </label>
        ))}
      </div>

      <div className="k">
        <div><b>{toFaDigits(pct)}٪</b><span>انجام امروز</span></div>
        <div><b>{toFaDigits(streak)} روز</b><span>استریک (عادت‌ها)</span></div>
      </div>

      <div className="card">
        <h3>هفتهٔ جاری</h3>
        <table>
          <tr><th>روز</th><th>باشگاه</th><th>دانشگاه</th><th>کار</th></tr>
          {['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'].map((d, i) => (
            <tr key={i}>
              <td>{d}</td>
              <td>{['●','●','●','●','—','—','—'][i]}</td>
              <td>{['—','—','●●●','●●','—','—','—'][i]}</td>
              <td>{['●','●','●*','●*','●','—','—'][i]}</td>
            </tr>
          ))}
        </table>
        <p className="note" style={{ marginTop: 8 }}>
          ● = برنامه دارد · * = تداخل با کلاس دانشگاه (دوشنبه/سه‌شنبه) — نیاز به هماهنگی ساعت کاری
        </p>
      </div>

      <div className="card">
        <h3>آمار</h3>
        <p className="note">نمودارهای ستونی/خطی/دونات و حرارتی در نسخهٔ کامل؛ فعلاً خلاصهٔ عددی:</p>
        <div className="k" style={{ margin: '8px 0 0' }}>
          <div><b>{toFaDigits(pct)}٪</b><span>امروز</span></div>
          <div><b>{toFaDigits(pct)}٪</b><span>این هفته (میانگین)</span></div>
        </div>
      </div>
    </>
  )
}
