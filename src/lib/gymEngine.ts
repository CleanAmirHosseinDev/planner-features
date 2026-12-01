import type {
  GymBase,
  Measurement,
  SessionRecord,
  Recovery,
  InjectionPlan,
  SupplementPlan,
  GymExercise
} from '../types'
import { EMPTY_GYM } from '../ports/storage'

// ---------- muscle-group minimum time (minutes) for aesthetics ----------
const GRP_T: Record<string, number> = {
  abs: 3, lowerback: 3, forearms: 2, traps: 1.5, neck: 1.5, rear: 1.5,
  inner: 1, calves: 1.5, shoulders: 1, arms: 2, quads: 1, hamstrings: 1,
  legs: 1, lats: 2, chest: 1, glutes: 1
}
export function exTime(sets: number, muscle: string): number {
  return sets * ((GRP_T[muscle] ?? 1.5) * 0.75 + 0.9)
}
export function est1rm(w: number, r: number): number {
  return w > 0 ? Math.round(w * (1 + r / 30)) : 0
}

// ---------- weekly split ----------
export interface SessionTemplate {
  name: string
  parts: string
  ex: { name: string; type: 'compound' | 'iso'; sets: number; range: [number, number]; muscle: string }[]
}
export const SESSIONS: Record<number, SessionTemplate> = {
  6: { name: 'شنبه — بالاتنه A', parts: 'سینه + زیربغل + بازو + شکم', ex: [
    { name: 'پرس سینه هالتر', type: 'compound', sets: 4, range: [6, 8], muscle: 'chest' },
    { name: 'بارفیکس / لت سیم‌کش', type: 'compound', sets: 4, range: [8, 10], muscle: 'lats' },
    { name: 'پرس بالاسینه دمبل', type: 'compound', sets: 3, range: [8, 10], muscle: 'chest' },
    { name: 'روئینگ تکیه‌گاه‌دار', type: 'compound', sets: 3, range: [8, 10], muscle: 'lats' },
    { name: 'نشر جانب', type: 'iso', sets: 3, range: [12, 15], muscle: 'shoulders' },
    { name: 'پشت‌بازو سیم‌کش', type: 'iso', sets: 3, range: [10, 12], muscle: 'triceps' },
    { name: 'جلوبازو هالتر EZ', type: 'iso', sets: 3, range: [8, 10], muscle: 'biceps' },
    { name: 'کرانچ سیم‌کش', type: 'iso', sets: 3, range: [12, 15], muscle: 'abs' }
  ]},
  0: { name: 'یکشنبه — پایین‌تنه A', parts: 'پا + ساق + شکم', ex: [
    { name: 'اسکات', type: 'compound', sets: 4, range: [6, 8], muscle: 'legs' },
    { name: 'پرس پا', type: 'compound', sets: 3, range: [10, 12], muscle: 'legs' },
    { name: 'ددلیفت رومانیایی', type: 'compound', sets: 3, range: [8, 10], muscle: 'glutes' },
    { name: 'جلو پا دستگاه', type: 'iso', sets: 3, range: [12, 15], muscle: 'quads' },
    { name: 'پشت پا نشسته', type: 'iso', sets: 3, range: [10, 12], muscle: 'hamstrings' },
    { name: 'ساق ایستاده', type: 'iso', sets: 4, range: [10, 15], muscle: 'calves' },
    { name: 'آویزان پا بالا / شکم سیم‌کش', type: 'iso', sets: 3, range: [12, 15], muscle: 'abs' }
  ]},
  2: { name: 'سه‌شنبه — بالاتنه B', parts: 'سرشانه + پشت‌شانه + کول + بازو + ساعد', ex: [
    { name: 'پرس سرشانه', type: 'compound', sets: 4, range: [6, 8], muscle: 'shoulders' },
    { name: 'رو کابل / تی‌بار', type: 'compound', sets: 4, range: [8, 10], muscle: 'lats' },
    { name: 'پرس سینه دمبل (شیب کم)', type: 'compound', sets: 3, range: [10, 12], muscle: 'chest' },
    { name: 'لت دست‌جمع / پول‌اور', type: 'compound', sets: 3, range: [10, 12], muscle: 'lats' },
    { name: 'ریورس فلای (پشت‌شانه)', type: 'iso', sets: 4, range: [12, 15], muscle: 'rear' },
    { name: 'شراگ دمبل (تراپز/کول)', type: 'iso', sets: 3, range: [10, 12], muscle: 'traps' },
    { name: 'جلوبازو چکشی + پشت‌بازو بالاسر', type: 'iso', sets: 3, range: [10, 12], muscle: 'arms' },
    { name: 'رِیست کِرل / معکوس (ساعد)', type: 'iso', sets: 3, range: [12, 15], muscle: 'forearms' }
  ]},
  3: { name: 'چهارشنبه — پایین‌تنه B', parts: 'پشت پا + فیله + ساق', ex: [
    { name: 'ددلیفت / تراپ‌بار', type: 'compound', sets: 3, range: [4, 6], muscle: 'glutes' },
    { name: 'هاک اسکات / جلو اسکات', type: 'compound', sets: 3, range: [8, 10], muscle: 'quads' },
    { name: 'لانج بلغاری', type: 'compound', sets: 3, range: [10, 10], muscle: 'legs' },
    { name: 'هیپ‌تراست', type: 'compound', sets: 3, range: [8, 12], muscle: 'glutes' },
    { name: 'پشت پا خوابیده', type: 'iso', sets: 3, range: [10, 12], muscle: 'hamstrings' },
    { name: 'هایپراکستنشن (فیله)', type: 'iso', sets: 3, range: [12, 15], muscle: 'lowerback' },
    { name: 'ساق نشسته', type: 'iso', sets: 4, range: [12, 15], muscle: 'calves' },
    { name: 'ادداکتور/اَبداکتور + چرخش سیم‌کش', type: 'iso', sets: 3, range: [12, 15], muscle: 'inner' }
  ]},
  5: { name: 'جمعه — شکم و فیله (خانه)', parts: 'شکم + فیله + ساعد', ex: [
    { name: 'پلانک', type: 'iso', sets: 3, range: [40, 60], muscle: 'abs' },
    { name: 'کرانچ', type: 'iso', sets: 3, range: [15, 20], muscle: 'abs' },
    { name: 'هایپراکستنشن', type: 'iso', sets: 3, range: [12, 15], muscle: 'lowerback' },
    { name: 'معکوس (ساعد)', type: 'iso', sets: 3, range: [12, 15], muscle: 'forearms' }
  ]}
}
// days of the week that have a gym session (0=Sun..6=Sat)
export const GYM_DAYS = [6, 0, 2, 3, 5]

export interface MiniTemplate { name: string; muscle: string; sets: number; range: [number, number]; rest: number }
export const MINI: MiniTemplate[] = [
  { name: 'کمک زیربغل (Low Pulley)', muscle: 'lats', sets: 2, range: [10, 12], rest: 60 },
  { name: 'فلای زیربغل (Cable)', muscle: 'lats', sets: 2, range: [12, 15], rest: 60 },
  { name: 'هایپراکستنشن', muscle: 'lowerback', sets: 3, range: [12, 15], rest: 45 },
  { name: 'شراگ', muscle: 'traps', sets: 3, range: [10, 12], rest: 60 },
  { name: 'رِیست کِرل', muscle: 'forearms', sets: 3, range: [12, 15], rest: 45 },
  { name: 'کِرل معکوس', muscle: 'forearms', sets: 3, range: [12, 15], rest: 45 },
  { name: 'گردن دمبل (جلو)', muscle: 'neck', sets: 3, range: [12, 15], rest: 45 },
  { name: 'گردن سیم‌کش', muscle: 'neck', sets: 3, range: [12, 15], rest: 45 },
  { name: 'فلای پشت‌شانه', muscle: 'rear', sets: 3, range: [12, 15], rest: 45 },
  { name: 'نشر جانب دمبل', muscle: 'shoulders', sets: 3, range: [12, 15], rest: 60 },
  { name: 'جلوبازو چکشی', muscle: 'biceps', sets: 3, range: [10, 12], rest: 60 },
  { name: 'پشت‌بازو کابل', muscle: 'triceps', sets: 3, range: [10, 12], rest: 60 }
]

// ---------- meals ----------
export const MEALS_GYM = ['صبحانه', 'میان‌وعدهٔ صبح', 'ناهار', 'پیش‌تمرین', 'شام بعد باشگاه', 'قبل خواب']
export const MEALS_REST = ['صبحانه', 'میان‌وعدهٔ صبح', 'ناهار', 'میان‌وعدهٔ عصر', 'شام', 'قبل خواب']

// ---------- supplements & injections (patterns; doses are physician-set) ----------
export const SUPPLEMENTS: SupplementPlan[] = [
  { name: 'کراتین مونوهیدرات', day: 'هر روز', slot: 'بعد از تمرین (روز باشگاه) یا با شام — ۱۹:۳۰', dose: '۳–۵ گرم', note: 'با مایعات کافی؛ روزی یک‌بار ثابت' },
  { name: 'امگا۳', day: 'هر روز', slot: 'با ناهار — ۱۲:۳۰', dose: '۱–۲ کپسول', note: 'چربی ناهار جذبش را بالا می‌برد' },
  { name: 'ویتامین D3', day: 'هر روز', slot: 'با ناهار — ۱۲:۳۰', dose: 'طبق آزمایش (معمولا‌ً ۱۰۰۰–۲۰۰۰ IU)', note: 'چربی‌محلول؛ دوز با آزمایش تنظیم' },
  { name: 'ویتامین C', day: 'هر روز', slot: 'با صبحانه — ۰۷:۲۵', dose: '۲۰۰–۵۰۰ mg', note: 'آسیب‌پذیر حرارت؛ با غذای گرم نخور' },
  { name: 'B-کمپلکس', day: 'هر روز', slot: 'با صبحانه — ۰۷:۲۵', dose: '۱ کپسول', note: 'صبح بخور (شب خواب را بر هم می‌زند)' }
]
export const INJECTIONS: InjectionPlan[] = [
  { name: 'سوستانون (Propionate)', pattern: 'هر ۲ روز', days: [6, 1, 3, 5], time: '۲۱:۰۰', note: 'نیمه‌عمر کوتاه؛ چرخش محل تزریق؛ شب‌ها مناسب‌تر', dose: 'دوز را پزشک تعیین می‌کند' },
  { name: 'استرویید (M10، 10mg/ml)', pattern: '۱ تزریق در هفته', days: [6], time: '۲۰:۰۰', note: 'حجم ۱۰ ml = سرنج ۱۰cc؛ از دوز خودسرانه پرهیز', dose: 'بر حسب ml/mg — با پزشک' },
  { name: 'وینستروزول (Winny)', pattern: '۱ تزریق در هفته', days: [1], time: '۲۰:۰۰', note: 'فاصله ۵–۷ روز با سایر‌ها', dose: 'با پزشک' }
]

// ---------- build a session skeleton from the template for a weekday ----------
export function buildSession(dayISO: string, weekday: number): SessionRecord {
  const t = SESSIONS[weekday] ?? SESSIONS[6]
  const ex: GymExercise[] = t.ex.map(e => ({
    name: e.name,
    type: e.type,
    sets: e.sets,
    range: e.range,
    muscle: e.muscle,
    rest: e.type === 'compound' ? 120 : 75,
    rows: Array.from({ length: e.sets }, () => ({ w: 0, r: 0, rir: 2 }))
  }))
  return { day: dayISO, ex, mini: [], vol: 0, dur: Math.round(ex.reduce((s, e) => s + exTime(e.sets, e.muscle), 0)) }
}

export function recomputeSession(rec: SessionRecord): void {
  let vol = 0
  for (const e of rec.ex) {
    for (const r of e.rows) if (r.w > 0 && r.r > 0) vol += r.w * r.r
    const best = e.rows.reduce((m, r) => Math.max(m, est1rm(r.w, r.r)), 0)
    if (best > (e.pr ?? 0)) e.pr = best
  }
  rec.vol = vol
}

// ---------- body composition ----------
export function lastWeight(base: GymBase, measurements: Measurement[]): number | undefined {
  for (let i = measurements.length - 1; i >= 0; i--) if (measurements[i].wt) return measurements[i].wt
  return base.wt
}
export function bmi(base: GymBase, weight?: number): number | null {
  const w = weight ?? lastWeight(base, [])
  return base.ht && w ? w / ((base.ht / 100) ** 2) : null
}
export function estFat(base: GymBase, waist?: number, belly?: number): number | null {
  const h = base.ht
  if (!h) return null
  const ag = base.age ?? 0
  const sex = base.sex ?? 'male'
  const b = (sex === 'male' ? 49.27 : 10.94) - (sex === 'male' ? 0.1006 : 0.1393) * ag
  if (sex === 'male') {
    const bm = bmi(base)
    if (!bm) return null
    const p = 1.2 * bm - 0.16 * ag + b
    return Math.max(1, Math.min(70, p))
  }
  const w = belly ?? waist
  if (!w) return null
  const p = w * 0.74 - 0.063 * h + b
  return Math.max(1, Math.min(70, p))
}

// ---------- nutrition targets ----------
export function nutrition(base: GymBase) {
  const wt = lastWeight(base, []) ?? 70
  const bmr = (base.sex === 'female' ? -161 : 5)
  const baseM = 10 * wt + 6.25 * (base.ht ?? 175) - 5 * (base.age ?? 28) + bmr
  const tdee = baseM * (base.act ?? 1.55)
  const goal = base.goal ?? 'bulking'
  const cal = goal === 'bulking' ? tdee + 300 : goal === 'cutting' ? tdee - 400 : tdee
  const prot = wt * (goal === 'cutting' ? 2.2 : 2.0)
  const fat = wt * 0.9
  const carb = Math.max(0, (cal - prot * 4 - fat * 9) / 4)
  return { tdee: Math.round(tdee), cal: Math.round(cal), prot: Math.round(prot), fat: Math.round(fat), carb: Math.round(carb) }
}

// ---------- recovery ----------
export function recScore(r?: Recovery): number | null {
  if (!r) return null
  let s = 50
  if (r.sleep) s += (r.sleep - 7) * 6
  if (r.energy) s += (r.energy - 5) * 4
  if (r.fatigue) s -= (r.fatigue - 5) * 5
  if (r.sore) s -= (r.sore - 5) * 3
  if (r.stress) s -= (r.stress - 5) * 3
  if (r.motiv) s += (r.motiv - 5) * 3
  return Math.max(0, Math.min(100, Math.round(s)))
}

// ---------- progression intelligence ----------
export function progressionIntel(recs: SessionRecord[]): string[] {
  const sorted = recs.slice().sort((a, b) => a.day.localeCompare(b.day))
  const done = sorted.filter(s => (s.vol ?? 0) > 0)
  if (done.length < 3) return ['برای هوش پیشرفت، حداقل ۳ سشن ثبت کن. بعد از آن پیشنهاد افزایش وزنه (Progressive Overload) و تشخیص Plateau فعال می‌شود.']
  const last3 = done.slice(-3)
  const vols = last3.map(s => s.vol ?? 0)
  const inc = vols[2] > vols[1] && vols[1] >= vols[0]
  const plateaus: string[] = []
  for (const s of last3) for (const e of s.ex) {
    const rows = e.rows.filter(r => r.w > 0 && r.r > 0)
    if (rows.length >= 3) {
      const ws = new Set(rows.map(r => r.w))
      const rs = new Set(rows.map(r => r.r))
      if (ws.size <= 1 && rs.size <= 1) plateaus.push(e.name)
    }
  }
  const out: string[] = []
  if (inc) out.push('در ۳ جلسهٔ اخیر حجم تمرینی صعودی بوده. اگر همهٔ ست‌ها به سقف تکرار رسیده، جلسهٔ بعد وزنه را ~۲٫۵٪ بالاتر ببر (مشروط به حفظ فرم).')
  else out.push('حجم تمرینی ۳ جلسهٔ اخیر نوسان/افت داشته. اول کیفیت ریکاوری و خواب را بررسی کن، بعد شدت را تنظیم کن.')
  if (plateaus.length) out.push('احتمال Plateau در: ' + [...new Set(plateaus)].slice(0, 3).join('، ') + ' (وزن و تکرار چند ست متوالی ثابت). پیشنهاد: تغییر فرم، افزودن رپ، یا کاهش موقت حجم.')
  out.push('این تحلیل بر پایهٔ دادهٔ خودت است؛ قبل از افزایش بیشتر حجم، ریکاوری را چک کن.')
  return out
}

// ---------- 4-week body analysis ----------
export function bodyAnalysis(measurements: Measurement[], goal: string): string {
  if (measurements.length < 2) return 'برای تحلیل، حداقل ۲ ثبت اندازه‌گیری لازم است.'
  const now = new Date()
  const cutoff = new Date(now)
  cutoff.setDate(now.getDate() - 28)
  const recent = measurements.filter(m => m.date >= toISO(cutoff))
  if (recent.length < 2) return 'برای تحلیل، حداقل ۲ ثبت در ۴ هفته اخیر لازم است.'
  const a = recent[0]
  const b = recent[recent.length - 1]
  const parts: string[] = []
  const dw = a.wt != null && b.wt != null ? b.wt - a.wt : undefined
  const da = a.arm != null && b.arm != null ? b.arm - a.arm : undefined
  const dwai = a.waist != null && b.waist != null ? b.waist - a.waist : undefined
  if (dw != null) parts.push('وزن ' + (dw >= 0 ? '+' : '') + fmt(dw) + ' کیلو')
  if (da != null) parts.push('دور بازو ' + (da >= 0 ? '+' : '') + fmt(da) + ' سانتی‌متر')
  if (dwai != null) parts.push('دور کمر ' + (Math.abs(dwai) < 0.5 ? 'تقریبا‌ً ثابت مانده' : (dwai >= 0 ? '+' : '') + fmt(dwai) + ' سانتی‌متر'))
  let concl = ''
  if (goal === 'bulking' && dw != null && dw > 0 && dwai != null && dwai < 0.5) concl = ' این تغییرات می‌تواند با افزایش وزن همراه با رشد عضلانی سازگار باشد، اما به‌تنهایی رشد عضله را اثبات نمی‌کند.'
  if (goal === 'bulking' && dw != null && dw > 0 && dwai != null && dwai > 1) concl = ' وزن و کمر هر دو بالا رفته؛ احتمال ترکیب رشد عضله + چربی. پروتئین و کالری را کنترل و تمرینات شکم را جدی بگیر.'
  if (goal === 'cutting' && dw != null && dw < 0 && dwai != null && dwai > 0.5) concl = ' وزن افتاده اما کمر بالا رفته؛ ممکن است عضله در حال از دست رفتن باشد. پروتئین و شدت تمرین را بالا ببر.'
  return parts.length ? 'در ۴ هفته اخیر: ' + parts.join('، ') + '.' + concl : ''
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function fmt(n: number): string {
  return Math.round(n * 10) / 10 + ''
}

export function defaultGymData() {
  return JSON.parse(JSON.stringify(EMPTY_GYM)) as typeof EMPTY_GYM
}

// ==================== blood / urine test analysis ====================
export interface TestRef {
  name: string
  fa: string
  unit: string
  lo: number
  hi: number
  critical?: boolean
}
// adult-male reference ranges (typical Iranian-lab abbreviations).
// For AAS monitoring the key ones (liver, Hct, lipids) are flagged.
export const BLOOD_REFS: TestRef[] = [
  { name: 'SGOT', fa: 'آست / SGOT (کبد)', unit: 'U/L', lo: 0, hi: 37, critical: true },
  { name: 'AST', fa: 'آست / AST (کبد)', unit: 'U/L', lo: 10, hi: 40, critical: true },
  { name: 'SGPT', fa: 'آلت / SGPT (کبد)', unit: 'U/L', lo: 0, hi: 41, critical: true },
  { name: 'ALT', fa: 'آلت / ALT (کبد)', unit: 'U/L', lo: 7, hi: 56, critical: true },
  { name: 'GGT', fa: 'GGT (کبد)', unit: 'U/L', lo: 9, hi: 48, critical: true },
  { name: 'Hct', fa: 'هماتوکریت', unit: '%', lo: 41, hi: 51, critical: true },
  { name: 'Hematocrit', fa: 'هماتوکریت', unit: '%', lo: 38.8, hi: 49.7, critical: true },
  { name: 'Hb', fa: 'هموگلوبین', unit: 'g/dL', lo: 13.5, hi: 17.5, critical: true },
  { name: 'Hemoglobin', fa: 'هموگلوبین', unit: 'g/dL', lo: 13.5, hi: 17.5, critical: true },
  { name: 'Testosterone', fa: 'تستوسترون', unit: 'ng/dL', lo: 270, hi: 1070 },
  { name: 'Cholesterol', fa: 'کلسترول کل', unit: 'mg/dL', lo: 125, hi: 200, critical: true },
  { name: 'LDL', fa: 'LDL (کلسترول بد)', unit: 'mg/dL', lo: 0, hi: 130, critical: true },
  { name: 'HDL', fa: 'HDL (کلسترول خوب)', unit: 'mg/dL', lo: 35, hi: 200 },
  { name: 'TG', fa: 'تری‌گلیسرید', unit: 'mg/dL', lo: 0, hi: 150, critical: true },
  { name: 'Triglycerides', fa: 'تری‌گلیسرید', unit: 'mg/dL', lo: 0, hi: 150, critical: true },
  { name: 'Cortisol', fa: 'کورتیزول', unit: 'ug/dL', lo: 6, hi: 18.4 },
  { name: 'Estradiol', fa: 'استرادیول', unit: 'pg/mL', lo: 11, hi: 44 },
  { name: 'PSA', fa: 'PSA', unit: 'ng/mL', lo: 0, hi: 4.0 },
  { name: 'TSH', fa: 'TSH', unit: 'mIU/L', lo: 0.4, hi: 4.5 },
  { name: 'Creatinine', fa: 'کراتینین', unit: 'mg/dL', lo: 0.6, hi: 1.4 },
  { name: 'FBS', fa: 'قند خون ناشتا (FBS)', unit: 'mg/dL', lo: 70, hi: 115 },
  { name: 'Glucose', fa: 'قند خون', unit: 'mg/dL', lo: 70, hi: 100 },
  { name: 'HbA1C', fa: 'HbA1c', unit: '%', lo: 4, hi: 5.6 },
  { name: 'Uric Acid', fa: 'اسید اوریک', unit: 'mg/dL', lo: 3.4, hi: 7.0 },
  { name: 'Urea', fa: 'اوره', unit: 'mg/dL', lo: 19, hi: 44 },
  { name: 'Ca', fa: 'کلسیم', unit: 'mg/dL', lo: 8.6, hi: 10.3 },
  { name: 'Vit D3', fa: 'ویتامین D', unit: 'ng/mL', lo: 30, hi: 100 },
  { name: 'D3', fa: 'ویتامین D', unit: 'ng/mL', lo: 30, hi: 100 }
]
export const URINE_REFS: TestRef[] = [
  { name: 'Protein', fa: 'پروتئین ادرار', unit: 'mg/dL', lo: 0, hi: 20, critical: true },
  { name: 'Glucose', fa: 'قند ادرار', unit: '', lo: 0, hi: 0, critical: true }
]

export interface TestFlag {
  name: string
  fa: string
  unit: string
  value: number
  lo: number
  hi: number
  status: 'low' | 'high' | 'ok' | 'crit-high' | 'crit-low'
}

export function classifyTest(ref: TestRef, value: number): TestFlag['status'] {
  if (value > ref.hi) return ref.critical ? 'crit-high' : 'high'
  if (value < ref.lo) return ref.critical ? 'crit-low' : 'low'
  return 'ok'
}

export function analyzeItems(items: { name: string; value: number; unit?: string }[]): TestFlag[] {
  const out: TestFlag[] = []
  for (const it of items) {
    const ref = BLOOD_REFS.find(r => it.name.toUpperCase() === r.name.toUpperCase())
      ?? URINE_REFS.find(r => it.name.toUpperCase() === r.name.toUpperCase())
    if (!ref) continue
    out.push({ name: ref.name, fa: ref.fa, unit: ref.unit, value: it.value, lo: ref.lo, hi: ref.hi, status: classifyTest(ref, it.value) })
  }
  return out
}

// human-readable summary + coaching implications (not medical advice)
export function testSummary(flags: TestFlag[]): string[] {
  if (!flags.length) return ['مورد قابل‌شناسایی از فهرست مرجع پیدا نشد؛ نتایج را دستی وارد کن تا تحلیل شود.']
  const out: string[] = []
  const liver = flags.filter(f => ['AST', 'ALT', 'GGT'].includes(f.name))
  if (liver.length) {
    const high = liver.filter(f => f.status === 'high' || f.status === 'crit-high')
    if (high.length) out.push(`آنزیم‌های کبدی بالا (آست/آلت/GGT: ${high.map(f => f.fa).join('، ')}). با مصرف استروئید احتمال آسیب کبدی بالا می‌رود؛ دوز را بازبینی و با پزشک مشورت کن.`)
    else out.push('آنزیم‌های کبدی در محدودهٔ طبیعی — نشانهٔ خوبی برای کبد.')
  }
  const hct = flags.find(f => f.name === 'Hematocrit')
  if (hct && (hct.status === 'high' || hct.status === 'crit-high')) out.push(`هماتوکریت بالا (${fmt(hct.value)}٪). ریسک غلظت خون/لخته افزایش می‌یابد؛ مایعات کافی و با پزشک پیگیری کن.`)
  const chol = flags.find(f => f.name === 'Total Cholesterol')
  const ldl = flags.find(f => f.name === 'LDL')
  if ((chol && (chol.status === 'high' || chol.status === 'crit-high')) || (ldl && (ldl.status === 'high' || ldl.status === 'crit-high'))) out.push('کلسترول کل و/یا LDL بالا. استروئیدها پروفایل چربی را بد می‌کنند؛ کربوهیدرات/چربی اشباع را کنترل و با پزشک مشورت کن.')
  const hdl = flags.find(f => f.name === 'HDL')
  if (hdl && hdl.status === 'low') out.push('HDL (کلسترول خوب) پایین. برای جبران، ورزش هوازی (پیاده‌روی) و امگا۳ را جدی بگیر.')
  const trig = flags.find(f => f.name === 'Triglycerides')
  if (trig && (trig.status === 'high' || trig.status === 'crit-high')) out.push(`تری‌گلیسرید بالا (${fmt(trig.value)}). قند/آلکوه/کربو فرایند را بکش.`)
  const test = flags.find(f => f.name === 'Testosterone')
  if (test) out.push(`تستوسترون: ${fmt(test.value)} (محدودهٔ طبیعی ${fmt(test.lo)}–${fmt(test.hi)}). با مصرف AAS معمولاً سرکوب می‌شود؛ قبل/بعد از دوره، PCT و آزمایش زیر نظر پزشک مهم است.`)
  const prot = flags.find(f => f.name === 'Protein')
  if (prot && (prot.status === 'high' || prot.status === 'crit-high')) out.push('پروتئین در ادرار بالاتر از حد معمول. با کراتین ممکن است طبیعی باشد ولی پیگیری لازم است.')
  const oks = flags.filter(f => f.status === 'ok').length
  out.unshift(`تفسیر: ${flags.length} شاخص بررسی شد — ${oks} در محدودهٔ طبیعی، ${flags.length - oks} نیاز به توجه. (این تفسیر عمومی است و جایگزین نظر پزشک نیست.)`)
  return out
}

// extract text from a PDF file in the browser via pdfjs-dist (digital PDFs only)
export async function extractPdfText(file: File): Promise<string> {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.mjs?url')
  GlobalWorkerOptions.workerSrc = worker.default
  const buf = await file.arrayBuffer()
  const doc = await getDocument({ data: buf }).promise
  let text = ''
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    text += content.items.map((it) => ('str' in it ? (it as { str: string }).str : '')).join(' ') + '\n'
  }
  return text
}

// parse extracted PDF text into numeric test items (best-effort, works on digital PDFs).
// Handles lab layout:  "NAME  VALUE  RANGE  UNIT". Names may be prefixed (LDL-c, HDL-c)
// or followed by a "*" flag; we capture the first number after the name token.
export function parseBloodTestText(text: string): { name: string; value: number; unit?: string }[] {
  const norm = text.replace(/[،٬]/g, ',')
  const out: { name: string; value: number; unit?: string }[] = []
  const seen = new Set<string>()
  for (const r of [...BLOOD_REFS, ...URINE_REFS]) {
    const esc = r.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // left boundary, optional -c suffix (LDL-c), optional * flag, then the number
    const re = new RegExp('(^|[^A-Za-z0-9])' + esc + '(?:-c)?\\*?\\s*([+-]?\\d+(?:\\.\\d+)?)', 'i')
    const m = re.exec(norm)
    if (!m) continue
    const value = parseFloat(m[2])
    if (!Number.isFinite(value) || value <= 0) continue
    if (seen.has(r.name)) continue
    seen.add(r.name)
    out.push({ name: r.name, value, unit: r.unit || undefined })
  }
  return out
}
