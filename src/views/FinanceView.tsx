import { useState, useRef } from 'react'
import type { DBShape, CreditReport, CreditLoan } from '../ports/storage'
import type { Loan, Transaction } from '../types'
import { fmtRial, fmtMillion, tomanToRial } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits } from '../lib/jalali'
import { buildSchedule, payoffPlan, type PayoffPlan } from '../lib/loanEngine'
import { monthFlows, dsr, savingsRate } from '../lib/cashflowEngine'
import { zeroBased } from '../lib/budgetEngine'
import { parseCreditReport, buildCreditReport, toLoansFromCredit, parseExcel } from '../lib/creditReport'
import { extractPdfText } from '../lib/gymEngine'
import { updateDB, addCreditReport } from '../store'
import { useFilter, type Col } from '../components/useFilter'
import { Field } from '../components/Field'

type Sub = 'dash' | 'loans' | 'cashflow' | 'budget' | 'tx' | 'credit'
type Person = 'all' | 'amir' | 'spouse' | 'shared'

export default function FinanceView({ db }: { db: DBShape }) {
  const [sub, setSub] = useState<Sub>('dash')
  const [person, setPerson] = useState<Person>('all')
  const loans = (db.loans as Loan[]) ?? []
  const txs = (db.transactions as Transaction[]) ?? []
  const [plan, setPlan] = useState<PayoffPlan | null>(null)
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const inf = (db.settings.inflation as number) ?? 0.8

  const filteredLoans = person === 'all' ? loans : loans.filter(l => l.person === person)
  const filteredTxs = person === 'all' ? txs : txs.filter(t => t.person === person)

  const nav = (
    <div className="nav">
      {([['dash','خلاصه'],['loans','وام‌ها'],['cashflow','جریان نقدی'],['budget','بودجه'],['tx','تراکنش‌ها'],['credit','گزارش اعتباری']] as [Sub,string][]).map(([s,n]) => (
        <button key={s} className={sub===s?'on':''} onClick={()=>setSub(s)}>{n}</button>
      ))}
    </div>
  )

  const personBar = (
    <div className="filterbar" style={{ margin: '0 14px 10px' }}>
      <select value={person} onChange={e => setPerson(e.target.value as Person)}>
        <option value="all">همه</option>
        <option value="amir">امیر</option>
        <option value="spouse">همسر</option>
        <option value="shared">مشترک</option>
      </select>
      <span className="note">تفکیک مالی بر اساس فرد</span>
    </div>
  )

  if (sub === 'dash') return (<>{nav}{personBar}<Dash loans={filteredLoans} txs={filteredTxs} unit={unit} inf={inf} person={person} /></>)
  if (sub === 'loans') return (<>{nav}{personBar}<Loans loans={filteredLoans} unit={unit} plan={plan} setPlan={setPlan} /></>)
  if (sub === 'cashflow') return (<>{nav}{personBar}<Cashflow txs={filteredTxs} unit={unit} /></>)
  if (sub === 'budget') return (<>{nav}{personBar}<Budget txs={filteredTxs} unit={unit} /></>)
  if (sub === 'credit') return (<>{nav}<CreditReports db={db} /></>)
  return (<>{nav}{personBar}<TxList txs={filteredTxs} unit={unit} /></>)
}

function Dash({ loans, txs, unit, inf, person }: { loans: Loan[]; txs: Transaction[]; unit: 'toman'|'rial'; inf: number; person: Person }) {
  const active = loans.filter(l => !l.isGuarantee && l.paidInstallments < l.totalInstallments)
  const monthlyDebt = active.reduce((s, l) => s + l.installment, 0)
  const remaining = active.reduce((s, l) => {
    const sch = buildSchedule(l)
    return s + sch.rows.slice(l.paidInstallments).reduce((a, r) => a + r.installment, 0)
  }, 0)
  const mi = (() => { const j = dateToJalali(todayISO()); return (j.year - 1400) * 12 + (j.month - 1) })()
  const flows = monthFlows(txs, mi, 3)
  const inc = flows[0]?.income ?? 0
  const exp = flows[0]?.expense ?? 0
  const d = dsr(monthlyDebt, inc)
  const sr = savingsRate(inc, exp)
  const dsrTarget = 36
  return (
    <>
      <div className="k">
        <div><b>{fmtMillion(remaining, unit)}</b><span>ماندهٔ بدهی ({toFaDigits(active.length)} وام فعال)</span></div>
        <div><b>{fmtRial(monthlyDebt, unit)}</b><span>اقساط ماهانه</span></div>
        <div><b className={d > dsrTarget ? 'neg' : d > 28 ? 'warn' : 'pos'}>{toFaDigits(d)}٪</b><span>DSR — بدهی/درآمد (مرجع {toFaDigits(dsrTarget)}٪)</span></div>
        <div><b className={sr >= 0 ? 'pos' : 'neg'}>{toFaDigits(sr)}٪</b><span>نرخ پس‌انداز ماه جاری</span></div>
      </div>
      <div className="card">
        <h3>ارزش واقعی بدهی (تورم {toFaDigits(Math.round(inf*100))}٪)</h3>
        <p className="note">
          ارزش امروزیِ کل مانده با تنزیل تورم: <b style={{ color: 'var(--tx)' }}>{fmtMillion(realValue(remaining, 0, inf), unit)}</b>
          در برابر {fmtMillion(remaining, unit)} اسمی. اقساط ثابت هر سال از نظر ارزش واقعی سبک‌تر می‌شوند؛ اما مشکل اصلی نقدینگی ماهانه است.
        </p>
      </div>
      <div className="card">
        <h3>جریان نقدی ۳ ماه پیش‌رو ({person === 'all' ? 'همه' : person})</h3>
        <table>
          <tr><th>ماه</th><th>درآمد</th><th>خروجی</th><th>تراز</th></tr>
          {flows.map((f, i) => {
            const j = dateToJalali(f.monthISO)
            return <tr key={i}><td>{formatJalali(j)}</td><td className="pos">{fmtRial(f.income, unit)}</td><td className="neg">{fmtRial(f.expense, unit)}</td><td className={f.net >= 0 ? 'pos' : 'neg'}>{fmtRial(f.net, unit)}</td></tr>
          })}
        </table>
      </div>
      <div className="card">
        <h3>هشدارها</h3>
        {d > dsrTarget && <div className="row"><span className="sev-critical">●</span><span>DSR بالای {toFaDigits(dsrTarget)}٪ — ریسک بالای بدهی</span></div>}
        {sr < 0 && <div className="row"><span className="sev-warning">●</span><span>خروجی ماه جاری بیش از درآمد — کسری</span></div>}
        {d <= dsrTarget && sr >= 0 && <div className="row"><span className="sev-info">●</span><span>وضعیت نرمال</span></div>}
      </div>
    </>
  )
}

function realValue(nominal: number, monthsAgo: number, inf: number): number {
  const mInf = Math.pow(1 + inf, 1 / 12) - 1
  return Math.round(nominal / Math.pow(1 + mInf, monthsAgo))
}

function Loans({ loans, unit, plan, setPlan }: { loans: Loan[]; unit: 'toman'|'rial'; plan: PayoffPlan|null; setPlan: (p: PayoffPlan|null)=>void }) {
  const [extra, setExtra] = useState(0)
  const [strat, setStrat] = useState<'avalanche'|'snowball'|'current'>('avalanche')
  const cols: Col<Loan>[] = [
    { key: 'name', label: 'نام', value: l => l.name, sortable: true },
    { key: 'bank', label: 'بانک', value: l => l.bank, sortable: true },
    { key: 'installment', label: 'قسط', value: l => l.installment, sortable: true, numeric: true },
    { key: 'day', label: 'روز', value: l => l.dayOfMonth, sortable: true, numeric: true },
    { key: 'remaining', label: 'مانده', value: l => l.installment * (l.totalInstallments - l.paidInstallments), sortable: true, numeric: true },
    { key: 'progress', label: 'پیشرفت', value: l => `${l.paidInstallments}/${l.totalInstallments}`, sortable: true },
    { key: 'end', label: 'تسویه', value: l => l.endEstimated ?? '؟', sortable: true },
  ]
  const { q, setQ, sortKey, sortDir, toggleSort, filtered } = useFilter(loans, cols)
  return (
    <>
      <div className="card">
        <h3>وام‌ها</h3>
        <div className="filterbar">
          <input type="search" placeholder="جستجو در وام‌ها…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <table>
          <tr>
            {cols.map(c => (
              <th key={c.key} onClick={() => c.sortable && toggleSort(c.key)}>
                {c.label}{sortKey === c.key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
              </th>
            ))}
          </tr>
          {filtered.map(l => {
            const rem = l.totalInstallments - l.paidInstallments
            const bal = l.installment * rem
            return (
              <tr key={l.id}>
                <td>{l.name}{l.isGuarantee ? ' (ضمانت)' : ''}</td>
                <td>{l.bank}</td>
                <td>{fmtRial(l.installment, unit)}</td>
                <td>{toFaDigits(l.dayOfMonth)}ام</td>
                <td>{fmtRial(bal, unit)}</td>
                <td>{toFaDigits(l.paidInstallments)}/{toFaDigits(l.totalInstallments)}</td>
                <td>{l.endEstimated ? formatJalali(dateToJalali(l.endEstimated)) : '؟'}</td>
              </tr>
            )
          })}
          {filtered.length === 0 && <tr><td colSpan={7} className="n">موردی یافت نشد</td></tr>}
        </table>
      </div>
      <div className="card">
        <h3>بهینه‌ساز پرداخت (بهمن/گلوله‌برفی)</h3>
        <p className="help">بهمن = نرخ بهرهٔ بالا اول (کمترین سود کل) · گلوله‌برفی = قسط کم اول (انگیزهٔ روانی)</p>
        <Field label="استراتژی" help="بهمن برای کمترین سود، گلوله‌برفی برای تسویهٔ سریع‌ترین وام">
          <select value={strat} onChange={e => setStrat(e.target.value as typeof strat)}>
            <option value="avalanche">بهمن (Avalanche)</option>
            <option value="snowball">گلوله‌برفی (Snowball)</option>
            <option value="current">جاری (بدون تغییر)</option>
          </select>
        </Field>
        <Field label="پرداخت اضافه ماهانه (تومان)" help="مبلغی که روی اقساط عادی اضافه می‌دهی برای تسویهٔ زودتر">
          <input type="number" value={extra} onChange={e => setExtra(+e.target.value || 0)} placeholder="مثلا 5000000" />
        </Field>
        <button className="btn ac" style={{ marginTop: 8 }} onClick={() => {
          const p = payoffPlan(loans.filter(l => !l.isGuarantee), strat, tomanToRial(extra))
          setPlan(p)
        }}>محاسبه</button>
        {plan && (
          <div style={{ marginTop: 10 }}>
            <div className="k" style={{ margin: '8px 0' }}>
              <div><b>{formatJalali(dateToJalali(plan.payoffDateISO))}</b><span>تسویهٔ کامل</span></div>
              <div><b>{fmtMillion(plan.totalInterest, unit)}</b><span>سود کل (تخمینی)</span></div>
            </div>
            <p className="note">ترتیب پرداخت: {plan.order.map(id => loans.find(l => l.id === id)?.name).filter(Boolean).join(' ← ')}</p>
          </div>
        )}
      </div>
    </>
  )
}

function Cashflow({ txs, unit }: { txs: Transaction[]; unit: 'toman'|'rial' }) {
  const mi = (() => { const j = dateToJalali(todayISO()); return (j.year - 1400) * 12 + (j.month - 1) })()
  const flows = monthFlows(txs, mi, 12)
  let cum = 0
  return (
    <div className="card">
      <h3>جریان نقدی ۱۲ ماه</h3>
      <table>
        <tr><th>ماه</th><th>درآمد</th><th>خروجی</th><th>تراز</th><th>تجمعی</th></tr>
        {flows.map((f, i) => {
          cum += f.net
          const j = dateToJalali(f.monthISO)
          return <tr key={i}><td>{formatJalali(j)}</td><td className="pos">{fmtRial(f.income, unit)}</td><td className="neg">{fmtRial(f.expense, unit)}</td><td className={f.net>=0?'pos':'neg'}>{fmtRial(f.net, unit)}</td><td className={cum>=0?'pos':'neg'}>{fmtRial(cum, unit)}</td></tr>
        })}
      </table>
      <p className="note" style={{ marginTop: 8 }}>این جدول تراکنش‌های تعریف‌شده را نشان می‌دهد. اقساط وام‌ها جداگانه در بخش وام‌ها محاسبه می‌شوند.</p>
    </div>
  )
}

function Budget({ txs, unit }: { txs: Transaction[]; unit: 'toman'|'rial' }) {
  const mi = (() => { const j = dateToJalali(todayISO()); return (j.year - 1400) * 12 + (j.month - 1) })()
  const flows = monthFlows(txs, mi, 1)
  const income = flows[0]?.income ?? 0
  const byCat: Record<string, number> = {}
  for (const t of txs) {
    if (t.direction === 'out') byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
  }
  const lines = Object.entries(byCat).map(([c, a]) => ({ category: c, allocated: 0, actual: Math.round(a) }))
  const res = zeroBased(income, lines)
  return (
    <div className="card">
      <h3>بودجهٔ صفرمبنا (YNAB)</h3>
      <p className="help">اصل: هر ریال باید نقش داشته باشد. درآمد − مجموع تخصیص = ۰. انحراف = خرج بیش از تخصیص.</p>
      <table style={{ marginTop: 8 }}>
        <tr><th>دسته</th><th>تخصیص</th><th>واقعی</th><th>انحراف</th></tr>
        {res.lines.map((l, i) => (
          <tr key={i}><td>{l.category}</td><td>{l.allocated ? fmtRial(l.allocated, unit) : <span className="warn">نیاز به ورودی</span>}</td><td>{fmtRial(l.actual, unit)}</td><td className={l.actual > l.allocated ? 'neg' : ''}>{l.actual > l.allocated ? '+' + fmtRial(l.actual - l.allocated, unit) : '—'}</td></tr>
        ))}
      </table>
      <p className="note" style={{ marginTop: 8 }}>مجموع تخصیص: {fmtRial(res.totalAllocated, unit)} · درآمد: {fmtRial(income, unit)} · باقی‌مانده: <b className={res.unallocated < 0 ? 'neg' : 'pos'}>{fmtRial(res.unallocated, unit)}</b></p>
    </div>
  )
}

function TxList({ txs, unit }: { txs: Transaction[]; unit: 'toman'|'rial' }) {
  const cols: Col<Transaction>[] = [
    { key: 'title', label: 'عنوان', value: t => t.title, sortable: true },
    { key: 'category', label: 'دسته', value: t => t.category, sortable: true },
    { key: 'dir', label: 'نوع', value: t => t.direction === 'in' ? 'ورود' : 'خروج', sortable: true },
    { key: 'amount', label: 'مبلغ', value: t => t.amount, sortable: true, numeric: true },
    { key: 'recurrence', label: 'تکرار', value: t => t.recurrence, sortable: true },
    { key: 'person', label: 'فرد', value: t => t.person, sortable: true },
  ]
  const { q, setQ, sortKey, sortDir, toggleSort, filtered } = useFilter(txs, cols)
  return (
    <div className="card">
      <h3>تراکنش‌ها ({toFaDigits(txs.length)})</h3>
      <div className="filterbar">
        <input type="search" placeholder="جستجو…" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <table>
        <tr>
          {cols.map(c => (
            <th key={c.key} onClick={() => c.sortable && toggleSort(c.key)}>
              {c.label}{sortKey === c.key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
            </th>
          ))}
        </tr>
        {filtered.map(t => (
          <tr key={t.id}>
            <td>{t.title}</td>
            <td>{t.category}</td>
            <td>{t.direction === 'in' ? 'ورود' : 'خروج'}</td>
            <td className={t.direction === 'in' ? 'pos' : 'neg'}>{t.amount === 0 ? <span className="warn">نیاز به ورودی</span> : fmtRial(t.amount, unit)}</td>
            <td>{t.recurrence}</td>
            <td>{t.person}</td>
          </tr>
        ))}
        {filtered.length === 0 && <tr><td colSpan={6} className="n">موردی یافت نشد</td></tr>}
      </table>
    </div>
  )
}

interface PreviewRow { bank: string; name: string; inst: number; day: number; total: number; paid: number; bal: number; end?: string }
function previewFrom(res: { loans: CreditLoan[]; guaranties: CreditLoan[] }): PreviewRow[] {
  const all = [...res.loans, ...res.guaranties]
  return all.map(l => ({ bank: l.bank, name: l.name, inst: l.installment, day: l.dayOfMonth, total: l.totalInstallments, paid: l.paidInstallments, bal: l.balance, end: l.endEstimated }))
}

function CreditReports({ db }: { db: DBShape }) {
  const reports = (db.creditReports as CreditReport[]) ?? []
  const [person, setPerson] = useState<'amir' | 'spouse'>('spouse')
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [preview, setPreview] = useState<PreviewRow[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const onFile = async (f: File) => {
    setBusy(true); setFileName(f.name)
    try {
      let t = ''
      if (f.name.toLowerCase().endsWith('.pdf')) t = await extractPdfText(f)
      else if (/\.(xlsx|xls|csv)$/i.test(f.name)) t = await parseExcel(f)
      else {
        const reader = new FileReader()
        t = await new Promise<string>(res => { reader.onload = () => res(String(reader.result)); reader.readAsText(f) })
      }
      setText(t)
      if (!t.trim()) alert('متن قابل‌استخراجی از فایل پیدا نشد (برای PDF فقط نمونه‌های دیجیتال، نه اسکن).')
    } catch (e) {
      alert('خواندن فایل ناموفق بود: ' + String(e))
    } finally {
      setBusy(false)
    }
  }

  const doParse = () => {
    const res = parseCreditReport(text, person)
    setWarnings(res.warnings)
    setPreview(previewFrom(res))
  }

  const doSave = () => {
    const r = buildCreditReport(text, person, 'manual-upload', fileName || undefined)
    addCreditReport(r)
    const newLoans = toLoansFromCredit(r)
    const existing = (db.loans as Loan[]) ?? []
    updateDB({ loans: [...existing, ...newLoans] })
    setText(''); setPreview(null); setWarnings([]); setFileName('')
  }

  return (
    <>
      <div className="card">
        <h3>گزارش اعتبارسنجی (همسر/امیر)</h3>
        <p className="help">فایل گزارش اعتباری بانک را آپلود کن (PDF / Excel / CSV / TXT / JSON) یا متنش را بچسبان. سیستم وام‌ها، ضمانت‌ها، قسط، روز سررسات و بانک را تشخیص می‌دهد و به لیست وام‌ها اضافه می‌کند. شمارهٔ ملی/حساب ذخیره نمی‌شود؛ فقط مبالغ و بانک.</p>
        <Field label="فرد" help="گزارش به نام کیه؟">
          <select value={person} onChange={e => setPerson(e.target.value as 'amir'|'spouse')}>
            <option value="spouse">همسر</option>
            <option value="amir">امیر</option>
          </select>
        </Field>
        <Field label="فایل گزارش" help="PDF، Excel (xlsx/xls)، CSV، TXT یا JSON">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'در حال خواندن…' : '📄 انتخاب فایل'}</button>
            {fileName && <span className="note">{fileName}</span>}
            <input ref={fileRef} type="file" accept=".pdf,.xlsx,.xls,.csv,.txt,.json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = '' }} />
          </div>
        </Field>
        <Field label="یا متن را اینجا بچسبانید" help="اگر فایل ندارید، متن گزارش را کپی کنید">
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder="متن گزارش اعتباری…" style={{ minHeight: 120 }} />
        </Field>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={doParse} disabled={!text.trim()}>تحلیل پیش‌نمایش</button>
          <button className="btn ac" onClick={doSave} disabled={!text.trim()}>ذخیره و افزودن به وام‌ها</button>
        </div>
        {warnings.map((w, i) => <p key={i} className="note warn">⚠ {w}</p>)}
        {preview && preview.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="k">
              <div><b>{toFaDigits(preview.filter(p => p.bal > 0).length)}</b><span>ردیف با مانده</span></div>
              <div><b>{toFaDigits(preview.reduce((s, p) => s + p.inst, 0))}</b><span>جمع قسط ماهانه</span></div>
            </div>
            <table>
              <tr><th>بانک</th><th>عنوان</th><th>قسط</th><th>روز</th><th>کل اقساط</th><th>پرداخت‌شده</th><th>مانده</th><th>پایان</th></tr>
              {preview.map((p, i) => (
                <tr key={i}>
                  <td>{p.bank || '—'}</td><td className="n">{p.name}</td>
                  <td className="mono">{fmtMillion(p.inst)}</td><td className="mono">{p.day ? toFaDigits(p.day) : '—'}</td>
                  <td className="mono">{p.total ? toFaDigits(p.total) : '—'}</td><td className="mono">{p.paid ? toFaDigits(p.paid) : '—'}</td>
                  <td className="mono">{fmtMillion(p.bal)}</td><td className="n">{p.end || '—'}</td>
                </tr>
              ))}
            </table>
            <p className="help" style={{ marginTop: 6 }}>این پیش‌نمایش است؛ با «ذخیره و افزودن به وام‌ها» به لیست وام‌ها اضافه می‌شود.</p>
          </div>
        )}
        {preview && preview.length === 0 && <p className="note warn">⚠ چیزی تشخیص داده نشد؛ فرمت را بررسی کن یا مبالغ را دستی وارد کن.</p>}
      </div>

      {reports.length > 0 && (
        <div className="card">
          <h3>گزارش‌های ذخیره‌شده</h3>
          {reports.map((r, i) => (
            <div key={i} className="row">
              <div style={{ flex: 1 }}>
                <b>{r.person === 'spouse' ? 'همسر' : 'امیر'}</b>
                <div className="note">{toFaDigits(r.loans.length)} وام · {toFaDigits(r.guaranties.length)} ضمانت · {r.parsedAt}{r.fileName ? ` · ${r.fileName}` : ''}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
