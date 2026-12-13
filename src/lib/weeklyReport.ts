import type { DBShape } from '../ports/storage'
import type { DailyItem } from '../ports/storage'
import type { Goal, Transaction } from '../types'
import {
  addDaysISO, dateToJalali, toFaDigits, isoWeekday, todayISO,
  MONTHS_FA, WEEK_FA
} from './jalali'
import { recScore, weekStartISO, est1rm, GYM_DAYS } from './gymEngine'
import { goalProgress, type GoalState } from './goalPlanner'
import { fmtRial } from './money'

export interface WeekInfo {
  offset: number
  startISO: string
  endISO: string
  label: string
}

export function weekInfo(offset: number, today: string): WeekInfo {
  const startISO = addDaysISO(weekStartISO(today), offset * 7)
  const endISO = addDaysISO(startISO, 6)
  const a = dateToJalali(startISO)
  const b = dateToJalali(endISO)
  const label = a.month === b.month
    ? `${toFaDigits(a.day)}–${toFaDigits(b.day)} ${MONTHS_FA[a.month - 1]} ${toFaDigits(a.year)}`
    : `${toFaDigits(a.day)} ${MONTHS_FA[a.month - 1]} – ${toFaDigits(b.day)} ${MONTHS_FA[b.month - 1]} ${toFaDigits(b.year)}`
  return { offset, startISO, endISO, label }
}

export interface DayStat {
  date: string
  weekday: string
  isGymDay: boolean
  plannerPct: number | null
  doneCount: number
  itemCount: number
  sessionDone: boolean
  sessionPlanned: boolean
  vol: number
  mealsPct: number | null
  rec: number | null
}

export interface GoalSnap {
  title: string
  pct: number
  state: GoalState
  saved: number
  target: number
}

export interface WeeklyStats {
  week: WeekInfo
  days: DayStat[]
  planner: { daysTracked: number; totalDone: number; totalCount: number; avgPct: number | null }
  gym: { sessionCount: number; vol: number; mealsPct: number | null; recAvg: number | null; best1rm: number; weightDelta: number | null }
  finance: { income: number; expense: number; net: number; count: number; categories: { name: string; amount: number }[] }
  goals: GoalSnap[]
}

export function buildWeeklyStats(db: DBShape, offset: number, today: string = todayISO()): WeeklyStats {
  const week = weekInfo(offset, today)
  const allItems = (db.dailyTemplate as DailyItem[]) ?? []
  // هر آیتم فقط مخصوص روزِ خودش است ( آیتمِ بدونِ date — قدیمی — هیچ‌جا حساب نمی‌شود)
  const itemsFor = (d: string) => allItems.filter(t => t.date === d)
  const records = (db.planner.records as Record<string, { done: Record<string, boolean> }>) ?? {}
  const g = db.gym
  const txs = (db.transactions as Transaction[]) ?? []
  const goals = (db.goals as Goal[]) ?? []

  const days: DayStat[] = []
  for (let i = 0; i < 7; i++) {
    const d = addDaysISO(week.startISO, i)
    const items = itemsFor(d)
    const rec = records[d]
    const doneCount = rec ? items.filter(t => rec.done[t.id]).length : 0
    const plannerPct = items.length && d <= today ? (rec ? Math.round(doneCount / items.length * 100) : 0) : null
    const sess = g.sessions[d]
    const sessionDone = !!sess && (sess.vol ?? 0) > 0
    const wd = isoWeekday(d)
    const mealsPct = sess?.food ? Math.round(Object.values(sess.food.meals).filter(Boolean).length / 6 * 100) : null
    const recVal = g.recovery[d] ? recScore(g.recovery[d]) : null
    days.push({
      date: d,
      weekday: WEEK_FA[wd],
      isGymDay: GYM_DAYS.includes(wd),
      plannerPct,
      doneCount,
      itemCount: items.length,
      sessionDone,
      sessionPlanned: GYM_DAYS.includes(wd),
      vol: sess?.vol ?? 0,
      mealsPct,
      rec: recVal
    })
  }

  const tracked = days.filter(d => d.plannerPct != null)
  const planner = {
    daysTracked: tracked.length,
    totalDone: days.reduce((s, d) => s + d.doneCount, 0),
    totalCount: tracked.reduce((s, d) => s + d.itemCount, 0),
    avgPct: tracked.length ? Math.round(tracked.reduce((s, d) => s + (d.plannerPct ?? 0), 0) / tracked.length) : null
  }

  const sessionCount = days.filter(d => d.sessionDone).length
  const vol = days.reduce((s, d) => s + d.vol, 0)
  const meals = days.map(d => d.mealsPct).filter((x): x is number => x != null)
  const recs = days.map(d => d.rec).filter((x): x is number => x != null)
  let best1rm = 0
  for (const d of Object.keys(g.sessions)) {
    if (d < week.startISO || d > week.endISO) continue
    for (const e of g.sessions[d].ex) for (const r of e.rows) best1rm = Math.max(best1rm, est1rm(r.w, r.r))
  }
  const meas = g.measurements.filter(m => m.date >= week.startISO && m.date <= week.endISO && m.wt != null)
  const weightDelta = meas.length >= 2
    ? Math.round(((meas[meas.length - 1].wt as number) - (meas[0].wt as number)) * 10) / 10
    : null
  const gym = {
    sessionCount,
    vol,
    mealsPct: meals.length ? Math.round(meals.reduce((a, b) => a + b, 0) / meals.length) : null,
    recAvg: recs.length ? Math.round(recs.reduce((a, b) => a + b, 0) / recs.length) : null,
    best1rm,
    weightDelta
  }

  const weekTxs = txs.filter(t => t.date >= week.startISO && t.date <= week.endISO)
  const income = weekTxs.filter(t => t.direction === 'in').reduce((s, t) => s + t.amount, 0)
  const expense = weekTxs.filter(t => t.direction === 'out').reduce((s, t) => s + t.amount, 0)
  const byCat: Record<string, number> = {}
  for (const t of weekTxs) if (t.direction === 'out') byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
  const categories = Object.entries(byCat)
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
  const finance = { income, expense, net: income - expense, count: weekTxs.length, categories }

  const goalSnaps: GoalSnap[] = goals.map(gl => {
    const p = goalProgress(gl, today)
    return { title: gl.title, pct: p.pct, state: p.state, saved: gl.savedSoFar, target: gl.targetAmount }
  })

  return { week, days, planner, gym, finance, goals: goalSnaps }
}

// ---------- print-ready HTML report (browser print -> Save as PDF) ----------
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const STATE_FA: Record<GoalState, string> = {
  done: 'رسیده ✓', ontrack: 'در مسیر', behind: 'عقب از برنامه', overdue: 'مهلت گذشته'
}
const STATE_PILL: Record<GoalState, string> = {
  done: 'ok', ontrack: 'ok', behind: 'warn', overdue: 'bad'
}

const PALETTE = ['#0d9488', '#f59e0b', '#6366f1', '#ec4899', '#84cc16', '#0ea5e9', '#94a3b8']
const GRAY = '#e2e8f0'

function compactMoney(r: number): string {
  const toman = Math.round(r / 10)
  if (toman >= 1e6) return toFaDigits((toman / 1e6).toFixed(1)) + ' م‌تومان'
  if (toman >= 1e3) return toFaDigits(Math.round(toman / 1e3)) + ' ه‌تومان'
  return toFaDigits(toman) + ' تومان'
}

function barChart(points: { label: string; value: number; unit?: string }[], color: string): string {
  const W = 340, H = 150, padX = 14, baseY = H - 24
  const n = Math.max(1, points.length)
  const slot = (W - padX * 2) / n
  const bw = Math.min(26, slot - 8)
  const mx = Math.max(1, ...points.map(p => p.value))
  const bars = points.map((p, i) => {
    const cx = padX + i * slot + slot / 2
    const x = cx - bw / 2
    const h = p.value > 0 ? Math.max(4, Math.round((p.value / mx) * (baseY - 18))) : 0
    const y = baseY - h
    const rect = p.value > 0
      ? `<rect x="${x.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${h}" rx="4" fill="${color}"></rect>`
      : `<rect x="${x.toFixed(1)}" y="${baseY - 3}" width="${bw.toFixed(1)}" height="3" rx="1.5" fill="${GRAY}"></rect>`
    const val = p.value > 0
      ? `<text x="${cx.toFixed(1)}" y="${y - 4}" text-anchor="middle" font-size="9" font-weight="600" fill="#334155">${toFaDigits(p.value)}${p.unit ?? ''}</text>`
      : ''
    const lab = `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#64748b">${p.label}</text>`
    return rect + val + lab
  }).join('')
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img">${bars}<line x1="${padX}" y1="${baseY}" x2="${W - padX}" y2="${baseY}" stroke="${GRAY}" stroke-width="1.5"></line></svg>`
}

function donut(segments: { value: number; color: string }[], centerTop: string, centerSub: string): string {
  const total = segments.reduce((a, b) => a + b.value, 0)
  const R = 40, C = 2 * Math.PI * R
  let off = 0
  const segs = total > 0
    ? segments.map(sg => {
        const dash = (sg.value / total) * C
        const el = `<circle cx="55" cy="55" r="${R}" fill="none" stroke="${sg.color}" stroke-width="13" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 55 55)"></circle>`
        off += dash
        return el
      }).join('')
    : `<circle cx="55" cy="55" r="${R}" fill="none" stroke="${GRAY}" stroke-width="13"></circle>`
  return `<svg viewBox="0 0 110 110" style="width:110px;height:110px">${segs}<text x="55" y="52" text-anchor="middle" font-size="14" font-weight="800" fill="#0f172a">${centerTop}</text><text x="55" y="68" text-anchor="middle" font-size="8.5" fill="#64748b">${centerSub}</text></svg>`
}

export function weeklyReportHTML(s: WeeklyStats, unit: 'toman' | 'rial', generatedLabel: string): string {
  const kpi = (icon: string, v: string, label: string, cls = '') =>
    `<div class="kpi"><span class="ico">${icon}</span><b class="${cls}">${v}</b><span class="lbl">${label}</span></div>`

  const shortDay = (weekday: string) => weekday.charAt(0)
  const plannerBars = barChart(s.days.map(d => ({ label: shortDay(d.weekday), value: d.plannerPct ?? 0, unit: '٪' })), '#0d9488')
  const volBars = barChart(s.days.map(d => ({ label: shortDay(d.weekday), value: d.vol })), '#6366f1')

  const mealsPct = s.gym.mealsPct
  const mealsDonut = mealsPct != null
    ? donut([{ value: mealsPct, color: '#0d9488' }, { value: Math.max(0, 100 - mealsPct), color: GRAY }], toFaDigits(mealsPct) + '٪', 'رعایت وعده‌ها')
    : donut([{ value: 1, color: GRAY }], '—', 'داده‌ای نیست')

  const planPct = s.planner.totalCount > 0 ? Math.min(100, Math.round(s.planner.totalDone / s.planner.totalCount * 100)) : 0
  const planDonut = s.planner.totalCount > 0
    ? donut([{ value: s.planner.totalDone, color: '#0ea5e9' }, { value: Math.max(0, s.planner.totalCount - s.planner.totalDone), color: GRAY }], toFaDigits(planPct) + '٪', 'آیتم‌های انجام‌شده')
    : donut([{ value: 1, color: GRAY }], '—', 'برنامه خالی است')

  const cats = s.finance.categories
  const totalExp = cats.reduce((a, b) => a + b.amount, 0)
  const expDonut = cats.length
    ? donut(cats.slice(0, 6).map((c, i) => ({ value: c.amount, color: PALETTE[i % PALETTE.length] })), compactMoney(totalExp), 'هزینهٔ هفته')
    : donut([{ value: 1, color: GRAY }], '—', 'هزینه‌ای ثبت نشده')
  const expLegend = cats.slice(0, 6).map((c, i) =>
    `<span class="lg"><i style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(c.name)}: ${compactMoney(c.amount)}</span>`).join('')

  const goalAvg = s.goals.length ? Math.round(s.goals.reduce((a, g) => a + g.pct, 0) / s.goals.length) : 0
  const goalDonut = s.goals.length
    ? donut([{ value: Math.max(goalAvg, 1), color: '#f59e0b' }, { value: Math.max(0, 100 - goalAvg), color: GRAY }], toFaDigits(goalAvg) + '٪', 'میانگین پیشرفت اهداف')
    : donut([{ value: 1, color: GRAY }], '—', 'هدفی ثبت نشده')

  const dayRows = s.days.map(d => `
    <tr>
      <td>${d.weekday}</td>
      <td>${toFaDigits(d.date.slice(8))}/${toFaDigits(d.date.slice(5, 7))}</td>
      <td>${d.plannerPct != null ? toFaDigits(d.plannerPct) + '٪' : '—'}</td>
      <td>${d.sessionDone ? '✅ انجام شد' : d.sessionPlanned ? '⛔ انجام نشد' : '🛌 استراحت'}</td>
      <td>${d.vol ? toFaDigits(d.vol) : '—'}</td>
      <td>${d.mealsPct != null ? toFaDigits(d.mealsPct) + '٪' : '—'}</td>
      <td>${d.rec != null ? toFaDigits(d.rec) + '٪' : '—'}</td>
    </tr>`).join('')

  const goalRows = s.goals.length ? s.goals.map(g => `
    <tr>
      <td>${esc(g.title)}</td>
      <td><div class="bar"><i style="width:${g.pct}%"></i></div>${toFaDigits(g.pct)}٪</td>
      <td>${fmtRial(g.saved, unit)}</td>
      <td>${fmtRial(g.target, unit)}</td>
      <td><span class="pill ${STATE_PILL[g.state]}">${STATE_FA[g.state]}</span></td>
    </tr>`).join('') : '<tr><td colspan="5">هدفی ثبت نشده</td></tr>'

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>گزارش هفتگی — ${esc(s.week.label)}</title>
<style>
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
  body { font-family: Vazirmatn, system-ui, Tahoma, sans-serif; background: #f6f8fa; color: #0f172a; margin: 0 auto; padding: 20px; max-width: 820px; line-height: 1.9; }
  .printbar { position: sticky; top: 0; z-index: 5; background: rgba(255,255,255,.93); backdrop-filter: blur(6px); padding: 10px 4px; border-bottom: 1px solid #e2e8f0; margin-bottom: 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  .printbar button { font: inherit; font-size: 14px; padding: 9px 22px; border-radius: 10px; border: none; background: #0d9488; color: #fff; cursor: pointer; box-shadow: 0 2px 10px rgba(13,148,136,.35); }
  .printbar .hint { font-size: 11.5px; color: #64748b; }
  .hero { background: linear-gradient(135deg, #0d9488, #134e4a); color: #fff; border-radius: 16px; padding: 22px 26px; box-shadow: 0 4px 16px rgba(13,148,136,.25); }
  .hero h1 { font-size: 21px; margin: 0 0 4px; }
  .hero p { margin: 0; color: rgba(255,255,255,.85); font-size: 12px; }
  .kpis { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0 4px; }
  .kpi { flex: 1 1 150px; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; box-shadow: 0 1px 3px rgba(15,23,42,.06); }
  .kpi .ico { font-size: 15px; }
  .kpi b { display: block; font-size: 16.5px; margin-top: 2px; }
  .kpi .lbl { font-size: 11px; color: #64748b; }
  h2 { font-size: 15px; margin: 26px 0 10px; padding-bottom: 5px; border-bottom: 2px solid #0d9488; }
  .charts, .donuts { display: flex; flex-wrap: wrap; gap: 12px; }
  .chart-card { flex: 1 1 300px; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px 14px; box-shadow: 0 1px 3px rgba(15,23,42,.05); }
  .chart-card h4 { font-size: 12.5px; color: #475569; margin: 0 0 8px; }
  .donut-card { flex: 1 1 170px; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px; text-align: center; box-shadow: 0 1px 3px rgba(15,23,42,.05); }
  .donut-card h4 { font-size: 12px; color: #475569; margin: 0 0 6px; }
  .lg { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: #475569; margin: 3px 6px 0 0; }
  .lg i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 6px; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(15,23,42,.05); }
  th, td { border-bottom: 1px solid #eef2f7; padding: 7px 10px; text-align: right; }
  th { background: #f1f5f9; color: #475569; font-size: 11.5px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .pos { color: #16a34a; } .neg { color: #dc2626; } .warn { color: #d97706; }
  .bar { display: inline-block; vertical-align: middle; width: 110px; height: 9px; border-radius: 9px; background: #e5e7eb; overflow: hidden; margin-inline-end: 8px; }
  .bar i { display: block; height: 100%; background: linear-gradient(90deg, #0d9488, #2dd4bf); }
  .pill { display: inline-block; font-size: 10.5px; padding: 1px 10px; border-radius: 99px; background: #f1f5f9; color: #475569; }
  .pill.ok { background: #dcfce7; color: #15803d; }
  .pill.warn { background: #fef3c7; color: #b45309; }
  .pill.bad { background: #fee2e2; color: #b91c1c; }
  .muted { color: #64748b; font-size: 11.5px; }
  footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e2e8f0; text-align: center; }
  @media print {
    .printbar { display: none; }
    body { margin: 0; padding: 0; background: #fff; max-width: none; }
    .hero { border-radius: 0; box-shadow: none; }
    .kpi, .chart-card, .donut-card, table { box-shadow: none; break-inside: avoid; }
  }
  @page { margin: 12mm; }
</style>
</head>
<body>
<div class="printbar">
  <button onclick="window.print()">🖨 چاپ / ذخیرهٔ PDF</button>
  <span class="hint">در پنجرهٔ چاپ، مقصد را «Save as PDF» بگذارید. روی آیفون: Share ← Print ← Save to Files.</span>
</div>

<header class="hero">
  <h1>📋 گزارش هفتگی — سیستم زندگی</h1>
  <p>بازه: ${esc(s.week.label)} &nbsp;·&nbsp; تولیدشده: ${esc(generatedLabel)} &nbsp;·&nbsp; داده‌ها محلی و خصوصی</p>
</header>

<div class="kpis">
  ${kpi('📅', s.planner.avgPct != null ? toFaDigits(s.planner.avgPct) + '٪' : '—', 'میانگین انجام برنامه')}
  ${kpi('✅', toFaDigits(s.planner.totalDone) + ' از ' + toFaDigits(s.planner.totalCount), 'آیتم انجام‌شده')}
  ${kpi('🏋️', toFaDigits(s.gym.sessionCount), 'جلسهٔ باشگاه')}
  ${kpi('🔥', toFaDigits(s.gym.vol), 'حجم تمرینی هفته')}
  ${kpi('🍽️', s.gym.mealsPct != null ? toFaDigits(s.gym.mealsPct) + '٪' : '—', 'رعایت وعده‌ها')}
  ${kpi('💚', s.gym.recAvg != null ? toFaDigits(s.gym.recAvg) + '٪' : '—', 'آمادگی تمرینی')}
  ${kpi('💰', fmtRial(s.finance.income, unit), 'ورودی مالی', 'pos')}
  ${kpi('🛒', fmtRial(s.finance.expense, unit), 'خروجی مالی', 'neg')}
  ${kpi('⚖️', fmtRial(s.finance.net, unit), 'تراز هفته', s.finance.net >= 0 ? 'pos' : 'neg')}
</div>

<h2>📊 نمودار روزهای هفته</h2>
<div class="charts">
  <div class="chart-card"><h4>💪 درصد انجام برنامه در هر روز</h4>${plannerBars}</div>
  <div class="chart-card"><h4>🏋️ حجم تمرینی در هر روز</h4>${volBars}</div>
</div>

<h2>🍩 نمای دایره‌ای هفته</h2>
<div class="donuts">
  <div class="donut-card"><h4>🍽️ رعایت وعده‌ها</h4>${mealsDonut}</div>
  <div class="donut-card"><h4>✅ پیشرفت برنامه</h4>${planDonut}</div>
  <div class="donut-card"><h4>💸 هزینه به تفکیک دسته</h4>${expDonut}<div>${expLegend}</div></div>
  <div class="donut-card"><h4>🎯 میانگین پیشرفت اهداف</h4>${goalDonut}</div>
</div>

<h2>📅 روز به هفته</h2>
<table>
  <tr><th>روز</th><th>تاریخ</th><th>برنامه</th><th>باشگاه</th><th>حجم</th><th>وعده‌ها</th><th>آمادگی</th></tr>
  ${dayRows}
</table>

<h2>🏋️ جزئیات باشگاه</h2>
<table>
  <tr><th>شاخص</th><th>مقدار</th></tr>
  <tr><td>جلسات انجام‌شده</td><td>${toFaDigits(s.gym.sessionCount)} از ${toFaDigits(s.days.filter(d => d.isGymDay).length)} روز باشگاه هفته</td></tr>
  <tr><td>حجم کل تمرینی</td><td>${toFaDigits(s.gym.vol)}</td></tr>
  <tr><td>بیشترین ۱RM تخمینی</td><td>${s.gym.best1rm > 0 ? toFaDigits(s.gym.best1rm) + ' kg' : '—'}</td></tr>
  <tr><td>تغییر وزن در هفته</td><td>${s.gym.weightDelta != null ? (s.gym.weightDelta >= 0 ? '+' : '') + toFaDigits(s.gym.weightDelta) + ' kg' : '—'}</td></tr>
</table>

<h2>💰 مالی هفته</h2>
<table>
  <tr><th>شاخص</th><th>مبلغ</th></tr>
  <tr><td>ورودی</td><td class="pos">${fmtRial(s.finance.income, unit)}</td></tr>
  <tr><td>خروجی</td><td class="neg">${fmtRial(s.finance.expense, unit)}</td></tr>
  <tr><td>تراز</td><td class="${s.finance.net >= 0 ? 'pos' : 'neg'}">${fmtRial(s.finance.net, unit)}</td></tr>
  <tr><td>تعداد تراکنش</td><td>${toFaDigits(s.finance.count)}</td></tr>
</table>

<h2>🎯 اهداف — درصد پیشرفت</h2>
<table>
  <tr><th>هدف</th><th>پیشرفت</th><th>پس‌انداز شده</th><th>هدف</th><th>وضعیت</th></tr>
  ${goalRows}
</table>

<footer><p class="muted">تولید شده توسط «سیستم زندگی» — همهٔ داده‌ها محلی و خصوصی هستند.</p></footer>
</body>
</html>`
}