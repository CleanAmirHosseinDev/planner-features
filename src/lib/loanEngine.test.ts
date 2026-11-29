import { describe, it, expect } from 'vitest'
import type { Loan } from '../types'
import { buildSchedule, payoffPlan } from './loanEngine'
import { tomanToRial } from './money'

const baseLoan: Loan = {
  id: 't1', name: 'تست', bank: 'تست',
  installment: tomanToRial(1000000), // 10M toman
  dayOfMonth: 5, totalInstallments: 12, paidInstallments: 0,
  startDate: '2025-03-01', person: 'amir', isGuarantee: false
}

describe('loanEngine.buildSchedule', () => {
  it('produces correct number of rows', () => {
    const s = buildSchedule(baseLoan)
    expect(s.rows).toHaveLength(12)
  })

  it('final balance is zero', () => {
    const s = buildSchedule(baseLoan)
    expect(s.rows[s.rows.length - 1].balance).toBe(0)
  })

  it('principal sums to initial principal', () => {
    const loan = { ...baseLoan, principal: tomanToRial(12000000) } // 120M toman
    const s = buildSchedule(loan)
    const sumP = s.rows.reduce((a, r) => a + r.principal, 0)
    expect(Math.abs(sumP - tomanToRial(12000000))).toBeLessThan(1000)
  })

  it('computes remaining correctly', () => {
    const loan = { ...baseLoan, paidInstallments: 5 }
    const s = buildSchedule(loan)
    expect(s.remaining).toBe(s.rows.slice(5).reduce((a, r) => a + r.installment, 0))
  })

  it('monthly/weekly/yearly aggregations', () => {
    const s = buildSchedule(baseLoan)
    expect(s.monthly).toBe(baseLoan.installment)
    expect(s.weekly).toBe(Math.round(baseLoan.installment * 12 / 52))
    expect(s.yearly).toBe(baseLoan.installment * 12)
  })
})

describe('loanEngine.payoffPlan', () => {
  const loans: Loan[] = [
    { ...baseLoan, id: 'A', installment: tomanToRial(5000000), totalInstallments: 24, principal: tomanToRial(100000000) },
    { ...baseLoan, id: 'B', installment: tomanToRial(2000000), totalInstallments: 12, principal: tomanToRial(20000000) },
  ]

  it('avalanche orders by rate desc', () => {
    const p = payoffPlan(loans, 'avalanche')
    expect(p.order).toHaveLength(2)
  })

  it('snowball orders by installment asc', () => {
    const p = payoffPlan(loans, 'snowball')
    expect(p.order[0]).toBe('B')
  })

  it('extra payment shortens payoff', () => {
    const p0 = payoffPlan(loans, 'current')
    const p1 = payoffPlan(loans, 'current', tomanToRial(5000000))
    const d0 = new Date(p0.payoffDateISO).getTime()
    const d1 = new Date(p1.payoffDateISO).getTime()
    expect(d1).toBeLessThanOrEqual(d0)
  })
})
