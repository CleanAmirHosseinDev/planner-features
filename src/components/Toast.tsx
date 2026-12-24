import { useEffect, useState } from 'react'
import { Icon } from './Icon'

export type ToastKind = 'success' | 'error' | 'info' | 'warn'
interface ToastItem { id: number; message: string; kind: ToastKind }

let seq = 0
const listeners = new Set<(t: ToastItem) => void>()

export function toast(message: string, kind: ToastKind = 'success') {
  seq += 1
  const item = { id: seq, message, kind }
  for (const l of listeners) l(item)
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([])

  useEffect(() => {
    const onAdd = (t: ToastItem) => {
      setItems(prev => [...prev.slice(-3), t])
      setTimeout(() => setItems(prev => prev.filter(x => x.id !== t.id)), 3200)
    }
    listeners.add(onAdd)
    return () => { listeners.delete(onAdd) }
  }, [])

  if (!items.length) return null
  const ico: Record<ToastKind, 'check' | 'info' | 'alerts' | 'x'> = {
    success: 'check', info: 'info', warn: 'alerts', error: 'x'
  }
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {items.map(t => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span className="toast-ico"><Icon name={ico[t.kind]} size={16} /></span>
          <span>{t.message}</span>
          <button className="toast-x" onClick={() => setItems(prev => prev.filter(x => x.id !== t.id))} aria-label="بستن">
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
