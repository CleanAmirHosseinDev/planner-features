import type { DailyItem } from '../ports/storage'
import type { GymData, GymSettings } from '../types'
import { addDaysISO } from './jalali'
import { gymAgg, aggSummary, lastWeight, GYM_DAYS } from './gymEngine'

export const CAT_WEIGHTS: Record<string, number> = {
  work: 1.3, gym: 1.2, uni: 1.2, study: 1.2,
  family: 1.0, health: 1.0, rest: 0.8
}

export function catWeight(id: string): number {
  return CAT_WEIGHTS[id] ?? 1
}

export interface CatDayStat {
  id: string
  total: number
  done: number
  pct: number
  weight: number
}

export interface DayUsefulness {
  score: number | null
  doneCount: number
  totalCount: number
  byCat: CatDayStat[]
}

export function dayUsefulness(items: DailyItem[], done: Record<string, boolean>): DayUsefulness {
  if (!items.length) return { score: null, doneCount: 0, totalCount: 0, byCat: [] }
  let wSum = 0
  let wDone = 0
  let doneCount = 0
  const map = new Map<string, { total: number; done: number }>()
  for (const it of items) {
    const w = catWeight(it.category)
    wSum += w
    const e = map.get(it.category) ?? { total: 0, done: 0 }
    e.total += 1
    if (done[it.id]) {
      e.done += 1
      wDone += w
      doneCount += 1
    }
    map.set(it.category, e)
  }
  const byCat = [...map.entries()].map(([id, e]) => ({
    id,
    total: e.total,
    done: e.done,
    pct: Math.round(e.done / e.total * 100),
    weight: catWeight(id)
  }))
  return { score: Math.round(wDone / wSum * 100), doneCount, totalCount: items.length, byCat }
}

export interface CatRhythm {
  categoryId: string
  daysTracked: number
  total: number
  done: number
  pct: number | null
  recentPct: number | null
  prevPct: number | null
  trendPerMonth: number
}

export function categoryRhythm(
  items: DailyItem[],
  records: Record<string, { done: Record<string, boolean> }>,
  categoryId: string,
  today: string,
  windowDays = 28
): CatRhythm {
  const mid = addDaysISO(today, -14)
  let total = 0
  let done = 0
  let daysTracked = 0
  let rTotal = 0
  let rDone = 0
  let pTotal = 0
  let pDone = 0
  for (let i = windowDays - 1; i >= 0; i--) {
    const day = addDaysISO(today, -i)
    const dayItems = items.filter(it => it.date === day && it.category === categoryId)
    if (!dayItems.length) continue
    daysTracked += 1
    const rec = records[day]
    const d = dayItems.filter(it => rec?.done[it.id]).length
    total += dayItems.length
    done += d
    if (day >= mid) { rTotal += dayItems.length; rDone += d }
    else { pTotal += dayItems.length; pDone += d }
  }
  const recentPct = rTotal ? Math.round(rDone / rTotal * 100) : null
  const prevPct = pTotal ? Math.round(pDone / pTotal * 100) : null
  const trendPerMonth = recentPct != null && prevPct != null ? (recentPct - prevPct) * 2 : 0
  return {
    categoryId,
    daysTracked,
    total,
    done,
    pct: total ? Math.round(done / total * 100) : null,
    recentPct,
    prevPct,
    trendPerMonth
  }
}

export interface CatProjection {
  categoryId: string
  rhythm: number | null
  trendPerMonth: number
  in1Month: number | null
  in3Months: number | null
  monthsToGoal: number | null
  note: string
}

const clampPct = (v: number): number => Math.max(0, Math.min(100, Math.round(v)))

export function projectCategory(r: CatRhythm): CatProjection {
  if (r.pct == null) {
    return { categoryId: r.categoryId, rhythm: null, trendPerMonth: 0, in1Month: null, in3Months: null, monthsToGoal: null, note: 'در 28 روز اخیر آیتمی برای این دسته ثبت نشده' }
  }
  const in1Month = clampPct(r.pct + r.trendPerMonth)
  const in3Months = clampPct(r.pct + r.trendPerMonth * 3)
  if (r.pct >= 100) {
    return { categoryId: r.categoryId, rhythm: r.pct, trendPerMonth: r.trendPerMonth, in1Month, in3Months, monthsToGoal: 0, note: 'این دسته کامل است — همین منوال را حفظ کن' }
  }
  if (r.trendPerMonth > 0.5) {
    const monthsToGoal = Math.ceil((100 - r.pct) / r.trendPerMonth)
    return { categoryId: r.categoryId, rhythm: r.pct, trendPerMonth: r.trendPerMonth, in1Month, in3Months, monthsToGoal, note: `با همین شیب (${r.trendPerMonth}٪ در ماه) حدود ${monthsToGoal} ماه دیگر به 100٪ می‌رسی` }
  }
  if (r.trendPerMonth < -0.5) {
    return { categoryId: r.categoryId, rhythm: r.pct, trendPerMonth: r.trendPerMonth, in1Month, in3Months, monthsToGoal: null, note: 'ریتم نزولی است — با همین منوال به 100٪ نمی‌رسی؛ اول ریتم را ثابت کن' }
  }
  return { categoryId: r.categoryId, rhythm: r.pct, trendPerMonth: r.trendPerMonth, in1Month, in3Months, monthsToGoal: null, note: 'ریتم ثابت است — برای رسیدن به 100٪ باید انجام روزانه را بالا ببری' }
}

export interface MissedItem {
  id: string
  title: string
  date: string
}

export interface CategoryEffort {
  categoryId: string
  trackedDays: number
  total: number
  done: number
  completionPct: number | null
  activeDays: number
  consistencyPct: number | null
  recentTotal: number
  recentDone: number
  recentPct: number | null
  effort: number | null
  missed: MissedItem[]
  missedPerWeek: number | null
}

export function categoryEffort(
  items: DailyItem[],
  records: Record<string, { done: Record<string, boolean> }>,
  categoryId: string,
  today: string,
  windowDays = 28
): CategoryEffort {
  const recentFrom = addDaysISO(today, -6)
  let total = 0
  let done = 0
  let trackedDays = 0
  let activeDays = 0
  let recentTotal = 0
  let recentDone = 0
  const missed: MissedItem[] = []
  for (let i = windowDays - 1; i >= 0; i--) {
    const day = addDaysISO(today, -i)
    const isRecent = day >= recentFrom
    const dayItems = items.filter(it => it.date === day && it.category === categoryId)
    if (!dayItems.length) continue
    trackedDays += 1
    const rec = records[day]
    let dayDone = 0
    for (const it of dayItems) {
      total += 1
      if (isRecent) recentTotal += 1
      if (rec?.done[it.id]) {
        done += 1
        dayDone += 1
        if (isRecent) recentDone += 1
      } else {
        missed.push({ id: it.id, title: it.title, date: day })
      }
    }
    if (dayDone > 0) activeDays += 1
  }
  missed.sort((a, b) => b.date.localeCompare(a.date))
  const completionPct = total ? Math.round(done / total * 100) : null
  const consistencyPct = trackedDays ? Math.round(activeDays / trackedDays * 100) : null
  const recentPct = recentTotal ? Math.round(recentDone / recentTotal * 100) : null
  let effort: number | null = null
  if (completionPct != null) {
    const cons = consistencyPct ?? 0
    effort = recentPct != null
      ? Math.round(0.5 * completionPct + 0.3 * cons + 0.2 * recentPct)
      : Math.round((0.5 * completionPct + 0.3 * cons) / 0.8)
  }
  const missedPerWeek = total ? Math.round(missed.length / (windowDays / 7) * 10) / 10 : null
  return {
    categoryId, trackedDays, total, done, completionPct, activeDays, consistencyPct,
    recentTotal, recentDone, recentPct, effort, missed, missedPerWeek
  }
}

export function effortLevel(e: number): string {
  if (e >= 85) return 'سخت‌کوش'
  if (e >= 70) return 'خوب'
  if (e >= 50) return 'متوسط'
  if (e >= 30) return 'کم'
  return 'خیلی کم'
}

export function gapAdvice(e: CategoryEffort, p: CatProjection): string[] {
  if (e.effort == null || p.rhythm == null) return ['در 28 روز اخیر آیتمی برای این دسته ثبت نشده']
  const out: string[] = []
  if (e.missed.length) {
    out.push(`${e.missed.length} کار انجام‌نشده در 28 روز — هفته‌ای حدود ${e.missedPerWeek} مورد جا می‌ماند؛ انجام همان‌ها اولین قدم است`)
  } else {
    out.push('همهٔ آیتم‌های این بازه انجام شده — چیزی جا نیمانده')
  }
  if (p.monthsToGoal != null && p.monthsToGoal > 0) {
    out.push(`با شیب فعلی (${p.trendPerMonth}٪ در ماه) حدود ${p.monthsToGoal} ماه تا 100٪ فاصله داری`)
  } else if (p.trendPerMonth < -0.5) {
    out.push('روند نزولی است — تا وقتی ریتم بالا نیاید به هدف نمی‌رسی')
  } else {
    out.push('ریتم ثابت است — برای رسیدن به 100٪ باید اجرای روزانه را بالا ببری')
  }
  if (e.recentPct != null && e.recentPct < 50) {
    out.push('7 روز اخیر زیر 50٪ است — ریتم فعلی افتاده؛ اول همین هفته را جبران کن')
  }
  return out
}

export interface GymProjection {
  plannedPerWeek: number
  actualPerWeek: number | null
  consistency: number | null
  nutritionFactor: number
  recoveryFactor: number
  hasNutritionData: boolean
  hasRecoveryData: boolean
  baseRateKgMonth: number
  monthlyGainKg: number | null
  currentWeight: number | null
  startWeight: number | null
  monthsTracked: number | null
  expectedGainSoFar: number | null
  actualGainSoFar: number | null
  weightIn1Month: number | null
  weightIn3Months: number | null
  weightIn6Months: number | null
  weeksToTarget: number | null
  targetWeight: number | null
  avgWeeklyVolumeKg: number | null
  monthlyVolumeKg: number | null
  notes: string[]
}

const BASE_RATE_KG_MONTH: Record<string, number> = { novice: 0.4, intermediate: 0.2, advanced: 0.1 }

export function gymProjection(gym: GymData, settings: GymSettings, today: string): GymProjection {
  const plannedPerWeek = GYM_DAYS.length
  const from = addDaysISO(today, -27)
  const sessions = Object.values(gym.sessions ?? {}).filter(s => s.day >= from && s.day <= today && (s.vol ?? 0) > 0)
  const actualPerWeek = sessions.length ? Math.round(sessions.length / 4 * 10) / 10 : null
  const consistency = actualPerWeek != null ? Math.min(1, actualPerWeek / plannedPerWeek) : null

  const agg = aggSummary(gymAgg(gym, 'weekly', 4, today))
  const hasNutritionData = agg.mealsPct != null
  const hasRecoveryData = agg.rec != null
  const nutritionFactor = hasNutritionData ? (agg.mealsPct as number) / 100 : 0.85
  const recoveryFactor = hasRecoveryData ? (agg.rec as number) / 100 : 0.9

  const exp = gym.base?.exp ?? 'intermediate'
  const baseRate = BASE_RATE_KG_MONTH[exp] ?? 0.2
  const monthlyGainKg = consistency != null ? Math.round(baseRate * consistency * nutritionFactor * recoveryFactor * 100) / 100 : null

  const currentWeight = lastWeight(gym.base ?? {}, gym.measurements ?? []) ?? null
  const withWt = (gym.measurements ?? []).filter(m => m.wt != null)
  const startWeight = withWt.length ? withWt[0].wt ?? null : gym.base?.wt ?? null

  const firstSession = Object.values(gym.sessions ?? {}).filter(s => (s.vol ?? 0) > 0).map(s => s.day).sort()[0]
  const anchors = [settings.startDate, firstSession].filter((x): x is string => !!x).sort()
  const anchor = anchors[0]
  let monthsTracked: number | null = null
  if (anchor) {
    const days = Math.max(0, Math.round((Date.parse(today) - Date.parse(anchor)) / 86400000))
    monthsTracked = Math.round(days / 30.44 * 10) / 10
  }

  const expectedGainSoFar = monthlyGainKg != null && monthsTracked != null ? Math.round(monthlyGainKg * monthsTracked * 10) / 10 : null
  const actualGainSoFar = currentWeight != null && startWeight != null ? Math.round((currentWeight - startWeight) * 10) / 10 : null

  const project = (months: number): number | null =>
    currentWeight != null && monthlyGainKg != null ? Math.round((currentWeight + monthlyGainKg * months) * 10) / 10 : null

  const targetWeight = settings.targetWeight ?? null
  let weeksToTarget: number | null = null
  if (targetWeight != null && currentWeight != null && monthlyGainKg != null && monthlyGainKg > 0.01 && targetWeight > currentWeight) {
    weeksToTarget = Math.ceil((targetWeight - currentWeight) / monthlyGainKg * 4.33)
  }

  const vol28 = sessions.reduce((s, x) => s + (x.vol ?? 0), 0)
  const avgWeeklyVolumeKg = sessions.length ? Math.round(vol28 / 4) : null
  const monthlyVolumeKg = avgWeeklyVolumeKg != null ? Math.round(avgWeeklyVolumeKg * 4.33) : null

  const notes: string[] = []
  if (actualPerWeek == null) notes.push('در ۲۸ روز اخیر سشن ثبت‌شده‌ای نداری — پیش‌بینی رشد صفر است؛ اول سشن‌ها را پر کن.')
  if (!hasNutritionData) notes.push('دادهٔ وعده‌های غذایی ثبت نشده — ضریب تغذیه ۰٫۸۵ در نظر گرفته شد؛ وعده‌ها را در سشن ثبت کن تا دقیق‌تر شود.')
  if (!hasRecoveryData) notes.push('دادهٔ ریکاوری ثبت نشده — ضریب ریکاوری ۰٫۹ در نظر گرفته شد.')
  if (consistency != null && consistency < 0.5) notes.push('ریتم حضور زیر ۵۰٪ است — اول تداوم را بالا ببر؛ رشد با ریتم متناسب مقیاس می‌شود.')
  if (expectedGainSoFar != null && actualGainSoFar != null && monthsTracked != null && monthsTracked >= 1 && actualGainSoFar < expectedGainSoFar * 0.5) {
    notes.push('رشد واقعی کمتر از نصفِ انتظار است — پروتئین/مازاد کالری، خواب و تداوم سشن‌ها را چک کن.')
  }
  notes.push('این برآورد مدل فیزیولوژیک تمرین طبیعی است (نرخ رشد استاندارد بر پایهٔ سطح تجربه) و اثر داروها را مدل نمی‌کند — با پزشک هماهنگ باشد.')

  return {
    plannedPerWeek, actualPerWeek, consistency, nutritionFactor, recoveryFactor,
    hasNutritionData, hasRecoveryData, baseRateKgMonth: baseRate, monthlyGainKg,
    currentWeight, startWeight, monthsTracked, expectedGainSoFar, actualGainSoFar,
    weightIn1Month: project(1), weightIn3Months: project(3), weightIn6Months: project(6),
    weeksToTarget, targetWeight, avgWeeklyVolumeKg, monthlyVolumeKg, notes
  }
}