import { describe, it, expect } from 'vitest'
import { parseCreditReport } from './creditReport'

describe('creditReport parser', () => {
  it('parses CSV with headers', () => {
    const csv = `بانک,عنوان,قسط,روز,تعداد,پرداخت,مانده,پایان
ملت,مرابحه,7136900,7,60,2,370000000,1410/05/07
سپه,وام ازدواج,3450000,28,120,12,400000000,`
    const r = parseCreditReport(csv, 'spouse')
    expect(r.loans.length + r.guaranties.length).toBeGreaterThanOrEqual(2)
  })

  it('parses JSON array', () => {
    const json = JSON.stringify([
      { bank: 'ملت', name: 'مرابحه', installment: 7136900, day: 7, total: 60, paid: 2, balance: 370000000 },
      { bank: 'سپه', name: 'ضمانت', installment: 1000000, day: 1, total: 12, paid: 0, balance: 12000000, isGuarantor: true }
    ])
    const r = parseCreditReport(json, 'amir')
    expect(r.loans).toHaveLength(1)
    expect(r.guaranties).toHaveLength(1)
  })

  it('detects guarantee keywords in text', () => {
    const text = `گزارش اعتباری
وام ملت مرابحه ۷٬۱۳۶٬۹۰۰ قسط روز ۷
ضمانت سپه ۱٬۰۰۰٬۰۰۰`
    const r = parseCreditReport(text, 'spouse')
    expect(r.guaranties.length + r.loans.length).toBeGreaterThanOrEqual(1)
  })

  it('handles fa digits', () => {
    const json = JSON.stringify([{ bank: 'ملت', name: 'وام', installment: '۷٬۱۳۶٬۹۰۰', day: '۷', total: '۶۰', balance: '۳۷۰٬۰۰۰٬۰۰۰' }])
    const r = parseCreditReport(json, 'amir')
    expect(r.loans).toHaveLength(1)
    expect(r.loans[0].installment).toBe(7136900)
  })

  it('warns when nothing found', () => {
    const r = parseCreditReport('متن بدون عدد', 'amir')
    expect(r.warnings.length).toBeGreaterThan(0)
  })
})
