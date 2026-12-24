import { useState, useRef } from 'react'
import type { DBShape, CreditReport, CreditLoan } from '../ports/storage'
import type { Loan, Transaction, Asset, Account, Person } from '../types'
import { fmtRial, tomanToRial } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits, currentMonthIndex, MONTHS_FA, jalaliMonthDays, jalaliWeekday } from '../lib/jalali'
import { miToISO, txsInMonth, dashboard } from '../lib/dashboardEngine'
import { payoffPlan, type PayoffPlan } from '../lib/loanEngine'
import { monthFlows } from '../lib/cashflowEngine'
import { zeroBased } from '../lib/budgetEngine'
import { parseCreditReport, buildCreditReport, toLoansFromCredit, parseExcel } from '../lib/creditReport'
import { extractPdfText } from '../lib/gymEngine'
import { members, splitShared, memberMonthReport, sharedPoolStatus } from '../lib/householdEngine'
import { exportMonthlyReport, exportRows, txRow } from '../lib/excelExport'
import { downloadCSV } from '../lib/reportExport'
import { updateDB, addCreditReport, addAsset, addAccount, updateAccount, removeAccount, updateAsset, removeAsset, setHousehold } from '../store'
import { useFilter, type Col } from '../components/useFilter'
import { Field } from '../components/Field'
import { toast } from '../components/Toast'

type Sub = 'dash' | 'accounts' | 'household' | 'loans' | 'assets' | 'calendar' | 'budget' | 'tx' | 'report' | 'credit'
type PersonFilter = 'all' | 'amir' | 'spouse' | 'shared'

export default function FinanceView({ db }: { db: DBShape }) {
  const [sub, setSub] = useState<Sub>('dash')
  const [person, setPerson] = useState<PersonFilter>('all')
  const loans = (db.loans as Loan[]) ?? []
  const txs = (db.transactions as Transaction[]) ?? []
  const [plan, setPlan] = useState<PayoffPlan | null>(null)
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
  const inf = (db.settings.inflation as number) ?? 0.8

  const filteredLoans = person === 'all' ? loans : loans.filter(l => l.person === person)
  const filteredTxs = person === 'all' ? txs : txs.filter(t => t.person === person)

  const nav = (
    <div className="nav">
      {([['dash','داشبورد'],['accounts','حساب‌ها'],['household','زوج'],['loans','وام‌ها'],['assets','دارایی‌ها'],['calendar','تقویم'],['budget','بودجه'],['tx','تراکنش‌ها'],['report','گزارش'],['credit','گزارش اعتباری']] as [Sub,string][]).map(([s,n]) => (
        <button key={s} className={sub===s?'on':''} onClick={()=>setSub(s)}>{n}</button>
      ))}
    </div>
  )

  const personBar = (
    <div className="filterbar" style={{ margin: '0 0 12px' }}>
      <select value={person} onChange={e => setPerson(e.target.value as PersonFilter)}>
        <option value="all">همه</option>
        <option value="amir">من</option>
        <option value="spouse">همسر</option>
        <option value="shared">مشترک</option>
      </select>
      <span className="note">تفکیک مالی بر اساس فرد</span>
    </div>
  )

  const mi = currentMonthIndex()
  if (sub === 'dash') return (<>{nav}{personBar}<Dash db={db} unit={unit} inf={inf} person={person} /></>)
  if (sub === 'accounts') return (<>{nav}<Accounts db={db} unit={unit} /></>)
  if (sub === 'household') return (<>{nav}<Household db={db} unit={unit} mi={mi} /></>)
  if (sub === 'loans') return (<>{nav}{personBar}<Loans loans={filteredLoans} unit={unit} plan={plan} setPlan={setPlan} /></>)
  if (sub === 'assets') return (<>{nav}{personBar}<Assets db={db} unit={unit} /></>)
  if (sub === 'calendar') return (<>{nav}{personBar}<Calendar loans={filteredLoans} txs={filteredTxs} mi={mi} /></>)
  if (sub === 'budget') return (<>{nav}{personBar}<Budget txs={filteredTxs} unit={unit} /></>)
  if (sub === 'report') return (<>{nav}{personBar}<Report db={db} unit={unit} mi={mi} /></>)
  if (sub === 'credit') return (<>{nav}<CreditReports db={db} /></>)
  return (<>{nav}{personBar}<TxList txs={filteredTxs} unit={unit} /></>)
}

function Dash({ db, unit, inf, person }: { db: DBShape; unit: 'toman'|'rial'; inf: number; person: PersonFilter }) {
  const alt = (rialAmount: number) => fmtRial(rialAmount, unit === 'toman' ? 'rial' : 'toman')
  const txs = (db.transactions as Transaction[]) ?? []
  const loans = (db.loans as Loan[]) ?? []
  const assets = (db.assets as Asset[]) ?? []
  const accounts = db.accounts ?? []
  const mi = currentMonthIndex()
  const j = dateToJalali(todayISO())
  const d = dashboard(txs, loans, assets, accounts, mi)
  const monthlyDebt = loans.filter(l => !l.isGuarantee && l.paidInstallments < l.totalInstallments).reduce((s, l) => s + l.installment, 0)
  const dsrVal = d.income > 0 ? Math.round(monthlyDebt / d.income * 100) : 0
  const flows = monthFlows(txs, mi, 3)
  const personLabel = person === 'all' ? 'همه' : person === 'amir' ? 'من' : 'همسر'
  return (
    <>
      <div className="card">
        <h3>وضعیت مالی — {formatJalali(j)}</h3>
        <div className="k">
          <div><b className={d.net >= 0 ? 'pos' : 'neg'}>{fmtRial(d.netWorth, unit)}</b><span>دارایی خالص (Net Worth) · معادل: {alt(d.netWorth)}</span></div>
          <div><b className="pos">{fmtRial(d.income, unit)}</b><span>درآمد این ماه</span></div>
          <div><b className="neg">{fmtRial(d.expense, unit)}</b><span>هزینه این ماه</span></div>
          <div><b className={d.net >= 0 ? 'pos' : 'neg'}>{fmtRial(d.net, unit)}</b><span>تراز ماه</span></div>
          <div><b className={d.savingsRate >= 0 ? 'pos' : 'neg'}>{toFaDigits(d.savingsRate)}٪</b><span>نرخ پس‌انداز</span></div>
          <div><b>{fmtRial(d.burn, unit)}</b><span>نرخ مصرف ماهانه (Burn)</span></div>
          <div><b>{toFaDigits(d.runway)} ماه</b><span>Survival Runway (پشتوانه نقدینگی)</span></div>
          <div><b className={dsrVal > 36 ? 'neg' : dsrVal > 28 ? 'warn' : 'pos'}>{toFaDigits(dsrVal)}٪</b><span>DSR — بدهی/درآمد</span></div>
        </div>
        <p className="help">دارایی خالص = دارایی‌ها + موجودی حساب‌ها − ماندهٔ بدهی. Runway = چند ماه دوام می‌آورید اگر درآمد قطع شود.</p>
      </div>

      <div className="card">
        <h3>پرداخت‌های پیش رو (۳۰ روز) — {personLabel}</h3>
        {d.upcoming.length === 0 && <p className="note">پرداخت خاصی در ۳۰ روز آینده ثبت نشده.</p>}
        <table>
          <tr><th>تاریخ</th><th>عنوان</th><th>مبلغ</th><th>نوع</th></tr>
          {d.upcoming.slice(0, 10).map((b, i) => {
            const bj = dateToJalali(b.dateISO)
            return <tr key={i}><td>{toFaDigits(bj.day)} {MONTHS_FA[bj.month - 1]}</td><td className="n">{b.title}</td><td className="mono">{fmtRial(b.amount, unit)}</td><td className="n">{b.kind === 'loan' ? 'قسط' : 'تکراری'}</td></tr>
          })}
        </table>
      </div>

      <div className="card">
        <h3>جریان نقدی ۳ ماه پیش‌رو</h3>
        <table>
          <tr><th>ماه</th><th>درآمد</th><th>خروجی</th><th>تراز</th></tr>
          {flows.map((f, i) => {
            const fj = dateToJalali(f.monthISO)
            return <tr key={i}><td>{formatJalali(fj)}</td><td className="pos">{fmtRial(f.income, unit)}</td><td className="neg">{fmtRial(f.expense, unit)}</td><td className={f.net >= 0 ? 'pos' : 'neg'}>{fmtRial(f.net, unit)}</td></tr>
          })}
        </table>
      </div>

      <div className="card">
        <h3>هشدارها</h3>
        {dsrVal > 36 && <div className="row"><span className="sev-critical">●</span><span>DSR بالای ۳۶٪ — ریسک بالای بدهی</span></div>}
        {d.savingsRate < 0 && <div className="row"><span className="sev-warning">●</span><span>خروجی ماه جاری بیش از درآمد — کسری</span></div>}
        {d.runway < 3 && d.burn > 0 && <div className="row"><span className="sev-warning">●</span><span>پشتوانه نقدینگی کمتر از ۳ ماه — صندوق اضطراری را پر کن</span></div>}
        {dsrVal <= 36 && d.savingsRate >= 0 && d.runway >= 3 && <div className="row"><span className="sev-info">●</span><span>وضعیت نرمال</span></div>}
        <p className="help" style={{ marginTop: 6 }}>ارزش واقعی بدهی با تورم {toFaDigits(Math.round(inf * 100))}٪: اقساط ثابت هر سال از نظر ارزش واقعی سبک‌تر می‌شوند.</p>
      </div>
    </>
  )
}

function Loans({ loans, unit, plan, setPlan }: { loans: Loan[]; unit: 'toman'|'rial'; plan: PayoffPlan|null; setPlan: (p: PayoffPlan|null)=>void }) {
  const alt = (rialAmount: number) => fmtRial(rialAmount, unit === 'toman' ? 'rial' : 'toman')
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
              <div><b>{fmtRial(plan.totalInterest, unit)}</b><span>سود کل (تخمینی) · معادل: {alt(plan.totalInterest)}</span></div>
            </div>
            <p className="note">ترتیب پرداخت: {plan.order.map(id => loans.find(l => l.id === id)?.name).filter(Boolean).join(' ← ')}</p>
          </div>
        )}
      </div>
    </>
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
  const doExport = () => {
    void exportRows(filtered.map(t => txRow({ date: t.date, title: t.title, category: t.category, direction: t.direction, amount: t.amount, person: t.person, recurrence: t.recurrence })), 'Transactions', `transactions-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>تراکنش‌ها ({toFaDigits(txs.length)})</h3>
        <button className="btn sm" onClick={doExport}>⬇ خروجی Excel</button>
      </div>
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
  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'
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
      if (!t.trim()) toast('متن قابل‌استخراجی از فایل پیدا نشد (برای PDF فقط نمونه‌های دیجیتال، نه اسکن).', 'warn')
    } catch (e) {
      toast('خواندن فایل ناموفق بود: ' + String(e), 'error')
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
        <h3>گزارش اعتبارسنجی</h3>
        <p className="help">فایل گزارش اعتباری بانک را آپلود کن (PDF / Excel / CSV / TXT / JSON) یا متنش را بچسبان. سیستم وام‌ها، ضمانت‌ها، قسط، روز سررسید و بانک را تشخیص می‌دهد و به لیست وام‌ها اضافه می‌کند. شمارهٔ ملی/حساب ذخیره نمی‌شود؛ فقط مبالغ و بانک.</p>
        <Field label="فرد" help="گزارش به نام کیه؟">
          <select value={person} onChange={e => setPerson(e.target.value as 'amir'|'spouse')}>
            <option value="spouse">همسر</option>
            <option value="amir">من</option>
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
                  <td className="mono">{fmtRial(p.inst, unit)}</td><td className="mono">{p.day ? toFaDigits(p.day) : '—'}</td>
                  <td className="mono">{p.total ? toFaDigits(p.total) : '—'}</td><td className="mono">{p.paid ? toFaDigits(p.paid) : '—'}</td>
                  <td className="mono">{fmtRial(p.bal, unit)}</td><td className="n">{p.end || '—'}</td>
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
                <b>{r.person === 'spouse' ? 'همسر' : 'من'}</b>
                <div className="note">{toFaDigits(r.loans.length)} وام · {toFaDigits(r.guaranties.length)} ضمانت · {r.parsedAt}{r.fileName ? ` · ${r.fileName}` : ''}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/* ============================ Accounts ============================ */
function Accounts({ db, unit }: { db: DBShape; unit: 'toman'|'rial' }) {
  const alt = (rialAmount: number) => fmtRial(rialAmount, unit === 'toman' ? 'rial' : 'toman')
  const accounts = db.accounts ?? []
  const [name, setName] = useState('')
  const [type, setType] = useState<Account['type']>('bank')
  const [balance, setBalance] = useState(0)
  const [person, setPerson] = useState<Person>('shared')
  const total = accounts.reduce((s, a) => s + a.balance, 0)
  const add = () => {
    if (!name.trim()) return
    addAccount({ id: 'acc-' + Date.now(), name: name.trim(), type, balance: tomanToRial(balance), person })
    setName(''); setBalance(0)
  }
  return (
    <>
      <div className="k">
        <div><b>{fmtRial(total, unit)}</b><span>مجموع موجودی حساب‌ها · معادل: {alt(total)}</span></div>
        <div><b>{toFaDigits(accounts.length)}</b><span>تعداد حساب</span></div>
      </div>
      <div className="card">
        <h3>حساب‌ها</h3>
        {accounts.length === 0 && <p className="note">هنوز حسابی ثبت نشده.</p>}
        {accounts.map(a => (
          <div key={a.id} className="row">
            <div style={{ flex: 1 }}>
              <b>{a.name}</b>
              <div className="note">{a.type === 'bank' ? 'بانک' : a.type === 'cash' ? 'نقد' : 'کیف‌پولی'} · {person === 'shared' ? 'مشترک' : a.person === 'amir' ? 'من' : 'همسر'}</div>
            </div>
            <input type="number" value={Math.round(a.balance / 10)} onChange={e => updateAccount(a.id, { balance: tomanToRial(+e.target.value || 0) })} style={{ width: 120, textAlign: 'center' }} />
            <span className="note">تومان</span>
            <button className="btn bad sm" onClick={() => removeAccount(a.id)}>✕</button>
          </div>
        ))}
        <div className="grid2" style={{ marginTop: 10 }}>
          <Field label="نام حساب"><input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="مثلا: بانک ملت — مشترک" /></Field>
          <Field label="نوع">
            <select value={type} onChange={e => setType(e.target.value as Account['type'])}>
              <option value="bank">بانک</option><option value="cash">نقد</option><option value="wallet">کیف‌پولی</option>
            </select>
          </Field>
          <Field label="موجودی (تومان)"><input type="number" value={balance || ''} onChange={e => setBalance(+e.target.value || 0)} /></Field>
          <Field label="مالک">
            <select value={person} onChange={e => setPerson(e.target.value as Person)}>
              <option value="shared">مشترک</option><option value="amir">من</option><option value="spouse">همسر</option>
            </select>
          </Field>
        </div>
        <button className="btn ac" style={{ marginTop: 8 }} onClick={add}>＋ افزودن حساب</button>
      </div>
    </>
  )
}

/* ============================ Household ============================ */
function Household({ db, unit, mi }: { db: DBShape; unit: 'toman'|'rial'; mi: number }) {
  const hh = db.household
  const txs = (db.transactions as Transaction[]) ?? []
  const accounts = db.accounts ?? []
  const ms = members(hh)
  const totalInc = ms.reduce((s, m) => s + (m.incomeMonthly || 0), 0)
  const reports = memberMonthReport(hh, txsInMonth(txs, miToISO(mi)))
  const sharedExp = txsInMonth(txs, miToISO(mi)).filter(t => t.person === 'shared' && t.direction === 'out').reduce((s, t) => s + t.amount, 0)
  const split = splitShared(sharedExp, hh)
  const essential = reports.reduce((s, r) => s + r.sharedSpent, 0)
  const pool = sharedPoolStatus(hh, accounts, essential)
  const [mode, setMode] = useState(hh.mode)
  const [method, setMethod] = useState(hh.splitMethod)
  const saveHh = () => setHousehold({ ...hh, mode, splitMethod: method })
  return (
    <>
      <div className="card">
        <h3>مدل مالی زوج</h3>
        <div className="grid2">
          <Field label="حالت">
            <select value={mode} onChange={e => setMode(e.target.value as typeof hh.mode)}>
              <option value="hybrid">ترکیبی (Hybrid)</option><option value="shared">مشترک</option><option value="individual">مستقل</option>
            </select>
          </Field>
          <Field label="مدل تقسیم هزینهٔ مشترک">
            <select value={method} onChange={e => setMethod(e.target.value as typeof hh.splitMethod)}>
              <option value="income-proportional">متناسب با درآمد</option><option value="fifty-fifty">۵۰/۵۰</option><option value="fixed">مبلغ ثابت/سهم</option>
            </select>
          </Field>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button className="btn ac" onClick={saveHh}>ذخیرهٔ مدل</button></div>
        <p className="help">در مدل ترکیبی: پول شخصی هر نفر + صندوق مشترک + هزینه‌های مشترک. سهم هر نفر به روش انتخاب‌شده محاسبه می‌شود.</p>
      </div>

      <div className="card">
        <h3>درآمد هر نفر (ماهانه)</h3>
        {ms.map(m => (
          <div key={m.id} className="row">
            <div style={{ flex: 1 }}><b>{m.name}</b></div>
            <input type="number" value={Math.round((m.incomeMonthly || 0) / 10)} onChange={e => setHousehold({ ...hh, members: hh.members.map(x => x.id === m.id ? { ...x, incomeMonthly: tomanToRial(+e.target.value || 0) } : x) })} style={{ width: 140, textAlign: 'center' }} />
            <span className="note">تومان</span>
            <span className="mono" style={{ color: 'var(--ac)' }}>{totalInc > 0 ? toFaDigits(Math.round((m.incomeMonthly || 0) / totalInc * 100)) + '٪' : '—'}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>تقسیم هزینه‌های مشترک این ماه</h3>
        <p className="note">هزینهٔ مشترک: {fmtRial(sharedExp, unit)} — سهم هر نفر (روش: {method === 'income-proportional' ? 'متناسب درآمد' : method === 'fifty-fifty' ? '۵۰/۵۰' : 'ثابت'}):</p>
        {split.map(s => (
          <div key={s.memberId} className="row">
            <b style={{ flex: 1 }}>{s.name}</b>
            <span className="mono">{toFaDigits(Math.round(s.share * 100))}٪</span>
            <span className="mono" style={{ color: 'var(--ac)' }}>{fmtRial(s.amount, unit)}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>صندوق مشترک (اضطراری)</h3>
        <div className="k">
          <div><b>{fmtRial(pool.current, unit)}</b><span>موجودی فعلی</span></div>
          <div><b>{fmtRial(pool.target, unit)}</b><span>هدف</span></div>
          <div><b className={pool.pct >= 100 ? 'pos' : 'warn'}>{toFaDigits(pool.pct)}٪</b><span>درصد تکمیل</span></div>
          <div><b>{toFaDigits(pool.monthsCoverage)} ماه</b><span>پوشش هزینهٔ ضروری</span></div>
        </div>
        <Field label="هدف صندوق (تومان)"><input type="number" value={Math.round((hh.sharedPoolTarget || 0) / 10)} onChange={e => setHousehold({ ...hh, sharedPoolTarget: tomanToRial(+e.target.value || 0) })} style={{ width: 140 }} /></Field>
      </div>

      <div className="card">
        <h3>گزارش ماهانهٔ هر نفر</h3>
        <table>
          <tr><th>نام</th><th>درآمد</th><th>سهم مشترک</th><th>شخصی</th><th>مجموع</th><th>بمانده</th></tr>
          {reports.map(r => (
            <tr key={r.memberId}>
              <td>{r.name}</td><td className="mono">{fmtRial(r.income, unit)}</td>
              <td className="mono">{fmtRial(r.sharedSpent, unit)}</td><td className="mono">{fmtRial(r.personalSpent, unit)}</td>
              <td className="mono">{fmtRial(r.totalResponsible, unit)}</td>
              <td className={'mono ' + (r.balance >= 0 ? 'pos' : 'neg')}>{fmtRial(r.balance, unit)}</td>
            </tr>
          ))}
        </table>
        <p className="help" style={{ marginTop: 6 }}>بمانده = درآمد − (سهم هزینهٔ مشترک + هزینهٔ شخصی). اگر منفی باشد، نیاز به تسویه/تنظیم دارد.</p>
      </div>
    </>
  )
}

/* ============================ Calendar (payment) ============================ */
function Calendar({ loans, txs, mi }: { loans: Loan[]; txs: Transaction[]; mi: number }) {
  const [off, setOff] = useState(0)
  const viewMI = mi + off
  const monthISO = miToISO(viewMI)
  const j = dateToJalali(monthISO)
  const dayCount = jalaliMonthDays(j.year, j.month)
  const startDow = (jalaliWeekday({ ...j, day: 1 }) + 1) % 7
  const events: Record<number, { title: string; amount: number; kind: string }[]> = {}
  for (const l of loans) {
    if (l.isGuarantee || l.paidInstallments >= l.totalInstallments) continue
    const day = Math.min(dayCount, Math.max(1, l.dayOfMonth || 1))
    ;(events[day] = events[day] || []).push({ title: l.name, amount: l.installment, kind: 'قسط' })
  }
  for (const t of txs) {
    if (t.direction !== 'out' || t.recurrence === 'none') continue
    const day = Math.min(dayCount, Math.max(1, t.recurDay || 1))
    ;(events[day] = events[day] || []).push({ title: t.title, amount: t.amount, kind: 'هزینه' })
  }
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>تقویم پرداخت‌ها — {formatJalali(j)}</h3>
        <div><button className="btn sm" onClick={() => setOff(off - 1)}>◀</button> <button className="btn sm" onClick={() => setOff(0)}>امروز</button> <button className="btn sm" onClick={() => setOff(off + 1)}>▶</button></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginTop: 10 }}>
        {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((d, i) => <div key={i} className="note" style={{ textAlign: 'center', fontSize: 11 }}>{d}</div>)}
        {Array.from({ length: startDow }).map((_, i) => <div key={'b' + i} />)}
        {Array.from({ length: dayCount }).map((_, i) => {
          const day = i + 1
          const evs = events[day] || []
          const isToday = monthISO === todayISO().slice(0, 8) + String(day).padStart(2, '0')
          return (
            <div key={day} style={{ border: '1px solid var(--bd)', borderRadius: 8, minHeight: 56, padding: 3, fontSize: 11, background: isToday ? 'var(--card2)' : 'var(--card)' }}>
              <div style={{ color: 'var(--dim)' }}>{toFaDigits(day)}</div>
              {evs.slice(0, 2).map((e, k) => <div key={k} style={{ fontSize: 10, color: 'var(--tx)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.kind}: {e.title}</div>)}
              {evs.length > 2 && <div style={{ fontSize: 10, color: 'var(--dim)' }}>+{toFaDigits(evs.length - 2)}</div>}
            </div>
          )
        })}
      </div>
      <p className="help" style={{ marginTop: 8 }}>روزهای ۵ اجاره، ۱۰ قسط، ۱۵ بیمه و… را یکجا می‌بینی تا برخورد درآمد/پرداخت را پیش‌بینی کنی.</p>
    </div>
  )
}

/* ============================ Assets ============================ */
function Assets({ db, unit }: { db: DBShape; unit: 'toman'|'rial' }) {
  const alt = (rialAmount: number) => fmtRial(rialAmount, unit === 'toman' ? 'rial' : 'toman')
  const assets = (db.assets as Asset[]) ?? []
  const [name, setName] = useState('')
  const [type, setType] = useState<Asset['type']>('gold24')
  const [value, setValue] = useState(0)
  const [owner, setOwner] = useState<Person>('shared')
  const [liquid, setLiquid] = useState(true)
  const total = assets.reduce((s, a) => s + a.valueAt, 0)
  const add = () => {
    if (!name.trim()) return
    addAsset({ id: 'as-' + Date.now(), name: name.trim(), type, quantity: 1, unit: 'item', valueAt: tomanToRial(value), date: todayISO(), owner, liquid })
    setName(''); setValue(0)
  }
  return (
    <>
      <div className="k"><div><b>{fmtRial(total, unit)}</b><span>مجموع ارزش دارایی‌ها · معادل: {alt(total)}</span></div><div><b>{toFaDigits(assets.length)}</b><span>تعداد</span></div></div>
      <div className="card">
        <h3>دارایی‌ها (طلا، ارز، خودرو، ملک، سرمایه‌گذاری…)</h3>
        {assets.length === 0 && <p className="note">هنوز دارایی‌ای ثبت نشده.</p>}
        {assets.map(a => (
          <div key={a.id} className="row">
            <div style={{ flex: 1 }}><b>{a.name}</b><div className="note">{a.liquid === false ? 'غیرنقد' : 'نقد/ساده'} · {a.owner === 'amir' ? 'من' : a.owner === 'spouse' ? 'همسر' : 'مشترک'}</div></div>
            <input type="number" value={Math.round(a.valueAt / 10)} onChange={e => updateAsset(a.id, { valueAt: tomanToRial(+e.target.value || 0) })} style={{ width: 120, textAlign: 'center' }} />
            <span className="note">تومان</span>
            <button className="btn bad sm" onClick={() => removeAsset(a.id)}>✕</button>
          </div>
        ))}
        <div className="grid2" style={{ marginTop: 10 }}>
          <Field label="نام"><input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="مثلا: طلا ۲۰ گرم" /></Field>
          <Field label="نوع">
            <select value={type} onChange={e => setType(e.target.value as Asset['type'])}>
              <option value="gold24">طلا ۲۴</option><option value="gold18">طلا ۱۸</option><option value="crypto">ارز دیجیتال</option>
              <option value="cash">نقد/بانک</option><option value="investment">صندوق/سرمایه‌گذاری</option><option value="vehicle">خودرو</option>
              <option value="property">ملک</option><option value="other">سایر</option>
            </select>
          </Field>
          <Field label="ارزش (تومان)"><input type="number" value={value || ''} onChange={e => setValue(+e.target.value || 0)} /></Field>
          <Field label="مالک">
            <select value={owner} onChange={e => setOwner(e.target.value as Person)}>
              <option value="shared">مشترک</option><option value="amir">من</option><option value="spouse">همسر</option>
            </select>
          </Field>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
          <input type="checkbox" id="liquid" checked={liquid} onChange={e => setLiquid(e.target.checked)} />
          <label htmlFor="liquid" style={{ fontSize: 13 }}>نقد/در دسترس است (خودرو و ملک خیر)</label>
        </div>
        <button className="btn ac" onClick={add}>＋ افزودن دارایی</button>
      </div>
    </>
  )
}

/* ============================ Report (monthly) ============================ */
function Report({ db, unit, mi }: { db: DBShape; unit: 'toman'|'rial'; mi: number }) {
  const [off, setOff] = useState(0)
  const viewMI = mi + off
  const monthISO = miToISO(viewMI)
  const j = dateToJalali(monthISO)
  const txs = (db.transactions as Transaction[]) ?? []
  const monthTxs = txsInMonth(txs, monthISO)
  const inc = monthTxs.filter(t => t.direction === 'in').reduce((s, t) => s + t.amount, 0)
  const exp = monthTxs.filter(t => t.direction === 'out').reduce((s, t) => s + t.amount, 0)
  const byCat = monthTxs.filter(t => t.direction === 'out').reduce<Record<string, number>>((acc, t) => { acc[t.category] = (acc[t.category] || 0) + t.amount; return acc }, {})
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1])
  const d = dashboard(txs, (db.loans as Loan[]) ?? [], (db.assets as Asset[]) ?? [], db.accounts ?? [], viewMI)
  const reportRows = () => [
    { 'شاخص': 'درآمد', 'مبلغ (تومان)': Math.round(inc / 10) },
    { 'شاخص': 'هزینه', 'مبلغ (تومان)': Math.round(exp / 10) },
    { 'شاخص': 'تراز', 'مبلغ (تومان)': Math.round((inc - exp) / 10) },
    ...cats.map(([c, v]) => ({ 'شاخص': 'هزینه: ' + c, 'مبلغ (تومان)': Math.round(v / 10) })),
    { 'شاخص': 'دارایی خالص', 'مبلغ (تومان)': Math.round(d.netWorth / 10) }
  ]
  const doExport = () => {
    void exportMonthlyReport(reportRows(), formatJalali(j))
  }
  const doCSV = () => {
    downloadCSV(reportRows(), `monthly-report-${j.year}-${j.month}.csv`)
  }
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>گزارش ماهانه — {formatJalali(j)}</h3>
        <div><button className="btn sm" onClick={() => setOff(off - 1)}>◀</button> <button className="btn sm" onClick={() => setOff(0)}>امروز</button> <button className="btn sm" onClick={() => setOff(off + 1)}>▶</button></div>
      </div>
      <div className="k">
        <div><b className="pos">{fmtRial(inc, unit)}</b><span>درآمد</span></div>
        <div><b className="neg">{fmtRial(exp, unit)}</b><span>هزینه</span></div>
        <div><b className={inc - exp >= 0 ? 'pos' : 'neg'}>{fmtRial(inc - exp, unit)}</b><span>تراز</span></div>
        <div><b>{toFaDigits(inc > 0 ? Math.round((inc - exp) / inc * 100) : 0)}٪</b><span>نرخ پس‌انداز</span></div>
      </div>
      <h3 style={{ margin: '10px 0 4px' }}>هزینه به تفکیک دسته</h3>
      {cats.length === 0 && <p className="note">تراکنش خروجی‌ای این ماه ثبت نشده.</p>}
      <table>
        <tr><th>دسته</th><th>مبلغ</th><th>سهم</th></tr>
        {cats.map(([c, v]) => (
          <tr key={c}><td>{c}</td><td className="mono">{fmtRial(v, unit)}</td><td className="mono">{toFaDigits(exp > 0 ? Math.round(v / exp * 100) : 0)}٪</td></tr>
        ))}
      </table>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn ac" onClick={doExport}>⬇ خروجی Excel</button>
        <button className="btn" onClick={doCSV}>⬇ خروجی CSV</button>
      </div>
    </div>
  )
}
