import { describe, it, expect } from 'vitest'
import { weekInfo, buildWeeklyStats } from './weeklyReport'
import { EMPTY_DB } from '../ports/storage'
import type { DBShape } from '../ports/storage'
import type { SessionRecord, Transaction, Goal } from '../types'
import { tomanToRial } from './money'

function dbWith(patch: Partial<DBShape>): DBShape {
  return { ...EMPTY_DB, ...patch }
}

describe('weeklyReport', () => {
  it('weekInfo: offset 0 is the Saturday-start current week', () => {
    const w = weekInfo(0, '2026-12-07') // Monday
    expect(w.startISO).toBe('2026-12-05')
    expect(w.endISO).toBe('2026-12-11')
    const prev = weekInfo(-1, '2026-12-07')
    expect(prev.startISO).toBe('2026-11-28')
    expect(prev.endISO).toBe('2026-12-04')
  })

  it('buildWeeklyStats aggregates planner, gym, finance and goals', () => {
    const sess: SessionRecord = {
      day: '2026-12-06', ex: [], mini: [], vol: 1500,
      food: { meals: { 0: true, 1: true, 2: true, 3: false, 4: false, 5: false } }
    }
    const txs: Transaction[] = [
      { id: 't1', title: 'حقوق', amount: tomanToRial(50000000), category: 'حقوق', kind: 'cash', direction: 'in', person: 'amir', recurrence: 'monthly', recurDay: 1, date: '2026-12-06', paid: true },
      { id: 't2', title: 'خرید', amount: tomanToRial(2000000), category: 'خوراک', kind: 'cash', direction: 'out', person: 'amir', recurrence: 'none', recurDay: 0, date: '2026-12-07', paid: true },
      { id: 't3', title: 'بیرون', amount: tomanToRial(900000), category: 'خوراک', kind: 'cash', direction: 'out', person: 'amir', recurrence: 'none', recurDay: 0, date: '2026-12-01', paid: true }
    ]
    const goal: Goal = { id: 'g1', title: 'خودرو', targetAmount: tomanToRial(1000), createdAt: '2026-10-07', deadline: '2027-02-07', priority: 1, category: 'x', savedSoFar: tomanToRial(500) }
    const db = dbWith({
      planner: { records: { '2026-12-06': { done: { a: true, b: true } } } },
      dailyTemplate: [
        { id: 'a', title: 'x', category: 'work', recurring: false, date: '2026-12-06' },
        { id: 'b', title: 'y', category: 'gym', recurring: false, date: '2026-12-06' },
        { id: 'c', title: 'z', category: 'study', recurring: false, date: '2026-12-06' }
      ],
      gym: { ...EMPTY_DB.gym, sessions: { '2026-12-06': sess } },
      transactions: txs,
      goals: [goal]
    })
    const s = buildWeeklyStats(db, 0, '2026-12-07')
    expect(s.planner.totalDone).toBe(2)
    expect(s.planner.daysTracked).toBe(1) // فقط روزهایی که آیتمِ مخصوصِ خودشان دارند
    expect(s.planner.avgPct).toBe(67) // 2 از 3 آیتم در 12-06
    expect(s.days[0].plannerPct).toBeNull() // 12-05 آیتمی ندارد
    expect(s.days[2].plannerPct).toBeNull() // 12-07 آیتمِ خودش را ندارد
    expect(s.days[3].plannerPct).toBeNull() // روزهای آیندهٔ هفته شمرده نمی‌شوند
    expect(s.gym.sessionCount).toBe(1)
    expect(s.gym.vol).toBe(1500)
    expect(s.gym.mealsPct).toBe(50)
    expect(s.finance.income).toBe(tomanToRial(50000000))
    expect(s.finance.expense).toBe(tomanToRial(2000000))
    expect(s.finance.count).toBe(2) // t3 belongs to the previous week
    expect(s.finance.categories).toEqual([{ name: 'خوراک', amount: tomanToRial(2000000) }])
    expect(s.goals[0].pct).toBe(50)
  })

  it('per-day items count only on their own day; legacy dateless items count nowhere', () => {
    const db = dbWith({
      planner: { records: { '2026-12-06': { done: { a: true } }, '2026-12-07': { done: {} } } },
      dailyTemplate: [
        { id: 'a', title: 'x', category: 'work', recurring: false, date: '2026-12-06' },
        { id: 'b', title: 'y', category: 'gym', recurring: false, date: '2026-12-07' },
        { id: 'legacy', title: 'q', category: 'work', recurring: true } // قدیمی، بدونِ date
      ]
    })
    const s = buildWeeklyStats(db, 0, '2026-12-07')
    expect(s.days[0].plannerPct).toBeNull() // 12-05 آیتمی ندارد
    expect(s.days[1].plannerPct).toBe(100) // 12-06: یک آیتم، تیک‌خورده
    expect(s.days[2].plannerPct).toBe(0) // 12-07: آیتم دارد، تیک ندارد
    expect(s.planner.totalDone).toBe(1)
    expect(s.planner.totalCount).toBe(2) // آیتمِ بدونِ date هیچ‌جا شمرده نمی‌شود
  })
})