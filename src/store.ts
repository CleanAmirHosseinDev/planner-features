import { useSyncExternalStore } from 'react'
import type { DBShape, StickyNote, NotebookEntry, CreditReport, DailyItem, GymData, HouseholdConfig, LearningData } from './ports/storage'
import type { SessionRecord, Account, Transaction, Loan, Goal, Asset, LearnTopicState, LearnStatus } from './types'
import { createStorage, EMPTY_DB, EMPTY_GYM, EMPTY_LEARNING, DEFAULT_HOUSEHOLD } from './ports/storage'
import { todayISO } from './lib/jalali'

const storage = createStorage()
let db: DBShape = { ...EMPTY_DB }
let loaded = false
const listeners = new Set<() => void>()

// merge persisted gym with the default shape so missing keys never break the view
function isGym(x: unknown): x is GymData {
  return !!x && typeof x === 'object'
}
function normGym(g: unknown): GymData {
  const base: GymData = isGym(g) ? g : EMPTY_GYM
  return {
    ...EMPTY_GYM,
    ...base,
    base: { ...EMPTY_GYM.base, ...(base.base ?? {}) },
    measurements: base.measurements ?? [],
    sessions: base.sessions ?? {},
    recovery: base.recovery ?? {},
    supplements: base.supplements ?? EMPTY_GYM.supplements,
    injections: base.injections ?? EMPTY_GYM.injections,
    activeProgram: base.activeProgram ?? EMPTY_GYM.activeProgram
  }
}

const LEARN_STATUSES: LearnStatus[] = ['not-started', 'in-progress', 'needs-review', 'practicing', 'completed', 'mastered']
function normTopic(t: unknown): LearnTopicState {
  const x = (t && typeof t === 'object' ? t : {}) as Partial<LearnTopicState>
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0)
  return {
    status: LEARN_STATUSES.includes(x.status as LearnStatus) ? (x.status as LearnStatus) : 'not-started',
    concept: num(x.concept),
    explain: num(x.explain),
    problem: num(x.problem),
    practice: num(x.practice),
    review: num(x.review),
    reviewCount: typeof x.reviewCount === 'number' && x.reviewCount > 0 ? Math.floor(x.reviewCount) : 0,
    lastStudied: x.lastStudied,
    nextReview: x.nextReview,
    notes: x.notes
  }
}
function normLearning(l: unknown): LearningData {
  const base: LearningData = l && typeof l === 'object' ? l as LearningData : EMPTY_LEARNING
  const topics: Record<string, LearnTopicState> = {}
  for (const [k, v] of Object.entries(base.topics ?? {})) topics[k] = normTopic(v)
  return {
    topics,
    log: Array.isArray(base.log) ? base.log : [],
    interviews: Array.isArray(base.interviews) ? base.interviews : []
  }
}

function isHousehold(x: unknown): x is HouseholdConfig {
  return !!x && typeof x === 'object'
}
// مهاجرت: آیتم‌های قدیمیِ بدونِ date بین همهٔ روزها مشترک بودند؛
// الان هر آیتم فقط مالِ روزِ خودش است — بدونِ date ها یک‌بار به «امروز» منتقل می‌شوند.
function normDailyItems(items: unknown): DailyItem[] {
  const list = Array.isArray(items) ? (items as DailyItem[]) : []
  const today = todayISO()
  return list.map(it => (it && !it.date ? { ...it, date: today } : it))
}
function normHousehold(h: unknown): HouseholdConfig {
  const base: HouseholdConfig = isHousehold(h) ? h : DEFAULT_HOUSEHOLD
  return {
    ...DEFAULT_HOUSEHOLD,
    ...base,
    members: (base.members && base.members.length ? base.members : DEFAULT_HOUSEHOLD.members).map(m => ({
      ...DEFAULT_HOUSEHOLD.members[0],
      ...m,
      incomeMonthly: m.incomeMonthly ?? 0
    }))
  }
}

export async function initDB(): Promise<DBShape> {
  if (!loaded) {
    const raw = await storage.load()
    db = {
      ...EMPTY_DB,
      ...raw,
      dailyTemplate: normDailyItems(raw.dailyTemplate),
      gym: normGym(raw.gym),
      gymTest: raw.gymTest ?? [],
      gymSettings: raw.gymSettings ?? {},
      accounts: raw.accounts ?? [],
      household: normHousehold(raw.household),
      learning: normLearning(raw.learning)
    }
    loaded = true
  }
  return db
}

function emit() {
  for (const l of listeners) l()
}

export function getDB(): DBShape {
  return db
}

export function setDB(next: DBShape) {
  db = {
    ...next,
    gym: normGym(next.gym),
    gymTest: next.gymTest ?? [],
    gymSettings: next.gymSettings ?? {},
    accounts: next.accounts ?? [],
    household: normHousehold(next.household),
    learning: normLearning(next.learning)
  }
  void storage.save(db)
  emit()
}

export function updateDB(patch: Partial<DBShape>) {
  setDB({ ...db, ...patch })
}

export function useDB(): DBShape {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => db,
    () => EMPTY_DB
  )
}

// ---- granular updaters ----
export function addSticky(text: string, color: string): StickyNote {
  const n: StickyNote = { id: 'sn-' + Date.now(), text, color, createdAt: new Date().toISOString().slice(0, 10) }
  updateDB({ stickyNotes: [...(db.stickyNotes ?? []), n] })
  return n
}
export function updateSticky(id: string, patch: Partial<StickyNote>) {
  updateDB({ stickyNotes: (db.stickyNotes ?? []).map(n => n.id === id ? { ...n, ...patch } : n) })
}
export function removeSticky(id: string) {
  updateDB({ stickyNotes: (db.stickyNotes ?? []).filter(n => n.id !== id) })
}

export function addNotebook(title: string, body: string, tag: string): NotebookEntry {
  const now = new Date().toISOString().slice(0, 10)
  const e: NotebookEntry = { id: 'nb-' + Date.now(), title, body, tag, createdAt: now, updatedAt: now }
  updateDB({ notebook: [e, ...(db.notebook ?? [])] })
  return e
}
export function updateNotebook(id: string, patch: Partial<NotebookEntry>) {
  const now = new Date().toISOString().slice(0, 10)
  updateDB({ notebook: (db.notebook ?? []).map(e => e.id === id ? { ...e, ...patch, updatedAt: now } : e) })
}
export function removeNotebook(id: string) {
  updateDB({ notebook: (db.notebook ?? []).filter(e => e.id !== id) })
}

export function addCreditReport(r: CreditReport) {
  updateDB({ creditReports: [...(db.creditReports ?? []), r] })
}

export function addDailyItem(it: DailyItem) {
  updateDB({ dailyTemplate: [...(db.dailyTemplate ?? []), it] })
}
export function updateDailyItem(id: string, patch: Partial<DailyItem>) {
  updateDB({ dailyTemplate: (db.dailyTemplate ?? []).map(x => x.id === id ? { ...x, ...patch } : x) })
}
export function removeDailyItem(id: string) {
  updateDB({ dailyTemplate: (db.dailyTemplate ?? []).filter(x => x.id !== id) })
}

// ---- gym updaters ----
export function updateGym(patch: Partial<GymData>) {
  updateDB({ gym: { ...db.gym, ...patch } })
}
export function patchSession(day: string, fn: (r: SessionRecord) => void) {
  const rec = db.gym.sessions[day]
  if (!rec) return
  fn(rec)
  updateDB({ gym: { ...db.gym, sessions: { ...db.gym.sessions, [day]: rec } } })
}

// ---- learning updaters ----
export function updateLearning(patch: Partial<LearningData>) {
  updateDB({ learning: { ...db.learning, ...patch } })
}
export function setTopicState(key: string, state: LearnTopicState) {
  updateLearning({ topics: { ...db.learning.topics, [key]: state } })
}

// ---- finance updaters (transactions / loans / goals / assets / accounts / household) ----
function txs(): Transaction[] { return (db.transactions as Transaction[]) ?? [] }
function loans(): Loan[] { return (db.loans as Loan[]) ?? [] }
function goals(): Goal[] { return (db.goals as Goal[]) ?? [] }
function assets(): Asset[] { return (db.assets as Asset[]) ?? [] }

export function addTransaction(t: Transaction) { updateDB({ transactions: [t, ...txs()] }) }
export function updateTransaction(id: string, patch: Partial<Transaction>) {
  updateDB({ transactions: txs().map(t => t.id === id ? { ...t, ...patch } : t) })
}
export function removeTransaction(id: string) { updateDB({ transactions: txs().filter(t => t.id !== id) }) }

export function addLoan(l: Loan) { updateDB({ loans: [l, ...loans()] }) }
export function updateLoan(id: string, patch: Partial<Loan>) {
  updateDB({ loans: loans().map(l => l.id === id ? { ...l, ...patch } : l) })
}
export function removeLoan(id: string) { updateDB({ loans: loans().filter(l => l.id !== id) }) }

export function addGoal(g: Goal) { updateDB({ goals: [g, ...goals()] }) }
export function updateGoal(id: string, patch: Partial<Goal>) {
  updateDB({ goals: goals().map(g => g.id === id ? { ...g, ...patch } : g) })
}
export function removeGoal(id: string) { updateDB({ goals: goals().filter(g => g.id !== id) }) }

export function addAsset(a: Asset) { updateDB({ assets: [a, ...assets()] }) }
export function updateAsset(id: string, patch: Partial<Asset>) {
  updateDB({ assets: assets().map(a => a.id === id ? { ...a, ...patch } : a) })
}
export function removeAsset(id: string) { updateDB({ assets: assets().filter(a => a.id !== id) }) }

export function addAccount(a: Account) { updateDB({ accounts: [...(db.accounts ?? []), a] }) }
export function updateAccount(id: string, patch: Partial<Account>) {
  updateDB({ accounts: (db.accounts ?? []).map(a => a.id === id ? { ...a, ...patch } : a) })
}
export function removeAccount(id: string) { updateDB({ accounts: (db.accounts ?? []).filter(a => a.id !== id) }) }

export function setHousehold(h: HouseholdConfig) { updateDB({ household: h }) }

export function exportJSON(): string {
  return JSON.stringify(db, null, 2)
}

export async function importJSON(json: string): Promise<void> {
  db = await storage.importJSON(json)
  db = { ...db, dailyTemplate: normDailyItems(db.dailyTemplate) }
  void storage.save(db)
  emit()
}
