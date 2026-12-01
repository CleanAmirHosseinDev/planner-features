import type { HouseholdConfig, HouseholdMember, Person, Transaction, Loan, Asset, Account } from '../types'

// ============ member / person helpers ============
export function members(hh: HouseholdConfig): HouseholdMember[] {
  return hh.members.length ? hh.members : [{ id: 'amir', name: 'امیر', incomeMonthly: 0 }]
}
export function totalIncome(hh: HouseholdConfig): number {
  return members(hh).reduce((s, m) => s + (m.incomeMonthly || 0), 0)
}
// share of income for a member (0..1). income-proportional falls back to equal split if no income data.
export function incomeShare(hh: HouseholdConfig, memberId: string): number {
  const ms = members(hh)
  const total = ms.reduce((s, m) => s + (m.incomeMonthly || 0), 0)
  if (hh.splitMethod === 'fixed' && hh.fixedShare != null && ms.length >= 2) {
    // fixedShare = ms[0]'s share of shared expenses
    return ms[0].id === memberId ? hh.fixedShare : 1 - hh.fixedShare
  }
  if (hh.splitMethod === 'fifty-fifty') return 0.5
  // income-proportional (default)
  if (total <= 0) return 1 / ms.length
  const m = ms.find(x => x.id === memberId)
  return m ? (m.incomeMonthly || 0) / total : 0
}

// ============ shared-expense contribution ============
export interface Contribution { memberId: string; name: string; share: number; amount: number }
// split a shared expense amount across members per the household method
export function splitShared(amount: number, hh: HouseholdConfig): Contribution[] {
  return members(hh).map(m => {
    const share = incomeShare(hh, m.id)
    return { memberId: m.id, name: m.name, share, amount: Math.round(amount * share) }
  })
}

// ============ who-paid reporting for a month ============
export interface MemberMonth {
  memberId: string
  name: string
  income: number // declared monthly income
  sharedSpent: number // share of shared expenses they're responsible for
  personalSpent: number // their own (non-shared) expenses
  totalResponsible: number
  balance: number // income - totalResponsible
}
export function memberMonthReport(hh: HouseholdConfig, txs: Transaction[]): MemberMonth[] {
  return members(hh).map(m => {
    const shared = txs.filter(t => t.person === 'shared' && t.direction === 'out').reduce((s, t) => s + t.amount, 0)
    const sharedPart = Math.round(shared * incomeShare(hh, m.id))
    const personal = txs.filter(t => t.person === m.id && t.direction === 'out').reduce((s, t) => s + t.amount, 0)
    const inc = m.incomeMonthly || 0
    return {
      memberId: m.id,
      name: m.name,
      income: inc,
      sharedSpent: sharedPart,
      personalSpent: personal,
      totalResponsible: sharedPart + personal,
      balance: inc - sharedPart - personal
    }
  })
}

// ============ shared pool (emergency) ============
export interface PoolStatus {
  current: number // liquid cash accounts tagged shared
  target: number
  pct: number
  monthsCoverage: number // current / essentialMonthly
  gap: number
}
export function sharedPoolStatus(hh: HouseholdConfig, accounts: Account[], essentialMonthly: number): PoolStatus {
  const current = accounts.filter(a => a.person === 'shared' && (a.type === 'cash' || a.type === 'bank')).reduce((s, a) => s + a.balance, 0)
  const target = hh.sharedPoolTarget || 0
  const pct = target > 0 ? Math.round(current / target * 100) : 0
  return {
    current,
    target,
    pct,
    monthsCoverage: essentialMonthly > 0 ? Math.round(current / essentialMonthly * 10) / 10 : 0,
    gap: Math.max(0, target - current)
  }
}

// ============ net worth by owner ============
export interface NetWorth { assets: number; liabilities: number; net: number; liquidAssets: number }
export function computeNetWorth(assets: Asset[], loans: Loan[], accounts: Account[]): NetWorth {
  const assetVal = assets.reduce((s, a) => s + (a.valueAt || 0), 0)
  const cashBal = accounts.reduce((s, a) => s + (a.balance || 0), 0)
  const liquidAssets = assets.filter(a => a.liquid !== false).reduce((s, a) => s + (a.valueAt || 0), 0) + cashBal
  // liabilities: sum of loan balances (installment * remaining installments); guarantees excluded
  const liab = loans.filter(l => !l.isGuarantee).reduce((s, l) => s + (l.installment || 0) * Math.max(0, (l.totalInstallments || 0) - (l.paidInstallments || 0)), 0)
  const total = assetVal + cashBal
  return { assets: total, liabilities: liab, net: total - liab, liquidAssets }
}

// ============ is a person "shared" or individual ============
export function ownerLabel(p: Person | undefined): string {
  if (p === 'shared') return 'مشترک'
  return p === 'amir' ? 'امیر' : p === 'spouse' ? 'همسر' : 'مشترک'
}
