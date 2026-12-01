import type { CreditLoan, CreditReport } from '../ports/storage'

// Parses Iranian bank credit reports in multiple formats:
//  - plain text (copy-paste from PDF viewer)
//  - CSV
//  - JSON
// Detects loans and guaranties. Numbers can be in fa/ar digits or with separators.

function normDigits(s: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹'
  const ar = '٠١٢٣٤٥٦٧٨٩'
  return s
    .split('')
    .map(c => {
      const fi = fa.indexOf(c)
      if (fi >= 0) return String(fi)
      const ai = ar.indexOf(c)
      if (ai >= 0) return String(ai)
      return c
    })
    .join('')
}

function parseNum(s: string): number {
  const clean = normDigits(s).replace(/[^\d.]/g, '')
  const n = parseFloat(clean)
  return isFinite(n) ? n : 0
}

const BANK_NAMES = /(ملت|پاسارگاد|سپه|صادرات|دنا|تجارت|ایران‌زمین|مسکن|شهر|گردشگری|ملی|اقتصاد نوین|پارسیان|کارآفرین|رفاه|خاورمیانه|سامان|بهبهان|کوثر|انصار|بازرسان|پایتخت|رسالت|ناسا|صنعت و معدن|کشاورزی|قرض‌الحسنه|باسلامه|معیشتی|مهرگان|همدان|گسترش|اقتصاد|توسعه|عمران)/

const GUARANTEE_KW = /ضمانت|ضامن|گواهی|گزارش امانت|سفته|حواله|چک برگشتی|چک|سفته برگشتی/
const LOAN_KW = /وام|قرض|مرابحه|قرض‌الحسنه|قرض الحسنه|اقساط|تسهیلات|اعتبار|مانده|بدهی|اصل|سود/

export interface ParseResult {
  loans: CreditLoan[]
  guaranties: CreditLoan[]
  warnings: string[]
}

export function parseCreditReport(text: string, _person: 'amir' | 'spouse'): ParseResult {
  const warnings: string[] = []
  const loans: CreditLoan[] = []
  const guaranties: CreditLoan[] = []

  // Try JSON first
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const j = JSON.parse(trimmed)
      const arr = Array.isArray(j) ? j : (j.loans ?? j.data ?? j)
      if (Array.isArray(arr)) {
        for (const row of arr) {
          const l = fromJSONRow(row)
          if (l) {
            if (l.isGuarantor) guaranties.push(l)
            else loans.push(l)
          }
        }
        return { loans, guaranties, warnings }
      }
    } catch { /* fall through */ }
  }

  // Try CSV
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (lines.length >= 2 && lines[0].split(/[,;\t]/).length >= 3) {
    const header = lines[0].split(/[,;\t]/).map(h => h.trim())
    const idx = {
      bank: header.findIndex(h => /بانک|bank/i.test(h)),
      name: header.findIndex(h => /نام|عنوان|title|name|شرح/i.test(h)),
      inst: header.findIndex(h => /قسط|installment|ماهانه/i.test(h)),
      day: header.findIndex(h => /روز|day/i.test(h)),
      total: header.findIndex(h => /تعداد|کل|total|اقساط کل/i.test(h)),
      paid: header.findIndex(h => /پرداخت|paid/i.test(h)),
      bal: header.findIndex(h => /مانده|balance|باقی/i.test(h)),
      end: header.findIndex(h => /پایان|end|تسویه/i.test(h)),
    }
    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(/[,;\t]/).map(c => c.trim())
      const l: CreditLoan = {
        bank: idx.bank >= 0 ? cells[idx.bank] ?? '' : '',
        name: idx.name >= 0 ? cells[idx.name] ?? '' : cells[0] ?? '',
        installment: idx.inst >= 0 ? parseNum(cells[idx.inst] ?? '') : 0,
        dayOfMonth: idx.day >= 0 ? parseNum(cells[idx.day] ?? '') : 0,
        totalInstallments: idx.total >= 0 ? parseNum(cells[idx.total] ?? '') : 0,
        paidInstallments: idx.paid >= 0 ? parseNum(cells[idx.paid] ?? '') : 0,
        balance: idx.bal >= 0 ? parseNum(cells[idx.bal] ?? '') : 0,
        endEstimated: idx.end >= 0 ? cells[idx.end] : undefined,
        isGuarantor: GUARANTEE_KW.test(cells.join(' ')),
      }
      if (l.installment > 0 || l.balance > 0) {
        if (l.isGuarantor) guaranties.push(l)
        else loans.push(l)
      }
    }
    if (loans.length + guaranties.length > 0) return { loans, guaranties, warnings }
  }

  // Plain text: line-based extraction
  const numericLines = lines.filter(l => /\d{3,}/.test(normDigits(l)))
  for (const line of numericLines) {
    const isGuar = GUARANTEE_KW.test(line)
    const isLoan = LOAN_KW.test(line) || /بانک/.test(line)
    if (!isLoan && !isGuar) continue
    const l = fromTextLine(line)
    if (l && (l.installment > 0 || l.balance > 0 || l.totalInstallments > 0)) {
      l.isGuarantor = isGuar
      if (isGuar) guaranties.push(l)
      else loans.push(l)
    }
  }

  if (loans.length + guaranties.length === 0) {
    warnings.push('هیچ قسط یا مانده‌ای تشخیص داده نشد. فرمت را بررسی کنید یا مبالغ را دستی وارد کنید.')
  }
  return { loans, guaranties, warnings }
}

function fromJSONRow(row: Record<string, unknown>): CreditLoan | null {
  const g = (k: string) => row[k]
  const bank = String(g('bank') ?? g('بانک') ?? '')
  const name = String(g('name') ?? g('title') ?? g('عنوان') ?? g('نام') ?? '')
  const num = (k1: string, k2?: string) => parseNum(String(g(k1) ?? g(k2 ?? '') ?? ''))
  const inst = num('installment', 'قسط')
  const day = num('day', 'روز')
  const total = num('totalInstallments', 'تعداد')
  const paid = num('paidInstallments', 'پرداخت')
  const bal = num('balance', 'مانده')
  const end = g('end') ?? g('پایان')
  const isGuar = Boolean(g('isGuarantor') ?? /ضامن|ضمانت/.test(name + bank))
  if (!name && !bank && inst === 0 && bal === 0) return null
  return {
    bank, name: name || bank, installment: inst, dayOfMonth: day,
    totalInstallments: total, paidInstallments: paid, balance: bal,
    endEstimated: end ? String(end) : undefined, isGuarantor: isGuar
  }
}

function fromTextLine(line: string): CreditLoan | null {
  const norm = normDigits(line)
  // find bank name
  const bankMatch = line.match(BANK_NAMES)
  const bank = bankMatch ? bankMatch[0] : ''
  // find numbers in order
  const nums: number[] = []
  const re = /(\d{1,3}(?:[٬,\s]\d{3})*(?:\.\d+)?|\d+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(norm)) !== null) {
    const n = parseFloat(m[1].replace(/[٬,\s]/g, ''))
    if (isFinite(n) && n > 0) nums.push(n)
  }
  if (nums.length < 2) return null
  // Heuristic: largest is balance or installment; look for day (1-31), total (<=360)
  const day = nums.find(n => n >= 1 && n <= 31 && Math.floor(n) === n) ?? 0
  const total = nums.find(n => n > 31 && n <= 360 && Math.floor(n) === n) ?? 0
  const big = Math.max(...nums)
  const inst = nums.find(n => n > 100000 && n <= big) ?? big
  const bal = big
  return {
    bank, name: bank || 'وام ناشناس', installment: Math.round(inst),
    dayOfMonth: day ? Math.round(day) : 0, totalInstallments: total ? Math.round(total) : 0,
    paidInstallments: 0, balance: Math.round(bal), isGuarantor: false
  }
}

// Read an .xlsx/.xls/.csv file in the browser and return its first sheet as TSV
// (so the existing CSV branch of parseCreditReport can consume it).
export async function parseExcel(file: File): Promise<string> {
  const mod = await import('xlsx')
  const XLSX = (mod as { default?: typeof import('xlsx') }).default ?? (mod as typeof import('xlsx'))
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const first = wb.SheetNames[0]
  if (!first) return ''
  const ws = wb.Sheets[first]
  return XLSX.utils.sheet_to_csv(ws)
}

export function buildCreditReport(
  text: string, person: 'amir' | 'spouse', source: string, fileName?: string
): CreditReport {
  const { loans, guaranties } = parseCreditReport(text, person)
  return {
    person,
    source,
    parsedAt: new Date().toISOString().slice(0, 10),
    loans,
    guaranties,
    raw: text,
    fileName
  }
}

export function toLoansFromCredit(r: CreditReport): import('../types').Loan[] {
  const all = [...r.loans, ...r.guaranties]
  return all.map((l, i) => ({
    id: `credit-${r.person}-${r.parsedAt}-${i}`,
    name: l.name || l.bank,
    bank: l.bank,
    installment: l.installment * 10, // toman -> rial (if parsed as toman)
    dayOfMonth: l.dayOfMonth || 1,
    totalInstallments: l.totalInstallments || 1,
    paidInstallments: l.paidInstallments || 0,
    startDate: r.parsedAt,
    endEstimated: l.endEstimated,
    isGuarantee: l.isGuarantor,
    person: r.person
  }))
}
