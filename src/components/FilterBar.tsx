import type { Col } from './useFilter'

export function FilterBar({ q, setQ, placeholder }: {
  q: string; setQ: (s: string) => void; placeholder?: string
}) {
  return (
    <div className="filterbar">
      <input type="search" placeholder={placeholder ?? 'جستجو…'} value={q} onChange={e => setQ(e.target.value)} />
    </div>
  )
}

export type { Col }
