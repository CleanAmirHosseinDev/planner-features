type Row = Record<string, unknown>
type XLSXMod = typeof import('xlsx')

async function getXLSX(): Promise<XLSXMod> {
  return import('xlsx')
}
async function sheetFrom(x: XLSXMod, rows: Row[], name: string) {
  const ws = x.utils.json_to_sheet(rows)
  const wb = x.utils.book_new()
  x.utils.book_append_sheet(wb, ws, name)
  return wb
}

// amounts in RIAL -> toman for readability
const tom = (r: number) => Math.round(r / 10)

export async function exportMonthlyReport(rows: Row[], monthLabel: string) {
  const XLSX = await getXLSX()
  const wb = await sheetFrom(XLSX, rows, 'گزارش')
  const info = await sheetFrom(XLSX, [{ عنوان: monthLabel, واحد: 'تومان', 'تولیدشده در': new Date().toISOString().slice(0, 10) }], 'Info')
  XLSX.utils.book_append_sheet(wb, info, 'Info')
  XLSX.writeFile(wb, `monthly-report-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

export async function exportRows(rows: Row[], name: string, filename: string) {
  const XLSX = await getXLSX()
  const wb = await sheetFrom(XLSX, rows, name)
  XLSX.writeFile(wb, filename)
}

/** خروجی اکسل چند شیتی */
export async function exportSheets(sheets: { name: string; rows: Row[] }[], filename: string) {
  const XLSX = await getXLSX()
  let wb: ReturnType<XLSXMod['utils']['book_new']> | null = null
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{ پیام: 'داده‌ای ثبت نشده' }])
    if (!wb) {
      wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
    } else {
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
    }
  }
  if (!wb) return
  XLSX.writeFile(wb, filename)
}

export function txRow(t: { date: string; title: string; category: string; direction: 'in' | 'out'; amount: number; person: string; recurrence?: string }): Row {
  return {
    date: t.date,
    title: t.title,
    category: t.category,
    type: t.direction === 'in' ? 'ورود' : 'خروج',
    amount_toman: tom(t.amount),
    person: t.person,
    recurrence: t.recurrence ?? ''
  }
}

export function loanRow(l: { name: string; bank: string; installment: number; dayOfMonth: number; total: number; paid: number; end?: string; person: string }): Row {
  return {
    name: l.name,
    bank: l.bank,
    installment_toman: tom(l.installment),
    day: l.dayOfMonth,
    total: l.total,
    paid: l.paid,
    remaining: Math.max(0, l.total - l.paid),
    end: l.end ?? '',
    person: l.person
  }
}
