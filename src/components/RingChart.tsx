import { toFaDigits } from '../lib/jalali'

export interface RingChartProps {
  pct: number | null
  size?: number
  stroke?: number
  color?: string
  label?: string
  centerFont?: number
}

export function RingChart({ pct, size = 96, stroke = 10, color = 'var(--ac)', label, centerFont }: RingChartProps) {
  const has = pct != null
  const p = has ? Math.max(0, Math.min(100, Math.round(pct as number))) : 0
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const dash = (p / 100) * C
  const fs = centerFont ?? Math.max(11, size * 0.21)
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bd)" strokeWidth={stroke} />
          {has && p > 0 && (
            <circle
              cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={color} strokeWidth={stroke}
              strokeDasharray={`${dash.toFixed(2)} ${(C - dash).toFixed(2)}`}
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.15, pointerEvents: 'none' }}>
        <b style={{ fontSize: fs, color: has ? 'var(--tx)' : 'var(--dim)' }}>{has ? toFaDigits(p) + '٪' : '—'}</b>
        {label && <span style={{ fontSize: Math.max(8.5, size * 0.115), color: 'var(--dim)', marginTop: 1 }}>{label}</span>}
      </div>
    </div>
  )
}