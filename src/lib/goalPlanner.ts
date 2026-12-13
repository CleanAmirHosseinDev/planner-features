import type { Goal } from '../types'
import { dateToJalali, monthIndex, addMonthsJalali, jalaliToISO } from './jalali'

export interface GoalPlan {
  goal: Goal
  targetInflationAdjusted: number
  monthsLeft: number
  requiredMonthly: number
  currentMonthly: number
  onTrack: boolean
  projectedDateISO: string
  gap: number
}

export function planGoal(g: Goal, inflationYearly: number, currentMonthlySaving: number): GoalPlan {
  const nowJ = dateToJalali(new Date().toISOString().slice(0, 10))
  const createJ = dateToJalali(g.createdAt)
  const deadJ = dateToJalali(g.deadline)
  const monthsSince = monthIndex(nowJ) - monthIndex(createJ)
  const monthsLeft = Math.max(0, monthIndex(deadJ) - monthIndex(nowJ))

  const mInf = Math.pow(1 + inflationYearly, 1 / 12) - 1
  const targetInflationAdjusted = Math.round(g.targetAmount * Math.pow(1 + mInf, monthsSince))
  const remaining = Math.max(targetInflationAdjusted - g.savedSoFar, 0)
  const requiredMonthly = monthsLeft > 0 ? Math.round(remaining / monthsLeft) : remaining
  const onTrack = currentMonthlySaving >= requiredMonthly
  const gap = requiredMonthly - currentMonthlySaving

  let proj = deadJ
  if (currentMonthlySaving > 0) {
    const monthsNeeded = Math.ceil(remaining / currentMonthlySaving)
    proj = addMonthsJalali(nowJ, monthsNeeded)
  }

  return {
    goal: g,
    targetInflationAdjusted,
    monthsLeft,
    requiredMonthly,
    currentMonthly: currentMonthlySaving,
    onTrack,
    projectedDateISO: jalaliToISO(proj.year, proj.month, proj.day),
    gap
  }
}

export function goalImpact(plans: GoalPlan[]): { goal: string; impact: number }[] {
  return plans.map(p => ({ goal: p.goal.title, impact: p.requiredMonthly }))
}

// ---------- simple progress (no monthly-savings / inflation math) ----------
export type GoalState = 'done' | 'ontrack' | 'behind' | 'overdue'

export interface GoalProgress {
  pct: number       // saved / target, capped at 100
  timePct: number   // elapsed share of the goal window
  remaining: number // RIAL left to reach the target
  state: GoalState
}

export function goalProgress(g: Goal, todayISOStr: string): GoalProgress {
  const pct = g.targetAmount > 0 ? Math.min(100, Math.round(g.savedSoFar / g.targetAmount * 100)) : 0
  const cJ = dateToJalali(g.createdAt)
  const dJ = dateToJalali(g.deadline)
  const tJ = dateToJalali(todayISOStr)
  const total = Math.max(1, monthIndex(dJ) - monthIndex(cJ))
  const elapsed = Math.max(0, Math.min(total, monthIndex(tJ) - monthIndex(cJ)))
  const timePct = Math.round(elapsed / total * 100)
  const remaining = Math.max(0, g.targetAmount - g.savedSoFar)
  let state: GoalState
  if (g.savedSoFar >= g.targetAmount) state = 'done'
  else if (monthIndex(tJ) > monthIndex(dJ)) state = 'overdue'
  else if (pct >= timePct) state = 'ontrack'
  else state = 'behind'
  return { pct, timePct, remaining, state }
}
