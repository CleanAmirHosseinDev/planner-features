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
  owner?: Person // who owns it
  ownerType?: 'personal' | 'shared'
}

export interface Asset {
  id: string
  name: string
  type: 'gold24' | 'gold18' | 'silver' | 'crypto' | 'cash' | 'other' | 'vehicle' | 'property' | 'investment'
  quantity: number
  unit: string
  valueAt: number // RIAL at record time
  date: string // ISO
  note?: string
  owner?: Person
  liquid?: boolean // is this readily spendable cash (vs car/house)
}

// ==================== Household / Accounts ====================
export type HouseholdMode = 'individual' | 'shared' | 'hybrid'

export interface HouseholdMember {
  id: string // 'amir' | 'spouse'
  name: string
  incomeMonthly: number // RIAL
}

export interface HouseholdConfig {
  mode: HouseholdMode
  members: HouseholdMember[]
  splitMethod: 'fifty-fifty' | 'income-proportional' | 'fixed'
  fixedShare?: number // for fixed method: member[0] share of shared expenses (0-1)
  sharedPoolTarget?: number // RIAL target for the shared/emergency pool
}

export type AccountType = 'cash' | 'bank' | 'wallet'

export interface Account {
  id: string
  name: string
  type: AccountType
  balance: number // RIAL
  person: Person
  currency?: 'IRR' | 'USD' | 'EUR' | 'gold'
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
  change24?: number | null
}

export interface PriceHistoryPoint {
  ts: number
  value: number
  source: string
}

// ==================== Gym / Fitness ====================
export interface GymBase {
  age?: number
  ht?: number // cm
  wt?: number // kg (initial weight; body-measurements override for trends)
  sex?: 'male' | 'female'
  exp?: 'novice' | 'intermediate' | 'advanced'
  goal?: 'bulking' | 'cutting' | 'maintain'
  days?: number // gym days per week
  act?: number // activity factor
  sleep?: number // average sleep hours
  injury?: string
}

export interface Measurement {
  date: string // ISO
  wt?: number
  belly?: number
  waist?: number
  chest?: number
  arm?: number
  fore?: number
  thigh?: number
  calf?: number
  fat?: number // %
  photo?: { f?: string; s?: string; b?: string }
}

export interface GymSetRow { w: number; r: number; rir: number }

export interface GymExercise {
  name: string
  en?: string // نام انگلیسی طبق برنامه
  type: 'compound' | 'iso'
  typeText?: string // برچسب دقیق نوع طبق برنامه (Compound / Isolation / Core / ...)
  restText?: string // متن دقیق استراحت طبق برنامه (مثلاً «۱۵۰–۱۸۰ ثانیه»)
  group?: string // برچسب گروه سوپرست/تریپ‌ست (مثلاً «سوپرست A»)
  sets: number
  range: [number, number]
  muscle: string
  rest: number // seconds
  rows: GymSetRow[]
  pr?: number // best estimated 1RM
}

export interface MiniExercise {
  name: string
  muscle: string
  sets: number
  range: [number, number]
  time: number
  rest: number
  desc?: string
}

export interface GymFood { meals: Record<number, boolean>; water?: number }

export interface SessionRecord {
  day: string // ISO
  t0?: number // weight in kg
  t1?: number // weight out kg
  vol?: number
  dur?: number
  ex: GymExercise[]
  mini: MiniExercise[]
  food?: GymFood
}

export interface Recovery {
  sleep?: number
  energy?: number
  fatigue?: number
  sore?: number
  stress?: number
  motiv?: number
  hrv?: number
}

export interface InjectionPlan {
  name: string
  pattern: string
  days: number[] // 0=Sun..6=Sat
  time: string
  note: string
  dose?: string
}

export interface SupplementPlan {
  name: string
  day: string
  slot: string
  dose: string
  note: string
}

export interface GymData {
  base: GymBase
  measurements: Measurement[]
  sessions: Record<string, SessionRecord>
  recovery: Record<string, Recovery>
  supplements: SupplementPlan[]
  injections: InjectionPlan[]
  activeProgram?: string // شناسهٔ برنامهٔ تمرینی فعال (gymEngine.GYM_PROGRAMS)
}

export interface TestItem { name: string; value: number; unit?: string }
export interface GymTest {
  id: string
  date: string // ISO
  kind: 'blood' | 'urine' | 'other'
  items: TestItem[]
  pdfName?: string
  raw?: string
  note?: string
}

export interface GymSettings {
  startDate?: string // ISO — start of training cycle
  targetWeight?: number
  remindInjections?: boolean
  remindTests?: boolean
  physicianNote?: string
}

// ==================== Learning / مسیرهای یادگیری ====================
export type LearnStatus =
  | 'not-started'    // شروع‌نشده
  | 'in-progress'    // در حال یادگیری
  | 'needs-review'   // نیاز به مرور (فراموشی)
  | 'practicing'     // در حال تمرین/پیاده‌سازی
  | 'completed'      // تکمیل‌شده
  | 'mastered'       // تسلط‌یافته

// وزن معیارها طبق ماسترپلن: درک ۲۵٪، توضیح شفاهی ۲۰٪، حل مسئله ۲۰٪، پیاده‌سازی ۲۵٪، مرور ۱۰٪
export interface LearnTopicState {
  status: LearnStatus
  concept: number  // ۰–۱۰۰ درک مفهومی
  explain: number  // ۰–۱۰۰ توانایی توضیح شفاهی
  problem: number  // ۰–۱۰۰ حل مسئله و تمرین
  practice: number // ۰–۱۰۰ پیاده‌سازی عملی
  review: number   // ۰–۱۰۰ مرور و ماندگاری دانش
  reviewCount: number   // چند مرور spaced انجام شده
  lastStudied?: string  // ISO — آخرین مطالعه/مرور
  nextReview?: string   // ISO — موعد مرور بعدی
  notes?: string
}

export interface LearnLogEntry {
  id: string
  date: string      // ISO
  pathId: string
  topicId: string
  minutes: number
  output: string    // یادداشت/توضیح آزاد جلسه (اختیاری)
  tasks?: string[]  // تسک‌های تمرینی انجام‌شده (از فهرست تسک‌های همان مبحث)
  mastery: number   // ۰–۱۰۰ خودارزیابیِ تسلط در آن جلسه
}

export interface MockInterview {
  id: string
  date: string        // ISO
  cto: number         // ۰–۱۰۰ نمرهٔ مصاحبهٔ CTO (عمق دانش و معماری)
  lead: number        // ۰–۱۰۰ نمرهٔ Team Lead (پیاده‌سازی و حل مسئله)
  note?: string
}

export interface LearningData {
  topics: Record<string, LearnTopicState> // کلید: `${pathId}:${topicId}`
  log: LearnLogEntry[]
  interviews: MockInterview[]
}
