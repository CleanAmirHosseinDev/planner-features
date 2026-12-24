import { useId } from 'react'
import { toFaDigits } from '../lib/jalali'

export interface SeriesPoint { ts: number; value: number }

function niceTicks(min: number, max: number, count = 3): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return []
  if (min === max) return [min]
  const out: number[] = []
  for (let i = 0; i < count; i++) out.push(min + (max - min) * (i / (count - 1)))
  return out
}

/** نمودار خطی کوچک برای کارت‌های بازار */
export function Sparkline({ values, width = 120, height = 36, color, strokeWidth = 1.8 }: {
  values: number[]
  width?: number
  height?: number
  color?: string
  strokeWidth?: number
}) {
  const uid = useId().replace(/:/g, '')
  if (!values || values.length < 2) {
    return (
      <svg className="spark" viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
        <line x1="2" y1={height / 2} x2={width - 2} y2={height / 2} stroke="var(--bd)" strokeDasharray="3 4" />
      </svg>
    )
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pad = 3
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2)
    const y = pad + (1 - (v - min) / span) * (height - pad * 2)
    return [x, y] as const
  })
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const up = values[values.length - 1] >= values[0]
  const c = color ?? (up ? 'var(--ok)' : 'var(--bad)')
  const area = `${d} L${pts[pts.length - 1][0].toFixed(1)},${height} L${pts[0][0].toFixed(1)},${height} Z`
  return (
    <svg className="spark" viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity="0.28" />
          <stop offset="100%" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg-${uid})`} />
      <path d={d} fill="none" stroke={c} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2} fill={c} />
    </svg>
  )
}

/** نمودار ناحیه‌ای با محور و برچسب */
export function AreaChart({ points, height = 220, color = 'var(--ac)', formatValue, emptyHint }: {
  points: SeriesPoint[]
  height?: number
  color?: string
  formatValue?: (v: number) => string
  emptyHint?: string
}) {
  const uid = useId().replace(/:/g, '')
  if (!points || points.length < 2) {
    return (
      <div className="chart-empty">
        <b>دادهٔ تاریخی کافی نیست</b>
        <span>{emptyHint ?? 'برای رسم نمودار حداقل دو نقطهٔ زمانی لازم است. هر بار «به‌روزرسانی» یک نقطه ذخیره می‌کند.'}</span>
      </div>
    )
  }
  const W = 640, H = height, padL = 10, padR = 10, padT = 16, padB = 26
  const vals = points.map(p => p.value)
  const min = Math.min(...vals), max = Math.max(...vals)
  const span = max - min || Math.abs(max) || 1
  const lo = min - span * 0.05, hi = max + span * 0.05
  const x = (i: number) => padL + (i / (points.length - 1)) * (W - padL - padR)
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB)
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const area = `${d} L${x(points.length - 1).toFixed(1)},${H - padB} L${x(0).toFixed(1)},${H - padB} Z`
  const ticks = niceTicks(lo, hi, 4)
  const fmt = formatValue ?? ((v: number) => toFaDigits(Math.round(v).toLocaleString('en-US')))
  const first = points[0], last = points[points.length - 1]
  const dateLabel = (ts: number) => {
    const dt = new Date(ts)
    return toFaDigits(`${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`)
  }
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" style={{ height }} preserveAspectRatio="none" role="img">
        <defs>
          <linearGradient id={`ag-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--bd)" strokeDasharray="3 5" opacity="0.7" />
            <text x={W - padR} y={y(t) - 4} textAnchor="end" fontSize="10" fill="var(--dim)">{fmt(t)}</text>
          </g>
        ))}
        <path d={area} fill={`url(#ag-${uid})`} />
        <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(last.value)} r="3.4" fill={color} stroke="var(--card)" strokeWidth="1.5" />
        <text x={padL} y={H - 6} fontSize="10" fill="var(--dim)">{dateLabel(first.ts)}</text>
        <text x={W - padR} y={H - 6} fontSize="10" fill="var(--dim)" textAnchor="end">{dateLabel(last.ts)}</text>
      </svg>
    </div>
  )
}

/** میله‌های افقی خوانا (RTL) */
export function BarList({ items }: { items: { label: string; value: string; pct: number; color?: string }[] }) {
  if (!items.length) return <div className="chart-empty"><b>داده‌ای نیست</b></div>
  return (
    <div className="barlist">
      {items.map((it, i) => (
        <div key={i} className="barlist-row">
          <span className="barlist-label">{it.label}</span>
          <div className="barlist-track">
            <div className="barlist-fill" style={{ width: `${Math.max(0, Math.min(100, it.pct))}%`, background: it.color ?? 'var(--ac)' }} />
          </div>
          <span className="barlist-value mono">{it.value}</span>
        </div>
      ))}
    </div>
  )
}

/** مقایسهٔ دو مقدار (A در برابر B) */
export function CompareBars({ a, b }: {
  a: { label: string; value: number; text: string }
  b: { label: string; value: number; text: string }
}) {
  const max = Math.max(a.value, b.value, 1)
  const rows = [
    { ...a, color: 'var(--ac)' },
    { ...b, color: 'var(--warn)' },
  ]
  return (
    <div className="compare-bars">
      {rows.map((r, i) => (
        <div key={i} className="compare-row">
          <div className="compare-head">
            <span>{r.label}</span>
            <b className="mono">{r.text}</b>
          </div>
          <div className="compare-track">
            <div className="compare-fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Donut({ pct, size = 86, stroke = 10, color = 'var(--ac)', label }: {
  pct: number | null
  size?: number
  stroke?: number
  color?: string
  label?: string
}) {
  const has = pct != null
  const p = has ? Math.max(0, Math.min(100, Math.round(pct as number))) : 0
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const dash = (p / 100) * C
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bd)" strokeWidth={stroke} />
          {has && p > 0 && (
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
              strokeDasharray={`${dash.toFixed(2)} ${(C - dash).toFixed(2)}`} strokeLinecap="round" />
          )}
        </g>
      </svg>
      <div className="donut-center">
        <b style={{ color: has ? 'var(--tx)' : 'var(--dim)', fontSize: Math.max(12, size * 0.2) }}>{has ? toFaDigits(p) + '٪' : '—'}</b>
        {label && <span>{label}</span>}
      </div>
    </div>
  )
}
