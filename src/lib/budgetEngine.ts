export interface BudgetLine {
  category: string
  allocated: number
  actual: number
}

export interface BudgetResult {
  method: 'zero-based' | 'envelope' | '50-30-20' | 'pay-yourself-first'
  lines: BudgetLine[]
  totalAllocated: number
  totalActual: number
  unallocated: number
  deviations: { category: string; over: number }[]
  ok: boolean
}

export function zeroBased(income: number, lines: BudgetLine[]): BudgetResult {
  const totalAllocated = lines.reduce((s, l) => s + l.allocated, 0)
  const totalActual = lines.reduce((s, l) => s + l.actual, 0)
  const unallocated = income - totalAllocated
  const deviations = lines
    .filter(l => l.actual > l.allocated)
    .map(l => ({ category: l.category, over: l.actual - l.allocated }))
  return {
    method: 'zero-based',
    lines,
    totalAllocated,
    totalActual,
    unallocated,
    deviations,
    ok: Math.abs(unallocated) < 1000 && deviations.length === 0
  }
}

export function fiftyThirtyTwenty(income: number, actualNeeds: number, actualWants: number, actualSaving: number): BudgetResult {
  const needs = Math.round(income * 0.5)
  const wants = Math.round(income * 0.3)
  const saving = income - needs - wants
  const lines: BudgetLine[] = [
    { category: 'نیازها (۵۰٪)', allocated: needs, actual: actualNeeds },
    { category: 'خواسته‌ها (۳۰٪)', allocated: wants, actual: actualWants },
    { category: 'پس‌انداز/بدهی (۲۰٪)', allocated: saving, actual: actualSaving }
  ]
  const deviations = lines.filter(l => l.actual > l.allocated).map(l => ({ category: l.category, over: l.actual - l.allocated }))
  return { method: '50-30-20', lines, totalAllocated: income, totalActual: actualNeeds + actualWants + actualSaving, unallocated: 0, deviations, ok: deviations.length === 0 }
}

export function payYourselfFirst(income: number, savingPct: number, lines: BudgetLine[]): BudgetResult {
  const saving = Math.round(income * savingPct)
  const rest = income - saving
  const scaled = lines.map(l => ({ ...l, allocated: Math.round(l.allocated * (rest / Math.max(lines.reduce((s, x) => s + x.allocated, 0), 1))) }))
  scaled.push({ category: 'پس‌انداز اول', allocated: saving, actual: 0 })
  const result = zeroBased(income, scaled)
  return { ...result, method: 'pay-yourself-first' }
}

export function envelope(lines: BudgetLine[]): BudgetResult {
  const totalAllocated = lines.reduce((s, l) => s + l.allocated, 0)
  const totalActual = lines.reduce((s, l) => s + l.actual, 0)
  const deviations = lines.filter(l => l.actual > l.allocated).map(l => ({ category: l.category, over: l.actual - l.allocated }))
  return { method: 'envelope', lines, totalAllocated, totalActual, unallocated: 0, deviations, ok: deviations.length === 0 }
}
