import { exportRows, exportSheets } from './excelExport'
import { todayISO } from './jalali'

type Row = Record<string, unknown>

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** خروجی CSV با BOM برای نمایش صحیح فارسی در اکسل */
export function downloadCSV(rows: Row[], filename: string) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const line = (r: Row) => headers.map(h => {
    const v = r[h]
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }).join(',')
  const csv = '\uFEFF' + [headers.join(','), ...rows.map(line)].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : filename + '.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export async function downloadExcel(rows: Row[], sheetName: string, filename: string) {
  await exportRows(rows, sheetName, filename.endsWith('.xlsx') ? filename : filename + '.xlsx')
}

export async function downloadWorkbook(sheets: { name: string; rows: Row[] }[], filename: string) {
  await exportSheets(sheets, filename.endsWith('.xlsx') ? filename : filename + '.xlsx')
}

export interface PdfSection {
  title?: string
  headers?: string[]
  rows: (string | number)[][]
  note?: string
}

/** خروجی PDF از طریق پنجرهٔ چاپ مرورگر (Save as PDF) — RTL و فارسی */
export function openPdfReport(opts: {
  title: string
  subtitle?: string
  kpis?: { label: string; value: string }[]
  sections: PdfSection[]
  footerNote?: string
}) {
  const w = window.open('', '_blank')
  if (!w) return false
  const kpiHtml = opts.kpis?.length
    ? `<div class="kpis">${opts.kpis.map(k => `<div class="kpi"><b>${esc(k.value)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>`
    : ''
  const secHtml = opts.sections.map(s => `
    ${s.title ? `<h2>${esc(s.title)}</h2>` : ''}
    ${s.headers ? `<table><thead><tr>${s.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${s.rows.map(r => `<tr>${r.map(c => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}
    </tbody></table>` : ''}
    ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
  `).join('')

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<style>
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
  body { font-family: Vazirmatn, system-ui, Tahoma, sans-serif; background: #f6f8fa; color: #0f172a; margin: 0 auto; padding: 20px; max-width: 860px; line-height: 1.9; }
  .printbar { position: sticky; top: 0; z-index: 5; background: rgba(255,255,255,.93); padding: 10px 4px; border-bottom: 1px solid #e2e8f0; margin-bottom: 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  .printbar button { font: inherit; font-size: 14px; padding: 9px 22px; border-radius: 10px; border: none; background: #0d9488; color: #fff; cursor: pointer; }
  .printbar .hint { font-size: 11.5px; color: #64748b; }
  .hero { background: linear-gradient(135deg, #0d9488, #134e4a); color: #fff; border-radius: 16px; padding: 20px 24px; }
  .hero h1 { font-size: 20px; margin: 0 0 4px; }
  .hero p { margin: 0; color: rgba(255,255,255,.85); font-size: 12px; }
  .kpis { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 4px; }
  .kpi { flex: 1 1 160px; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; }
  .kpi b { display: block; font-size: 15px; }
  .kpi span { font-size: 11px; color: #64748b; }
  h2 { font-size: 14.5px; margin: 22px 0 8px; padding-bottom: 5px; border-bottom: 2px solid #0d9488; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; background: #fff; border-radius: 10px; overflow: hidden; }
  th, td { border-bottom: 1px solid #eef2f7; padding: 6px 9px; text-align: right; }
  th { background: #f1f5f9; color: #475569; font-size: 11px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .note { color: #64748b; font-size: 11.5px; }
  footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #e2e8f0; text-align: center; }
  @media print {
    .printbar { display: none; }
    body { margin: 0; padding: 0; background: #fff; max-width: none; }
    .hero { border-radius: 0; }
    .kpi, table { break-inside: avoid; }
  }
  @page { margin: 12mm; }
</style>
</head>
<body>
<div class="printbar">
  <button onclick="window.print()">🖨 چاپ / ذخیرهٔ PDF</button>
  <span class="hint">در پنجرهٔ چاپ، مقصد را «Save as PDF» بگذارید.</span>
</div>
<header class="hero">
  <h1>${esc(opts.title)}</h1>
  <p>${esc(opts.subtitle ?? '')} &nbsp;·&nbsp; تاریخ تولید: ${esc(todayISO())} &nbsp;·&nbsp; سیستم زندگی</p>
</header>
${kpiHtml}
${secHtml}
<footer><p class="note">${esc(opts.footerNote ?? 'تولید شده توسط «سیستم زندگی» — داده‌ها محلی و خصوصی هستند.')}</p></footer>
</body>
</html>`
  w.document.open()
  w.document.write(html)
  w.document.close()
  return true
}
