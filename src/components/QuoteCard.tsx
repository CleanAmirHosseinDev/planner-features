import { Icon } from './Icon'
import { Sparkline } from './Charts'
import type { MarketRow } from '../lib/marketData'
import { fmtClock, fmtAgo, fmtNum, sourceName } from '../lib/marketData'
import { toFaDigits } from '../lib/jalali'

export function DeltaBadge({ change, label = '۲۴ ساعته' }: { change: number | null; label?: string }) {
  if (change == null) {
    return <span className="delta-badge flat" title={`تغییر ${label} در دسترس نیست`}>—</span>
  }
  const up = change > 0
  const flat = change === 0
  return (
    <span className={`delta-badge ${flat ? 'flat' : up ? 'up' : 'down'}`} title={`تغییر ${label}`}>
      <Icon name={flat ? 'chart' : up ? 'trendUp' : 'trendDown'} size={12} />
      <span className="mono">{toFaDigits(Math.abs(change).toFixed(1))}٪</span>
    </span>
  )
}

function priceDigits(value: number): number {
  if (value >= 10000) return 0
  if (value >= 100) return 1
  if (value >= 1) return 2
  return 4
}

export function QuoteCard({ row, onClick, active, showRial = true, usdRate }: {
  row: MarketRow
  onClick?: () => void
  active?: boolean
  showRial?: boolean
  usdRate?: number | null
}) {
  const { def, quote, value, ok, stale, change24, history } = row
  const spark = history.slice(-40).map(p => p.value)
  if (value != null && ok) {
    const last = history[history.length - 1]
    if (!last || Math.abs(last.ts - quote.ts) > 60_000) spark.push(value)
  }
  const isToman = def.currency === 'TOMAN'
  const rial = isToman && value != null ? value * 10 : null
  const tomanEq = !isToman && value != null && usdRate ? value * usdRate : null

  return (
    <div
      className={'quote-card' + (active ? ' active' : '')}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? e => { if (e.key === 'Enter' || e.key === ' ') onClick() } : undefined}
      style={active ? { borderColor: 'var(--ac)' } : undefined}
    >
      <div className="quote-head">
        <div>
          <div className="quote-name">{def.name}</div>
          <div className="quote-code">{def.nameEn}</div>
        </div>
        <DeltaBadge change={change24} />
      </div>

      {ok && value != null ? (
        <>
          <div className="quote-price">
            <span className="mono">{fmtNum(value, priceDigits(value))}</span>
            <small>{def.unit}</small>
          </div>
          {showRial && rial != null && (
            <div className="quote-rial">
              معادل ریالی: <span className="mono">{fmtNum(rial)}</span> ریال
            </div>
          )}
          {showRial && tomanEq != null && (
            <div className="quote-rial">
              معادل: <span className="mono">{fmtNum(tomanEq)}</span> تومان · <span className="mono">{fmtNum(tomanEq * 10)}</span> ریال
            </div>
          )}
          {stale && (
            <div className="quote-warn">آخرین مقدار ذخیره‌شده نمایش داده می‌شود (به‌روزرسانی زنده در دسترس نیست)</div>
          )}
          <div className="quote-spark">
            <Sparkline values={spark} height={36} color={change24 == null ? 'var(--ac)' : change24 >= 0 ? 'var(--ok)' : 'var(--bad)'} />
          </div>
          <div className="quote-meta">
            <span>منبع: {sourceName(quote.source)}</span>
            <span>
              <Icon name="calendar" size={12} />
              {fmtClock(quote.ts)} · {fmtAgo(quote.ts)}
            </span>
            <span className="ltr">{quote.currency}</span>
          </div>
        </>
      ) : (
        <>
          <div className="quote-price"><span style={{ color: 'var(--muted)' }}>—</span></div>
          <div className="quote-spark"><Sparkline values={[]} height={36} /></div>
          <div className="quote-meta">
            <span>قیمت زنده در دسترس نیست</span>
            <span>واحد: {def.unit}</span>
          </div>
        </>
      )}
    </div>
  )
}
