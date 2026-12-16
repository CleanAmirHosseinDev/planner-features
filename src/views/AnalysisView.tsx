import type { DBShape, DailyItem } from '../ports/storage'
import { todayISO, dateToJalali, formatJalali, toFaDigits, addDaysISO } from '../lib/jalali'
import {
  dayUsefulness, categoryEffort, categoryRhythm, projectCategory, gymProjection,
  effortLevel, gapAdvice
} from '../lib/usefulnessEngine'
import { CATEGORIES } from '../data/categories'

interface DayRecord { done: Record<string, boolean> }

export default function AnalysisView({ db }: { db: DBShape }) {
  const today = todayISO()
  const allItems = (db.dailyTemplate as DailyItem[]) ?? []
  const records = (db.planner.records as Record<string, DayRecord>) ?? {}
  const gp = gymProjection(db.gym, db.gymSettings, today)

  const rows = CATEGORIES.map(c => {
    const e = categoryEffort(allItems, records, c.id, today)
    const p = projectCategory(categoryRhythm(allItems, records, c.id, today))
    return { c, e, p }
  })

  const last7 = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))

  return (
    <>
      <div className="card">
        <h3>تلاش و سخت‌کوشی با چی سنجیده می‌شه؟</h3>
        <p className="note">
          برای هر دسته سه معیار سنجیده می‌شه:
          <br />۱) <b>اجرا</b> — چند درصد از کارهایی که براش تعیین کردی انجام شده (انجام برنامه).
          <br />۲) <b>تداوم</b> — در چند روزِ برنامه‌دار، حداقل یک کارش رو انجام دادی (منظم بودن، نه یک‌جور کار).
          <br />۳) <b>اخیر</b> — درصد انجام در ۷ روز گذشته (الان چطور پیش می‌ری).
        </p>
        <p className="note">
          <b>امتیاز تلاش = ۰٫۵ × اجرا + ۰٫۳ × تداوم + ۰٫۲ × اخیر</b> (۰ تا ۱۰۰).
          سطوح: سخت‌کوش ≥۸۵ · خوب ≥۷۰ · متوسط ≥۵۰ · کم ≥۳۰ · خیلی کم &lt;۳۰.
        </p>
        <p className="help">
          پنجرهٔ محاسبه ۲۸ روز اخیر است. هر روز می‌تونی کارهای انجام‌شدهٔ روزهای قبل رو در «برنامه» تیک بزنی یا آیتم اضافه کنی — همین محاسبات خودکار کامل می‌شه.
        </p>
      </div>

      <div className="card">
        <h3>امتیاز تلاش و پیش‌بینی — همهٔ دسته‌ها</h3>
        <table>
          <tr><th>دسته</th><th>تلاش</th><th>سطح</th><th>اجرا</th><th>تداوم</th><th>اخیر</th><th>۱ ماه بعد</th><th>۳ ماه بعد</th><th>به ۱۰۰٪</th></tr>
          {rows.map(({ c, e, p }) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td className="mono">{e.effort != null ? toFaDigits(e.effort) : '—'}</td>
              <td>{e.effort != null ? effortLevel(e.effort) : '—'}</td>
              <td className="mono">{e.completionPct != null ? toFaDigits(e.completionPct) + '٪' : '—'}</td>
              <td className="mono">{e.consistencyPct != null ? toFaDigits(e.consistencyPct) + '٪' : '—'}</td>
              <td className="mono">{e.recentPct != null ? toFaDigits(e.recentPct) + '٪' : '—'}</td>
              <td className="mono">{p.in1Month != null ? toFaDigits(p.in1Month) + '٪' : '—'}</td>
              <td className="mono">{p.in3Months != null ? toFaDigits(p.in3Months) + '٪' : '—'}</td>
              <td>
                {p.monthsToGoal != null
                  ? p.monthsToGoal === 0 ? <span className="pos">رسیده ✓</span> : <span className="pos">{toFaDigits(p.monthsToGoal)} ماه</span>
                  : '—'}
              </td>
            </tr>
          ))}
        </table>
        <p className="help" style={{ marginTop: 8 }}>
          «۱/۳ ماه بعد» یعنی اگر عادت‌هایت عوض نشود، ریتم انجام کجا می‌رسد. «به ۱۰۰٪» با شیبِ فعلی محاسبه می‌شود؛ اگر روند صعودی نباشد، با همین منوال به هدف نمی‌رسی.
        </p>
      </div>

      <div className="card">
        <h3>مفید بودن روزها — ۷ روز اخیر</h3>
        <table>
          <tr><th>روز</th><th>انجام</th><th>امتیاز مفید بودن (وزنی)</th></tr>
          {last7.map(d => {
            const items = allItems.filter(it => it.date === d)
            const u = dayUsefulness(items, records[d]?.done ?? {})
            const dd = dateToJalali(d)
            return (
              <tr key={d}>
                <td>{formatJalali(dd)}{d === today ? ' · امروز' : ''}</td>
                <td className="mono">{u.totalCount ? `${toFaDigits(u.doneCount)}/${toFaDigits(u.totalCount)}` : '—'}</td>
                <td className="mono">{u.score != null ? toFaDigits(u.score) : '—'}</td>
              </tr>
            )
          })}
        </table>
        <p className="help" style={{ marginTop: 8 }}>
          امتیاز مفید بودن روز = مجموع وزن آیتم‌های انجام‌شده ÷ مجموع وزن همهٔ آیتم‌ها × ۱۰۰.
          وزن دسته‌ها: کار ۱٫۳ · باشگاه/دانشگاه/یادگیری ۱٫۲ · خانواده/تغذیه‌سلامت ۱ · استراحت ۰٫۸ — یعنی انجامِ کار در دستهٔ مهم‌تر، امتیاز بیشتری دارد. روزی که آیتمی ندارد حساب نمی‌شود (—).
        </p>
      </div>

      {rows.map(({ c, e, p }) => (
        <div className="card" key={c.id}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {c.name}
            {e.effort != null && (
              <span className={'pill' + (e.effort >= 70 ? '' : e.effort >= 40 ? ' warn' : ' bad')}>
                تلاش: {toFaDigits(e.effort)} — {effortLevel(e.effort)}
              </span>
            )}
          </h3>
          {e.effort == null ? (
            <p className="note">در ۲۸ روز اخیر آیتمی برای این دسته ثبت نشده — در «برنامه» برای روزها آیتم اضافه کن تا تحلیل شود.</p>
          ) : (
            <>
              <p className="note" style={{ marginBottom: 6 }}>
                انجام‌شده: <b>{toFaDigits(e.done)}</b> از <b>{toFaDigits(e.total)}</b> ·
                روزهای فعال: <b>{toFaDigits(e.activeDays)}</b> از <b>{toFaDigits(e.trackedDays)}</b> ·
                ریتم کل: <b>{toFaDigits(p.rhythm ?? 0)}٪</b>
              </p>
              <b style={{ fontSize: 12.5 }}>چیزهایی که باید می‌شد ولی نشده:</b>
              {e.missed.length === 0
                ? <p className="note pos" style={{ margin: '4px 0' }}>چیزی جا نیمانده — همهٔ آیتم‌های این بازه انجام شده ✓</p>
                : e.missed.slice(0, 6).map(m => (
                  <p className="note" key={m.id} style={{ margin: '3px 0' }}>
                    • {m.title} — {formatJalali(dateToJalali(m.date))}
                  </p>
                ))}
              {e.missed.length > 6 && <p className="note">و {toFaDigits(e.missed.length - 6)} مورد دیگر…</p>}
              <b style={{ fontSize: 12.5, display: 'block', marginTop: 8 }}>برای رسیدن به هدف چه لازم است:</b>
              {gapAdvice(e, p).map((s, i) => (
                <p className="note" key={i} style={{ margin: '3px 0' }}>• {toFaDigits(s)}</p>
              ))}
            </>
          )}
        </div>
      ))}

      <div className="card">
        <h3>پیش‌بینی باشگاه — حجم، وزن و زمان رسیدن به هدف</h3>
        <div className="k" style={{ margin: '8px 0' }}>
          <div>
            <b>{gp.actualPerWeek != null ? `${toFaDigits(gp.actualPerWeek)} از ${toFaDigits(gp.plannedPerWeek)}` : '—'}</b>
            <span>سشن در هفته (۲۸ روز اخیر)</span>
          </div>
          <div>
            <b>{gp.consistency != null ? toFaDigits(Math.round(gp.consistency * 100)) + '٪' : '—'}</b>
            <span>ثبات حضور نسبت به برنامه</span>
          </div>
          <div>
            <b>{gp.currentWeight != null ? toFaDigits(gp.currentWeight) + ' kg' : '—'}</b>
            <span>وزن فعلی</span>
          </div>
          <div>
            <b className={gp.monthlyGainKg != null && gp.monthlyGainKg >= 0.15 ? 'pos' : gp.monthlyGainKg != null && gp.monthlyGainKg < 0.05 ? 'neg' : ''}>
              {gp.monthlyGainKg != null ? toFaDigits(gp.monthlyGainKg) + ' kg' : '—'}
            </b>
            <span>رشد تخمینی ماهانه</span>
          </div>
        </div>
        {gp.actualPerWeek != null && gp.actualPerWeek < gp.plannedPerWeek && (
          <p className="note warn">
            هفته‌ای حدود {toFaDigits(Math.round((gp.plannedPerWeek - gp.actualPerWeek) * 10) / 10)} سشن نسبت به برنامهٔ ۴ روز جا می‌ماند — با پر کردن همان سشن‌ها، ثبات و رشد بالاتر می‌رود.
          </p>
        )}
        <p className="note">
          ضرایب: تغذیه {toFaDigits(Math.round(gp.nutritionFactor * 100))}٪{gp.hasNutritionData ? '' : ' (پیش‌فرض)'} ·
          ریکاوری {toFaDigits(Math.round(gp.recoveryFactor * 100))}٪{gp.hasRecoveryData ? '' : ' (پیش‌فرض)'} ·
          نرخ پایهٔ سطح تجربه: {toFaDigits(gp.baseRateKgMonth)} کیلوگرم در ماه
        </p>
        <p className="note">
          وزن ۱ ماه بعد: <b className="mono">{gp.weightIn1Month != null ? toFaDigits(gp.weightIn1Month) + ' kg' : '—'}</b> ·
          ۳ ماه بعد: <b className="mono">{gp.weightIn3Months != null ? toFaDigits(gp.weightIn3Months) + ' kg' : '—'}</b> ·
          ۶ ماه بعد: <b className="mono">{gp.weightIn6Months != null ? toFaDigits(gp.weightIn6Months) + ' kg' : '—'}</b>
        </p>
        {gp.expectedGainSoFar != null && gp.actualGainSoFar != null && (
          <p className="note">
            رشد مورد انتظار تا الان: {toFaDigits(gp.expectedGainSoFar)} کیلوگرم · رشد واقعی: {toFaDigits(gp.actualGainSoFar)} کیلوگرم
            {gp.actualGainSoFar >= gp.expectedGainSoFar
              ? <span className="pos"> — هم‌راستا یا جلوتر از انتظار</span>
              : <span className="warn"> — کمتر از انتظار</span>}
          </p>
        )}
        <p className="note">
          {gp.targetWeight == null
            ? 'هدف وزن در «تنظیمات» ثبت نشده — وزن هدف را آنجا وارد کن تا زمان رسیدن محاسبه شود.'
            : gp.currentWeight == null
              ? 'وزن فعلی ثبت نشده — وزن را در اندازه‌گیری‌های باشگاه ثبت کن تا زمان رسیدن به هدف محاسبه شود.'
              : gp.currentWeight >= gp.targetWeight
                ? `به هدف وزن (${toFaDigits(gp.targetWeight)} کیلوگرم) رسیده‌ای ✓`
                : gp.weeksToTarget != null
                  ? `هدف وزن ${toFaDigits(gp.targetWeight)} کیلوگرم — با همین منوال حدود ${toFaDigits(gp.weeksToTarget)} هفتهٔ دیگر می‌رسی`
                  : `هدف وزن ${toFaDigits(gp.targetWeight)} کیلوگرم — با منوال فعلی (رشد ناچیز) به هدف نمی‌رسی؛ اول تداوم سشن‌ها را بالا ببر`}
        </p>
        <p className="note">
          حجم تمرینی: میانگین هفتگی {toFaDigits(gp.avgWeeklyVolumeKg ?? 0)} کیلوگرم·تکرار — معادل {toFaDigits(gp.monthlyVolumeKg ?? 0)} در ماه
        </p>
        {gp.notes.map((n, i) => <p className="help" key={i}>• {toFaDigits(n)}</p>)}
        <p className="help" style={{ marginTop: 6 }}>
          فرمول رشد ماهانه = نرخ پایهٔ سطح تجربه × ثبات حضور × ضریب تغذیه × ضریب ریکاوری.
          نرخ پایه (رشد عضله در ماه): مبتدی ۰٫۴ · نیمه‌حرفه‌ای ۰٫۲ · حرفه‌ای ۰٫۱ کیلوگرم.
        </p>
      </div>
    </>
  )
}