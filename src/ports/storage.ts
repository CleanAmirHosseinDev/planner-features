import type { GymData, GymTest, GymSettings, Account, HouseholdConfig, LearningData } from '../types'
export type { GymData, GymTest, GymSettings, Account, HouseholdConfig, LearningData }

export interface StickyNote {
  id: string
  text: string
  color: string
  createdAt: string
}

export interface NotebookEntry {
  id: string
  title: string
  body: string
  tag: string
  createdAt: string
  updatedAt: string
}

export interface CreditLoan {
  bank: string
  name: string
  installment: number
  dayOfMonth: number
  totalInstallments: number
  paidInstallments: number
  balance: number
  endEstimated?: string
  isGuarantor?: boolean
  note?: string
}

export interface CreditReport {
  person: 'amir' | 'spouse'
  source: string
  parsedAt: string
  loans: CreditLoan[]
  guaranties: CreditLoan[]
  raw: string
  fileName?: string
}

export interface DailyItem {
  id: string
  title: string
  category: string
  time?: string
  recurring: boolean
  weekday?: number
  date?: string // ISO — روزِ مالکِ آیتم؛ آیتم فقط در همین روز نمایش داده می‌شود (آیتم‌های قدیمیِ بدونِ date در بارگذاری به امروز منتقل می‌شوند)
}

export interface ProductPriceEntry {
  id: string
  productId: string
  storeId: string
  price: number
  currency: string
  unit: string
  updatedAt: string
}

export interface DBShape {
  transactions: unknown[]
  loans: unknown[]
  goals: unknown[]
  assets: unknown[]
  products: unknown[]
  settings: Record<string, unknown>
  priceHistory: Record<string, { ts: number; value: number; source: string }[]>
  planner: Record<string, unknown>
  snoozed: Record<string, string>
  stickyNotes: StickyNote[]
  notebook: NotebookEntry[]
  creditReports: CreditReport[]
  productPrices: ProductPriceEntry[]
  dailyTemplate: DailyItem[]
  gym: GymData
  gymTest: GymTest[]
  gymSettings: GymSettings
  accounts: Account[]
  household: HouseholdConfig
  learning: LearningData
  version: number
}

export const DEFAULT_HOUSEHOLD: HouseholdConfig = {
  mode: 'hybrid',
  members: [
    { id: 'amir', name: 'من', incomeMonthly: 0 },
    { id: 'spouse', name: 'همسر', incomeMonthly: 0 }
  ],
  splitMethod: 'income-proportional'
}

export const EMPTY_GYM: GymData = {
  base: { age: 28, ht: 175, wt: 69, sex: 'male', exp: 'intermediate', goal: 'bulking', days: 4, act: 1.55, sleep: 8, injury: '' },
  measurements: [],
  sessions: {},
  recovery: {},
  supplements: [],
  injections: [],
  activeProgram: 'superset'
}

export const EMPTY_LEARNING: LearningData = {
  topics: {},
  log: [],
  interviews: []
}

export const EMPTY_DB: DBShape = {
  transactions: [],
  loans: [],
  goals: [],
  assets: [],
  products: [],
  settings: {},
  priceHistory: {},
  planner: {},
  snoozed: {},
  stickyNotes: [],
  notebook: [],
  creditReports: [],
  productPrices: [],
  dailyTemplate: [],
  gym: EMPTY_GYM,
  gymTest: [],
  gymSettings: {},
  accounts: [],
  household: DEFAULT_HOUSEHOLD,
  learning: EMPTY_LEARNING,
  version: 1
}

export interface StoragePort {
  load(): Promise<DBShape>
  save(db: DBShape): Promise<void>
  exportJSON(): string
  importJSON(json: string): Promise<DBShape>
}

const KEY = 'lifesystem-db'
const IDB_NAME = 'lifesystem'
const IDB_STORE = 'kv'

function idbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined'
  } catch {
    return false
  }
}

class IDBStorage implements StoragePort {
  private dbp: Promise<IDBDatabase> | null = null

  private getDB(): Promise<IDBDatabase> {
    if (!this.dbp) {
      this.dbp = new Promise((res, rej) => {
        const req = indexedDB.open(IDB_NAME, 1)
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE)
          }
        }
        req.onsuccess = () => res(req.result)
        req.onerror = () => rej(req.error)
      })
    }
    return this.dbp
  }

  async load(): Promise<DBShape> {
    try {
      const db = await this.getDB()
      return await new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readonly')
        const req = tx.objectStore(IDB_STORE).get(KEY)
        req.onsuccess = () => res(req.result ? { ...EMPTY_DB, ...req.result } : { ...EMPTY_DB })
        req.onerror = () => rej(req.error)
      })
    } catch {
      return { ...EMPTY_DB }
    }
  }

  async save(db: DBShape): Promise<void> {
    try {
      const d = await this.getDB()
      await new Promise<void>((res, rej) => {
        const tx = d.transaction(IDB_STORE, 'readwrite')
        tx.objectStore(IDB_STORE).put(JSON.parse(JSON.stringify(db)), KEY)
        tx.oncomplete = () => res()
        tx.onerror = () => rej(tx.error)
      })
    } catch (e) {
      console.warn('IDB save failed, falling back to localStorage', e)
    }
  }

  exportJSON(): string {
    return localStorage.getItem(KEY) ?? '{}'
  }

  async importJSON(json: string): Promise<DBShape> {
    const parsed = JSON.parse(json)
    const db: DBShape = { ...EMPTY_DB, ...parsed }
    await this.save(db)
    return db
  }
}

class LSStorage implements StoragePort {
  async load(): Promise<DBShape> {
    try {
      const raw = localStorage.getItem(KEY)
      return raw ? { ...EMPTY_DB, ...JSON.parse(raw) } : { ...EMPTY_DB }
    } catch {
      return { ...EMPTY_DB }
    }
  }

  async save(db: DBShape): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch (e) {
      console.error('localStorage save failed', e)
    }
  }

  exportJSON(): string {
    return localStorage.getItem(KEY) ?? '{}'
  }

  async importJSON(json: string): Promise<DBShape> {
    const parsed = JSON.parse(json)
    const db: DBShape = { ...EMPTY_DB, ...parsed }
    await this.save(db)
    return db
  }
}

export function createStorage(): StoragePort {
  return idbAvailable() ? new IDBStorage() : new LSStorage()
}
