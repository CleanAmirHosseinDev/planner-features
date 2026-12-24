import { useMemo } from 'react'
import type { DBShape, DailyItem } from '../ports/storage'
import type { Asset, Goal, Loan, Transaction } from '../types'
import { todayISO, dateToJalali, formatJalali, jalaliWeekdayName, toFaDigits, currentMonthIndex, addDaysISO } from '../lib/jalali'
import { dashboard } from '../lib/dashboardEngine'
import { monthFlows } from '../lib/cashflowEngine'
import { goalProgress } from '../lib/goalPlanner'
import { overallProgress, LEARN_PATHS } from '../lib/learningEngine'
import { alertsForDay, type ReminderRule } from '../lib/reminderEngine'
import { fmtRial } from '../lib/money'
import { useQuotes, buildMarketRows, usdToman } from '../lib/marketData'
import { OVERVIEW_SYMBOLS } from '../data/commodities'
import { Icon, type IconName } from '../components/Icon'
import { Donut, BarList } from '../components/Charts'
import { DeltaBadge } from '../components/QuoteCard'
import { toast } from '../components/Toast'
import { Sparkline } from '../components/Charts'
import { downloadWorkbook, openPdfReport, downloadCSV } from '../lib/reportExport'

interface DayRecord { done: Record<string, boolean> }

function StatCard({ icon, tone = '', label, value, foot, delta, deltaTone }: {
  icon: IconName
  tone?: string
  label: string
  value: string
  foot?: string
  delta?: string
  deltaTone?: 'up' | 'down' | 'flat'
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <div className={`stat-ico ${tone}`}><Icon name={icon} size={17} /></div>
        {delta && <span className={`stat-delta ${deltaTone ?? 'flat'}`}>{delta}</span>}
      </div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  )
}

export default function DashboardView({ db, onNavigate }: { db: DBShape; onNavigate: (id: string) => void }) {
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const otherUnit: 'toman' | 'rial' = unit === 'toman' ? 'rial' : 'toman'
  const alt = (rialAmount: number) => fmtRial(rialAmount, otherUnit)
  const txs = (db.transactions as Transaction[]) ?? []
  const loans = (db.loans as Loan[]) ?? []
  const assets = (db.assets as Asset[]) ?? []
  const goals = (db.goals as Goal[]) ?? []
  const accounts = db.accounts ?? []
  const today = todayISO()
  const j = dateToJalali(today)
  const mi = currentMonthIndex()

  const d = useMemo(() => dashboard(txs, loans, assets, accounts, mi), [txs, loans, assets, accounts, mi])
  const flows = useMemo(() => monthFlows(txs, mi - 2, 3), [txs, mi])

  const totalAssets = assets.reduce((s, a) => s + (a.valueAt || 0), 0) + accounts.reduce((s, a) => s + (a.balance || 0), 0)
  const monthlyDebt = loans.filter(l => !l.isGuarantee && l.paidInstallments < l.totalInstallments).reduce((s, l) => s + l.installment, 0)
  const totalDebt = loans.filter(l => !l.isGuarantee).reduce((s, l) => s + l.installment * Math.max(0, l.totalInstallments - l.paidInstallments), 0)
  const dsr = d.income > 0 ? Math.round((monthlyDebt / d.income) * 100) : 0

  // planner today
  const allItems = (db.dailyTemplate as DailyItem[]) ?? []
  const records = (db.planner.records as Record<string, DayRecord>) ?? {}
  const todayItems = allItems.filter(it => it.date === today)
  const todayDone = todayItems.filter(it => records[today]?.done?.[it.id]).length
  const todayPct = todayItems.length ? Math.round((todayDone / todayItems.length) * 100) : null
  const streak = (db.planner.streak as number) ?? 0

  // overdue tasks: unfinished items from previous days (last 14 days)
  const overdue = useMemo(() => {
    const out: { title: string; date: string }[] = []
    for (let i = 1; i <= 14; i++) {
      const day = addDaysISO(today, -i)
      for (const it of allItems.filter(x => x.date === day)) {
        if (!records[day]?.done?.[it.id]) out.push({ title: it.title, date: day })
      }
    }
    return out
  }, [allItems, records, today])

  // goals
  const goalRows = goals.map(g => ({ g, p: goalProgress(g, today) }))
  const avgGoalPct = goalRows.length ? Math.round(goalRows.reduce((s, r) => s + r.p.pct, 0) / goalRows.length) : null
  const totalSaved = goals.reduce((s, g) => s + g.savedSoFar, 0)

  // learning
  const lp = overallProgress(db.learning)

  // alerts
  const rules = (db.planner.rules as ReminderRule[]) ?? []
  const alerts = alertsForDay(rules, today)

  // market
  const { quotes, loading, lastFetch, refresh } = useQuotes()
  const rows = useMemo(
    () => buildMarketRows(quotes, (db.priceHistory ?? {}) as Record<string, { ts: number; value: number; source: string }[]>, OVERVIEW_SYMBOLS),
    [quotes, db.priceHistory]
  )
  const usd = usdToman(rows)
  const marketRows = rows.filter(r => r.ok).slice(0, 6)

  const exportDashboard = async (kind: 'excel' | 'pdf' | 'csv') => {
    const kpiRows = [
      { 'شاخص': 'دارایی خالص', 'مبلغ (تومان)': Math.round(d.netWorth / 10) },
      { 'شاخص': 'درآمد ماه جاری', 'مبلغ (تومان)': Math.round(d.income / 10) },
      { 'شاخص': 'هزینه ماه جاری', 'مبلغ (تومان)': Math.round(d.expense / 10) },
      { 'شاخص': 'تراز ماه', 'مبلغ (تومان)': Math.round(d.net / 10) },
      { 'شاخص': 'دارایی‌ها و حساب‌ها', 'مبلغ (تومان)': Math.round(totalAssets / 10) },
      { 'شاخص': 'بدهی‌ها و اقساط', 'مبلغ (تومان)': Math.round(totalDebt / 10) },
      { 'شاخص': 'نرخ پس‌انداز (٪)', 'مقدار': d.savingsRate },
      { 'شاخص': 'نسبت بدهی به درآمد (٪)', 'مقدار': dsr },
      { 'شاخص': 'موجودی نقدی (ماه)', 'مقدار': d.runway },
    ]
    const marketData = rows.map(r => ({
      'نماد': r.def.name,
      'قیمت': r.ok ? Math.round((r.value ?? 0) * 100) / 100 : '—',
      'واحد': r.def.unit,
      'تغییر ۲۴ ساعته (٪)': r.change24 ?? '—',
      'منبع': r.ok ? r.quote.source : '—',
    }))
    const goalData = goalRows.map(({ g, p: gp }) => ({
      'هدف': g.title,
      'پیشرفت (٪)': gp.pct,
      'پس‌انداز شده (تومان)': Math.round(g.savedSoFar / 10),
      'مبلغ هدف (تومان)': Math.round(g.targetAmount / 10),
    }))
    const file = `dashboard-${today}`
    if (kind === 'excel') await downloadWorkbook([{ name: 'خلاصه', rows: kpiRows }, { name: 'بازار', rows: marketData }, { name: 'اهداف', rows: goalData }], file + '.xlsx')
    else if (kind === 'csv') downloadCSV(kpiRows, file + '.csv')
    else {
      const ok = openPdfReport({
        title: 'خلاصهٔ داشبورد سیستم زندگی',
        subtitle: `${jalaliWeekdayName(j)}، ${formatJalali(j)}`,
        kpis: [
          { label: 'دارایی خالص', value: fmtRial(d.netWorth, unit) },
          { label: 'درآمد ماه', value: fmtRial(d.income, unit) },
          { label: 'هزینه ماه', value: fmtRial(d.expense, unit) },
          { label: 'تراز ماه', value: fmtRial(d.net, unit) },
          { label: 'پس‌انداز', value: `${toFaDigits(d.savingsRate)}٪` },
          { label: 'DSR', value: `${toFaDigits(dsr)}٪` },
        ],
        sections: [
          { title: 'شاخص‌های مالی', headers: ['شاخص', 'مقدار'], rows: kpiRows.map(r => Object.values(r) as (string | number)[]) },
          { title: 'بازار', headers: ['نماد', 'قیمت', 'واحد', 'تغییر ۲۴ ساعته (٪)', 'منبع'], rows: marketData.map(r => Object.values(r) as (string | number)[]) },
          { title: 'اهداف', headers: ['هدف', 'پیشرفت (٪)', 'پس‌انداز شده (تومان)', 'مبلغ هدف (تومان)'], rows: goalData.map(r => Object.values(r) as (string | number)[]) },
        ],
      })
      if (!ok) toast('مرورگر اجازهٔ باز کردن پنجرهٔ چاپ را نداد', 'warn')
    }
  }

  return (
    <>
      <div className="dash-hero">
        <div>
          <h3>{jalaliWeekdayName(j)}، {formatJalali(j)}</h3>
          <p>خلاصهٔ وضعیت مالی، برنامهٔ روز، اهداف، یادگیری و بازار در یک نگاه.</p>
        </div>
        <div className="dash-hero-actions">
          <button className="btn sm" onClick={() => onNavigate('planner')}>
            <Icon name="planner" size={15} /> برنامهٔ امروز
          </button>
          <button className="btn ac sm" onClick={() => onNavigate('market')}>
            <Icon name="market" size={15} /> داشبورد بازار
          </button>
          <button className="btn sm" onClick={() => void exportDashboard('excel')} title="خروجی اکسل داشبورد"><Icon name="download" size={14} /> اکسل</button>
          <button className="btn sm" onClick={() => void exportDashboard('csv')} title="خروجی CSV">CSV</button>
          <button className="btn sm" onClick={() => void exportDashboard('pdf')} title="خروجی PDF"><Icon name="report" size={14} /> PDF</button>
        </div>
      </div>

      {/* KPI row */}
      <div className="k">
        <StatCard icon="wallet" label="دارایی خالص" value={fmtRial(d.netWorth, unit)}
          foot={`معادل: ${alt(d.netWorth)}`} tone={d.netWorth >= 0 ? '' : 'bad'} />
        <StatCard icon="trendUp" tone="ok" label="درآمد ماه جاری" value={fmtRial(d.income, unit)} foot={`معادل: ${alt(d.income)}`} />
        <StatCard icon="trendDown" tone="bad" label="هزینهٔ ماه جاری" value={fmtRial(d.expense, unit)} foot={`معادل: ${alt(d.expense)}`} />
        <StatCard icon="swap" tone={d.net >= 0 ? 'ok' : 'bad'} label="تراز ماه" value={fmtRial(d.net, unit)}
          foot={`معادل: ${alt(d.net)}`} delta={`${toFaDigits(d.savingsRate)}٪ پس‌انداز`} deltaTone={d.savingsRate >= 0 ? 'up' : 'down'} />
        <StatCard icon="coins" tone="purple" label="موجودی دارایی‌ها" value={fmtRial(totalAssets, unit)}
          foot={`دارایی‌ها + حساب‌ها · معادل: ${alt(totalAssets)}`} />
        <StatCard icon="card" tone="warn" label="بدهی‌ها و اقساط" value={fmtRial(totalDebt, unit)}
          foot={`معادل: ${alt(totalDebt)} · قسط ماهانه: ${fmtRial(monthlyDebt, unit)}`} />
        <StatCard icon="target" tone="info" label="پیشرفت اهداف" value={avgGoalPct != null ? `${toFaDigits(avgGoalPct)}٪` : '—'}
          foot={`پس‌انداز شده: ${fmtRial(totalSaved, unit)}`} />
        <StatCard icon="chart" tone={dsr > 36 ? 'bad' : dsr > 28 ? 'warn' : 'ok'} label="نسبت بدهی به درآمد (DSR)"
          value={`${toFaDigits(dsr)}٪`} foot={`پشتوانهٔ نقدی: ${toFaDigits(d.runway)} ماه`} />
      </div>

      <div className="dash-grid">
        {/* Planner today */}
        <div className="card">
          <div className="section-title"><Icon name="planner" size={17} /> برنامهٔ امروز</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <Donut pct={todayPct} size={92} stroke={10} color="var(--ac)" label="انجام امروز" />
            <div style={{ flex: 1, minWidth: 130 }}>
              <div className="kpi-inline">
                <b>{todayItems.length ? `${toFaDigits(todayDone)} از ${toFaDigits(todayItems.length)}` : '—'}</b>
                <span className="note">آیتم انجام‌شدهٔ امروز</span>
              </div>
              <div style={{ marginTop: 8 }} className="badge-soft">
                <Icon name="sparkle" size={13} /> استریک: {toFaDigits(streak)} روز
              </div>
            </div>
          </div>
          {todayItems.length === 0 ? (
            <div className="empty" style={{ marginTop: 12 }}>
              <b>برای امروز آیتمی ثبت نشده</b>
              از صفحهٔ برنامهٔ روزانه کارهای امروز را اضافه کن.
            </div>
          ) : (
            <div style={{ marginTop: 10 }}>
              {todayItems.slice(0, 5).map(it => {
                const done = !!records[today]?.done?.[it.id]
                return (
                  <div className="row" key={it.id}>
                    <span style={{ color: done ? 'var(--ok)' : 'var(--muted)', display: 'inline-flex' }}>
                      <Icon name={done ? 'check' : 'calendar'} size={15} />
                    </span>
                    <div style={{ flex: 1 }}>
                      <b style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.6 : 1 }}>{it.title}</b>
                      {it.time && <div className="note">{toFaDigits(it.time)}</div>}
                    </div>
                  </div>
                )
              })}
              {todayItems.length > 5 && <p className="help">و {toFaDigits(todayItems.length - 5)} آیتم دیگر…</p>}
            </div>
          )}
          <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => onNavigate('planner')}>
            رفتن به برنامهٔ روزانه <Icon name="arrowLeft" size={14} />
          </button>
        </div>

        {/* Goals */}
        <div className="card">
          <div className="section-title"><Icon name="goals" size={17} /> اهداف</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <Donut pct={avgGoalPct} size={92} stroke={10} color="var(--ok)" label="میانگین پیشرفت" />
            <div style={{ flex: 1, minWidth: 130 }}>
              <div className="kpi-inline">
                <b>{toFaDigits(goals.length)} هدف</b>
                <span className="note">پس‌انداز: {fmtRial(totalSaved, unit)}</span>
              </div>
            </div>
          </div>
          {goalRows.length === 0 ? (
            <div className="empty" style={{ marginTop: 12 }}><b>هنوز هدفی ثبت نشده</b>یک هدف مالی بساز تا پیشرفت را ببینی.</div>
          ) : (
            <div style={{ marginTop: 10 }}>
              {goalRows.slice(0, 4).map(({ g, p }) => (
                <div className="progress-row" key={g.id}>
                  <span className="label" title={g.title}>{g.title}</span>
                  <div className="track"><i style={{ width: `${p.pct}%`, background: p.state === 'behind' || p.state === 'overdue' ? 'var(--warn)' : 'var(--ok)' }} /></div>
                  <span className="val mono">{toFaDigits(p.pct)}٪</span>
                </div>
              ))}
            </div>
          )}
          <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => onNavigate('goals')}>
            مدیریت اهداف <Icon name="arrowLeft" size={14} />
          </button>
        </div>

        {/* Learning */}
        <div className="card">
          <div className="section-title"><Icon name="learn" size={17} /> وضعیت یادگیری</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <Donut pct={lp.pct} size={92} stroke={10} color="var(--purple)" label="پیشرفت کل" />
            <div style={{ flex: 1, minWidth: 130 }}>
              <div className="kpi-inline">
                <b>{toFaDigits(lp.pct)}٪</b>
                <span className="note">دانش: {toFaDigits(lp.learningPct)}٪ · اجرا: {toFaDigits(lp.executionPct)}٪</span>
              </div>
            </div>
          </div>
          <BarList
            items={LEARN_PATHS.map(p => ({
              label: p.name,
              value: toFaDigits(lp.perPath[p.id] ?? 0) + '٪',
              pct: lp.perPath[p.id] ?? 0,
              color: 'var(--purple)',
            }))}
          />
          <button className="btn sm ghost" style={{ marginTop: 10 }} onClick={() => onNavigate('learn')}>
            مسیرهای یادگیری <Icon name="arrowLeft" size={14} />
          </button>
        </div>

        {/* Market summary */}
        <div className="card dash-span-2">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div className="section-title" style={{ margin: 0 }}><Icon name="market" size={17} /> خلاصهٔ بازار</div>
            <div className="btn-row">
              <button className="btn sm" onClick={() => void refresh()} disabled={loading}>
                {loading ? <span className="spinner" /> : <Icon name="refresh" size={14} />}
                به‌روزرسانی
              </button>
              <button className="btn sm ghost" onClick={() => onNavigate('market')}>بازار کامل <Icon name="arrowLeft" size={14} /></button>
            </div>
          </div>
          {usd != null && (
            <p className="note" style={{ marginTop: 2 }}>
              دلار مبنای تبدیل: <b className="mono">{fmtRial(usd * 10, unit)}</b>
              {lastFetch > 0 && <> · آخرین دریافت: {toFaDigits(new Date(lastFetch).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }))}</>}
            </p>
          )}
          {loading && marketRows.length === 0 ? (
            <div className="quote-grid" style={{ marginTop: 12 }}>
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 126 }} />)}
            </div>
          ) : marketRows.length === 0 ? (
            <div className="empty" style={{ marginTop: 12 }}>
              <div className="empty-ico"><Icon name="globe" size={20} /></div>
              <b>دادهٔ زندهٔ بازار در دسترس نیست</b>
              اتصال اینترنت یا پروکسی محلی را بررسی کن. تاریخچهٔ ذخیره‌شده در صفحهٔ بازار نمایش داده می‌شود.
            </div>
          ) : (
            <div className="quote-grid" style={{ marginTop: 12 }}>
              {marketRows.map(r => (
                <div key={r.def.sym} className="quote-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('market')}>
                  <div className="quote-head">
                    <div>
                      <div className="quote-name">{r.def.name}</div>
                      <div className="quote-code">{r.def.nameEn}</div>
                    </div>
                    <DeltaBadge change={r.change24} />
                  </div>
                  <div className="quote-price">
                    <span className="mono">{toFaDigits((r.value ?? 0).toLocaleString('en-US', { maximumFractionDigits: r.value && r.value >= 1000 ? 0 : 2 }))}</span>
                    <small>{r.def.unit}</small>
                  </div>
                  <div className="quote-spark">
                    <Sparkline values={[...r.history.slice(-30).map(p => p.value), ...(r.value != null ? [r.value] : [])]} height={34} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="help" style={{ marginTop: 10 }}>
            درصد تغییر ۲۴ ساعته فقط وقتی نمایش داده می‌شود که دادهٔ تاریخی معتبر حداقل یک روز وجود داشته باشد.
          </p>
        </div>

        {/* Alerts & overdue */}
        <div className="card">
          <div className="section-title"><Icon name="alerts" size={17} /> هشدارها و کارهای عقب‌افتاده</div>
          <div className="alert-list">
            {alerts.slice(0, 4).map((a, i) => (
              <div key={i} className={`alert-item ${a.severity}`}>
                <span className="dot" />
                <div>
                  <b>{a.title}</b>
                  <span>{a.message}</span>
                </div>
              </div>
            ))}
            {overdue.length === 0 && alerts.length === 0 && (
              <div className="alert-item">
                <span className="dot" style={{ background: 'var(--ok)' }} />
                <div><b>موردی عقب نیفتاده</b><span>هشدار فعال یا کار عقب‌افتاده‌ای در ۱۴ روز اخیر نیست.</span></div>
              </div>
            )}
            {overdue.slice(0, 4).map((o, i) => (
              <div key={'o' + i} className="alert-item warning">
                <span className="dot" />
                <div>
                  <b>{o.title}</b>
                  <span>انجام نشده — {formatJalali(dateToJalali(o.date))}</span>
                </div>
              </div>
            ))}
          </div>
          {overdue.length > 4 && <p className="help" style={{ marginTop: 8 }}>و {toFaDigits(overdue.length - 4)} کار عقب‌افتادهٔ دیگر در ۱۴ روز اخیر.</p>}
          <div className="btn-row" style={{ marginTop: 10 }}>
            <button className="btn sm ghost" onClick={() => onNavigate('alerts')}>همهٔ هشدارها <Icon name="arrowLeft" size={14} /></button>
          </div>
        </div>

        {/* Cashflow 3 months */}
        <div className="card dash-span-2">
          <div className="section-title"><Icon name="chart" size={17} /> جریان نقدی سه ماه اخیر</div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>ماه</th><th>درآمد</th><th>هزینه</th><th>تراز</th></tr>
              </thead>
              <tbody>
                {flows.map((f, i) => (
                  <tr key={i}>
                    <td>{formatJalali(dateToJalali(f.monthISO))}</td>
                    <td className="pos mono">{fmtRial(f.income, unit)}</td>
                    <td className="neg mono">{fmtRial(f.expense, unit)}</td>
                    <td className={`mono ${f.net >= 0 ? 'pos' : 'neg'}`}>{fmtRial(f.net, unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="subtle-box">
            <div className="progress-row">
              <span className="label">نرخ پس‌انداز</span>
              <div className="track"><i style={{ width: `${Math.max(0, Math.min(100, d.savingsRate))}%`, background: d.savingsRate >= 0 ? 'var(--ok)' : 'var(--bad)' }} /></div>
              <span className="val mono">{toFaDigits(d.savingsRate)}٪</span>
            </div>
            <p className="help" style={{ marginTop: 4 }}>
              نرخ مصرف ماهانه (Burn): {fmtRial(d.burn, unit)} · پشتوانهٔ نقدی (Runway): {toFaDigits(d.runway)} ماه
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
