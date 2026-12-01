import { useSyncExternalStore } from 'react'
import type { DBShape, StickyNote, NotebookEntry, CreditReport, DailyItem, GymData } from './ports/storage'
import type { SessionRecord } from './types'
import { createStorage, EMPTY_DB, EMPTY_GYM } from './ports/storage'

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
    injections: base.injections ?? EMPTY_GYM.injections
  }
}

export async function initDB(): Promise<DBShape> {
  if (!loaded) {
    const raw = await storage.load()
    db = { ...EMPTY_DB, ...raw, gym: normGym(raw.gym), gymTest: raw.gymTest ?? [], gymSettings: raw.gymSettings ?? {} }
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
  db = { ...next, gym: normGym(next.gym), gymTest: next.gymTest ?? [], gymSettings: next.gymSettings ?? {} }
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
export function patchSession(day: string,   fn: (r: SessionRecord) => void) {
  const rec = db.gym.sessions[day]
  if (!rec) return
  fn(rec)
  updateDB({ gym: { ...db.gym, sessions: { ...db.gym.sessions, [day]: rec } } })
}

export function exportJSON(): string {
  return JSON.stringify(db, null, 2)
}

export async function importJSON(json: string): Promise<void> {
  db = await storage.importJSON(json)
  emit()
}
