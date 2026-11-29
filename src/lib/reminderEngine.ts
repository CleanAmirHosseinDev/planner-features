import type { JalaliDate } from '../types'
import { dateToJalali, diffDays, addDaysJalali, formatJalali, jalaliToISO, jalaliToGregorian } from './jalali'

export type AlertSeverity = 'info' | 'warning' | 'critical'

export interface ReminderRule {
  id: string
  title: string
  severity: AlertSeverity
  // fires on a specific date
  dateISO?: string
  // fires daily at HH:MM
  dailyAt?: string
  // fires weekly on weekday (0=Sun..6=Sat)
  weeklyOn?: number
  weeklyAt?: string
  // days before dateISO to pre-notify
  preDays?: number[]
  person?: 'amir' | 'spouse' | 'shared'
  disabled?: boolean
}

export interface FiredAlert {
  ruleId: string
  title: string
  severity: AlertSeverity
  fireDateISO: string
  message: string
  dueDateISO?: string
  snoozeUntil?: string
}

// Determine which alerts fire on a given Jalali day
export function alertsForDay(rules: ReminderRule[], onISO: string): FiredAlert[] {
  const onJ = dateToJalali(onISO)
  const out: FiredAlert[] = []
  for (const r of rules) {
    if (r.disabled) continue
    if (r.dateISO) {
      const dueJ = dateToJalali(r.dateISO)
      const d = diffDays(onJ, dueJ) // positive if onJ before dueJ
      const pre = r.preDays ?? [3, 1, 0]
      if (pre.includes(d)) {
        out.push({
          ruleId: r.id,
          title: r.title,
          severity: d === 0 ? 'critical' : d <= 1 ? 'warning' : 'info',
          fireDateISO: onISO,
          dueDateISO: r.dateISO,
          message: d === 0
            ? `${r.title} — امروز سررسید است (${formatJalali(dueJ)})`
            : `${r.title} — تا سررسید ${d} روز مانده (${formatJalali(dueJ)})`
        })
      }
    }
    if (r.weeklyOn !== undefined) {
      const wd = weekdayOfJalali(onJ)
      if (wd === r.weeklyOn) {
        out.push({
          ruleId: r.id,
          title: r.title,
          severity: r.severity,
          fireDateISO: onISO,
          message: `${r.title} — یادآوری هفتگی`
        })
      }
    }
  }
  return out
}

// 0 = Sunday ... 6 = Saturday (JS getDay convention)
function weekdayOfJalali(j: JalaliDate): number {
  const g = jalaliToGregorian(j.year, j.month, j.day)
  return new Date(g.y, g.m - 1, g.d).getDay()
}

export function snooze(alert: FiredAlert, days: number): string {
  const j = dateToJalali(alert.fireDateISO)
  const nj = addDaysJalali(j, days)
  return jalaliToISO(nj.year, nj.month, nj.day)
}

