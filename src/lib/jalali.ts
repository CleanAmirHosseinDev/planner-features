import type { JalaliDate } from '../types'

const FA_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']
const FA_WEEK = ['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه']
const FA_DIGITS = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹']

export function toFaDigits(s: string | number): string {
  return String(s).replace(/[0-9]/g, d => FA_DIGITS[+d])
}

export function jalaliIsLeap(jy: number): boolean {
  return (((jy + 9) * 8 + 3) % 33) < 8
}

export function jalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  return jalaliIsLeap(jy) ? 30 : 29
}

// --- Gregorian <-> days since 1970-01-01 (Howard Hinnant civil algorithms) ---
function gregToDays(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const mp = m + (m > 2 ? -3 : 9)
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

function daysToGreg(z: number): { y: number; m: number; d: number } {
  const z1 = z + 719468
  const era = Math.floor(z1 / 146097)
  const doe = z1 - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  let y = yoe + era * 400
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp + (mp < 10 ? 3 : -9)
  // ژانویه و فوریه سال شمسیِ بعدی‌اند (الگوریتم Hinnant) — بدون این تصحیح،
  // تاریخ‌های دی/بهمن با سال یک‌ساله اشتباه برمی‌گردند.
  y += m <= 2 ? 1 : 0
  return { y, m, d }
}

// --- Jalali year start (days since epoch) via anchor 1400/1/1 = 2021-03-21 ---
const REF_JY = 1400
const REF_Z = gregToDays(2021, 3, 21)

function jalaliYearStart(jy: number): number {
  let z = REF_Z
  const y = REF_JY
  if (jy >= y) {
    for (let i = y; i < jy; i++) z += jalaliIsLeap(i) ? 366 : 365
  } else {
    for (let i = y - 1; i >= jy; i--) z -= jalaliIsLeap(i) ? 366 : 365
  }
  return z
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const z = gregToDays(gy, gm, gd)
  let jy = REF_JY + Math.floor((z - REF_Z) / 365.25)
  while (jalaliYearStart(jy + 1) <= z) jy++
  while (jalaliYearStart(jy) > z) jy--
  let rem = z - jalaliYearStart(jy)
  let jm = 1
  while (jm <= 12 && rem >= jalaliMonthDays(jy, jm)) {
    rem -= jalaliMonthDays(jy, jm)
    jm++
  }
  return { year: jy, month: jm, day: rem + 1 }
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): { y: number; m: number; d: number } {
  let z = jalaliYearStart(jy)
  for (let m = 1; m < jm; m++) z += jalaliMonthDays(jy, m)
  z += jd - 1
  return daysToGreg(z)
}

export function dateToJalali(iso: string): JalaliDate {
  const [y, m, d] = iso.split('-').map(Number)
  return gregorianToJalali(y, m, d)
}

export function jalaliToISO(jy: number, jm: number, jd: number): string {
  const g = jalaliToGregorian(jy, jm, jd)
  return `${g.y}-${String(g.m).padStart(2, '0')}-${String(g.d).padStart(2, '0')}`
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatJalali(j: JalaliDate): string {
  return `${toFaDigits(j.day)} ${FA_MONTHS[j.month - 1]} ${toFaDigits(j.year)}`
}

export function jalaliWeekday(j: JalaliDate): number {
  const g = jalaliToGregorian(j.year, j.month, j.day)
  return new Date(g.y, g.m - 1, g.d).getDay()
}

export function jalaliWeekdayName(j: JalaliDate): string {
  return FA_WEEK[jalaliWeekday(j)]
}

export function addDaysJalali(j: JalaliDate, days: number): JalaliDate {
  const g = jalaliToGregorian(j.year, j.month, j.day)
  const dt = new Date(g.y, g.m - 1, g.d)
  dt.setDate(dt.getDate() + days)
  return gregorianToJalali(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

export function addDaysISO(iso: string, days: number): string {
  const j = addDaysJalali(dateToJalali(iso), days)
  return jalaliToISO(j.year, j.month, j.day)
}

export function isoWeekday(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function diffDays(a: JalaliDate, b: JalaliDate): number {
  const ga = jalaliToGregorian(a.year, a.month, a.day)
  const gb = jalaliToGregorian(b.year, b.month, b.day)
  return gregToDays(gb.y, gb.m, gb.d) - gregToDays(ga.y, ga.m, ga.d)
}

export function monthIndex(j: JalaliDate): number {
  return (j.year - 1400) * 12 + (j.month - 1)
}

export function monthIndexOfISO(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return monthIndex(gregorianToJalali(y, m, d))
}

export function currentMonthIndex(): number {
  const d = new Date()
  return monthIndex(gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()))
}

export function indexToJalali(idx: number): JalaliDate {
  return { year: Math.floor(idx / 12) + 1400, month: (idx % 12) + 1, day: 1 }
}

export function addMonthsJalali(j: JalaliDate, months: number): JalaliDate {
  let m = j.month - 1 + months
  let y = j.year
  while (m < 0) { m += 12; y-- }
  while (m > 11) { m -= 12; y++ }
  return { year: y, month: m + 1, day: Math.min(j.day, jalaliMonthDays(y, m + 1)) }
}

export const MONTHS_FA = FA_MONTHS
export const WEEK_FA = FA_WEEK
