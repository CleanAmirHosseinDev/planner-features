import { useSyncExternalStore } from 'react'
import type { DBShape } from './ports/storage'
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

export function exportJSON(): string {
  return JSON.stringify(db, null, 2)
}

export async function importJSON(json: string): Promise<void> {
  db = await storage.importJSON(json)
  emit()
}
