import type { Transaction } from '../types'
import { dateToJalali, monthIndex, addMonthsJalali, jalaliMonthDays, jalaliToISO } from './jalali'

export interface MonthFlow {
  monthISO: string
  income: number
  expense: number
  net: number
}

// Expand recurring transactions into a specific month (monthIndex of Jalali month)
export function txInMonth(tx: Transaction, mi: number): boolean {
  const j = dateToJalali(tx.date)
  const tj = monthIndex(j)
  switch (tx.recurrence) {
    case 'none':
      return tj === mi
    case 'daily':
      return true
    case 'weekly':
      return true // approx: occurs ~4x/month
    case 'monthly':
      return true
    case 'bimonthly':
      return mi % 2 === 0
    case 'quarterly':
      return mi % 3 === 0
    case 'semiannual':
      return mi % 6 === 0
    case 'annual':
      return j.month === mi % 12 + 1 && Math.floor(mi / 12) >= Math.floor(tj / 12)
    default:
      return tj === mi
  }
}

export function txAmountInMonth(tx: Transaction, mi: number): number {
  if (!txInMonth(tx, mi)) return 0
  if (tx.recurrence === 'daily') return tx.amount * 30
  if (tx.recurrence === 'weekly') return tx.amount * 4
  return tx.amount
}

export function monthFlows(txs: Transaction[], startMI: number, months: number): MonthFlow[] {
  const out: MonthFlow[] = []
  for (let k = 0; k < months; k++) {
    const mi = startMI + k
    let inc = 0
    let exp = 0
    for (const tx of txs) {
      const amt = txAmountInMonth(tx, mi)
      if (tx.direction === 'in') inc += amt
      else exp += amt
    }
    const j = jalaliMonthOfIndex(mi)
    out.push({ monthISO: jalaliToISO(j.year, j.month, 1), income: inc, expense: exp, net: inc - exp })
  }
  return out
}

function jalaliMonthOfIndex(mi: number) {
  return { year: Math.floor(mi / 12) + 1400, month: (mi % 12) + 1 }
}

export interface BalanceSheet {
  assets: number
  liabilities: number
  netWorth: number
}

export function balanceSheet(assets: number, _txs: Transaction[], loanLiabilities: number): BalanceSheet {
  return { assets, liabilities: loanLiabilities, netWorth: assets - loanLiabilities }
}

export function dsr(monthlyDebt: number, monthlyIncome: number): number {
  if (monthlyIncome <= 0) return 0
  return Math.round((monthlyDebt / monthlyIncome) * 100)
}

export function savingsRate(income: number, expense: number): number {
  if (income <= 0) return 0
  return Math.round(((income - expense) / income) * 100)
}

export function emergencyFundMonths(cash: number, monthlyExpense: number): number {
  if (monthlyExpense <= 0) return 0
  return Math.round((cash / monthlyExpense) * 10) / 10
}

// Project net worth: start + monthly net, apply inflation to nominal
export function projectNetWorth(start: number, monthlyNet: number, months: number, inflationYearly: number): number[] {
  const out: number[] = []
  let nw = start
  const mInf = Math.pow(1 + inflationYearly, 1 / 12) - 1
  for (let k = 0; k < months; k++) {
    out.push(Math.round(nw))
    nw = nw * (1 + mInf) + monthlyNet
  }
  return out
}

export function inflationAdjusted(nominal: number, monthsAgo: number, inflationYearly: number): number {
  const mInf = Math.pow(1 + inflationYearly, 1 / 12) - 1
  return Math.round(nominal / Math.pow(1 + mInf, monthsAgo))
}

export { addMonthsJalali, jalaliMonthDays }
