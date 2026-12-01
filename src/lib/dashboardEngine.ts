import type { Transaction, Loan, Asset, Account } from '../types'
import { monthFlows } from './cashflowEngine'
import { buildSchedule } from './loanEngine'
import { gregorianToJalali, jalaliToGregorian } from './jalali'

// Jalali month index for a Gregorian ISO date
function miOf(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const j = gregorianToJalali(y, m, d)
  return (j.year - 1400) * 12 + (j.month - 1)
}
export function miToISO(mi: number): string {
  const j = { year: Math.floor(mi / 12) + 1400, month: (mi % 12) + 1, day: 1 }
  const g = jalaliToGregorian(j.year, j.month, j.day)
  return `${g.y}-${String(g.m).padStart(2, '0')}-${String(g.d).padStart(2, '0')}`
}
export function txsInMonth(txs: Transaction[], monthISO: string): Transaction[] {
  const mi = miOf(monthISO)
  return txs.filter(t => miOf(t.date) === mi)
}

// days between two ISO dates (Gregorian), positive if b is after a
function isoDiffDays(aISO: string, bISO: string): number {
  const [ay, am, ad] = aISO.split('-').map(Number)
  const [by, bm, bd] = bISO.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000)
}

// ============ burn rate: avg essential outflow over last 3 months ============
const ESSENTIAL = /^(مسکن|خوراک|رفت‌وآمد|قبض|آب|برق|گاز|اینترنت|بیمه|درمان|دارو|اجاره)/
export function burnRate(txs: Transaction[], mi: number): number {
  const flows = monthFlows(txs, mi - 2, 3)
  const perMonth = flows.map(f =>
    txsInMonth(txs, f.monthISO)
      .filter(t => t.direction === 'out' && ESSENTIAL.test(t.category))
      .reduce((s, t) => s + t.amount, 0)
  )
  return perMonth.length ? Math.round(perMonth.reduce((a, b) => a + b, 0) / perMonth.length) : 0
}

// ============ survival runway (months) ============
export function runway(liquid: number, essentialMonthly: number): number {
  if (essentialMonthly <= 0) return 0
  return Math.round(liquid / essentialMonthly * 10) / 10
}

// ============ upcoming bills (next N days) ============
export interface UpcomingBill { dateISO: string; title: string; amount: number; person: string; kind: 'loan' | 'recurring' }
export function upcomingBills(loans: Loan[], txs: Transaction[], fromISO: string, days = 30): UpcomingBill[] {
  const out: UpcomingBill[] = []
  for (const l of loans) {
    if (l.isGuarantee || l.paidInstallments >= l.totalInstallments) continue
    const sched = buildSchedule(l)
    for (const row of sched.rows.slice(l.paidInstallments)) {
      const dd = isoDiffDays(fromISO, row.dateISO)
      if (dd >= 0 && dd <= days) out.push({ dateISO: row.dateISO, title: l.name, amount: row.installment, person: l.person, kind: 'loan' })
    }
  }
  for (const t of txs) {
    if (t.direction !== 'out' || t.recurrence === 'none') continue
    const [y, m] = fromISO.split('-').map(Number)
    const day = Math.min(28, Math.max(1, t.recurDay || 1))
    const cand = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const dd = isoDiffDays(fromISO, cand)
    if (dd >= 0 && dd <= days) out.push({ dateISO: cand, title: t.title, amount: t.amount, person: t.person, kind: 'recurring' })
  }
  return out.sort((a, b) => a.dateISO.localeCompare(b.dateISO))
}

// ============ dashboard rollup ============
export interface DashboardData {
  income: number
  expense: number
  net: number
  savingsRate: number
  remainingCash: number
  netWorth: number
  liquid: number
  burn: number
  runway: number
  upcoming: UpcomingBill[]
}
export function dashboard(txs: Transaction[], loans: Loan[], assets: Asset[], accounts: Account[], mi: number): DashboardData {
  const flow = monthFlows(txs, mi, 1)[0]
  const income = flow?.income ?? 0
  const expense = flow?.expense ?? 0
  const liquidAccounts = accounts.reduce((s, a) => s + (a.balance || 0), 0)
  const assetVal = assets.reduce((s, a) => s + (a.valueAt || 0), 0)
  const liab = loans.filter(l => !l.isGuarantee).reduce((s, l) => s + (l.installment || 0) * Math.max(0, (l.totalInstallments || 0) - (l.paidInstallments || 0)), 0)
  const netWorth = assetVal + liquidAccounts - liab
  const liquid = assets.filter(a => a.liquid !== false).reduce((s, a) => s + (a.valueAt || 0), 0) + liquidAccounts
  const burn = burnRate(txs, mi)
  const fromISO = miToISO(mi)
  return {
    income,
    expense,
    net: income - expense,
    savingsRate: income > 0 ? Math.round((income - expense) / income * 100) : 0,
    remainingCash: liquid,
    netWorth,
    liquid,
    burn,
    runway: runway(liquid, burn),
    upcoming: upcomingBills(loans, txs, fromISO)
  }
}
