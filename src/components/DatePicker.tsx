import { useEffect, useMemo, useRef, useState } from 'react'
import {
  toFaDigits, todayISO, dateToJalali, formatJalali, jalaliToISO, jalaliMonthDays,
  jalaliWeekday, MONTHS_FA, addMonthsJalali,
} from '../lib/jalali'
import { Icon } from './Icon'

const WEEK_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']

/** تقویم شمسی زیبا برای انتخاب تاریخ — مقدار خروجی ISO میلادی (yyyy-mm-dd) */
export function DatePicker({ value, onChange, max, min, placeholder = 'انتخاب تاریخ', clearable, id }: {
  value: string
  onChange: (iso: string) => void
  max?: string
  min?: string
  placeholder?: string
  clearable?: boolean
  id?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const today = todayISO()
  const initial = useMemo(() => dateToJalali(value || today), [value, today])
  const [viewYM, setViewYM] = useState({ year: initial.year, month: initial.month })

  useEffect(() => {
    if (open) {
      const j = dateToJalali(value || today)
      setViewYM({ year: j.year, month: j.month })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const dim = jalaliMonthDays(viewYM.year, viewYM.month)
  const startCol = (jalaliWeekday({ year: viewYM.year, month: viewYM.month, day: 1 }) + 1) % 7
  const selectedJ = value ? dateToJalali(value) : null
  const todayJ = dateToJalali(today)

  const isoOf = (d: number) => jalaliToISO(viewYM.year, viewYM.month, d)
  const disabled = (iso: string) => (max != null && iso > max) || (min != null && iso < min)

  const pick = (iso: string) => {
    if (disabled(iso)) return
    onChange(iso)
    setOpen(false)
  }

  return (
    <div className="dp" ref={rootRef}>
      <button
        type="button"
        id={id}
        className={'dp-btn' + (open ? ' open' : '') + (!value ? ' empty' : '')}
        onClick={() => setOpen(o => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Icon name="calendar" size={15} />
        <span className="dp-value">{value ? formatJalali(dateToJalali(value)) : placeholder}</span>
        <Icon name="chevronDown" size={14} className="dp-caret" />
      </button>

      {open && (
        <div className="dp-pop" role="dialog" aria-label="انتخاب تاریخ">
          <div className="dp-head">
            <button type="button" className="dp-nav" onClick={() => setViewYM(v => ({ ...addMonthsJalali({ year: v.year, month: v.month, day: 1 }, -1), day: 1 }))} aria-label="ماه قبل">
              <Icon name="chevronRight" size={16} />
            </button>
            <div className="dp-title">
              <b>{MONTHS_FA[viewYM.month - 1]}</b>
              <span>{toFaDigits(viewYM.year)}</span>
            </div>
            <button type="button" className="dp-nav" onClick={() => setViewYM(v => ({ ...addMonthsJalali({ year: v.year, month: v.month, day: 1 }, 1), day: 1 }))} aria-label="ماه بعد">
              <Icon name="chevronLeft" size={16} />
            </button>
          </div>

          <div className="dp-grid dp-week">
            {WEEK_SHORT.map((d, i) => <span key={i} className="dp-wd">{d}</span>)}
          </div>

          <div className="dp-grid">
            {Array.from({ length: startCol }).map((_, i) => <span key={'b' + i} />)}
            {Array.from({ length: dim }).map((_, i) => {
              const d = i + 1
              const iso = isoOf(d)
              const isToday = todayJ.year === viewYM.year && todayJ.month === viewYM.month && todayJ.day === d
              const isSel = selectedJ?.year === viewYM.year && selectedJ?.month === viewYM.month && selectedJ?.day === d
              const dis = disabled(iso)
              return (
                <button
                  key={d}
                  type="button"
                  disabled={dis}
                  className={'dp-day' + (isSel ? ' sel' : '') + (isToday ? ' today' : '') + (dis ? ' dis' : '')}
                  onClick={() => pick(iso)}
                >
                  {toFaDigits(d)}
                </button>
              )
            })}
          </div>

          <div className="dp-foot">
            <button type="button" className="btn sm" onClick={() => pick(today)} disabled={disabled(today)}>امروز</button>
            {clearable && value && (
              <button type="button" className="btn sm ghost" onClick={() => { onChange(''); setOpen(false) }}>پاک کردن</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
