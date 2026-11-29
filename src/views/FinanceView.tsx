import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import type { Loan, Transaction } from '../types'
import { fmtRial, fmtMillion } from '../lib/money'
import { todayISO, dateToJalali, formatJalali, toFaDigits } from '../lib/jalali'
import { buildSchedule, payoffPlan, type PayoffPlan } from '../lib/loanEngine'
import { monthFlows, dsr, savingsRate } from '../lib/cashflowEngine'
import { zeroBased } from '../lib/budgetEngine'

type Sub = 'dash' | 'loans' | 'cashflow' | 'budget' | 'tx'

export default function FinanceView({ db }: { db: DBShape }) {
  const [sub, setSub] = useState<Sub>('dash')
  const loans = (db.loans as Loan[]) ?? []
  const txs = (db.transactions as Transaction[]) ?? []
  const [plan, setPlan] = useState<PayoffPlan | null>(null)

  const unit = (db.settings.unit as 'toman' | 'rial') ?? 'toman'

  const nav = (
    <div className="nav">
      {([['dash','خلاصه'],['loans','وام‌ها'],['cashflow','جریان نقدی'],['budget','بودجه'],['tx','تراکنش‌ها']] as [Sub,string][]).map(([s,n]) => (
        <button key={s} className={sub===s?'on':''} onClick={()=>setSub(s)}>{n}</button>
      ))}
    </div>
  )

  if (sub === 'dash') return (
    <>
      {nav}
      <Dash loans={loans} txs={txs} unit={unit} />
    </>
  )
  if (sub === 'loans') return (
    <>
      {nav}
      <Loans loans={loans} unit={unit} plan={plan} setPlan={setPlan} />
    </>
  )
  if (sub === 'cashflow') return (<>{nav}<Cashflow txs={txs} unit={unit} /></>)
  if (sub === 'budget') return (<>{nav}<Budget txs={txs} unit={unit} /></>)
  return (<>{nav}<TxList txs={txs} unit={unit} /></>)
}

function Dash({ loans, txs, unit }: { loans: Loan[]; txs: Transaction[]; unit: 'toman'|'rial' }) {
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
  return (
    <>
      <div className="k">
        <div><b>{fmtMillion(remaining, unit)}</b><span>ماندهٔ بدهی ({toFaDigits(active.length)} وام فعال)</span></div>
        <div><b>{fmtRial(monthlyDebt, unit)}</b><span>اقساط ماهانه</span></div>
        <div><b className={d > 36 ? 'neg' : d > 28 ? 'warn' : 'pos'}>{toFaDigits(d)}٪</b><span>DSR — بدهی/درآمد (مرجع ۲۸/۳۶)</span></div>
        <div><b className={sr >= 0 ? 'pos' : 'neg'}>{toFaDigits(sr)}٪</b><span>نرخ پس‌انداز ماه جاری</span></div>
      </div>
      <div className="card">
        <h3>جریان نقدی ۳ ماه پیش‌رو</h3>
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
        {d > 36 && <div className="row"><span className="sev-critical">●</span><span>DSR بالای ۳۶٪ — ریسک بالای بدهی</span></div>}
        {sr < 0 && <div className="row"><span className="sev-warning">●</span><span>خروجی ماه جاری بیش از درآمد — کسری</span></div>}
        {d <= 36 && sr >= 0 && <div className="row"><span className="sev-info">●</span><span>وضعیت نرمال</span></div>}
      </div>
    </>
  )
}

function Loans({ loans, unit, plan, setPlan }: { loans: Loan[]; unit: 'toman'|'rial'; plan: PayoffPlan|null; setPlan: (p: PayoffPlan|null)=>void }) {
  const [extra, setExtra] = useState(0)
  const [strat, setStrat] = useState<'avalanche'|'snowball'|'current'>('avalanche')
  return (
    <>
      <div className="card">
        <h3>وام‌ها</h3>
        <table>
          <tr><th>نام</th><th>بانک</th><th>قسط</th><th>روز</th><th>مانده</th><th>پرداخت‌شده</th><th>تسویه</th></tr>
          {loans.map(l => {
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
        </table>
      </div>
      <div className="card">
        <h3>بهینه‌ساز پرداخت (بهمن/گلوله‌برفی)</h3>
        <label className="f"><span>استراتژی</span>
          <select value={strat} onChange={e => setStrat(e.target.value as typeof strat)}>
            <option value="avalanche">بهمن (Avalanche) — نرخ بالا اول</option>
            <option value="snowball">گلوله‌برفی (Snowball) — قسط کم اول</option>
            <option value="current">جاری (بدون تغییر)</option>
          </select>
        </label>
        <label className="f"><span>پرداخت اضافه ماهانه (تومان)</span>
          <input type="number" value={extra} onChange={e => setExtra(+e.target.value || 0)} />
        </label>
        <button className="btn ac" onClick={() => {
          const p = payoffPlan(loans, strat, extra * 10)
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
      <p className="note" style={{ marginTop: 8 }}>اقساط وام‌ها جداگانه در بخش وام‌ها محاسبه می‌شوند؛ این جدول فقط تراکنش‌های تعریف‌شده را نشان می‌دهد.</p>
    </div>
  )
}

function Budget({ txs, unit }: { txs: Transaction[]; unit: 'toman'|'rial' }) {
  const mi = (() => { const j = dateToJalali(todayISO()); return (j.year - 1400) * 12 + (j.month - 1) })()
  const flows = monthFlows(txs, mi, 1)
  const income = flows[0]?.income ?? 0
  const byCat: Record<string, number> = {}
  for (const t of txs) {
    if (t.direction === 'out') byCat[t.category] = (byCat[t.category] ?? 0) + (t.amount / 10)
  }
  const lines = Object.entries(byCat).map(([c, a]) => ({ category: c, allocated: 0, actual: Math.round(a) }))
  const res = zeroBased(income, lines)
  return (
    <div className="card">
      <h3>بودجهٔ صفرمبنا (YNAB)</h3>
      <p className="note">اصل: هر ریال باید نقش داشته باشد. درآمد − تخصیص = ۰.</p>
      <table style={{ marginTop: 8 }}>
        <tr><th>دسته</th><th>تخصیص</th><th>واقعی</th><th>انحراف</th></tr>
        {res.lines.map((l, i) => (
          <tr key={i}><td>{l.category}</td><td>{l.allocated ? fmtRial(l.allocated, unit) : 'نیاز به ورودی'}</td><td>{fmtRial(l.actual, unit)}</td><td className={l.actual > l.allocated ? 'neg' : ''}>{l.actual > l.allocated ? '+' + fmtRial(l.actual - l.allocated, unit) : '—'}</td></tr>
        ))}
      </table>
      <p className="note" style={{ marginTop: 8 }}>مجموع تخصیص: {fmtRial(res.totalAllocated, unit)} · درآمد: {fmtRial(income, unit)} · باقی‌مانده: <b className={res.unallocated < 0 ? 'neg' : 'pos'}>{fmtRial(res.unallocated, unit)}</b></p>
    </div>
  )
}

function TxList({ txs, unit }: { txs: Transaction[]; unit: 'toman'|'rial' }) {
  return (
    <div className="card">
      <h3>تراکنش‌ها ({toFaDigits(txs.length)})</h3>
      <table>
        <tr><th>عنوان</th><th>دسته</th><th>نوع</th><th>مبلغ</th><th>تکرار</th><th>فرد</th></tr>
        {txs.map(t => (
          <tr key={t.id}>
            <td>{t.title}</td>
            <td>{t.category}</td>
            <td>{t.direction === 'in' ? 'ورود' : 'خروج'}</td>
            <td className={t.direction === 'in' ? 'pos' : 'neg'}>{t.amount === 0 ? 'نیاز به ورودی' : fmtRial(t.amount, unit)}</td>
            <td>{t.recurrence}</td>
            <td>{t.person}</td>
          </tr>
        ))}
      </table>
    </div>
  )
}
