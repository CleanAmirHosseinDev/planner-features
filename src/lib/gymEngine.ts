import type {
  GymBase,
  GymData,
  Measurement,
  SessionRecord,
  Recovery,
  InjectionPlan,
  SupplementPlan,
  GymExercise
} from '../types'
import { EMPTY_GYM } from '../ports/storage'
import {
  addDaysISO, isoWeekday, dateToJalali, toFaDigits, MONTHS_FA,
  addMonthsJalali, jalaliToISO, jalaliMonthDays
} from './jalali'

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
export interface SessionExerciseInfo {
  name: string
  type: 'compound' | 'iso'
  sets: number
  range: [number, number]
  muscle: string
  section: 'main' | 'aesthetics'
  target: string   // عضلهٔ هدف
  desc: string     // توضیح علمی: چیست، به کجا فشار می‌آورد، چرا
  alt: string      // با چه چیزی جایگزین می‌شود
  superset?: string // پیشنهاد سوپرست
}

export interface SessionTemplate {
  name: string
  parts: string
  focus: string // هدف و منطق علمی روز
  ex: SessionExerciseInfo[]
}

// ۴ روز در هفته: شنبه/یکشنبه/سه‌شنبه/چهارشنبه — دوشنبه، پنجشنبه و جمعه استراحت
export const SESSIONS: Record<number, SessionTemplate> = {
  6: {
    name: 'شنبه — Upper A · بالاتنه',
    parts: 'سینه + پشت + سرشانه + بازو · زیبایی: کول',
    focus: 'تمرکز: سینه، پشت، سرشانه و بازو — دو هلِ سنگین (سینه و سرشانه) و کشش‌های عمقیِ زیربغل با حجمِ معقول؛ در انتها بازو با استراحتِ کوتاه‌تر.',
    ex: [
      { name: 'پرس سینه هالتر', type: 'compound', sets: 3, range: [6, 8], muscle: 'chest', section: 'main',
        target: 'سینهٔ میانی (پکتورالیس بیگیماس) + سرشانه جلوری + جلوبازو',
        desc: 'مادرِ حرکاتِ هلِ بالاتنه و اصلی‌ترین حرکتِ رشدِ سینه. آرنج‌ها حدود ۴۵ درجه از تنه، میله به خطِ زیرِ سینه، کتف‌ها جمع و قفل؛ پایین‌آمدنِ کنترل‌شده و بالا رفتنِ انفجاری.',
        alt: 'پرس سینه دمبل (دامنهٔ بیشتر، فشارِ کمتر روی مچ) یا پرس سینه دستگاه (ایمن‌تر برای ست‌های تا ناتوانی)',
        superset: 'زیربغل هالتر یا قایقی — جفتِ آنتاگونیست سینه؛ استراحت بین دو حرکت حذف شود.' },
      { name: 'زیربغل هالتر یا دستگاه تکیه‌دار', type: 'compound', sets: 3, range: [8, 10], muscle: 'lats', section: 'main',
        target: 'پشتِ میانی (رایسروس) + لات + پشت‌شانه + جلوبازو',
        desc: 'کششِ افقی برای ضخامتِ پشت؛ خمِ حدود ۴۵ درجه، میله/دستگاه به زیرِ سینه و کتف جمع. نسخهٔ دستگاهِ تکیه‌دار فشارِ فیله را حذف می‌کند.',
        alt: 'قایقی سیم‌کش، تی‌بار رو یا ددلیفت (برای پشتِ کامل‌تر)',
        superset: 'لت سیم‌کش — جفتِ کششِ افقی/عمودی.' },
      { name: 'پرس بالا سینه دمبل', type: 'compound', sets: 3, range: [8, 12], muscle: 'chest', section: 'main',
        target: 'سینهٔ بالاسینه (سرِ ترقوه‌ای کلیدلی)',
        desc: 'بخشِ بالای سینه را پر می‌کند؛ نیمکت ۳۰–۴۵ درجه، آرنج حدود ۷۵ درجه؛ دامنهٔ حرکتی از هالتر بیشتر و کششِ عمیق‌تر در پایین.',
        alt: 'پرس بالا سینه هالتر یا دستگاه',
        superset: 'لت سیم‌کش.' },
      { name: 'لت سیم‌کش', type: 'compound', sets: 3, range: [8, 12], muscle: 'lats', section: 'main',
        target: 'زیربغل (لاتیسیموس) — پهنای پشت',
        desc: 'کششِ عمودیِ کنترل‌شده؛ لت به سمتِ بالای سینه، شروع حرکت از آرنج نه از دست؛ سینه بالا و تنه ثابت (بدونِ تاب).',
        alt: 'بارفیکس (اگر توانستی — با وزنِ بدن) یا پول‌اور',
        superset: 'پرس بالا سینه دمبل.' },
      { name: 'پرس سرشانه دمبل', type: 'compound', sets: 2, range: [8, 10], muscle: 'shoulders', section: 'main',
        target: 'سرشانه (دلتوئید جلو + میانی) + پشت‌بازو',
        desc: 'هلِ عمودی برای حجمِ سرشانه؛ کمر را قوس نده و core را منقبض کن؛ دمبل‌ها از کنارِ گوش به بالا، در بالا نزدیک به هم ولی بدونِ قفلِ محکم.',
        alt: 'پرس سرشانه هالتر یا دستگاه (بارِ بیشتر، پایداریِ کمتر)',
        superset: 'نشر جانب دمبل — جفتِ سرشانه.' },
      { name: 'نشر جانب دمبل', type: 'iso', sets: 3, range: [12, 15], muscle: 'shoulders', section: 'main',
        target: 'دلتوئیدِ میانی — پهنای شانه («شانهٔ V»)',
        desc: 'آرنج کمی خم، بالا فقط تا هم‌سطحِ شانه، بدونِ تابِ کمر؛ ۱۲–۱۵ تکرار با سوزش — پهنای شانه با تکرارِ بالا ساخته می‌شود.',
        alt: 'نشر جانب سیم‌کش (تنشِ ثابت در تمام دامنه)',
        superset: 'فیس پول — برای پشت‌شانه و سلامتِ روتاتور کاف.' },
      { name: 'جلو بازو EZ', type: 'iso', sets: 2, range: [10, 12], muscle: 'arms', section: 'main',
        target: 'جلوبازو (بایسپس) + براکیالیس',
        desc: 'میلهٔ EZ مچ را خنثی‌تر از میلهٔ صاف نگه می‌دارد؛ آرنج کنارِ تنه ثابت، بدونِ تابِ تنه؛ منفیِ کنترل‌شده ۲ ثانیه.',
        alt: 'جلوبازو دمبل یا لاری',
        superset: 'پشت بازو سیم‌کش طنابی — جفتِ بازو.' },
      { name: 'پشت بازو سیم‌کش طنابی', type: 'iso', sets: 2, range: [10, 12], muscle: 'arms', section: 'main',
        target: 'پشت بازو (تراپس‌بازو — دو-سومِ حجم بازو)',
        desc: 'دو-سومِ حجمِ بازو را پشت‌بازو می‌سازد؛ آرنج بالا و ثابت، در پایین طناب را باز کن و ۱ ثانیه مکث در انقباض.',
        alt: 'پشت بازو هالتر EZ یا دمبل بالاسر',
        superset: '— (با جلو بازو EZ سوپرست شد).' },
      { name: 'شراگ دمبل', type: 'iso', sets: 3, range: [10, 12], muscle: 'traps', section: 'aesthetics',
        target: 'تراپسِ بالایی — زیبایی گردن و کول',
        desc: 'شلهٔ وزنه تا کنارِ گوش، ۱–۲ ثانیه مکث در بالا و منفیِ کنترل‌شده؛ شانه‌ها را نچرخان (حرکت فقط بالا-پایین). تراپسِ بالایی به گردنِ پر و کولِ سه‌بعدی می‌انجامد.',
        alt: 'شراگ هالتر یا دستگاه اسمیت (بارِ بیشتر، مسیرِ ثابت)',
        superset: '— (انتهای روزِ بالاتنه؛ با استراحتِ کامل انجام شود).' }
    ]
  },
  0: {
    name: 'یکشنبه — Lower A · پایین‌تنه',
    parts: 'چهارسر + همسترینگ + باسن + ساق + شکم',
    focus: 'تمرکز: چهارسر ران، همسترینگ، باسن و ساق — اسکواتِ سنگین در ابتدا + جفتِ پا؛ در انتها ساق و شکم.',
    ex: [
      { name: 'اسکوات هالتر', type: 'compound', sets: 3, range: [6, 8], muscle: 'legs', section: 'main',
        target: 'چهارسر + باسن + فیله (ایزومتریک) + core',
        desc: 'پادشاهِ حرکاتِ پا؛ عمق زیرِ موازی، ستونِ خنثی، زانو هم‌راستا با پنجه؛ فرمِ صحیح با وزنهٔ کنترل‌شده بر وزنهٔ سنگین با فرمِ خراب مقدم است.',
        alt: 'هاک اسکات یا گابلت اسکات (اگر کمر/مچ مشکل دارد)',
        superset: 'ساق پا ایستاده — جفتِ پا.' },
      { name: 'ددلیفت رومانیایی', type: 'compound', sets: 3, range: [8, 10], muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ + باسن (زنجیرهٔ پشتی)',
        desc: 'هیپ‌جینج: لگن به عقب، زانوی کمی خم، میله چسبِ پا تا زیرِ زانو؛ کششِ همسترینگ را حس کن؛ کمر صاف و بدونِ گرد کردن.',
        alt: 'ددلیفت رومانیایی دمبل یا پشت پا دستگاه',
        superset: 'پشت پا دستگاه — جفتِ زنجیرهٔ پشتی.' },
      { name: 'پرس پا', type: 'compound', sets: 3, range: [10, 12], muscle: 'quads', section: 'main',
        target: 'چهارسر ران',
        desc: 'حجمِ امنِ چهارسر بدونِ فشارِ کمر؛ جایِ پای پایین‌تر = درگیریِ چهارسرِ بیشتر؛ زانو را در بالا قفل نکن.',
        alt: 'جلو اسکات هالتر یا دستگاه',
        superset: 'ددلیفت رومانیایی.' },
      { name: 'پشت پا دستگاه', type: 'iso', sets: 3, range: [10, 12], muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ',
        desc: 'فلکشنِ زانو با پد زیرِ ساق؛ انقباض را ۱ ثانیه نگه دار و منفیِ ۲ ثانیه؛ لگن به پد چسبیده باشد.',
        alt: 'پشت پا خوابیده یا نوردیک کرل (پیشرفته)',
        superset: '— (با ددلیفت رومانیایی سوپرست شد).' },
      { name: 'ساق پا ایستاده', type: 'iso', sets: 4, range: [12, 15], muscle: 'calves', section: 'aesthetics',
        target: 'ساق (گاستروکنموس)',
        desc: 'زانوی صاف = گاستروکنموس؛ کششِ کامل در پایین (پاشنه پایین)، ۱–۲ ثانیه انقباض در بالا؛ ساق به تکرارِ بالا و تنشِ مداوم پاسخ می‌دهد.',
        alt: 'ساق دستگاه ایستاده یا پرس پا با پنجه',
        superset: 'کرانچ سیم‌کش — جفتِ ساق/شکم.' },
      { name: 'کرانچ سیم‌کش', type: 'iso', sets: 3, range: [12, 15], muscle: 'abs', section: 'aesthetics',
        target: 'شکم (رکتوس ادومینیس)',
        desc: 'فلکشنِ ستون با مقاومتِ ثابتِ کابل؛ لگن به سمتِ دنده بپیچد، نه اینکه با دست سر را کشید؛ ۱۲–۱۵ تکرار با سوزش.',
        alt: 'کرانچ روی میز شیب‌دار یا پلانک',
        superset: 'ساق پا ایستاده.' }
    ]
  },
  2: {
    name: 'سه‌شنبه — Upper B · بالاتنه',
    parts: 'زاویه‌های متفاوت سینه و پشت + تکمیل سرشانه و بازو · زیبایی: ساعد و گردن',
    focus: 'تمرکز: زاویه‌های متفاوت برای سینه و پشت + تکمیل سرشانه و بازو — همان عضلاتِ شنبه با زاویه/دستگاهِ دیگر تا همهٔ بخش‌های رشدکرده دوباره تحریک شوند.',
    ex: [
      { name: 'پرس بالا سینه هالتر', type: 'compound', sets: 3, range: [6, 10], muscle: 'chest', section: 'main',
        target: 'سینهٔ بالاسینه + کلیدلی',
        desc: 'نسخهٔ سنگین‌ترِ روزِ بالا سینه؛ نیمکت ۳۰–۴۵ درجه، میله به خطِ ترقوه؛ برای بخشِ بالای سینه که با دمبل کامل تحریک نمی‌شود.',
        alt: 'پرس بالا سینه دمبل (دامنهٔ بیشتر) یا دستگاه',
        superset: 'بارفیکس یا لت سیم‌کش.' },
      { name: 'بارفیکس یا لت سیم‌کش', type: 'compound', sets: 3, range: [8, 12], muscle: 'lats', section: 'main',
        target: 'لاتیسیموس (پهنای پشت) + جلوبازو',
        desc: 'اگر بارفیکس می‌توانی: سینه بالا، حرکت از آرنج شروع شود؛ اگر نه: لت با وزنِ متناسب و دامنهٔ کاملِ کشش در بالا.',
        alt: 'لت دست‌جمع یا پول‌اور',
        superset: 'پرس سینه دستگاه.' },
      { name: 'پرس سینه دستگاه', type: 'compound', sets: 3, range: [10, 12], muscle: 'chest', section: 'main',
        target: 'سینهٔ میانی (مسیرِ ثابت و امن)',
        desc: 'برای ست‌هایِ نهایی و تا ناتوانیِ امن؛ دستگاه قابل‌تنظیم؛ کششِ عمیق در پایین و مکثِ ۱ ثانیه در انقباض.',
        alt: 'پرس سینه هالتر یا دمبل',
        superset: 'قایقی سیم‌کش.' },
      { name: 'قایقی سیم‌کش', type: 'compound', sets: 3, range: [8, 12], muscle: 'lats', section: 'main',
        target: 'پشتِ میانی + لات + رومبوئید',
        desc: 'کششِ افقی با تنِ ثابت؛ دسته را به زیرِ دنده بکش، کتف جمع، سینه بالا؛ بدونِ تابِ تنه — انقباض را ۱ ثانیه نگه دار.',
        alt: 'روئینگ دمبل تک‌دست یا تی‌بار',
        superset: 'نشر خم دستگاه یا دمبل.' },
      { name: 'نشر خم دستگاه یا دمبل', type: 'iso', sets: 3, range: [12, 15], muscle: 'rear', section: 'main',
        target: 'پشت‌شانه (دلتوئید پشتی)',
        desc: 'نمایِ سه‌بعدیِ شانه و وضعیتِ بدن؛ پشت‌شانه معمولاً کم‌تمرین‌ترین بخش است — وزنهٔ سبک، تکرارِ بالا، تراپس پایین.',
        alt: 'فیس پول سیم‌کش (پشت‌شانه + روتاتور کاف)',
        superset: 'نشر جانب سیم‌کش.' },
      { name: 'نشر جانب سیم‌کش', type: 'iso', sets: 3, range: [12, 15], muscle: 'shoulders', section: 'main',
        target: 'دلتوئیدِ میانی — پهنای شانه با تنشِ ثابت',
        desc: 'کابل در تمامِ دامنه تنش دارد (برخلاف دمبل که پایینِ دامنه بی‌تنش است)؛ تک‌دست هم قابل اجراست.',
        alt: 'نشر جانب دمبل',
        superset: 'جلو بازو دمبل روی میز شیب‌دار.' },
      { name: 'جلو بازو دمبل روی میز شیب‌دار', type: 'iso', sets: 3, range: [10, 12], muscle: 'arms', section: 'main',
        target: 'بایسپس (کششِ بیشتر در دامنهٔ پایین)',
        desc: 'روی میز شیب‌دار، آرنج ثابت و پشتِ بدن قرار می‌گیرد؛ بایسپس در کششِ کامل قرار می‌گیرد — کششِ زیرِ بار، رشدِ بیشتری می‌آورد؛ بدونِ تاب.',
        alt: 'جلوبازو EZ یا لاری',
        superset: 'پشت بازو بالای سر سیم‌کش.' },
      { name: 'پشت بازو بالای سر سیم‌کش', type: 'iso', sets: 3, range: [10, 12], muscle: 'arms', section: 'main',
        target: 'سرِ بلندِ تراپس‌بازو (بزرگ‌ترین سر)',
        desc: 'بالاسر با طناب/میله؛ آرنج بالا و کنارِ سر؛ سرِ بلند در کششِ کاملِ زیرِ بار بهتر رشد می‌کند.',
        alt: 'پشت بازو دمبل بالاسر یا کیک‌بک',
        superset: '— (با جلو بازو شیب‌دار سوپرست شد).' },
      { name: 'کِرل معکوس ساعد', type: 'iso', sets: 4, range: [12, 15], muscle: 'forearms', section: 'aesthetics',
        target: 'اکستنسورهایِ ساعد — تعادلِ مچ و گریپ',
        desc: 'کفِ دست رو به پایین، میله/دمبل را فقط با مچ بالا بیاور؛ آرنج ثابت. ساعد به تکرارِ بالا و سوزش پاسخ می‌دهد؛ گریپِ قوی در ددلیفت/روئینگ هم سازگار است.',
        alt: 'ریست کِرل (فلکسورها) — جفتِ ساعد؛ هر دو را در هفته بزن.',
        superset: 'گردن سیم‌کش — جفتِ زیباییِ بالاتنه.' },
      { name: 'گردن سیم‌کش', type: 'iso', sets: 3, range: [12, 20], muscle: 'neck', section: 'aesthetics',
        target: 'عضلاتِ گردن (فلکسور/اکستنسور)',
        desc: 'با harness/طناب، دامنهٔ کنترل‌شده و وزنهٔ سبک؛ هر دو جهت را در هفته بزن. گردنِ قوی = وضعیتِ بهتر و پیشگیری از دردِ گردن.',
        alt: 'گردن دمبل (جلو و عقب) — سبک و کنترل‌شده، منفیِ ۴ ثانیه.',
        superset: '— (انتهای روز).' }
    ]
  },
  3: {
    name: 'چهارشنبه — پایین‌تنه B (زنجیرهٔ پشتی + فیله + ساق)',
    parts: 'همسترینگ + باسن + فیله + ساق · زیبایی: شکم',
    focus: 'روزِ زنجیرهٔ پشتی: ددلیفتِ سنگینِ هفته + حرکاتِ تک‌پا برای رفعِ عدم‌تقارن. در aesthetics فیله، سولئوس و core؛ فیلهٔ قوی =کمردردِ کمتر و وضعیتِ بهتر.',
    ex: [
      { name: 'ددلیفت / تراپ‌بار', type: 'compound', sets: 3, range: [4, 6], muscle: 'legs', section: 'main',
        target: 'زنجیرهٔ پشتیِ کامل (همسترینگ + باسن + فیله) + تراپس + گریپ',
        desc: 'سنگین‌ترین حرکتِ هفته؛ کلِ بدن زیرِ بار. تراپ‌بار برای کمر امن‌تر است. Bracing (دمِ والسالوا) و ستونِ خنثی؛ به‌محضِ خراب‌شدنِ فرم، ست را تمام کن.',
        alt: 'ددلیفت هالتر کلاسیک (اگر فرمت درست است) یا ددلیفت رومانیاییِ سنگین',
        superset: 'هایپراکستنشن — جفتِ فیله (با استراحتِ کاملِ ۲–۳ دقیقه).' },
      { name: 'هاک اسکات / جلو اسکات', type: 'compound', sets: 3, range: [8, 10], muscle: 'quads', section: 'main',
        target: 'چهارسر (تنِ عمودی = چهارسرِ بیشتر)',
        desc: 'هاک، فشارِ کمر را حذف می‌کند؛ جلو اسکات تمرکز را به بالایِ پشت و core می‌برد. بر اساسِ وضعیتِ کمرت یکی را انتخاب کن.',
        alt: 'اسکات هالتر یا گابلت اسکات (سبک‌تر، مناسبِ کمرِ حساس)',
        superset: 'پشت پا خوابیده — جفتِ چهارسر/همسترینگ.' },
      { name: 'لانج بلغاری', type: 'compound', sets: 3, range: [8, 10], muscle: 'glutes', section: 'main',
        target: 'باسن + چهارسر (تک‌پا)',
        desc: 'اسپلیت اسکات با پایِ عقبِ بالا؛ فعال‌سازیِ باسن بسیار بالا و عدم‌تقارنِ چپ/راست را رفع می‌کند. تنِ کمی رو به جلو = باسنِ بیشتر.',
        alt: 'لانج راه‌رفتی یا استپ‌آپ (با ارتفاعِ مناسب)',
        superset: 'ساق نشسته — جفتِ پا/ساق.' },
      { name: 'هیپ‌تراست', type: 'compound', sets: 3, range: [8, 12], muscle: 'glutes', section: 'main',
        target: 'باسنِ بزرگ (گلوتهٔ ماکسیموس)',
        desc: 'انقباضِ اوجِ باسن زیرِ بار؛ در بالا ۱–۲ ثانیه squeeze کن. پادشاهِ hypertrophyِ باسن برای نمایِ از پشت و فرونت.',
        alt: 'هیپ‌تراست اسمیت/دستگاه یا کیک‌بک سیم‌کش',
        superset: 'پلانک — جفتِ باسن/core.' },
      { name: 'پشت پا خوابیده', type: 'iso', sets: 3, range: [10, 12], muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ',
        desc: 'لگِ کِرل؛ لگن به پد چسبیده و منفیِ کنترل‌شده. مکملِ نسخهٔ نشسته (که کششِ بیشتری دارد).',
        alt: 'پشت پا نشسته دستگاه یا نوردیک کرل (پیشرفته)',
        superset: '— (با هاک اسکات سوپرست شد).' },
      { name: 'هایپراکستنشن (فیله)', type: 'iso', sets: 3, range: [12, 15], muscle: 'lowerback', section: 'aesthetics',
        target: 'فیله (اکستنسورهای ستون) + باسن',
        desc: 'فیلهٔ قوی = کمردردِ کمتر و وضعیتِ بهتر. در بالا هرگز بیش‌ازحد اکستنشن نرو — ستون در حالتِ خنثی؛ انقباض از ساقِ بدن نه از کمر.',
        alt: 'گود مورنینگ با وزنهٔ سبک — فقط با فرمِ صحیح',
        superset: 'پلانک — جفتِ فیله/شکم.' },
      { name: 'ساق نشسته', type: 'iso', sets: 4, range: [12, 20], muscle: 'calves', section: 'aesthetics',
        target: 'سولئوس (ساقِ عمقی)',
        desc: 'زانویِ خم، تمرکز را از گاستروکنموس به سولئوس منتقل می‌کند؛ سولئوس به _ضخامتِ و پهنیِ_ ساق می‌انجامد. مکث در انقباض، منفیِ آهسته.',
        alt: 'ساق ایستاده یا پرس پا با پنجه (گاستروکنموس)',
        superset: 'کرانچ — جفتِ ساق/شکم.' },
      { name: 'پلانک', type: 'iso', sets: 3, range: [40, 60], muscle: 'abs', section: 'aesthetics',
        target: 'Core (عرضیِ شکم — کمربندِ طبیعی)',
        desc: 'ایزومتریکِ core؛ عرضیِ شکم مثلِ کمربندِ عملِ طبیعی از ستون محافظت می‌کند. بدن از سر تا پاشنه در یک خط؛ لگن نیفتد/بالا نرود. (تایم: ثانیه)',
        alt: 'پلانک پهلو (هر دو طرف) یا کرانچ معکوس',
        superset: 'هایپراکستنشن — جفتِ core/فیله.' }
    ]
  }
}
// days of the week that have a gym session (0=Sun..6=Sat): شنبه/یکشنبه/سه‌شنبه/چهارشنبه
export const GYM_DAYS = [6, 0, 2, 3]

// ---------- how to progress (volumizing) — از خودِ برنامه ----------
export const PROGRESSION_RULES: string[] = [
  'استراحت: حرکاتِ اصلی ۲–۳ دقیقه؛ حرکاتِ تک‌مفصلی ۶۰–۹۰ ثانیه.',
  'بیشترِ ست‌ها را با ۱ تا ۳ تکرارِ ذخیره (RIR) تمام کن؛ ناتوانیِ کامل در همهٔ ست‌ها ضروری نیست.',
  'وقتی در همهٔ ست‌ها به بالاترینِ تعدادِ تکرار رسیدی، وزنه را ۲٫۵ تا ۵٪ افزایش بده.',
  'ست‌های گرم‌کردن را قبل از حرکاتِ سنگین انجام بده؛ آن‌ها جزو ست‌های اصلی نیستند.',
  'دوشنبه، پنجشنبه و جمعه ریکاوری؛ خواب و تغذیه برای رشدِ عضله به‌اندازهٔ تمرین اهمیت دارند.'
]

// compound: 2–3 min, isolation: 60–90 s (طبق راهنمای برنامه)
export const restFor = (type: 'compound' | 'iso'): number => type === 'compound' ? 150 : 75

export interface MiniTemplate { name: string; muscle: string; sets: number; range: [number, number]; rest: number; desc: string }
export const MINI: MiniTemplate[] = [
  { name: 'کمک زیربغل (Low Pulley)', muscle: 'lats', sets: 2, range: [10, 12], rest: 60, desc: 'ایزولهٔ تک‌دستِ لات؛ دامنهٔ کامل و رفعِ عدم‌تقارنِ چپ/راست.' },
  { name: 'فلای زیربغل (Cable)', muscle: 'lats', sets: 2, range: [12, 15], rest: 60, desc: 'کششِ لات با تنشِ ثابتِ کابل؛ برای پهنایِ پشت.' },
  { name: 'هایپراکستنشن', muscle: 'lowerback', sets: 3, range: [12, 15], rest: 45, desc: 'فیله و باسن؛ وضعیتِ body و پیشگیری از کمردرد.' },
  { name: 'شراگ', muscle: 'traps', sets: 3, range: [10, 12], rest: 60, desc: 'تراپسِ بالایی؛ زیباییِ گردن/کول.' },
  { name: 'رِیست کِرل', muscle: 'forearms', sets: 3, range: [15, 20], rest: 45, desc: 'فلکسورهایِ ساعد؛ گریپ در ددلیفت/روئینگ.' },
  { name: 'کِرل معکوس', muscle: 'forearms', sets: 3, range: [15, 20], rest: 45, desc: 'اکستنسورهایِ ساعد؛ تعادلِ مچ و گریپ.' },
  { name: 'گردن دمبل (جلو)', muscle: 'neck', sets: 3, range: [12, 20], rest: 60, desc: 'فلکسورهایِ گردن؛ سبک و کنترل‌شده، منفیِ ۴ ثانیه.' },
  { name: 'گردن سیم‌کش', muscle: 'neck', sets: 3, range: [12, 20], rest: 60, desc: 'گردن با تنشِ ثابتِ کابل؛ هر دو جهت را در هفته بزن.' },
  { name: 'فلای پشت‌شانه', muscle: 'rear', sets: 3, range: [12, 15], rest: 45, desc: 'پشت‌شانه؛ نمایِ سه‌بعدیِ شانه و posture.' },
  { name: 'نشر جانب دمبل', muscle: 'shoulders', sets: 3, range: [12, 15], rest: 60, desc: 'دلتوئیدِ میانی؛ پهنایِ شانه («شانهٔ V»).' },
  { name: 'جلوبازو چکشی', muscle: 'arms', sets: 3, range: [10, 12], rest: 60, desc: 'براکیالیس؛ قطرِ باز از نمایِ جانبی.' },
  { name: 'پشت‌بازو کابل', muscle: 'arms', sets: 3, range: [10, 12], rest: 60, desc: 'سرِ جانبیِ تراپس‌بازو؛ کاتِ بازو.' }
]

// ---------- meals (with purpose + what to add) ----------
export interface MealPlan {
  name: string
  why: string  // هدف: این وعده چه کارِ علمی می‌کند
  add: string  // چه چیزی اضافه کنیم بهتر می‌شود
}

export const MEALS_GYM: MealPlan[] = [
  { name: 'صبحانه', why: 'گلیکوژنِ کبد را بعد از خوابِ شب پر می‌کند و از catabolismِ عضله در ساعاتِ اولِ روز جلوگیری می‌کند؛ پروتئین + کربوهیدراتِ پیچیده = انرژیِ پایدار.', add: 'تخم‌مرغ + جو دوسر + کرهٔ بادام؛ یک میوه (موز/توت) برای پتاسیم و آنتی‌اکسیدان؛ اگر تمرینِ chiều داری، کربوهیدرات را بیشتر کن.' },
  { name: 'میان‌وعدهٔ صبح', why: 'قندِ خون و اسیدهای آمینهٔ پلاسمایی را بینِ وعده‌ها ثابت نگه می‌دارد؛ از افتِ انرژی و تحلیلِ عضله جلوگیری می‌کند.', add: 'ماستِ یونانی + مغزها، یا میوه + بادام؛ اگر پروتئینِ روز کم است، یک اسکوپ وی اضافه کن.' },
  { name: 'ناهار', why: 'وعدهٔ اصلیِ روز: کربوهیدرات برای انرژیِ بعدازظهر و پروتئینِ کم‌چرب برای ترمیمِ بافتِ عضلانی؛ فیله و سبزیجاتِ برگ‌سبز برای ریزمغذی‌ها.', add: 'برنجِ قهوه‌ای/کینوا به‌جایِ سفید؛ سالادِ بزرگ + روغنِ زیتون (چربیِ خوب برای هورمون‌ها)؛ حبوبات اگر پروتئین کم است.' },
  { name: 'پیش‌تمرین', why: '۱–۲ ساعت قبلِ تمرین: کربوهیدراتِ زودجذب برای عملکرد و توانِ بهتر، پروتئینِ متوسط برای شروعِ MPS حینِ تمرین؛ تمرینِ با معدهٔ خالی = افتِ قدرت.', add: 'موز + قهوه (کافئین ۳۰–۶۰ دقیقه قبل، توان و استقامت را بالا می‌برد)؛ اگر فاصله تا وعدهٔ بعدی زیاد است، کمی وی.' },
  { name: 'شام بعد باشگاه', why: 'پنجرهٔ آنابولیک: کربوهیدرات گلیکوژن را پر می‌کند و پروتئینِ باکیفیت، سنتزِ پروتئینِ عضلانی (MPS) را بلافاصله بعدِ تمرین بالا می‌برد.', add: '۱–۲ ساعت بعدِ تمرین: مرغ/ماهی + برنجِ سفید/سیب‌زمینی؛ کراتین (۳–۵ گرم) را با همین وعده و همراه کربوهیدرات بخور (جذبش بهتر می‌شود).' },
  { name: 'قبل خواب', why: 'پروتئینِ دیرهضم (کازئین) در طولِ شب آزاد می‌شود و از catabolism جلوگیری می‌کند؛ خوابِ کافی با رشدِ عضله گره خورده است.', add: 'ماستِ یونانی/پنیرِ Cottage یا کازئین؛ یک مشتِ مغزها (چربیِ دیرهضم)؛ اگر کات هستی، کربوهیدراتِ شب را کم کن.' }
]

export const MEALS_REST: MealPlan[] = [
  { name: 'صبحانه', why: 'روزِ استراحت به کربوهیدراتِ کمتری نیاز داری؛ پروتئینِ بالا + چربیِ خوب + سبزیجات = سیری و حفظِ عضله بدونِ کالریِ اضافه.', add: 'تخم‌مرغ + آووکادو + نانِ سبوس‌دار؛ سبزیجاتِ آزاد؛ اگر گرسنه‌ای، حجمِ سبزیجات را بالا ببر نه نان را.' },
  { name: 'میان‌وعدهٔ صبح', why: 'ثابت نگه‌داشتنِ اسیدهای آمینه و قندِ خون بینِ وعده‌ها؛ جلوگیری از پرخوریِ وعدهٔ بعد.', add: 'ماست + دانه‌های چیا/توت؛ یا چند بادام + یک میوه.' },
  { name: 'ناهار', why: 'وعدهٔ اصلی؛ در روزِ استراحت کربوهیدرات را متوسط و پروتئین/فیله را بالا نگه دار تا سیریِ طولانی و عضله‌سازی ادامه یابد.', add: 'سینهٔ مرغ/ماهی + برنجِ قهوه‌ای کم + سالادِ بزرگ با روغنِ زیتون؛ عدس/لوبیا برای فیله و پروتئینِ گیاهی.' },
  { name: 'میان‌وعدهٔ عصر', why: 'پرکردنِ شکافِ بینِ ناهار و شام؛ از افتِ انرژی و گرسنگیِ کاذبِ شبانه جلوگیری می‌کند.', add: 'هویج/خیار + حمص؛ یا یک مشتِ آجیلِ خام (انرژیِ متعادل).' },
  { name: 'شام', why: 'سبک‌تر از ناهار: پروتئینِ کم‌چرب + سبزیجاتِ پختة؛ هضمِ سنگینِ شبانه خواب را خراب می‌کند و خواب = ریکاوری.', add: 'ماهی/مرغِ گریل + سبزیجاتِ بخارپز؛ اگر حجم‌گیری می‌کنی، کمی سیب‌زمینی/برنجِ قهوه‌ای اضافه کن.' },
  { name: 'قبل خواب', why: 'کازئین/پروتئینِ دیرهضم برای حفظِ عضله در خواب؛ منیزیم و رویِ این وعده به کیفیتِ خواب و ریکاوری کمک می‌کنند.', add: 'ماستِ یونانی یا کازئین + چندِ بادام/کدو (منیزیم)؛ از کافئین و شکر بعد از ساعتِ ۱۸ پرهیز کن.' }
]

// ---------- supplements & injections (patterns; doses are physician-set) ----------
export const SUPPLEMENTS: SupplementPlan[] = [
  { name: 'ویتامین D3', day: 'روز تمرین', slot: 'صبحانه', dose: '۱۰۰۰ واحد', note: 'همراه غذا' },
  { name: 'امگا ۳', day: 'روز تمرین', slot: 'ناهار یا شام', dose: 'مقدارِ معمولِ روزانه', note: 'همراه وعدهٔ غذایی' },
  { name: 'کراتین مونوهیدرات', day: 'روز تمرین', slot: 'بعد از تمرین', dose: '۳–۵ گرم', note: 'همراه آب یا وعدهٔ غذایی' },
  { name: 'B6 + منیزیم', day: 'روز تمرین', slot: 'شب، بعد از شام', dose: 'طبق دوزِ روی بسته', note: 'مطابق دستور محصول' },
  { name: 'ویتامین D3', day: 'روز استراحت', slot: 'همراه صبحانه یا ناهار', dose: '۱۰۰۰ واحد', note: 'همان مقدار روزِ تمرین' },
  { name: 'امگا ۳', day: 'روز استراحت', slot: 'همراه یکی از وعده‌های اصلی', dose: 'همان مقدار روزِ تمرین', note: '—' },
  { name: 'کراتین مونوهیدرات', day: 'روز استراحت', slot: 'هر زمانی از روز (ترجیحاً همراه صبحانه/ناهار)', dose: '۳–۵ گرم', note: 'مصرفِ روزانه، ذخایرِ کراتینِ عضلات را حفظ می‌کند' },
  { name: 'B6 + منیزیم', day: 'روز استراحت', slot: 'شب، بعد از شام', dose: 'طبق دستور محصول', note: '—' }
]
export const SUPP_NOTES: string[] = [
  'کراتین را فقط به روزهای باشگاه محدود نکن؛ مصرفِ روزانه باعث حفظِ ذخایرِ کراتینِ عضلات می‌شود.',
  'دوزِ معمولِ نگهدارندهٔ کراتینِ مونوهیدرات ۳ تا ۵ گرم در روز است و نیازی به دورهٔ بارگذاری نداری.',
  'این زمان‌بندی برای راحتی و نظمِ مصرف است؛ برای بیشترِ این مکمل‌ها ساعتِ دقیق، اهمیتِ کمتری از مصرفِ منظم و دوزِ مناسب دارد.',
  'روزهای تمرین: شنبه/یکشنبه/سه‌شنبه/چهارشنبه · روزهای استراحت: دوشنبه/پنجشنبه/جمعه.',
  'در صورتِ بیماری، مصرفِ دارو یا مشکلِ کلیه/کبد، دوز را با پزشک یا متخصص چک کن.'
]
export const INJECTIONS: InjectionPlan[] = [
  { name: 'سوستانون (Propionate)', pattern: 'هر ۲ روز', days: [6, 1, 3, 5], time: '۲۱:۰۰', note: 'نیمه‌عمر کوتاه؛ چرخش محل تزریق؛ شب‌ها مناسب‌تر', dose: 'دوز را پزشک تعیین می‌کند' },
  { name: 'استرویید (M10، 10mg/ml)', pattern: '۱ تزریق در هفته', days: [6], time: '۲۰:۰۰', note: 'حجم ۱۰ ml = سرنج ۱۰cc؛ از دوز خودسرانه پرهیز', dose: 'بر حسب ml/mg — با پزشک' },
  { name: 'وینستروزول (Winny)', pattern: '۱ تزریق در هفته', days: [1], time: '۲۰:۰۰', note: 'فاصله ۵–۷ روز با سایر‌ها', dose: 'با پزشک' }
]

// ---------- build a session skeleton from the template for a weekday ----------
export function buildSession(dayISO: string, weekday: number): SessionRecord {
  const t = SESSIONS[weekday]
  // rest day (no template): empty skeleton for weight/food logging only
  if (!t) return { day: dayISO, ex: [], mini: [], vol: 0, dur: 0 }
  const ex: GymExercise[] = t.ex.map(e => ({
    name: e.name,
    type: e.type,
    sets: e.sets,
    range: e.range,
    muscle: e.muscle,
    rest: restFor(e.type),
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

// ---------- daily / weekly / monthly aggregation ----------
export type AggGran = 'daily' | 'weekly' | 'monthly'

export interface AggPoint {
  key: string
  label: string
  from: string
  to: string
  sessions: number
  vol: number
  mealsPct: number | null
  rec: number | null
}

// Saturday-start week (Iranian week), same rule as the injection calendar
export function weekStartISO(iso: string): string {
  return addDaysISO(iso, -((isoWeekday(iso) + 1) % 7))
}

function mealsPctOf(rec: SessionRecord): number | null {
  if (!rec.food) return null
  const vals = Object.values(rec.food.meals)
  if (!vals.length) return null
  return Math.round(vals.filter(Boolean).length / 6 * 100)
}

export function gymAgg(gym: GymData, gran: AggGran, count: number, endISO: string): AggPoint[] {
  const periods: { key: string; label: string; from: string; to: string }[] = []
  if (gran === 'daily') {
    for (let i = count - 1; i >= 0; i--) {
      const d = addDaysISO(endISO, -i)
      const j = dateToJalali(d)
      periods.push({ key: d, label: `${toFaDigits(j.day)} ${MONTHS_FA[j.month - 1].slice(0, 4)}`, from: d, to: d })
    }
  } else if (gran === 'weekly') {
    const ws = weekStartISO(endISO)
    for (let i = count - 1; i >= 0; i--) {
      const from = addDaysISO(ws, -i * 7)
      const to = addDaysISO(from, 6)
      const j = dateToJalali(from)
      periods.push({ key: from, label: `${toFaDigits(j.day)} ${MONTHS_FA[j.month - 1].slice(0, 4)}`, from, to })
    }
  } else {
    const endJ = dateToJalali(endISO)
    for (let i = count - 1; i >= 0; i--) {
      const j = addMonthsJalali({ ...endJ, day: 1 }, -i)
      const from = jalaliToISO(j.year, j.month, 1)
      const to = jalaliToISO(j.year, j.month, jalaliMonthDays(j.year, j.month))
      periods.push({ key: from, label: `${MONTHS_FA[j.month - 1]} ${toFaDigits(j.year % 100)}`, from, to })
    }
  }
  const sessions = Object.values(gym.sessions ?? {})
  const recovery = gym.recovery ?? {}
  return periods.map(p => {
    const inPeriod = sessions.filter(s => s.day >= p.from && s.day <= p.to && (s.vol ?? 0) > 0)
    const vol = inPeriod.reduce((s, x) => s + (x.vol ?? 0), 0)
    const meals = inPeriod.map(mealsPctOf).filter((x): x is number => x != null)
    const recVals = Object.keys(recovery)
      .filter(k => k >= p.from && k <= p.to)
      .map(k => recScore(recovery[k]))
      .filter((x): x is number => x != null)
    return {
      ...p,
      sessions: inPeriod.length,
      vol,
      mealsPct: meals.length ? Math.round(meals.reduce((a, b) => a + b, 0) / meals.length) : null,
      rec: recVals.length ? Math.round(recVals.reduce((a, b) => a + b, 0) / recVals.length) : null
    }
  })
}

export function aggSummary(points: AggPoint[]): { sessions: number; vol: number; mealsPct: number | null; rec: number | null } {
  const sessions = points.reduce((s, p) => s + p.sessions, 0)
  const vol = points.reduce((s, p) => s + p.vol, 0)
  const meals = points.map(p => p.mealsPct).filter((x): x is number => x != null)
  const rec = points.map(p => p.rec).filter((x): x is number => x != null)
  return {
    sessions,
    vol,
    mealsPct: meals.length ? Math.round(meals.reduce((a, b) => a + b, 0) / meals.length) : null,
    rec: rec.length ? Math.round(rec.reduce((a, b) => a + b, 0) / rec.length) : null
  }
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
  if (inc) out.push('در ۳ جلسهٔ اخیر حجم تمرینی صعودی بوده. اگر همهٔ ست‌ها به سقف تکرار رسیده، جلسهٔ بعد وزنه را ۲٫۵ تا ۵٪ بالاتر ببر (مشروط به حفظ فرم).')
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
