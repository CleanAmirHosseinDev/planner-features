import { describe, it, expect } from 'vitest'
import { toICS } from './ics'
import { alertsForDay, type ReminderRule } from './reminderEngine'

describe('ics', () => {
  it('produces valid VCALENDAR with VALARM', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'قسط وام', dateISO: '2026-12-01', severity: 'critical', preDays: [3, 1, 0] }
    ]
    const ics = toICS(rules)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('TRIGGER:-P3D')
  })

  it('skips disabled rules', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'x', dateISO: '2026-12-01', severity: 'info', disabled: true }
    ]
    const ics = toICS(rules)
    expect(ics).not.toContain('VEVENT')
  })
})

describe('reminderEngine', () => {
  it('fires on due date', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'ودیعه', dateISO: '2026-12-12', severity: 'critical', preDays: [3, 1, 0] }
    ]
    const a = alertsForDay(rules, '2026-12-12')
    expect(a).toHaveLength(1)
    expect(a[0].severity).toBe('critical')
  })

  it('fires 3 days before', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'ودیعه', dateISO: '2026-12-12', severity: 'critical', preDays: [3, 1, 0] }
    ]
    const a = alertsForDay(rules, '2026-12-09')
    expect(a).toHaveLength(1)
    expect(a[0].severity).toBe('info')
  })

  it('does not fire outside preDays', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'ودیعه', dateISO: '2026-12-12', severity: 'critical', preDays: [3, 1, 0] }
    ]
    const a = alertsForDay(rules, '2026-12-01')
    expect(a).toHaveLength(0)
  })

  it('respects disabled', () => {
    const rules: ReminderRule[] = [
      { id: 'r1', title: 'x', dateISO: '2026-12-12', severity: 'info', preDays: [0], disabled: true }
    ]
    const a = alertsForDay(rules, '2026-12-12')
    expect(a).toHaveLength(0)
  })
})
