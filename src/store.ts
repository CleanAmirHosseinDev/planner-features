import { useSyncExternalStore } from 'react'
import type { DBShape, StickyNote, NotebookEntry, CreditReport, DailyItem } from './ports/storage'
import { createStorage, EMPTY_DB } from './ports/storage'

const storage = createStorage()
let db: DBShape = { ...EMPTY_DB }
let loaded = false
const listeners = new Set<() => void>()

export async function initDB(): Promise<DBShape> {
  if (!loaded) {
    db = await storage.load()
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
  db = next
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

export function exportJSON(): string {
  return JSON.stringify(db, null, 2)
}

export async function importJSON(json: string): Promise<void> {
  db = await storage.importJSON(json)
  emit()
}
