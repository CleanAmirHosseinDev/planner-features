export interface JalaliDate {
  year: number
  month: number // 1-12
  day: number
}

export type Person = 'amir' | 'spouse' | 'shared'

export type TxKind =
  | 'cash'
  | 'voucher'
  | 'inKind'
  | 'loanInstallment'
  | 'investment'
  | 'transfer'

export type Recurrence =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'bimonthly'
  | 'quarterly'
  | 'semiannual'
  | 'annual'

export interface Transaction {
  id: string
  title: string
  amount: number // in RIAL (integer)
  category: string
  kind: TxKind
  direction: 'in' | 'out'
  person: Person
  recurrence: Recurrence
  // day of month for monthly/quarterly/etc., 1-31
  recurDay: number
  date: string // ISO yyyy-mm-dd (Gregorian)
  paid: boolean
  note?: string
}

export interface Loan {
  id: string
  name: string
  bank: string
  installment: number // RIAL
  dayOfMonth: number
  totalInstallments: number
  paidInstallments: number
  startDate: string // ISO
  principal?: number // RIAL, optional
  isGuarantee?: boolean // excluded from liability
  person: Person
  endEstimated?: string // ISO
}

export interface Goal {
  id: string
  title: string
  targetAmount: number // RIAL (nominal at goal creation)
  createdAt: string // ISO
  deadline: string // ISO
  priority: number
  category: string
  savedSoFar: number // RIAL
}

export interface Asset {
  id: string
  name: string
  type: 'gold24' | 'gold18' | 'silver' | 'crypto' | 'cash' | 'other'
  quantity: number
  unit: string
  valueAt: number // RIAL at record time
  date: string // ISO
  note?: string
}

export interface Product {
  id: string
  name: string
  category: string
  brand?: string
  spec?: string
}

export interface PriceQuote {
  symbol: string
  source: string
  value: number
  currency: string
  ts: number // epoch ms
  ok: boolean
  error?: string
}

export interface PriceHistoryPoint {
  ts: number
  value: number
  source: string
}
