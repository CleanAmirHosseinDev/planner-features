import { describe, it, expect } from 'vitest'
import {
  gregorianToJalali, jalaliToGregorian, formatJalali, addDaysJalali,
  diffDays, jalaliMonthDays, jalaliIsLeap, toFaDigits, addMonthsJalali, addDaysISO
} from './jalali'

describe('jalali', () => {
  it('converts known Gregorian dates to Jalali', () => {
    // 2024-03-21 = 1393-01-01? Actually 2024-03-20 = 1392-12-31 / 1393-01-01 boundary
    // 2021-03-21 = 1400-01-01 (our anchor)
    expect(gregorianToJalali(2021, 3, 21)).toEqual({ year: 1400, month: 1, day: 1 })
  })

  it('round-trips Jalali -> Gregorian -> Jalali', () => {
    const j = { year: 1404, month: 6, day: 15 }
    const g = jalaliToGregorian(j.year, j.month, j.day)
    const back = gregorianToJalali(g.y, g.m, g.d)
    expect(back).toEqual(j)
  })

  it('converts Di/Bahman (Gregorian Jan/Feb) with the correct year', () => {
    // 1404-10-11 = 2026-01-01 و 1404-11-20 = 2026-02-09 — regressions for the
    // Hinnant year-correction bug (Jan/Feb dates used to come back one year early)
    expect(jalaliToGregorian(1404, 10, 11)).toEqual({ y: 2026, m: 1, d: 1 })
    expect(gregorianToJalali(2026, 1, 2)).toEqual({ year: 1404, month: 10, day: 12 })
    expect(jalaliToGregorian(1404, 11, 20)).toEqual({ y: 2026, m: 2, d: 9 })
    expect(addDaysISO('2026-01-01', 1)).toBe('2026-01-02')
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01')
  })

  it('computes month days correctly', () => {
    expect(jalaliMonthDays(1405, 1)).toBe(31)
    expect(jalaliMonthDays(1405, 7)).toBe(30)
    expect(jalaliMonthDays(1405, 12)).toBe(jalaliIsLeap(1405) ? 30 : 29)
  })

  it('adds days across month boundary', () => {
    const j = { year: 1405, month: 1, day: 30 }
    const nj = addDaysJalali(j, 2)
    expect(nj.month).toBe(2)
    expect(nj.day).toBe(1)
  })

  it('diffDays works', () => {
    const a = { year: 1405, month: 1, day: 1 }
    const b = { year: 1405, month: 2, day: 1 }
    expect(diffDays(a, b)).toBe(31)
  })

  it('formatJalali uses fa digits', () => {
    expect(formatJalali({ year: 1405, month: 3, day: 10 })).toContain('۱۰')
  })

  it('toFaDigits converts', () => {
    expect(toFaDigits(1405)).toBe('۱۴۰۵')
  })

  it('monthIndex and addMonths', () => {
    const j = { year: 1405, month: 11, day: 20 }
    const nj = addMonthsJalali(j, 3)
    expect(nj.year).toBe(1406)
    expect(nj.month).toBe(2)
  })
})
