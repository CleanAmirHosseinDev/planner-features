import { toFaDigits } from './jalali'

export const TUMAN_PER_RIAL = 10

// All amounts stored as INTEGER RIAL. Toman = Rial / 10.
export function tomanToRial(t: number): number {
  return Math.round(t * 10)
}

export function rialToToman(r: number): number {
  return Math.round(r / 10)
}

export function unitLabel(unit: 'toman' | 'rial' = 'toman'): string {
  return unit === 'rial' ? 'ریال' : 'تومان'
}

/** عدد با جداکنندهٔ هزارگان و ارقام فارسی */
export function faNum(n: number, maxDigits = 0): string {
  const x = Number.isFinite(n) ? n : 0
  return toFaDigits(x.toLocaleString('en-US', { maximumFractionDigits: maxDigits }))
}

/** مبلغ ریالی را به واحد انتخاب‌شده (تومان یا ریال) با جداکننده و برچسب واحد برمی‌گرداند */
export function fmtRial(r: number, unit: 'toman' | 'rial' = 'toman'): string {
  if (unit === 'rial') {
    return `${toFaDigits(Math.round(r).toLocaleString('en-US'))} ریال`
  }
  const t = Math.round(r / 10)
  return `${toFaDigits(t.toLocaleString('en-US'))} تومان`
}

/** مبلغ فشرده بر حسب میلیون، همراه با نام واحد */
export function fmtMillion(r: number, unit: 'toman' | 'rial' = 'toman'): string {
  // 1 million toman = 1e7 rial
  const m = unit === 'rial' ? r / 1e7 : r / 1e6
  const txt = m.toFixed(1).replace(/\.0$/, '')
  return `${toFaDigits(txt)} میلیون ${unitLabel(unit)}`
}

export function pct(part: number, total: number): number {
  if (total === 0) return 0
  return Math.round((part / total) * 100)
}
