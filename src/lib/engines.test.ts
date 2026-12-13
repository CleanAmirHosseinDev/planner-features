import { describe, it, expect } from 'vitest'
import { autoCategorize, ALL_CATEGORIES } from './categorizer'
import { planGoal, goalProgress } from './goalPlanner'
import { zeroBased, fiftyThirtyTwenty } from './budgetEngine'
import { arbitrage, compareCommodities } from './arbitrage'
import type { Goal } from '../types'
import { tomanToRial } from './money'

describe('categorizer', () => {
  it('categorizes loan titles', () => {
    expect(autoCategorize('قسط وام مسکن')).toBe('وام و قسط')
  })
  it('categorizes gym', () => {
    expect(autoCategorize('شهریه باشگاه')).toBe('باشگاه و سلامت')
  })
  it('categorizes university', () => {
    expect(autoCategorize('شهریه دانشگاه ترم')).toBe('دانشگاه')
  })
  it('falls back to سایر', () => {
    expect(autoCategorize('خرید غیرمرتبط')).toBe('خرید کالا')
  })
  it('all categories present', () => {
    expect(ALL_CATEGORIES.length).toBeGreaterThan(10)
  })
})

describe('goalPlanner', () => {
  it('computes required monthly', () => {
    const g: Goal = {
      id: 'g1', title: 'خودرو', targetAmount: tomanToRial(1000000000),
      createdAt: new Date().toISOString().slice(0,10),
      deadline: '2027-02-01', priority: 1, category: 'x', savedSoFar: 0
    }
    const p = planGoal(g, 0, 0)
    expect(p.requiredMonthly).toBeGreaterThan(0)
    expect(p.monthsLeft).toBeGreaterThan(0)
  })

  it('inflation raises target', () => {
    const g: Goal = {
      id: 'g2', title: 'x', targetAmount: tomanToRial(100000000),
      createdAt: '2025-01-01', // 13 months ago
      deadline: '2027-06-01', priority: 1, category: 'x', savedSoFar: 0
    }
    const pNoInf = planGoal(g, 0, 0)
    const pInf = planGoal(g, 0.8, 0)
    expect(pInf.targetInflationAdjusted).toBeGreaterThan(pNoInf.targetInflationAdjusted)
  })

  it('goalProgress: pct, time and state', () => {
    const base: Goal = {
      id: 'g3', title: 'x', targetAmount: tomanToRial(1000),
      createdAt: '2026-10-07', deadline: '2027-02-07', priority: 1, category: 'x', savedSoFar: 0
    }
    // 2 of 4 months elapsed, half saved -> on track
    const ok = goalProgress({ ...base, savedSoFar: tomanToRial(500) }, '2026-12-07')
    expect(ok.pct).toBe(50)
    expect(ok.timePct).toBe(50)
    expect(ok.state).toBe('ontrack')
    expect(ok.remaining).toBe(tomanToRial(500))
    // saved less than time share -> behind
    const behind = goalProgress({ ...base, savedSoFar: tomanToRial(100) }, '2026-12-07')
    expect(behind.state).toBe('behind')
    // fully saved -> done
    const done = goalProgress({ ...base, savedSoFar: tomanToRial(1200) }, '2026-12-07')
    expect(done.state).toBe('done')
    expect(done.pct).toBe(100)
    // past deadline without reaching target -> overdue
    const over = goalProgress({ ...base, deadline: '2026-06-01', savedSoFar: 0 }, '2026-12-07')
    expect(over.state).toBe('overdue')
  })
})

describe('budgetEngine', () => {
  it('zero-based flags unallocated', () => {
    const r = zeroBased(100000000, [{ category: 'a', allocated: 50000000, actual: 40000000 }])
    expect(r.unallocated).toBe(50000000)
  })
  it('zero-based detects deviation', () => {
    const r = zeroBased(100000000, [{ category: 'a', allocated: 40000000, actual: 60000000 }])
    expect(r.deviations).toHaveLength(1)
    expect(r.deviations[0].over).toBe(20000000)
  })
  it('50-30-20 splits income', () => {
    const r = fiftyThirtyTwenty(100000000, 45000000, 28000000, 20000000)
    expect(r.lines).toHaveLength(3)
    expect(r.lines[0].allocated).toBe(50000000)
    expect(r.lines[1].allocated).toBe(30000000)
  })
})

describe('arbitrage', () => {
  it('computes gain if bought commodity', () => {
    const r = arbitrage({
      purchasedItem: 'یخچال',
      purchaseDateISO: '2025-09-01',
      purchasePriceToman: 149000000,
      commodity: { symbol: 'gold24', name: 'طلای ۲۴', unit: 'g' },
      commodityPriceAtPurchaseToman: 2000000,
      commodityPriceNowToman: 4000000
    })
    // 149M / 2M = 74.5g gold, now 74.5 * 4M = 298M
    expect(r.commodityValueNow).toBeCloseTo(tomanToRial(298000000), -3)
    expect(r.gainPct).toBe(100)
    expect(r.winner).toBe('طلای ۲۴')
  })

  it('compares multiple commodities', () => {
    const c = compareCommodities(
      100000000,
      { gold24: 2000000, usd: 100000 },
      { gold24: 4000000, usd: 110000 }
    )
    const gold = c.find(x => x.symbol === 'gold24')!
    const usd = c.find(x => x.symbol === 'usd')!
    expect(gold.gainPct).toBe(100)
    expect(usd.gainPct).toBe(10)
  })
})
