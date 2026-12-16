import { describe, expect, it } from 'vitest'
import { dayUsefulness, categoryRhythm, projectCategory, gymProjection, categoryEffort, effortLevel, gapAdvice } from './usefulnessEngine'
import { EMPTY_GYM } from '../ports/storage'
import type { DailyItem } from '../ports/storage'
import type { GymData, GymSettings, SessionRecord } from '../types'

const item = (id: string, category: string, date: string): DailyItem => ({
  id, title: id, category, recurring: false, date
})

describe('dayUsefulness', () => {
  it('scores a day with weighted categories', () => {
    const items = [
      item('a', 'work', '2026-12-14'),
      item('b', 'work', '2026-12-14'),
      item('c', 'gym', '2026-12-14'),
      item('d', 'rest', '2026-12-14')
    ]
    const u = dayUsefulness(items, { a: true, c: true })
    expect(u.totalCount).toBe(4)
    expect(u.doneCount).toBe(2)
    expect(u.score).toBe(54)
    expect(u.byCat).toHaveLength(3)
    const work = u.byCat.find(c => c.id === 'work')
    expect(work?.total).toBe(2)
    expect(work?.done).toBe(1)
    expect(work?.pct).toBe(50)
  })

  it('returns null score when the day has no items', () => {
    const u = dayUsefulness([], {})
    expect(u.score).toBeNull()
    expect(u.byCat).toHaveLength(0)
  })
})

describe('categoryRhythm + projectCategory', () => {
  const today = '2026-12-14'

  it('computes rhythm, trend and months-to-goal for a rising category', () => {
    const items = [item('w1', 'work', today), item('w2', 'work', '2026-11-24')]
    const records = { [today]: { done: { w1: true } } }
    const r = categoryRhythm(items, records, 'work', today)
    expect(r.pct).toBe(50)
    expect(r.recentPct).toBe(100)
    expect(r.prevPct).toBe(0)
    expect(r.trendPerMonth).toBe(200)
    const p = projectCategory(r)
    expect(p.in1Month).toBe(100)
    expect(p.in3Months).toBe(100)
    expect(p.monthsToGoal).toBe(1)
  })

  it('reports no goal date for a flat category', () => {
    const items = [item('x', 'study', today), item('y', 'study', today)]
    const records = { [today]: { done: { x: true } } }
    const r = categoryRhythm(items, records, 'study', today)
    expect(r.pct).toBe(50)
    expect(r.trendPerMonth).toBe(0)
    const p = projectCategory(r)
    expect(p.monthsToGoal).toBeNull()
    expect(p.in1Month).toBe(50)
    expect(p.note).toContain('ثابت')
  })

  it('returns null rhythm when the category has no items in the window', () => {
    const r = categoryRhythm([item('z', 'family', '2026-01-01')], {}, 'family', today)
    expect(r.pct).toBeNull()
    const p = projectCategory(r)
    expect(p.rhythm).toBeNull()
    expect(p.monthsToGoal).toBeNull()
  })
})

describe('gymProjection', () => {
  const today = '2026-12-14'

  const mkSession = (day: string): SessionRecord => ({
    day, ex: [], mini: [], vol: 10000, dur: 60,
    food: { meals: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true } }
  })

  it('projects weight gain from consistency, nutrition and recovery', () => {
    const days = [0, -3, -6, -9, -12, -15, -18, -21]
    const sessions: Record<string, SessionRecord> = {}
    for (const d of days) {
      const iso = new Date(Date.parse(today) + d * 86400000).toISOString().slice(0, 10)
      sessions[iso] = mkSession(iso)
    }
    const gym: GymData = {
      ...EMPTY_GYM,
      base: { ...EMPTY_GYM.base, exp: 'intermediate', wt: 70 },
      sessions,
      recovery: { [today]: { sleep: 9, energy: 10, fatigue: 1, sore: 1, stress: 1, motiv: 10 } },
      measurements: [
        { date: '2026-10-16', wt: 70 },
        { date: today, wt: 70.5 }
      ]
    }
    const settings: GymSettings = { startDate: '2026-10-16', targetWeight: 75 }
    const p = gymProjection(gym, settings, today)
    expect(p.actualPerWeek).toBe(2)
    expect(p.consistency).toBe(0.5)
    expect(p.nutritionFactor).toBe(1)
    expect(p.recoveryFactor).toBe(1)
    expect(p.baseRateKgMonth).toBe(0.2)
    expect(p.monthlyGainKg).toBe(0.1)
    expect(p.currentWeight).toBe(70.5)
    expect(p.startWeight).toBe(70)
    expect(p.monthsTracked).toBe(1.9)
    expect(p.expectedGainSoFar).toBe(0.2)
    expect(p.actualGainSoFar).toBe(0.5)
    expect(p.weightIn1Month).toBe(70.6)
    expect(p.weightIn3Months).toBe(70.8)
    expect(p.weightIn6Months).toBe(71.1)
    expect(p.weeksToTarget).toBe(195)
    expect(p.avgWeeklyVolumeKg).toBe(20000)
    expect(p.monthlyVolumeKg).toBe(86600)
  })

  it('falls back to default factors when there is no data', () => {
    const p = gymProjection({ ...EMPTY_GYM }, {}, today)
    expect(p.actualPerWeek).toBeNull()
    expect(p.consistency).toBeNull()
    expect(p.monthlyGainKg).toBeNull()
    expect(p.nutritionFactor).toBe(0.85)
    expect(p.recoveryFactor).toBe(0.9)
    expect(p.weeksToTarget).toBeNull()
    expect(p.notes.join(' ')).toContain('سشن')
  })
})

describe('categoryEffort', () => {
  const today = '2026-12-14'

  it('scores effort from completion, consistency and recency', () => {
    const items = [
      item('s1', 'study', '2026-12-14'),
      item('s2', 'study', '2026-12-14'),
      item('s3', 'study', '2026-12-13'),
      item('s4', 'study', '2026-12-07'),
      item('s5', 'study', '2026-11-20')
    ]
    const records = {
      '2026-12-14': { done: { s1: true } },
      '2026-12-13': { done: { s3: true } },
      '2026-11-20': { done: { s5: true } }
    }
    const e = categoryEffort(items, records, 'study', today)
    expect(e.total).toBe(5)
    expect(e.done).toBe(3)
    expect(e.completionPct).toBe(60)
    expect(e.trackedDays).toBe(4)
    expect(e.activeDays).toBe(3)
    expect(e.consistencyPct).toBe(75)
    expect(e.recentTotal).toBe(3)
    expect(e.recentDone).toBe(2)
    expect(e.recentPct).toBe(67)
    expect(e.effort).toBe(66)
    expect(e.missed).toHaveLength(2)
    expect(e.missed[0].id).toBe('s2')
    expect(e.missed[1].id).toBe('s4')
    expect(e.missedPerWeek).toBe(0.5)
  })

  it('renormalizes weights when there is no recent data', () => {
    const items = [item('o1', 'family', '2026-11-20'), item('o2', 'family', '2026-11-20')]
    const records = { '2026-11-20': { done: { o1: true } } }
    const e = categoryEffort(items, records, 'family', today)
    expect(e.recentPct).toBeNull()
    expect(e.completionPct).toBe(50)
    expect(e.consistencyPct).toBe(100)
    expect(e.effort).toBe(69)
  })

  it('returns null effort when the category has no items', () => {
    const e = categoryEffort([item('q', 'uni', '2026-01-01')], {}, 'work', today)
    expect(e.effort).toBeNull()
    expect(e.missed).toHaveLength(0)
  })
})

describe('effortLevel + gapAdvice', () => {
  it('maps effort scores to levels', () => {
    expect(effortLevel(90)).toBe('سخت‌کوش')
    expect(effortLevel(75)).toBe('خوب')
    expect(effortLevel(55)).toBe('متوسط')
    expect(effortLevel(35)).toBe('کم')
    expect(effortLevel(10)).toBe('خیلی کم')
  })

  it('advice mentions missed work and the goal gap', () => {
    const today = '2026-12-14'
    const items = [item('s1', 'study', today), item('s2', 'study', today)]
    const records = { [today]: { done: { s1: true } } }
    const e = categoryEffort(items, records, 'study', today)
    const p = projectCategory(categoryRhythm(items, records, 'study', today))
    const advice = gapAdvice(e, p)
    expect(advice.join(' ')).toContain('انجام‌نشده')
    expect(advice.join(' ')).toContain('ثابت')
  })

  it('advice for a category without data', () => {
    const e = categoryEffort([], {}, 'rest', '2026-12-14')
    const p = projectCategory(categoryRhythm([], {}, 'rest', '2026-12-14'))
    expect(gapAdvice(e, p)[0]).toContain('ثبت نشده')
  })
})