import { useState, useMemo } from 'react'

export interface Col<T> {
  key: string
  label: string
  value: (row: T) => string | number
  sortable?: boolean
  numeric?: boolean
}

export function useFilter<T>(rows: T[], cols: Col<T>[]) {
  const [q, setQ] = useState('')
  const [sortKey, setSortKey] = useState<string>('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const filtered = useMemo(() => {
    let out = rows
    if (q.trim()) {
      const needle = q.trim().toLowerCase()
      out = out.filter(r =>
        cols.some(c => String(c.value(r)).toLowerCase().includes(needle))
      )
    }
    if (sortKey) {
      const col = cols.find(c => c.key === sortKey)
      if (col) {
        out = [...out].sort((a, b) => {
          const va = col.value(a)
          const vb = col.value(b)
          let cmp: number
          if (col.numeric) cmp = (typeof va === 'number' ? va : 0) - (typeof vb === 'number' ? vb : 0)
          else cmp = String(va).localeCompare(String(vb), 'fa')
          return sortDir === 'asc' ? cmp : -cmp
        })
      }
    }
    return out
  }, [rows, q, sortKey, sortDir, cols])

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
  }

  return { q, setQ, sortKey, sortDir, toggleSort, filtered }
}
