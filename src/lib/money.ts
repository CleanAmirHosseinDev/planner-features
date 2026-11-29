import { toFaDigits } from './jalali'

export const TUMAN_PER_RIAL = 10

// All amounts stored as INTEGER RIAL. Toman = Rial / 10.
export function tomanToRial(t: number): number {
  return Math.round(t * 10)
}

export function rialToToman(r: number): number {
  return Math.round(r / 10)
}

export function fmtRial(r: number, unit: 'toman' | 'rial' = 'toman'): string {
  if (unit === 'rial') {
    return toFaDigits(Math.round(r).toLocaleString('en-US'))
  }
  const t = Math.round(r / 10)
  return toFaDigits(t.toLocaleString('en-US'))
}

export function fmtMillion(r: number, unit: 'toman' | 'rial' = 'toman'): string {
  // 1 million toman = 1e7 rial
  const m = unit === 'rial' ? r / 1e7 : r / 1e6
  return toFaDigits(m.toFixed(1).replace(/\.0$/, '')) + ' میلیون'
}

export function pct(part: number, total: number): number {
  if (total === 0) return 0
  return Math.round((part / total) * 100)
}
