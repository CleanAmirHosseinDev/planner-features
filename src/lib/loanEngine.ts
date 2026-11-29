import type { Loan } from '../types'
import { dateToJalali, jalaliToISO, addMonthsJalali, jalaliMonthDays } from './jalali'

export interface AmortRow {
  n: number // installment number
  dateISO: string
  installment: number // RIAL
  principal: number
  interest: number
  balance: number
}

export interface LoanSchedule {
  rows: AmortRow[]
  totalInterest: number
  totalPrincipal: number
  payoffDateISO: string
  monthly: number
  weekly: number
  yearly: number
  remaining: number
}

// Fixed-installment loan (no variable rate): amortization with implicit rate.
// Given installment, count, and principal (optional), derive monthly rate.
export function buildSchedule(loan: Loan): LoanSchedule {
  const n = loan.totalInstallments
  const pay = loan.installment
  const P = loan.principal ?? n * pay // if unknown, assume principal = n*pay (قرض‌الحسنه-like)
  // Solve r in: pay = P * r * (1+r)^n / ((1+r)^n - 1)
  const r = solveRate(P, pay, n)
  const rows: AmortRow[] = []
  let bal = P
  let totalInterest = 0
  const startJ = dateToJalali(loan.startDate)
  for (let k = 1; k <= n; k++) {
    const interest = Math.round(bal * r)
    const principal = Math.min(pay - interest, bal)
    bal -= principal
    totalInterest += interest
    const mj = addMonthsJalali(startJ, k)
    const d = Math.min(loan.dayOfMonth, jalaliMonthDays(mj.year, mj.month))
    rows.push({
      n: k,
      dateISO: jalaliToISO(mj.year, mj.month, d),
      installment: pay,
      principal,
      interest,
      balance: Math.max(bal, 0)
    })
  }
  if (bal > 0) {
    // round-off: adjust last row
    rows[rows.length - 1].principal += bal
    rows[rows.length - 1].installment += bal
    totalInterest -= bal
    rows[rows.length - 1].balance = 0
  }
  const monthly = pay
  const weekly = Math.round(pay * 12 / 52)
  const yearly = pay * 12
  const remaining = rows.slice(loan.paidInstallments).reduce((s, x) => s + x.installment, 0)
  return {
    rows,
    totalInterest,
    totalPrincipal: P,
    payoffDateISO: rows[rows.length - 1]?.dateISO ?? loan.startDate,
    monthly,
    weekly,
    yearly,
    remaining
  }
}

function solveRate(P: number, pay: number, n: number): number {
  if (n <= 0) return 0
  if (pay * n <= P) return 0 // no interest (or negative)
  // bisection on r in [0, 0.1]
  let lo = 0
  let hi = 0.1
  const f = (r: number) => (r === 0 ? pay * n - P : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) - pay)
  if (f(0) > 0) return 0 // pay >= P/n means positive rate
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (f(mid) > 0) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export interface PayoffPlan {
  strategy: 'avalanche' | 'snowball' | 'current'
  order: string[] // loan ids
  payoffDateISO: string
  totalInterest: number
  extraPerMonth: number
}

// Multi-loan payoff: allocate base installments + extra each month.
export function payoffPlan(loans: Loan[], strategy: 'avalanche' | 'snowball' | 'current', extraPerMonth = 0): PayoffPlan {
  const active = loans.filter(l => !l.isGuarantee && l.paidInstallments < l.totalInstallments)
  let order: string[]
  if (strategy === 'avalanche') {
    // highest implicit rate first
    const withRate = active.map(l => {
      const n = l.totalInstallments - l.paidInstallments
      const P = (l.principal ?? l.totalInstallments * l.installment) * (n / l.totalInstallments)
      return { id: l.id, r: solveRate(P, l.installment, n) }
    })
    withRate.sort((a, b) => b.r - a.r)
    order = withRate.map(x => x.id)
  } else if (strategy === 'snowball') {
    active.sort((a, b) => a.installment - b.installment)
    order = active.map(l => l.id)
  } else {
    order = active.map(l => l.id)
  }

  // Simulate month by month
  const idToLoan = new Map(active.map(l => [l.id, l]))
  const remaining = new Map<string, number>()
  const payOf = new Map<string, number>()
  active.forEach(l => {
    const sched = buildSchedule({ ...l, paidInstallments: 0 })
    const rem = sched.rows.slice(l.paidInstallments)
    remaining.set(l.id, rem.reduce((s, x) => s + x.installment, 0))
    payOf.set(l.id, l.installment)
  })

  const startJ = dateToJalali(new Date().toISOString().slice(0, 10))
  let months = 0
  let totalInterest = 0
  let lastDate = startJ
  while (months < 600) {
    months++
    let pool = extraPerMonth
    // pay base installments in order
    for (const id of order) {
      const rem = remaining.get(id) ?? 0
      const pay = payOf.get(id) ?? 0
      if (rem <= 0) continue
      const payThis = Math.min(pay, rem)
      remaining.set(id, rem - payThis)
      if (rem - payThis <= 0) pool += pay
    }
    // distribute pool to order
    for (const id of order) {
      const rem = remaining.get(id) ?? 0
      if (rem <= 0 || pool <= 0) continue
      const extra = Math.min(pool, rem)
      remaining.set(id, rem - extra)
      pool -= extra
    }
    const anyLeft = [...remaining.values()].some(v => v > 0)
    if (!anyLeft) break
    // interest accrual approx
    for (const [id, rem] of remaining) {
      if (rem <= 0) continue
      const l = idToLoan.get(id)
      if (!l) continue
      const n = l.totalInstallments - l.paidInstallments
      const P = (l.principal ?? l.totalInstallments * l.installment) * (n / l.totalInstallments)
      const r = solveRate(P, l.installment, Math.max(n, 1))
      totalInterest += Math.round(rem * r)
    }
    lastDate = addMonthsJalali(startJ, months)
  }
  return {
    strategy,
    order,
    payoffDateISO: jalaliToISO(lastDate.year, lastDate.month, lastDate.day),
    totalInterest,
    extraPerMonth
  }
}
