import { describe, it, expect } from 'vitest'
import type { Transaction } from '../types'
import { monthFlows, dsr, savingsRate, emergencyFundMonths, inflationAdjusted, projectNetWorth } from './cashflowEngine'
import { tomanToRial } from './money'

const monthly = (id: string, title: string, amt: number, dir: 'in'|'out'): Transaction => ({
  id, title, amount: tomanToRial(amt), category: 'x', kind: 'cash',
  direction: dir, person: 'amir', recurrence: 'monthly', recurDay: 1,
  date: '2026-02-01', paid: true
})

describe('cashflowEngine', () => {
  it('monthFlows sums income and expense', () => {
    const txs = [monthly('i', 'درآمد', 50000000, 'in'), monthly('o', 'خرج', 20000000, 'out')]
    const f = monthFlows(txs, 4, 1) // Adar 1405 = index (1405-1400)*12+8 = 68
    expect(f[0].income).toBe(tomanToRial(50000000))
    expect(f[0].expense).toBe(tomanToRial(20000000))
    expect(f[0].net).toBe(tomanToRial(30000000))
  })

  it('quarterly tx only in correct months', () => {
    const tx: Transaction = { ...monthly('q', 'ترم', 15000000, 'out'), recurrence: 'quarterly' }
    const f = monthFlows([tx], 0, 4)
    expect(f[0].expense).toBeGreaterThan(0)
    expect(f[1].expense).toBe(0)
    expect(f[2].expense).toBe(0)
    expect(f[3].expense).toBeGreaterThan(0)
  })

  it('dsr computes ratio', () => {
    expect(dsr(3000000, 10000000)).toBe(30)
    expect(dsr(0, 10000000)).toBe(0)
    expect(dsr(100, 0)).toBe(0)
  })

  it('savingsRate', () => {
    expect(savingsRate(10000000, 6000000)).toBe(40)
  })

  it('emergencyFundMonths', () => {
    expect(emergencyFundMonths(30000000, 10000000)).toBe(3)
  })

  it('inflationAdjusted reduces old nominal', () => {
    const now = inflationAdjusted(10000000, 0, 0.8)
    const old = inflationAdjusted(10000000, 12, 0.8)
    expect(old).toBeLessThan(now)
  })

  it('projectNetWorth grows with positive net', () => {
    const p = projectNetWorth(100000000, 5000000, 12, 0)
    expect(p[p.length - 1]).toBeGreaterThan(p[0])
  })
})
