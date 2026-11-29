import type { ReminderRule } from './reminderEngine'

// ICS generation for reminders (works with Apple Calendar)
export function toICS(rules: ReminderRule[], calendarTitle = 'سیستم زندگی'): string {
  const lines: string[] = []
  lines.push('BEGIN:VCALENDAR')
  lines.push('VERSION:2.0')
  lines.push('PRODID:-//LifeSystem//FA')
  lines.push('CALSCALE:GREGORIAN')
  lines.push(`X-WR-CALNAME:${escapeText(calendarTitle)}`)
  lines.push('METHOD:PUBLISH')

  let seq = 0
  for (const r of rules) {
    if (r.disabled) continue
    if (r.dateISO) {
      seq++
      lines.push('BEGIN:VEVENT')
      lines.push(`UID:ls-${r.id}-${seq}@lifesystem`)
      lines.push(`DTSTAMP:${stamp(new Date())}`)
      lines.push(`DTSTART;VALUE=DATE:${r.dateISO.replace(/-/g, '')}`)
      lines.push(`SUMMARY:${escapeText(r.title)}`)
      if (r.severity === 'critical') lines.push('X-ALARM:CRITICAL')
      for (const p of r.preDays ?? [3, 1, 0]) {
        lines.push('BEGIN:VALARM')
        lines.push('ACTION:DISPLAY')
        lines.push(`DESCRIPTION:${escapeText(r.title + ' — یادآوری ' + p + ' روز قبل')}`)
        lines.push(`TRIGGER:-P${p}D`)
        lines.push('END:VALARM')
      }
      lines.push('END:VEVENT')
    }
    if (r.weeklyOn !== undefined) {
      seq++
      lines.push('BEGIN:VEVENT')
      lines.push(`UID:ls-w-${r.id}-${seq}@lifesystem`)
      lines.push(`DTSTAMP:${stamp(new Date())}`)
      const dt = r.weeklyAt ? `${stampTime(r.weeklyAt)}` : 'T090000'
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${dayName(r.weeklyOn)}`)
      lines.push(`DTSTART:${nextOccurrence(r.weeklyOn, r.weeklyAt ?? '09:00')}${dt === 'T090000' ? '' : ''}`)
      lines.push(`SUMMARY:${escapeText(r.title)}`)
      lines.push('END:VEVENT')
    }
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

function nextOccurrence(weekday: number, at: string): string {
  const d = new Date()
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7))
  const [h, m] = at.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return `${stamp(d)}`
}

function stamp(d: Date): string {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}00Z`
}

function stampTime(at: string): string {
  const [h, m] = at.split(':').map(Number)
  return `T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`
}

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
function dayName(w: number): string {
  return DAYS[w] ?? 'MO'
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
}
