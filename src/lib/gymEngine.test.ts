import { describe, it, expect } from 'vitest'
import { parseBloodTestText, analyzeItems, testSummary, weekStartISO, gymAgg, aggSummary, GYM_DAYS, SESSIONS, MINI, buildSession, GYM_PROGRAMS, SUPERSET_SESSIONS, PPL_SESSIONS, getProgram, DEFAULT_PROGRAM_ID } from './gymEngine'
import type { GymData, SessionRecord } from '../types'
import { EMPTY_GYM } from '../ports/storage'

function sess(day: string, vol: number, mealsTrue: number | null): SessionRecord {
  const meals: Record<number, boolean> = {}
  if (mealsTrue != null) for (let i = 0; i < 6; i++) meals[i] = i < mealsTrue
  return { day, ex: [], mini: [], vol, food: mealsTrue == null ? undefined : { meals } }
}
function gymWith(sessions: SessionRecord[], recovery: Record<string, { sleep?: number; energy?: number }> = {}): GymData {
  return {
    ...EMPTY_GYM,
    sessions: Object.fromEntries(sessions.map(s => [s.day, s])),
    recovery
  }
}

// A representative Iranian lab-report excerpt (same layout as the uploaded PDF).
// Kept inline so the test has no runtime file dependency.
const LAB = `Section Name Test Name Result Normal Range Unit Flag
Biochemistry FBS 95 70 - 115 mg/dl Biochemistry Urea 47* 19 - 44 mg/dl Biochemistry creatinine 1.0 0.6-1.4 mg/dl
Biochemistry TG 85 mg/dl Biochemistry Cholesterol 230* mg/dl Biochemistry HDL-c 49 >35 mg/dl Biochemistry LDL-c 160* mg/dl
Biochemistry SGOT 29 Up to 37 U/L Biochemistry SGPT 31 <41 U/L Hematology Hb 15.8 13.50 - 17.50 g/dL Hematology Hct 44.7 41 - 51 %
Hormone Analysis PSA 0.37 < 4.0 ng/mL Hormone Analysis TSH 1.6 0.4-4.5 mIU/L Hormone Analysis Vit D3 33 ng/mL`
function labText(): string { return LAB }

describe('gymEngine weekly split (new 4-day program)', () => {
  it('gym days are Sat/Sun/Tue/Wed with templates, rest days have none', () => {
    expect(GYM_DAYS).toEqual([6, 0, 2, 3])
    for (const wd of GYM_DAYS) expect(SESSIONS[wd]).toBeDefined()
    expect(SESSIONS[1]).toBeUndefined() // دوشنبه استراحت
    expect(SESSIONS[4]).toBeUndefined() // پنجشنبه استراحت
    expect(SESSIONS[5]).toBeUndefined() // جمعه استراحت
  })

  it('every template exercise carries the full program info verbatim-style fields', () => {
    for (const wd of GYM_DAYS) {
      const t = SESSIONS[wd]
      expect(t.focus.length).toBeGreaterThan(20)
      expect(t.parts.length).toBeGreaterThan(5)
      expect(t.name.length).toBeGreaterThan(3)
      for (const e of t.ex) {
        expect(e.desc.length).toBeGreaterThan(20)
        expect(e.target.length).toBeGreaterThan(3)
        expect(e.alt.length).toBeGreaterThan(3)
        expect(['main', 'aesthetics']).toContain(e.section)
        expect(e.sets).toBeGreaterThan(0)
        expect(e.range[1]).toBeGreaterThanOrEqual(e.range[0])
        expect(e.en.length).toBeGreaterThan(2)
        expect(e.typeText.length).toBeGreaterThan(2)
        expect(e.restText).toMatch(/ثانیه/)
        expect(e.restSec).toBeGreaterThan(0)
      }
    }
  })

  it('exercise counts match the program: Upper A 10, Lower A 8, Upper B 11, Lower B 9', () => {
    expect(SESSIONS[6].ex).toHaveLength(10)
    expect(SESSIONS[0].ex).toHaveLength(8)
    expect(SESSIONS[2].ex).toHaveLength(11)
    expect(SESSIONS[3].ex).toHaveLength(9)
  })

  it('every MINI item has a description', () => {
    expect(MINI.length).toBeGreaterThan(8)
    for (const m of MINI) expect(m.desc.length).toBeGreaterThan(5)
  })

  it('buildSession: gym day gets the template, rest day gets an empty skeleton', () => {
    const gymDay = buildSession('2026-12-05', 6) // شنبه
    expect(gymDay.ex.length).toBeGreaterThan(5)
    expect(gymDay.dur).toBeGreaterThan(0)
    // استراحت و برچسب نوع، عیناً از خود برنامه می‌آید
    expect(gymDay.ex[0].rest).toBe(SESSIONS[6].ex[0].restSec)
    expect(gymDay.ex[0].restText).toBe(SESSIONS[6].ex[0].restText)
    expect(gymDay.ex[0].typeText).toBe(SESSIONS[6].ex[0].typeText)
    const restDay = buildSession('2026-12-07', 1) // دوشنبه
    expect(restDay.ex).toHaveLength(0)
    expect(restDay.vol).toBe(0)
  })
})

describe('gymEngine aggregation', () => {
  it('weekStartISO returns the Saturday-start week', () => {
    expect(weekStartISO('2026-12-07')).toBe('2026-12-05') // Monday -> Saturday
    expect(weekStartISO('2026-12-05')).toBe('2026-12-05') // Saturday itself
    expect(weekStartISO('2026-12-11')).toBe('2026-12-05') // Friday
  })

  it('daily agg counts sessions, volume, meals and recovery per day', () => {
    const g = gymWith(
      [sess('2026-12-05', 1000, 3), sess('2026-12-06', 2000, 6), sess('2026-12-07', 0, 2)],
      { '2026-12-06': { sleep: 8, energy: 7 } }
    )
    const pts = gymAgg(g, 'daily', 3, '2026-12-07')
    expect(pts).toHaveLength(3)
    expect(pts[0].key).toBe('2026-12-05')
    expect(pts[0].sessions).toBe(1)
    expect(pts[0].vol).toBe(1000)
    expect(pts[0].mealsPct).toBe(50)
    expect(pts[1].mealsPct).toBe(100)
    expect(pts[1].rec).toBe(64) // 50 + (8-7)*6 + (7-5)*4
    expect(pts[2].sessions).toBe(0) // vol=0 excluded
    expect(pts[2].vol).toBe(0)
    expect(pts[2].mealsPct).toBeNull()
  })

  it('weekly agg sums a Saturday-start week and averages meals', () => {
    const g = gymWith([sess('2026-12-06', 500, 3), sess('2026-12-08', 700, 6)])
    const pts = gymAgg(g, 'weekly', 2, '2026-12-07')
    expect(pts).toHaveLength(2)
    const cur = pts[1]
    expect(cur.key).toBe('2026-12-05')
    expect(cur.from).toBe('2026-12-05')
    expect(cur.to).toBe('2026-12-11')
    expect(cur.sessions).toBe(2)
    expect(cur.vol).toBe(1200)
    expect(cur.mealsPct).toBe(75)
    expect(pts[0].sessions).toBe(0)
  })

  it('monthly agg groups by Jalali month', () => {
    const g = gymWith([sess('2026-12-01', 300, 4), sess('2026-11-15', 900, 6)])
    const pts = gymAgg(g, 'monthly', 2, '2026-12-07') // Azar 16, 1405 -> [Aban, Azar]
    expect(pts).toHaveLength(2)
    const aban = pts[0]
    expect(aban.key).toBe('2026-10-23') // Aban 1405 starts on this day
    expect(aban.sessions).toBe(1)
    expect(aban.vol).toBe(900)
    const azar = pts[1]
    expect(azar.key).toBe('2026-11-22') // Azar 1405 starts on this day
    expect(azar.sessions).toBe(1)
    expect(azar.vol).toBe(300)
  })

  it('aggSummary totals over points', () => {
    const g = gymWith([sess('2026-12-05', 1000, 3), sess('2026-12-06', 2000, 6)])
    const s = aggSummary(gymAgg(g, 'daily', 3, '2026-12-07'))
    expect(s.sessions).toBe(2)
    expect(s.vol).toBe(3000)
    expect(s.mealsPct).toBe(75)
    expect(s.rec).toBeNull()
  })
})

describe('gymEngine programs (multi-program system)', () => {
  it('registers three programs and defaults to the superset program', () => {
    expect(GYM_PROGRAMS.map(p => p.id)).toEqual(['superset', 'classic', 'ppl'])
    expect(DEFAULT_PROGRAM_ID).toBe('superset')
    expect(getProgram()).toBe(getProgram('superset'))
    expect(getProgram('unknown-id').id).toBe(DEFAULT_PROGRAM_ID)
    expect(getProgram('classic').id).toBe('classic')
    expect(getProgram('ppl').id).toBe('ppl')
  })

  it('every program runs on the four gym days with valid templates', () => {
    for (const p of GYM_PROGRAMS) {
      expect(p.days).toEqual(GYM_DAYS)
      expect(Object.keys(p.sessions)).toHaveLength(4)
      for (const wd of p.days) {
        const t = p.sessions[wd]
        expect(t).toBeDefined()
        expect(t.ex.length).toBeGreaterThan(4)
        expect(t.focus.length).toBeGreaterThan(20)
        for (const e of t.ex) {
          expect(e.desc.length).toBeGreaterThan(20)
          expect(e.target.length).toBeGreaterThan(3)
          expect(e.alt.length).toBeGreaterThan(3)
          expect(e.en.length).toBeGreaterThan(2)
          expect(e.typeText.length).toBeGreaterThan(2)
          expect(e.restText).toMatch(/ثانیه/)
          expect(e.restSec).toBeGreaterThan(0)
          expect(e.sets).toBeGreaterThan(0)
          expect(e.range[1]).toBeGreaterThanOrEqual(e.range[0])
        }
      }
    }
  })

  it('superset program covers every muscle group across the week', () => {
    const muscles = new Set<string>()
    for (const t of Object.values(SUPERSET_SESSIONS)) for (const e of t.ex) muscles.add(e.muscle)
    for (const m of ['chest', 'lats', 'shoulders', 'rear', 'arms', 'traps', 'quads', 'hamstrings', 'legs', 'glutes', 'calves', 'abs', 'lowerback', 'forearms', 'neck', 'tibialis', 'inner']) {
      expect(muscles.has(m), 'missing muscle: ' + m).toBe(true)
    }
  })

  it('superset groups are well-formed: each group has 2 (superset) or 3 (triset) exercises', () => {
    for (const t of Object.values(SUPERSET_SESSIONS)) {
      const groups = new Map<string, number>()
      for (const e of t.ex) if (e.group) groups.set(e.group, (groups.get(e.group) ?? 0) + 1)
      expect(groups.size).toBeGreaterThan(0)
      for (const [name, n] of groups) {
        expect([2, 3], `${t.name} / ${name}`).toContain(n)
      }
    }
    // تریپ‌ست سرشانه در روز شنبه باید سه‌عضو داشته باشد
    const triset = SUPERSET_SESSIONS[6].ex.filter(e => e.group === 'تریپ‌ست D')
    expect(triset).toHaveLength(3)
  })

  it('PPL program splits Push/Pull/Legs/Upper across the four days', () => {
    expect(PPL_SESSIONS[6].name).toContain('Push')
    expect(PPL_SESSIONS[0].name).toContain('Pull')
    expect(PPL_SESSIONS[2].name).toContain('Legs')
    expect(PPL_SESSIONS[3].name).toContain('Upper')
  })

  it('buildSession uses the given program sessions and copies the superset group', () => {
    const s = buildSession('2026-12-05', 6, SUPERSET_SESSIONS)
    expect(s.ex[0].name).toBe(SUPERSET_SESSIONS[6].ex[0].name)
    expect(s.ex[0].group).toBe(SUPERSET_SESSIONS[6].ex[0].group)
    expect(s.ex.length).toBe(SUPERSET_SESSIONS[6].ex.length)
    const c = buildSession('2026-12-05', 6) // پیش‌فرض: برنامهٔ کلاسیک
    expect(c.ex[0].name).toBe(SESSIONS[6].ex[0].name)
  })
})

describe('gymEngine blood-test parsing', () => {
  it('extracts values from the real lab report', () => {
    const t = labText()
    expect(t.length).toBeGreaterThan(200)
    const items = parseBloodTestText(t)
    expect(items.length).toBeGreaterThan(10)
    const get = (n: string) => items.find(i => i.name.toUpperCase() === n.toUpperCase())
    expect(get('SGOT')?.value).toBe(29)
    expect(get('SGPT')?.value).toBe(31)
    expect(get('Cholesterol')?.value).toBe(230)
    expect(get('LDL')?.value).toBe(160)
    expect(get('HDL')?.value).toBe(49)
    expect(get('TG')?.value).toBe(85)
    expect(get('Hct')?.value).toBe(44.7)
    expect(get('Hb')?.value).toBe(15.8)
    expect(get('PSA')?.value).toBe(0.37)
    expect(get('TSH')?.value).toBe(1.6)
    expect(get('FBS')?.value).toBe(95)
    expect(get('Creatinine')?.value).toBe(1)
  })

  it('flags out-of-range values and produces a summary', () => {
    const t = labText()
    const flags = analyzeItems(parseBloodTestText(t))
    expect(flags.length).toBeGreaterThan(10)
    const chol = flags.find(f => f.name === 'Cholesterol')
    expect(chol?.status).toBe('crit-high') // 230 > 200, critical
    const ldl = flags.find(f => f.name === 'LDL')
    expect(ldl?.status).toBe('crit-high') // 160 > 130, critical
    const sum = testSummary(flags)
    expect(sum.length).toBeGreaterThan(1)
    expect(sum.some(s => s.includes('کلسترول'))).toBe(true)
  })
})
