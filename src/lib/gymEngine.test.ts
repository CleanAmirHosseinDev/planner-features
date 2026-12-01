import { describe, it, expect } from 'vitest'
import { parseBloodTestText, analyzeItems, testSummary } from './gymEngine'

// A representative Iranian lab-report excerpt (same layout as the uploaded PDF).
// Kept inline so the test has no runtime file dependency.
const LAB = `Section Name Test Name Result Normal Range Unit Flag
Biochemistry FBS 95 70 - 115 mg/dl Biochemistry Urea 47* 19 - 44 mg/dl Biochemistry creatinine 1.0 0.6-1.4 mg/dl
Biochemistry TG 85 mg/dl Biochemistry Cholesterol 230* mg/dl Biochemistry HDL-c 49 >35 mg/dl Biochemistry LDL-c 160* mg/dl
Biochemistry SGOT 29 Up to 37 U/L Biochemistry SGPT 31 <41 U/L Hematology Hb 15.8 13.50 - 17.50 g/dL Hematology Hct 44.7 41 - 51 %
Hormone Analysis PSA 0.37 < 4.0 ng/mL Hormone Analysis TSH 1.6 0.4-4.5 mIU/L Hormone Analysis Vit D3 33 ng/mL`
function labText(): string { return LAB }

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
