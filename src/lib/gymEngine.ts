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
  en: string        // نام انگلیسی، عیناً طبق برنامه
  type: 'compound' | 'iso'
  typeText: string  // برچسب دقیق نوع طبق برنامه: Compound / Isolation / Core / ...
  sets: number
  range: [number, number]
  setsNote?: string // مثلاً «برای هر پا» یا «در هر جهت»
  restText: string  // متن دقیق استراحت طبق برنامه: «۱۵۰–۱۸۰ ثانیه»
  restSec: number   // مقدار تایمر (کرانِ پایینِ بازه)
  muscle: string
  section: 'main' | 'aesthetics'
  target: string   // عضلهٔ هدف
  desc: string     // توضیح علمی: چیست، به کجا فشار می‌آورد، چرا
  alt: string      // با چه چیزی جایگزین می‌شود
  superset?: string // پیشنهاد سوپرست
  group?: string   // برچسب گروه سوپرست/تریپ‌ست: «سوپرست A»، «تریپ‌ست D» و...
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
    name: 'شنبه — Upper A | بالاتنه',
    parts: 'سینه + ضخامت پشت + پهنای پشت + سرشانه + بازو + کول',
    focus: 'تمرکز بر پرس سینه و کشش افقی، سپس تکمیل سینه بالایی و پهنای پشت. در ادامه توسعه سرشانه میانی و پشتی و در پایان بازو و کول.',
    ex: [
      { name: 'پرس سینه هالتر', en: 'Barbell Bench Press', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 8], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'chest', section: 'main',
        target: 'عضله سینه بزرگ (Pectoralis Major)، به‌ویژه الیاف جناغی، با مشارکت سرشانه جلویی و پشت‌بازو.',
        desc: 'حرکت اصلی برای افزایش قدرت و حجم سینه. کتف‌ها را به سمت عقب و پایین تثبیت کن، پاها محکم روی زمین، آرنج‌ها حدود ۴۵ تا ۶۰ درجه نسبت به تنه. میله را با کنترل به محدوده میانی تا پایینی سینه پایین بیاور.',
        alt: 'پرس سینه دمبل یا پرس سینه دستگاه.',
        superset: 'زیربغل دستگاه تکیه‌دار — جفت آنتاگونیست Push/Pull.' },
      { name: 'زیربغل دستگاه تکیه‌دار', en: 'Chest Supported Row', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'lats', section: 'main',
        target: 'پشت میانی، رومبوئید، تراپس میانی، لات و پشت‌شانه.',
        desc: 'برای افزایش ضخامت پشت. سینه را روی تکیه‌گاه ثابت نگه دار، آرنج‌ها را به سمت عقب بکش و در انتهای حرکت کتف‌ها را جمع کن. از پرتاب وزنه و بالاانداختن شانه‌ها خودداری کن.',
        alt: 'زیربغل هالتر خم، تی‌بار یا قایقی سیم‌کش.',
        superset: 'با پرس سینه هالتر انجام می‌شود؛ سوپرست دیگری ندارد.' },
      { name: 'پرس بالا سینه دمبل', en: 'Incline Dumbbell Press', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'chest', section: 'main',
        target: 'بخش ترقوه‌ای سینه بزرگ (Clavicular Head)، سرشانه جلویی و پشت‌بازو.',
        desc: 'تمرکز بر رشد بالاسینه. زاویه نیمکت ترجیحاً ۱۵ تا ۳۰ درجه و در صورت سازگاری بدن حداکثر حدود ۴۵ درجه. دمبل‌ها را با کنترل پایین بیاور و از کشش عمیقِ بدون درد استفاده کن.',
        alt: 'پرس بالا سینه هالتر یا دستگاه.',
        superset: 'لت سیم‌کش دست متوسط — جفت فشار و کشش.' },
      { name: 'لت سیم‌کش دست متوسط', en: 'Lat Pulldown', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'lats', section: 'main',
        target: 'لاتیسیموس دورسی (Latissimus Dorsi)، ترس ماژور و مشارکت جلو بازو.',
        desc: 'حرکت اصلی برای پهنای پشت. سینه را بالا نگه دار، تنه تقریباً ثابت باشد و آرنج‌ها را به سمت پایین و کنار بدن هدایت کن. دسته را تا محدوده بالای سینه پایین بیاور؛ پشت گردن نکش.',
        alt: 'بارفیکس یا لت دست جمع.',
        superset: 'با پرس بالا سینه دمبل انجام می‌شود؛ در ادامه تکرار نمی‌شود.' },
      { name: 'پرس سرشانه دمبل', en: 'Seated Dumbbell Shoulder Press', type: 'compound', typeText: 'Compound', sets: 2, range: [8, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'shoulders', section: 'main',
        target: 'دلتوئید جلویی و میانی، با مشارکت پشت‌بازو.',
        desc: 'برای تکمیل حجم سرشانه. پشت را به تکیه‌گاه بده، شکم را منقبض نگه دار و دمبل‌ها را در مسیر طبیعی و بدون قوس بیش‌ازحد کمر بالا ببر.',
        alt: 'پرس سرشانه دستگاه یا هالتر.',
        superset: 'ندارد؛ برای حفظ کیفیت حرکت مستقل اجرا شود.' },
      { name: 'نشر جانب دمبل', en: 'Dumbbell Lateral Raise', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'shoulders', section: 'main',
        target: 'دلتوئید میانی؛ پهنای شانه.',
        desc: 'آرنج کمی خم، مچ در وضعیت طبیعی و بالا آوردن دست‌ها در صفحه مناسب شانه. تا حدود ارتفاع شانه بالا بیاور. از تاب‌دادن تنه خودداری کن.',
        alt: 'نشر جانب سیم‌کش.',
        superset: 'فیس پول سیم‌کش — جفت سرشانه میانی و پشتی.' },
      { name: 'فیس پول سیم‌کش', en: 'Face Pull', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'rear', section: 'main',
        target: 'پشت‌شانه، تراپس میانی و پایینی و عضلات چرخاننده خارجی شانه.',
        desc: 'طناب را به سمت صورت بکش، آرنج‌ها را باز نگه دار و در انتها چرخش خارجی کنترل‌شده انجام بده. از قوس کمر و بالاانداختن شانه‌ها پرهیز کن.',
        alt: 'نشر خم سیم‌کش.',
        superset: 'با نشر جانب دمبل انجام می‌شود.' },
      { name: 'جلو بازو EZ', en: 'EZ Bar Curl', type: 'iso', typeText: 'Isolation', sets: 2, range: [10, 12], restText: '۷۵ ثانیه', restSec: 75, muscle: 'arms', section: 'main',
        target: 'بایسپس براکی (Biceps Brachii) و براکیالیس.',
        desc: 'آرنج کنار تنه ثابت، مچ در وضعیت طبیعی و بدون تاب‌دادن بدن. در بخش منفی حرکت وزنه را حدود ۲ تا ۳ ثانیه پایین بیاور.',
        alt: 'جلو بازو دمبل یا لاری.',
        superset: 'پشت‌بازو سیم‌کش طنابی — جفت عضلات مخالف بازو.' },
      { name: 'پشت‌بازو سیم‌کش طنابی', en: 'Rope Triceps Pushdown', type: 'iso', typeText: 'Isolation', sets: 2, range: [10, 12], restText: '۷۵ ثانیه', restSec: 75, muscle: 'arms', section: 'main',
        target: 'عضله سه‌سر بازویی، با تأکید مناسب بر سر خارجی و میانی.',
        desc: 'آرنج‌ها کنار بدن ثابت، طناب را به پایین فشار بده و در انتهای حرکت دو سر طناب را کمی از هم باز کن. شانه را وارد حرکت نکن.',
        alt: 'پشت‌بازو میله صاف سیم‌کش.',
        superset: 'با جلو بازو EZ انجام می‌شود.' },
      { name: 'شراگ دمبل', en: 'Dumbbell Shrug', type: 'iso', typeText: 'Isolation', sets: 2, range: [10, 15], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'traps', section: 'main',
        target: 'تراپس بالایی (Upper Trapezius)؛ تکمیل کول و نمای گردن و شانه.',
        desc: 'دمبل‌ها کنار بدن، شانه‌ها را مستقیماً بالا ببر، یک ثانیه مکث کن و کنترل‌شده پایین بیاور. شانه‌ها را نچرخان.',
        alt: 'شراگ هالتر یا دستگاه.',
        superset: 'ندارد.' }
    ]
  },
  0: {
    name: 'یکشنبه — Lower A | پایین‌تنه A',
    parts: 'چهارسر ران + همسترینگ + باسن + ساق + شکم + جلوی ساق',
    focus: 'تمرکز اصلی بر چهارسر و زنجیره پشتی پا، همراه با تمرین ساق در دو بخش عملکردی، شکم و عضلات جلوی ساق.',
    ex: [
      { name: 'اسکوات هالتر', en: 'Barbell Back Squat', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 8], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'legs', section: 'main',
        target: 'چهارسر ران، گلوتئوس ماکسیموس و عضلات تثبیت‌کننده مرکزی.',
        desc: 'حرکت اصلی قدرتی و حجمی پایین‌تنه. پاها به عرض مناسب، زانوها هم‌راستا با پنجه و ستون فقرات خنثی. تا عمقی پایین برو که بدون از دست دادن کنترل لگن و ستون فقرات بتوانی اجرا کنی.',
        alt: 'هاک اسکات یا گابلت اسکات.',
        superset: 'ندارد؛ حرکت اصلی و سنگین روز است.' },
      { name: 'ددلیفت رومانیایی', en: 'Romanian Deadlift', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ، گلوتئوس ماکسیموس و عضلات تثبیت‌کننده ستون فقرات.',
        desc: 'حرکت هیپ‌هینج. لگن را به عقب ببر، زانو کمی خم، هالتر نزدیک پاها و ستون فقرات خنثی. پایین‌رفتن تا جایی که کشش همسترینگ حفظ شود و کمر گرد نشود.',
        alt: 'ددلیفت رومانیایی دمبل.',
        superset: 'ندارد؛ به‌دلیل بار مکانیکی بالا مستقل اجرا شود.' },
      { name: 'پرس پا', en: 'Leg Press', type: 'compound', typeText: 'Compound', sets: 3, range: [10, 12], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'quads', section: 'main',
        target: 'چهارسر ران، با مشارکت باسن و نزدیک‌کننده‌های ران.',
        desc: 'پاها تقریباً به عرض شانه، زانوها هم‌راستا با پنجه. پایین‌رفتن کنترل‌شده بدون جداشدن لگن از پشتی. در بالا زانو را محکم قفل نکن.',
        alt: 'جلو اسکات یا هاک اسکات.',
        superset: 'پشت پا نشسته — جفت چهارسر و همسترینگ.' },
      { name: 'پشت پا نشسته', en: 'Seated Leg Curl', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 15], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ، با تأکید بر تمرین در طول عضلانی کشیده.',
        desc: 'لگن را به پشتی دستگاه بچسبان، ساق را به سمت پایین و عقب جمع کن و در انتها مکث کوتاه داشته باش. فاز منفی کنترل‌شده باشد.',
        alt: 'پشت پا خوابیده.',
        superset: 'با پرس پا انجام می‌شود.' },
      { name: 'ساق پا ایستاده', en: 'Standing Calf Raise', type: 'iso', typeText: 'Isolation', sets: 4, range: [8, 12], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'calves', section: 'main',
        target: 'گاستروکنمیوس (Gastrocnemius)، بخش سطحی و حجیم ساق.',
        desc: 'زانو تقریباً صاف، پاشنه را در پایین تا محدوده کشش مناسب پایین ببر و در بالا انقباض کامل ایجاد کن. از حرکت فنری و نیمه‌کاره پرهیز کن.',
        alt: 'ساق ایستاده دستگاه.',
        superset: 'کرانچ سیم‌کش — جفت ساق و شکم.' },
      { name: 'کرانچ سیم‌کش', en: 'Cable Crunch', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'abs', section: 'main',
        target: 'رکتوس ابدومینیس (Rectus Abdominis)، عضله راست شکمی.',
        desc: 'دنده‌ها را به سمت لگن نزدیک کن و حرکت را با خم‌کردن کنترل‌شده تنه انجام بده؛ صرفاً با دست طناب را پایین نکش.',
        alt: 'کرانچ دستگاه یا کرانچ شیب‌دار.',
        superset: 'با ساق ایستاده انجام می‌شود.' },
      { name: 'تیبیالیس رِیز', en: 'Tibialis Raise', type: 'iso', typeText: 'Isolation', sets: 2, range: [15, 20], restText: '۶۰ ثانیه', restSec: 60, muscle: 'tibialis', section: 'main',
        target: 'تیبیالیس قدامی (Tibialis Anterior)، عضله جلوی ساق.',
        desc: 'پاشنه ثابت، پنجه‌ها را به سمت ساق بالا بکش و آهسته پایین بیاور. این عضله در تعادل عضلانی مچ و تکمیل ظاهر ساق نقش دارد.',
        alt: 'تیبیالیس دستگاه یا بالا آوردن پنجه در حالت تکیه به دیوار.',
        superset: 'ندارد.' },
      { name: 'دستگاه داخل ران', en: 'Hip Adduction Machine', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۶۰–۷۵ ثانیه', restSec: 60, muscle: 'inner', section: 'main',
        target: 'عضلات نزدیک‌کننده ران (Hip Adductors).',
        desc: 'پاها را با کنترل به سمت یکدیگر جمع کن، در انتها مکث کوتاه داشته باش و اجازه نده وزنه با ضربه حرکت کند.',
        alt: 'اداکشن سیم‌کش.',
        superset: 'ندارد.' }
    ]
  },
  2: {
    name: 'سه‌شنبه — Upper B | بالاتنه B',
    parts: 'بالاسینه + سینه میانی + پهنای پشت + ضخامت پشت + پشت‌شانه + سرشانه میانی + بازو + ساعد + گردن',
    focus: 'زاویه‌های متفاوت برای تکمیل سینه و پشت نسبت به شنبه. تأکید بیشتر بر کشش عمودی، پشت‌شانه، بازو و عضلات تکمیلی ساعد.',
    ex: [
      { name: 'پرس بالا سینه هالتر', en: 'Incline Barbell Bench Press', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 10], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'chest', section: 'main',
        target: 'بخش ترقوه‌ای سینه بزرگ، با مشارکت سرشانه جلویی و پشت‌بازو.',
        desc: 'حرکت اصلی برای افزایش قدرت بالاسینه. نیمکت حدود ۱۵ تا ۳۰ درجه، کتف تثبیت‌شده و میله با کنترل به قسمت بالایی سینه نزدیک شود.',
        alt: 'پرس بالا سینه دمبل یا دستگاه.',
        superset: 'بارفیکس — جفت Push/Pull.' },
      { name: 'بارفیکس', en: 'Pull-Up', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'lats', section: 'main',
        target: 'لاتیسیموس دورسی، ترس ماژور، عضلات پشت و جلو بازو.',
        desc: 'از حالت آویزان کنترل‌شده شروع کن، کتف‌ها را به‌درستی حرکت بده و آرنج‌ها را به سمت پایین هدایت کن. از تاب‌دادن بدن اجتناب کن.',
        alt: 'لت سیم‌کش.',
        superset: 'با پرس بالا سینه هالتر انجام می‌شود.' },
      { name: 'پرس سینه دستگاه', en: 'Machine Chest Press', type: 'compound', typeText: 'Compound', sets: 3, range: [10, 12], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'chest', section: 'main',
        target: 'سینه بزرگ، به‌خصوص الیاف جناغی.',
        desc: 'برای افزایش حجم سینه با مسیر حرکتی ثابت. صندلی را طوری تنظیم کن که دسته‌ها در محدوده میانی سینه قرار بگیرند. دامنه کامل و بدون درد داشته باش.',
        alt: 'پرس سینه دمبل.',
        superset: 'قایقی سیم‌کش — جفت فشار و کشش افقی.' },
      { name: 'قایقی سیم‌کش', en: 'Seated Cable Row', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'lats', section: 'main',
        target: 'رومبوئید، تراپس میانی و پایینی و لات.',
        desc: 'تنه ثابت، سینه بالا، آرنج‌ها را به عقب بکش و در انتها کتف‌ها را کنترل‌شده جمع کن. از عقب و جلو بردن بیش‌ازحد تنه پرهیز کن.',
        alt: 'تی‌بار یا زیربغل دمبل تک‌دست.',
        superset: 'با پرس سینه دستگاه انجام می‌شود.' },
      { name: 'نشر خم دستگاه', en: 'Reverse Pec Deck', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'rear', section: 'main',
        target: 'دلتوئید پشتی (Posterior Deltoid) و عضلات پشت فوقانی.',
        desc: 'سینه به پشتی دستگاه تکیه داشته باشد، دست‌ها را به طرفین باز کن و از بالاانداختن شانه‌ها جلوگیری کن. تمرکز روی پشت‌شانه باشد نه پرتاب وزنه.',
        alt: 'نشر خم دمبل یا سیم‌کش.',
        superset: 'نشر جانب سیم‌کش — جفت سرشانه پشتی و میانی.' },
      { name: 'نشر جانب سیم‌کش', en: 'Cable Lateral Raise', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'shoulders', section: 'main',
        target: 'دلتوئید میانی؛ پهنای شانه.',
        desc: 'کابل در تمام دامنه تنش ایجاد می‌کند. حرکت را کنترل‌شده انجام بده، شانه را بالا نبر و از تاب‌دادن تنه جلوگیری کن.',
        alt: 'نشر جانب دمبل.',
        superset: 'با نشر خم دستگاه انجام می‌شود.' },
      { name: 'جلو بازو دمبل میز شیب‌دار', en: 'Incline Dumbbell Curl', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 12], restText: '۷۵ ثانیه', restSec: 75, muscle: 'arms', section: 'main',
        target: 'بایسپس براکی، با تأکید بر سر بلند عضله در وضعیت کشیده.',
        desc: 'بازوها کمی پشت تنه قرار می‌گیرند. آرنج را ثابت نگه دار و دمبل را بدون تاب بالا بیاور. در پایین دامنه کشش کنترل‌شده داشته باش.',
        alt: 'جلو بازو EZ یا لاری.',
        superset: 'پشت‌بازو بالای سر سیم‌کش — جفت عضلات مخالف بازو.' },
      { name: 'پشت‌بازو بالای سر سیم‌کش', en: 'Overhead Cable Triceps Extension', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 12], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'arms', section: 'main',
        target: 'سر بلند پشت‌بازو (Long Head of Triceps).',
        desc: 'بازوها کنار سر ثابت، آرنج‌ها خم و وزنه را در دامنه کنترل‌شده باز کن. این وضعیت سر بلند پشت‌بازو را در طول بیشتری قرار می‌دهد.',
        alt: 'پشت‌بازو دمبل بالای سر.',
        superset: 'با جلو بازو دمبل میز شیب‌دار انجام می‌شود.' },
      { name: 'جلو بازو معکوس EZ', en: 'Reverse EZ Curl', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'forearms', section: 'main',
        target: 'براکیورادیالیس و عضلات اکستنسور ساعد.',
        desc: 'کف دست رو به پایین، مچ ثابت و آرنج کنار تنه. وزنه را کنترل‌شده بالا ببر. از وزنه سنگین و فشار اضافی روی مچ خودداری کن.',
        alt: 'جلو بازو معکوس دمبل.',
        superset: 'مچ‌کرل — جفت عضلات خم‌کننده و بازکننده ساعد.' },
      { name: 'مچ‌کرل', en: 'Wrist Curl', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۶۰ ثانیه', restSec: 60, muscle: 'forearms', section: 'main',
        target: 'فلکسورهای ساعد (Wrist Flexors).',
        desc: 'ساعد را روی نیمکت ثابت کن، کف دست رو به بالا و حرکت را فقط از مچ انجام بده. دامنه کامل و کنترل‌شده داشته باش.',
        alt: 'مچ‌کرل دمبل.',
        superset: 'با جلو بازو معکوس EZ انجام می‌شود.' },
      { name: 'تمرین گردن با کش سبک', en: 'Neck Flexion / Extension', type: 'iso', typeText: 'Isolation', sets: 2, range: [15, 20], setsNote: 'در هر جهت', restText: '۶۰–۹۰ ثانیه', restSec: 60, muscle: 'neck', section: 'main',
        target: 'عضلات خم‌کننده و بازکننده گردن.',
        desc: 'با مقاومت بسیار سبک شروع کن. حرکت در دامنه کوتاه و کنترل‌شده انجام شود. از حرکت انفجاری، فشار دستی شدید و وزنه‌های سنگین روی سر خودداری کن.',
        alt: 'تمرین ایزومتریک گردن با مقاومت دست، در جهت جلو و عقب.',
        superset: 'ندارد؛ تمرین گردن مستقل انجام شود.' }
    ]
  },
  3: {
    name: 'چهارشنبه — Lower B | پایین‌تنه B',
    parts: 'زنجیره پشتی + باسن + چهارسر + همسترینگ + فیله + ساق + شکم',
    focus: 'تمرکز بر باسن و زنجیره پشتی، تکمیل چهارسر با حرکت تک‌پا، تقویت ساق عمقی و تمرین عضلات مرکزی. حجم ددلیفت کنترل شده است تا با ددلیفت رومانیایی یکشنبه تداخل ریکاوری ایجاد نشود.',
    ex: [
      { name: 'ددلیفت تراپ‌بار', en: 'Trap Bar Deadlift', type: 'compound', typeText: 'Compound', sets: 2, range: [4, 6], restText: '۱۸۰ ثانیه', restSec: 180, muscle: 'legs', section: 'main',
        target: 'گلوتئوس ماکسیموس، چهارسر، همسترینگ، فیله و عضلات گریپ.',
        desc: 'حرکت قدرتی و سنگین هفته. شکم را منقبض کن، ستون فقرات را خنثی نگه دار و وزنه را با فشار پا و بازشدن کنترل‌شده لگن بلند کن. پیش از خراب‌شدن فرم ست را تمام کن.',
        alt: 'ددلیفت کلاسیک یا تراپ‌بار سبک‌تر.',
        superset: 'ندارد؛ با هیچ حرکت دیگری سوپرست نشود.' },
      { name: 'هاک اسکات', en: 'Hack Squat', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'quads', section: 'main',
        target: 'چهارسر ران، با مشارکت باسن و نزدیک‌کننده‌های ران.',
        desc: 'تنه و پشت را به تکیه‌گاه بچسبان. زانوها در راستای پنجه حرکت کنند. تا عمق مناسب پایین برو و بدون قفل‌کردن شدید زانو بالا بیا.',
        alt: 'جلو اسکات یا پرس پا.',
        superset: 'پشت پا خوابیده — جفت چهارسر و همسترینگ.' },
      { name: 'پشت پا خوابیده', en: 'Lying Leg Curl', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 12], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ.',
        desc: 'لگن را روی پد ثابت نگه دار، پاشنه‌ها را به سمت باسن جمع کن و در بخش منفی حرکت کنترل داشته باش.',
        alt: 'پشت پا نشسته.',
        superset: 'با هاک اسکات انجام می‌شود.' },
      { name: 'لانج بلغاری', en: 'Bulgarian Split Squat', type: 'compound', typeText: 'Compound', sets: 2, range: [8, 10], setsNote: 'برای هر پا', restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'glutes', section: 'main',
        target: 'باسن، چهارسر و عضلات تثبیت‌کننده لگن.',
        desc: 'پای عقب روی نیمکت، پای جلو به اندازه مناسب جلوتر قرار بگیرد. پایین برو تا دامنه مناسب بدون از دست دادن تعادل و فرم حاصل شود. کمی خم‌شدن تنه به جلو تأکید روی باسن را افزایش می‌دهد.',
        alt: 'لانج راه‌رفتنی یا استپ‌آپ.',
        superset: 'ندارد.' },
      { name: 'هیپ‌تراست', en: 'Hip Thrust', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'glutes', section: 'main',
        target: 'گلوتئوس ماکسیموس (Gluteus Maximus)، عضله اصلی باسن.',
        desc: 'بالای حرکت لگن را کامل باز کن، دنده‌ها پایین و شکم منقبض باشد. در اوج حرکت ۱ تا ۲ ثانیه مکث کن و از بیش‌ازحد قوس‌دادن کمر جلوگیری کن.',
        alt: 'هیپ‌تراست دستگاه یا اسمیت.',
        superset: 'پالوف پرس سیم‌کش — جفت باسن و ثبات مرکزی.' },
      { name: 'پالوف پرس', en: 'Pallof Press', type: 'iso', typeText: 'Core', sets: 2, range: [10, 12], setsNote: 'برای هر سمت', restText: '۶۰ ثانیه', restSec: 60, muscle: 'abs', section: 'main',
        target: 'عضلات عرضی شکم و عضلات ضدچرخش تنه.',
        desc: 'کابل را در ارتفاع سینه قرار بده، دسته را مستقیم جلو ببر و اجازه نده تنه به سمت دستگاه بچرخد. لگن و شانه‌ها ثابت بمانند.',
        alt: 'پلانک پهلو یا تمرین ضدچرخش با کش.',
        superset: 'با هیپ‌تراست انجام می‌شود.' },
      { name: 'ساق پا نشسته', en: 'Seated Calf Raise', type: 'iso', typeText: 'Isolation', sets: 4, range: [12, 20], restText: '۷۵ ثانیه', restSec: 75, muscle: 'calves', section: 'main',
        target: 'سولئوس (Soleus)، بخش عمقی ساق.',
        desc: 'زانو خم، پنجه ثابت و پاشنه را در پایین تا کشش مناسب پایین بیاور. در بالا مکث کوتاه داشته باش و از نیمه‌کاره اجراکردن پرهیز کن.',
        alt: 'ساق نشسته دستگاه.',
        superset: 'بالا آوردن زانو از حالت آویزان — جفت ساق و شکم.' },
      { name: 'بالا آوردن زانو آویزان', en: 'Hanging Knee Raise', type: 'iso', typeText: 'Core', sets: 3, range: [10, 15], restText: '۶۰–۹۰ ثانیه', restSec: 60, muscle: 'abs', section: 'main',
        target: 'عضلات شکم، به‌خصوص رکتوس ابدومینیس، همراه با مشارکت خم‌کننده‌های لگن.',
        desc: 'از بارفیکس آویزان شو، زانوها را بالا بیاور و در انتهای حرکت لگن را کمی به سمت دنده‌ها جمع کن. از تاب‌خوردن بدن خودداری کن.',
        alt: 'کرانچ معکوس روی نیمکت.',
        superset: 'با ساق نشسته انجام می‌شود.' },
      { name: 'هایپراکستنشن کنترل‌شده', en: '45° Back Extension', type: 'iso', typeText: 'Isolation / Posterior Chain', sets: 2, range: [12, 15], restText: '۹۰ ثانیه', restSec: 90, muscle: 'lowerback', section: 'main',
        target: 'عضلات راست‌کننده ستون فقرات، باسن و همسترینگ.',
        desc: 'ستون فقرات را خنثی نگه دار و حرکت را از مفصل لگن انجام بده. تا وضعیت صاف بدن بالا بیا؛ به عقب بیش‌ازحد خم نشو. در صورت خستگی باقی‌مانده از ددلیفت، این حرکت را حذف کن.',
        alt: 'تمرین اکستنشن لگن با کابل یا تمرین Bird Dog.',
        superset: 'ندارد؛ پس از حرکات اصلی و با وزنه سبک انجام شود.' }
    ]
  }
}
// ==================== برنامهٔ دوم: سوپرست حرفه‌ای (عضلهٔ بزرگ + عضلهٔ کوچک) ====================
// منطق: در هر سوپرست اول عضلهٔ بزرگ و بعد عضلهٔ کوچک تمرین می‌شود؛ بین دو حرکت استراحت نیست
// و بعد از هر جفت ۷۵ تا ۱۵۰ ثانیه استراحت می‌کنی. حرکات سنگین اصلی مستقل می‌مانند.
export const SUPERSET_SESSIONS: Record<number, SessionTemplate> = {
  6: {
    name: 'شنبه — Upper A | سوپرست بالاتنه',
    parts: 'سینه + پشت + سرشانه (سه‌سرشانه) + جلو بازو + پشت‌بازو + کول',
    focus: 'هر جفت سوپرست = عضلهٔ بزرگ + عضلهٔ کوچک غیررقیب؛ تریپ‌ست سرشانه برای هر سه سر شانه. زمان تمرین کوتاه‌تر، پمپاژ بالاتر، قدرت حرکات اصلی حفظ می‌شود.',
    ex: [
      { name: 'پرس سینه هالتر', en: 'Barbell Bench Press', type: 'compound', typeText: 'سوپرست A · Compound', sets: 3, range: [6, 8], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'chest', section: 'main', group: 'سوپرست A',
        target: 'عضلهٔ سینه بزرگ (Pectoralis Major) — الیاف جناغی با مشارکت سرشانه جلویی و پشت‌بازو.',
        desc: 'حرکت اصلی روز برای قدرت و حجم سینه. کتف‌ها را عقب و پایین تثبیت کن، پاها محکم، آرنج‌ها حدود ۴۵ تا ۶۰ درجه. میله را با کنترل به میانی/پایینی سینه پایین بیاور.',
        alt: 'پرس سینه دمبل یا دستگاه.',
        superset: 'جفت با جلو بازو EZ — سینه (بزرگ) + جلو بازو (کوچک)؛ جفت غیررقیب تا قدرت پرس حفظ شود.' },
      { name: 'جلو بازو EZ', en: 'EZ Bar Curl', type: 'iso', typeText: 'سوپرست A · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'arms', section: 'main', group: 'سوپرست A',
        target: 'بایسپس براکی و براکیالیس؛ قطر بازو.',
        desc: 'آرنج کنار تنه ثابت، مچ طبیعی، بدون تاب‌دادن بدن. بخش منفی را ۲ تا ۳ ثانیه کنترل‌شده پایین بیاور.',
        alt: 'جلو بازو دمبل یا لاری.',
        superset: 'جفت با پرس سینه هالتر — بعد از جفت ۱۲۰ ثانیه استراحت کن.' },
      { name: 'زیربغل دستگاه تکیه‌دار', en: 'Chest Supported Row', type: 'compound', typeText: 'سوپرست B · Compound', sets: 3, range: [8, 10], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'lats', section: 'main', group: 'سوپرست B',
        target: 'پشت میانی، رومبوئید، تراپس میانی و لات؛ ضخامت پشت.',
        desc: 'سینه روی تکیه‌گاه ثابت، آرنج‌ها را به عقب بکش و در انتها کتف‌ها را جمع کن. از پرتاب وزنه و بالاانداختن شانه‌ها پرهیز کن.',
        alt: 'زیربغل هالتر خم، تی‌بار یا قایقی سیم‌کش.',
        superset: 'جفت با پشت‌بازو سیم‌کش طنابی — پشت (بزرگ) + پشت‌بازو (کوچک).' },
      { name: 'پشت‌بازو سیم‌کش طنابی', en: 'Rope Triceps Pushdown', type: 'iso', typeText: 'سوپرست B · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'arms', section: 'main', group: 'سوپرست B',
        target: 'سه‌سر بازویی با تأکید بر سر خارجی و میانی.',
        desc: 'آرنج‌ها کنار بدن ثابت، طناب را به پایین فشار بده و در انتها دو سر طناب را کمی از هم باز کن. شانه را وارد حرکت نکن.',
        alt: 'پشت‌بازو میله صاف سیم‌کش.',
        superset: 'جفت با زیربغل دستگاه تکیه‌دار.' },
      { name: 'پرس بالا سینه دمبل', en: 'Incline Dumbbell Press', type: 'compound', typeText: 'سوپرست C · Compound', sets: 3, range: [8, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'chest', section: 'main', group: 'سوپرست C',
        target: 'بخش ترقوه‌ای سینه بزرگ (بالاسینه)، سرشانه جلویی و پشت‌بازو.',
        desc: 'زاویه نیمکت ۱۵ تا ۳۰ درجه (حداکثر ۴۵). دمبل‌ها را با کنترل پایین بیاور و از کشش عمیقِ بدون درد استفاده کن.',
        alt: 'پرس بالا سینه هالتر یا دستگاه.',
        superset: 'جفت آنتاگونیست با لت سیم‌کش — سینه (فشار) + لات (کشش)؛ بهترین جفت برای عملکرد و پمپاژ.' },
      { name: 'لت سیم‌کش دست متوسط', en: 'Lat Pulldown', type: 'compound', typeText: 'سوپرست C · Compound', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'lats', section: 'main', group: 'سوپرست C',
        target: 'لاتیسیموس دورسی و ترس ماژور؛ پهنای پشت.',
        desc: 'سینه بالا، تنه تقریباً ثابت، آرنج‌ها به سمت پایین و کنار بدن. دسته را تا بالای سینه پایین بیاور؛ پشت گردن نکش.',
        alt: 'بارفیکس یا لت دست جمع.',
        superset: 'جفت با پرس بالا سینه دمبل.' },
      { name: 'پرس سرشانه دمبل', en: 'Seated Dumbbell Shoulder Press', type: 'compound', typeText: 'تریپ‌ست D · Compound', sets: 2, range: [8, 10], restText: 'بدون استراحت بین سه حرکت؛ ۹۰–۱۲۰ ثانیه بعد از تریپ‌ست', restSec: 90, muscle: 'shoulders', section: 'main', group: 'تریپ‌ست D',
        target: 'دلتوئید جلویی و میانی با مشارکت پشت‌بازو.',
        desc: 'پشت به تکیه‌گاه، شکم منقبض، دمبل‌ها در مسیر طبیعی و بدون قوس بیش‌ازحد کمر بالا بروند.',
        alt: 'پرس سرشانه دستگاه یا هالتر.',
        superset: 'عضو اول تریپ‌ست D — سرشانه.' },
      { name: 'نشر جانب دمبل', en: 'Dumbbell Lateral Raise', type: 'iso', typeText: 'تریپ‌ست D · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین سه حرکت؛ ۹۰–۱۲۰ ثانیه بعد از تریپ‌ست', restSec: 90, muscle: 'shoulders', section: 'main', group: 'تریپ‌ست D',
        target: 'دلتوئید میانی؛ پهنای شانه.',
        desc: 'آرنج کمی خم، مچ طبیعی، دست‌ها را تا حدود ارتفاع شانه بالا بیاور. تاب‌دادن تنه ممنوع.',
        alt: 'نشر جانب سیم‌کش.',
        superset: 'عضو دوم تریپ‌ست D — سرشانه میانی.' },
      { name: 'فیس پول سیم‌کش', en: 'Face Pull', type: 'iso', typeText: 'تریپ‌ست D · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین سه حرکت؛ ۹۰–۱۲۰ ثانیه بعد از تریپ‌ست', restSec: 90, muscle: 'rear', section: 'main', group: 'تریپ‌ست D',
        target: 'پشت‌شانه، تراپس میانی/پایینی و چرخاننده‌های خارجی شانه؛ سلامت شانه.',
        desc: 'طناب را به سمت صورت بکش، آرنج‌ها باز و در انتها چرخش خارجی کنترل‌شده. قوس کمر و بالاانداختن شانه ممنوع.',
        alt: 'نشر خم سیم‌کش یا دمبل.',
        superset: 'عضو سوم تریپ‌ست D — پشت‌شانه؛ تریپ‌ست سه‌سر شانه را کامل می‌کند.' },
      { name: 'شراگ دمبل', en: 'Dumbbell Shrug', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'traps', section: 'main',
        target: 'تراپس بالایی؛ کول و نمای گردن/شانه.',
        desc: 'دمبل‌ها کنار بدن، شانه‌ها را مستقیم بالا ببر، یک ثانیه مکث و کنترل‌شده پایین بیاور. شانه‌ها نچرخند.',
        alt: 'شراگ هالتر یا دستگاه.',
        superset: 'ندارد؛ پایان‌بندی کول روز مستقل اجرا شود.' }
    ]
  },
  0: {
    name: 'یکشنبه — Lower A | سوپرست پایین‌تنه',
    parts: 'چهارسر + همسترینگ + باسن + ساق + شکم + جلوی ساق + داخل ران',
    focus: 'اسکوات سنگین مستقل می‌ماند؛ بقیهٔ روز با جفت‌های چهارسر/همسترینگ و ساق/شکم اجرا می‌شود تا پایین‌تنه کامل بدون زمان اضافه پوشش داده شود.',
    ex: [
      { name: 'اسکوات هالتر', en: 'Barbell Back Squat', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 8], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'legs', section: 'main',
        target: 'چهارسر ران، گلوتئوس ماکسیموس و عضلات تثبیت‌کنندهٔ مرکزی.',
        desc: 'حرکت اصلی و سنگین روز — مستقل و بدون سوپرست. پاها به عرض مناسب، زانو هم‌راستا با پنجه، ستون فقرات خنثی؛ تا عمقی که کنترل لگن حفظ شود.',
        alt: 'هاک اسکات یا گابلت اسکات.',
        superset: 'ندارد؛ حرکات اصلی سنگین همیشه مستقل اجرا می‌شوند.' },
      { name: 'پرس پا', en: 'Leg Press', type: 'compound', typeText: 'سوپرست A · Compound', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۹۰–۱۲۰ ثانیه بعد از جفت', restSec: 90, muscle: 'quads', section: 'main', group: 'سوپرست A',
        target: 'چهارسر ران با مشارکت باسن و نزدیک‌کننده‌های ران.',
        desc: 'پاها به عرض شانه، زانو هم‌راستا با پنجه. پایین‌رفتن کنترل‌شده بدون جداشدن لگن از پشتی؛ در بالا زانو را قفل نکن.',
        alt: 'جلو اسکات یا هاک اسکات.',
        superset: 'جفت با پشت پا نشسته — چهارسر (بزرگ) + همسترینگ.' },
      { name: 'پشت پا نشسته', en: 'Seated Leg Curl', type: 'iso', typeText: 'سوپرست A · Isolation', sets: 3, range: [10, 15], restText: 'بدون استراحت بین دو حرکت؛ ۹۰–۱۲۰ ثانیه بعد از جفت', restSec: 90, muscle: 'hamstrings', section: 'main', group: 'سوپرست A',
        target: 'همسترینگ با تأکید بر طول عضلانی کشیده.',
        desc: 'لگن به پشتی بچسبد، ساق را جمع کن و در انتها مکث کوتاه؛ فاز منفی کنترل‌شده.',
        alt: 'پشت پا خوابیده.',
        superset: 'جفت با پرس پا.' },
      { name: 'ددلیفت رومانیایی', en: 'Romanian Deadlift', type: 'compound', typeText: 'سوپرست B · Compound', sets: 3, range: [8, 10], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'hamstrings', section: 'main', group: 'سوپرست B',
        target: 'همسترینگ، گلوتئوس ماکسیموس و تثبیت‌کننده‌های ستون فقرات.',
        desc: 'هیپ‌هینج: لگن به عقب، زانو کمی خم، هالتر نزدیک پا و ستون فقرات خنثی؛ تا جایی که کشش همسترینگ حفظ شود و کمر گرد نشود.',
        alt: 'ددلیفت رومانیایی دمبل.',
        superset: 'جفت با ساق ایستاده — زنجیره پشتی (بزرگ) + ساق (کوچک)؛ ساق در رومانیایی خسته نمی‌شود.' },
      { name: 'ساق پا ایستاده', en: 'Standing Calf Raise', type: 'iso', typeText: 'سوپرست B · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'calves', section: 'main', group: 'سوپرست B',
        target: 'گاستروکنمیوس؛ بخش سطحی و حجیم ساق.',
        desc: 'زانو تقریباً صاف، پاشنه تا کشش مناسب پایین و در بالا انقباض کامل. حرکت فنری و نیمه‌کاره ممنوع.',
        alt: 'ساق ایستاده دستگاه.',
        superset: 'جفت با ددلیفت رومانیایی.' },
      { name: 'کرانچ سیم‌کش', en: 'Cable Crunch', type: 'iso', typeText: 'سوپرست C · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'abs', section: 'main', group: 'سوپرست C',
        target: 'رکتوس ابدومینیس.',
        desc: 'دنده‌ها را به سمت لگن نزدیک کن و حرکت با خم‌شدن کنترل‌شدهٔ تنه انجام شود؛ صرفاً با دست طناب را پایین نکش.',
        alt: 'کرانچ دستگاه یا شیب‌دار.',
        superset: 'جفت با تیبیالیس ریز — دو عضلهٔ کوچک، جفت صرفه‌جوی در زمان.' },
      { name: 'تیبیالیس رِیز', en: 'Tibialis Raise', type: 'iso', typeText: 'سوپرست C · Isolation', sets: 3, range: [15, 20], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'tibialis', section: 'main', group: 'سوپرست C',
        target: 'تیبیالیس قدامی؛ تعادل مچ و سلامت ساق.',
        desc: 'پاشنه ثابت، پنجه‌ها را به سمت ساق بالا بکش و آهسته پایین بیاور.',
        alt: 'تیبیالیس دستگاه یا تکیه به دیوار.',
        superset: 'جفت با کرانچ سیم‌کش.' },
      { name: 'دستگاه داخل ران', en: 'Hip Adduction Machine', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۶۰–۷۵ ثانیه', restSec: 60, muscle: 'inner', section: 'main',
        target: 'عضلات نزدیک‌کنندهٔ ران (Hip Adductors).',
        desc: 'پاها را با کنترل به هم برسان، مکث کوتاه و اجازه نده وزنه با ضربه حرکت کند.',
        alt: 'اداکشن سیم‌کش.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  },
  2: {
    name: 'سه‌شنبه — Upper B | سوپرست بالاتنه B',
    parts: 'پشت + بالاسینه + سینه + پشت‌شانه + سرشانه میانی + بازو + ساعد + گردن',
    focus: 'زاویه‌های متفاوت نسبت به شنبه: تأکید بر کشش عمودی و ضخامت پشت؛ پنج سوپرست پشت‌سرهم به‌همراه تمرین گردن در پایان.',
    ex: [
      { name: 'بارفیکس', en: 'Pull-Up', type: 'compound', typeText: 'سوپرست A · Compound', sets: 3, range: [6, 10], restText: 'بدون استراحت بین دو حرکت؛ ۱۵۰ ثانیه بعد از جفت', restSec: 150, muscle: 'lats', section: 'main', group: 'سوپرست A',
        target: 'لاتیسیموس دورسی، ترس ماژور و جلو بازو؛ پهنای پشت.',
        desc: 'از حالت آویزان کنترل‌شده شروع کن، کتف‌ها درست حرکت کنند و آرنج‌ها به سمت پایین هدایت شوند. تاب‌دادن بدن ممنوع.',
        alt: 'لت سیم‌کش دست باز.',
        superset: 'جفت آنتاگونیست با پرس بالا سینه هالتر — هر دو سنگین؛ بعد از جفت ۱۵۰ ثانیه استراحت.' },
      { name: 'پرس بالا سینه هالتر', en: 'Incline Barbell Bench Press', type: 'compound', typeText: 'سوپرست A · Compound', sets: 3, range: [6, 10], restText: 'بدون استراحت بین دو حرکت؛ ۱۵۰ ثانیه بعد از جفت', restSec: 150, muscle: 'chest', section: 'main', group: 'سوپرست A',
        target: 'بخش ترقوه‌ای سینه بزرگ (بالاسینه) با مشارکت سرشانه جلویی.',
        desc: 'نیمکت ۱۵ تا ۳۰ درجه، کتف تثبیت‌شده و میله با کنترل به قسمت بالایی سینه.',
        alt: 'پرس بالا سینه دمبل یا دستگاه.',
        superset: 'جفت با بارفیکس.' },
      { name: 'قایقی سیم‌کش', en: 'Seated Cable Row', type: 'compound', typeText: 'سوپرست B · Compound', sets: 3, range: [8, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'lats', section: 'main', group: 'سوپرست B',
        target: 'رومبوئید، تراپس میانی/پایینی و لات؛ ضخامت پشت.',
        desc: 'تنه ثابت، سینه بالا، آرنج‌ها به عقب و در انتها جمع‌شدن کنترل‌شدهٔ کتف‌ها. جلو/عقب بردن بیش‌ازحد تنه ممنوع.',
        alt: 'تی‌بار یا زیربغل دمبل تک‌دست.',
        superset: 'جفت با پشت‌بازو بالای سر — پشت (بزرگ) + پشت‌بازو (کوچک).' },
      { name: 'پشت‌بازو بالای سر سیم‌کش', en: 'Overhead Cable Triceps Extension', type: 'iso', typeText: 'سوپرست B · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'arms', section: 'main', group: 'سوپرست B',
        target: 'سر بلند پشت‌بازو (Long Head) در وضعیت کشیده.',
        desc: 'بازوها کنار سر ثابت، آرنج خم و وزنه را در دامنهٔ کنترل‌شده باز کن.',
        alt: 'پشت‌بازو دمبل بالای سر.',
        superset: 'جفت با قایقی سیم‌کش.' },
      { name: 'پرس سینه دستگاه', en: 'Machine Chest Press', type: 'compound', typeText: 'سوپرست C · Compound', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'chest', section: 'main', group: 'سوپرست C',
        target: 'سینه بزرگ، به‌خصوص الیاف جناغی.',
        desc: 'صندلی طوری تنظیم شود که دسته‌ها در محدودهٔ میانی سینه باشند. دامنهٔ کامل و بدون درد.',
        alt: 'پرس سینه دمبل.',
        superset: 'جفت با جلو بازو دمبل میز شیب‌دار — سینه (بزرگ) + جلو بازو (کوچک).' },
      { name: 'جلو بازو دمبل میز شیب‌دار', en: 'Incline Dumbbell Curl', type: 'iso', typeText: 'سوپرست C · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'arms', section: 'main', group: 'سوپرست C',
        target: 'بایسپس براکی با تأکید بر سر بلند در وضعیت کشیده.',
        desc: 'بازوها کمی پشت تنه؛ آرنج ثابت و دمبل بدون تاب بالا. کشش کنترل‌شده در پایین دامنه.',
        alt: 'جلو بازو EZ یا لاری.',
        superset: 'جفت با پرس سینه دستگاه.' },
      { name: 'نشر خم دستگاه', en: 'Reverse Pec Deck', type: 'iso', typeText: 'سوپرست D · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'rear', section: 'main', group: 'سوپرست D',
        target: 'دلتوئید پشتی و عضلات پشت فوقانی.',
        desc: 'سینه به پشتی تکیه، دست‌ها به طرفین باز شوند؛ شانه بالا نرود و وزنه پرتاب نشود.',
        alt: 'نشر خم دمبل یا سیم‌کش.',
        superset: 'جفت با نشر جانب سیم‌کش — پشت‌شانه + سرشانه میانی.' },
      { name: 'نشر جانب سیم‌کش', en: 'Cable Lateral Raise', type: 'iso', typeText: 'سوپرست D · Isolation', sets: 3, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'shoulders', section: 'main', group: 'سوپرست D',
        target: 'دلتوئید میانی؛ پهنای شانه.',
        desc: 'کابل در تمام دامنه تنش دارد؛ حرکت کنترل‌شده، شانه بالا و تاب‌دادن تنه ممنوع.',
        alt: 'نشر جانب دمبل.',
        superset: 'جفت با نشر خم دستگاه.' },
      { name: 'جلو بازو معکوس EZ', en: 'Reverse EZ Curl', type: 'iso', typeText: 'سوپرست E · Isolation', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۶۰ ثانیه بعد از جفت', restSec: 60, muscle: 'forearms', section: 'main', group: 'سوپرست E',
        target: 'براکیورادیالیس و اکستنسورهای ساعد.',
        desc: 'کف دست رو به پایین، مچ ثابت و آرنج کنار تنه؛ وزنهٔ سبک و کنترل‌شده.',
        alt: 'جلو بازو معکوس دمبل.',
        superset: 'جفت با مچ‌کرل — خم‌کننده و بازکنندهٔ ساعد.' },
      { name: 'مچ‌کرل', en: 'Wrist Curl', type: 'iso', typeText: 'سوپرست E · Isolation', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۶۰ ثانیه بعد از جفت', restSec: 60, muscle: 'forearms', section: 'main', group: 'سوپرست E',
        target: 'فلکسورهای ساعد.',
        desc: 'ساعد روی نیمکت ثابت، کف دست رو به بالا و حرکت فقط از مچ؛ دامنهٔ کامل.',
        alt: 'مچ‌کرل دمبل.',
        superset: 'جفت با جلو بازو معکوس EZ.' },
      { name: 'تمرین گردن با کش سبک', en: 'Neck Flexion / Extension', type: 'iso', typeText: 'Isolation', sets: 2, range: [15, 20], setsNote: 'در هر جهت', restText: '۶۰–۹۰ ثانیه', restSec: 60, muscle: 'neck', section: 'main',
        target: 'عضلات خم‌کننده و بازکنندهٔ گردن.',
        desc: 'مقاومت بسیار سبک، دامنهٔ کوتاه و کنترل‌شده. حرکت انفجاری و وزنهٔ سنگین روی سر ممنوع.',
        alt: 'ایزومتریک گردن با مقاومت دست.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  },
  3: {
    name: 'چهارشنبه — Lower B | سوپرست پایین‌تنه B',
    parts: 'باسن + زنجیرهٔ پشتی + چهارسر + همسترینگ + ساق + فیله + شکم',
    focus: 'ددلیفت تراپ‌بار سنگین مستقل است؛ بقیهٔ روز چهار سوپرست: چهارسر/همسترینگ، باسن/مرکزی، لانج/ساق و شکم/فیله.',
    ex: [
      { name: 'ددلیفت تراپ‌بار', en: 'Trap Bar Deadlift', type: 'compound', typeText: 'Compound', sets: 2, range: [4, 6], restText: '۱۸۰ ثانیه', restSec: 180, muscle: 'legs', section: 'main',
        target: 'گلوتئوس ماکسیموس، چهارسر، همسترینگ، فیله و گریپ.',
        desc: 'سنگین‌ترین حرکت هفته — مستقل. شکم منقبض، ستون فقرات خنثی و وزنه با فشار پا و بازشدن کنترل‌شدهٔ لگن بلند شود؛ پیش از خراب‌شدن فرم ست را تمام کن.',
        alt: 'ددلیفت کلاسیک یا تراپ‌بار سبک‌تر.',
        superset: 'ندارد؛ با هیچ حرکتی سوپرست نشود.' },
      { name: 'هاک اسکات', en: 'Hack Squat', type: 'compound', typeText: 'سوپرست A · Compound', sets: 3, range: [8, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'quads', section: 'main', group: 'سوپرست A',
        target: 'چهارسر ران با مشارکت باسن.',
        desc: 'تنه و پشت به تکیه‌گاه چسبیده، زانو هم‌راستا با پنجه؛ تا عمق مناسب پایین و بدون قفل‌شدن شدید زانو بالا بیا.',
        alt: 'جلو اسکات یا پرس پا.',
        superset: 'جفت با پشت پا خوابیده — چهارسر (بزرگ) + همسترینگ.' },
      { name: 'پشت پا خوابیده', en: 'Lying Leg Curl', type: 'iso', typeText: 'سوپرست A · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۱۲۰ ثانیه بعد از جفت', restSec: 120, muscle: 'hamstrings', section: 'main', group: 'سوپرست A',
        target: 'همسترینگ.',
        desc: 'لگن روی پد ثابت، پاشنه به سمت باسن و بخش منفی کنترل‌شده.',
        alt: 'پشت پا نشسته.',
        superset: 'جفت با هاک اسکات.' },
      { name: 'هیپ‌تراست', en: 'Hip Thrust', type: 'compound', typeText: 'سوپرست B · Compound', sets: 3, range: [8, 12], restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'glutes', section: 'main', group: 'سوپرست B',
        target: 'گلوتئوس ماکسیموس؛ عضلهٔ اصلی باسن.',
        desc: 'در اوج حرکت لگن کامل باز، دنده‌ها پایین و شکم منقبض؛ ۱ تا ۲ ثانیه مکث و بدون قوس بیش‌ازحد کمر.',
        alt: 'هیپ‌تراست دستگاه یا اسمیت.',
        superset: 'جفت با پالوف پرس — باسن (بزرگ) + مرکزی (کوچک).' },
      { name: 'پالوف پرس', en: 'Pallof Press', type: 'iso', typeText: 'سوپرست B · Core', sets: 3, range: [10, 12], setsNote: 'برای هر سمت', restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'abs', section: 'main', group: 'سوپرست B',
        target: 'عضلات عرضی شکم و ضدچرخش تنه.',
        desc: 'کابل در ارتفاع سینه، دسته مستقیم جلو و اجازه نده تنه بچرخد؛ لگن و شانه ثابت.',
        alt: 'پلانک پهلو یا ضدچرخش با کش.',
        superset: 'جفت با هیپ‌تراست.' },
      { name: 'لانج بلغاری', en: 'Bulgarian Split Squat', type: 'compound', typeText: 'سوپرست C · Compound', sets: 2, range: [8, 10], setsNote: 'برای هر پا', restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'glutes', section: 'main', group: 'سوپرست C',
        target: 'باسن، چهارسر و تثبیت‌کننده‌های لگن.',
        desc: 'پای عقب روی نیمکت؛ پایین‌رفتن تا دامنهٔ مناسب بدون از‌دست‌دادن تعادل. خم‌شدن کمی تنه تأکید باسن را بالا می‌برد.',
        alt: 'لانج راه‌رفتنی یا استپ‌آپ.',
        superset: 'جفت با ساق نشسته — لانج (بزرگ) + ساق (کوچک).' },
      { name: 'ساق پا نشسته', en: 'Seated Calf Raise', type: 'iso', typeText: 'سوپرست C · Isolation', sets: 2, range: [15, 20], restText: 'بدون استراحت بین دو حرکت؛ ۹۰ ثانیه بعد از جفت', restSec: 90, muscle: 'calves', section: 'main', group: 'سوپرست C',
        target: 'سولئوس (Soleus)، بخش عمقی ساق.',
        desc: 'زانو خم، پاشنه تا کشش مناسب پایین و مکث کوتاه در بالا؛ نیمه‌کاره اجرا نشود.',
        alt: 'ساق نشسته دستگاه.',
        superset: 'جفت با لانج بلغاری.' },
      { name: 'بالا آوردن زانو آویزان', en: 'Hanging Knee Raise', type: 'iso', typeText: 'سوپرست D · Core', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'abs', section: 'main', group: 'سوپرست D',
        target: 'رکتوس ابدومینیس با مشارکت خم‌کننده‌های لگن.',
        desc: 'آویزان شو، زانوها بالا و در انتها لگن کمی به سمت دنده‌ها جمع شود. تاب‌خوردن بدن ممنوع.',
        alt: 'کرانچ معکوس روی نیمکت.',
        superset: 'جفت با هایپراکستنشن — شکم + فیله.' },
      { name: 'هایپراکستنشن کنترل‌شده', en: '45° Back Extension', type: 'iso', typeText: 'سوپرست D · Isolation', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'lowerback', section: 'main', group: 'سوپرست D',
        target: 'راست‌کننده‌های ستون فقرات، باسن و همسترینگ.',
        desc: 'ستون خنثی و حرکت از مفصل لگن؛ تا وضعیت صاف بالا بیا و به عقب خم نشو. اگر خستگی ددلیفت مانع شد، سبک اجرا کن.',
        alt: 'اکستنشن لگن با کابل یا Bird Dog.',
        superset: 'جفت با بالا آوردن زانو آویزان.' }
    ]
  }
}

// ==================== برنامهٔ سوم: Push / Pull / Legs + Upper ====================
export const PPL_SESSIONS: Record<number, SessionTemplate> = {
  6: {
    name: 'شنبه — Push | سینه + سرشانه + پشت‌بازو',
    parts: 'سینه (هر سه سر) + سرشانه جلویی/میانی + پشت‌بازو (دو زاویه)',
    focus: 'روز فشار: همهٔ حرکات هل‌دادنی. پشت‌بازو در دو زاویه (پرس‌کردنی و بالای سر) برای رشد کامل سه‌سر بازو.',
    ex: [
      { name: 'پرس سینه هالتر', en: 'Barbell Bench Press', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 8], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'chest', section: 'main',
        target: 'سینه بزرگ (الیاف جناغی) با مشارکت سرشانه جلویی و پشت‌بازو.',
        desc: 'حرکت اصلی روز. کتف تثبیت‌شده، پاها محکم و میله با کنترل به میانی/پایینی سینه.',
        alt: 'پرس سینه دمبل یا دستگاه.',
        superset: 'ندارد؛ حرکت اصلی سنگین روز.' },
      { name: 'پرس بالا سینه دمبل', en: 'Incline Dumbbell Press', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'chest', section: 'main',
        target: 'بخش ترقوه‌ای سینه (بالاسینه).',
        desc: 'نیمکت ۱۵ تا ۳۰ درجه؛ دامنهٔ کامل با کشش کنترل‌شده در پایین.',
        alt: 'پرس بالا سینه هالتر.',
        superset: 'ندارد.' },
      { name: 'پرس سرشانه دستگاه', en: 'Machine Shoulder Press', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 10], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'shoulders', section: 'main',
        target: 'دلتوئید جلویی و میانی.',
        desc: 'پشت به تکیه‌گاه، مسیر طبیعی و بدون قوس کمر. در بالا دست‌ها را قفل نکن.',
        alt: 'پرس سرشانه دمبل یا هالتر.',
        superset: 'ندارد.' },
      { name: 'نشر جانب دمبل', en: 'Dumbbell Lateral Raise', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'shoulders', section: 'main',
        target: 'دلتوئید میانی؛ پهنای شانه.',
        desc: 'تا حدود ارتفاع شانه بالا، بدون تاب‌دادن تنه.',
        alt: 'نشر جانب سیم‌کش.',
        superset: 'ندارد.' },
      { name: 'پشت‌بازو سیم‌کش طنابی', en: 'Rope Triceps Pushdown', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 12], restText: '۷۵ ثانیه', restSec: 75, muscle: 'arms', section: 'main',
        target: 'سر خارجی و میانی سه‌سر بازو.',
        desc: 'آرنج ثابت، فشار به پایین و بازکردن طناب در انتها.',
        alt: 'پشت‌بازو میله صاف.',
        superset: 'ندارد.' },
      { name: 'پشت‌بازو بالای سر دمبل', en: 'Overhead Dumbbell Triceps Extension', type: 'iso', typeText: 'Isolation', sets: 2, range: [10, 12], restText: '۶۰–۷۵ ثانیه', restSec: 60, muscle: 'arms', section: 'main',
        target: 'سر بلند پشت‌بازو در وضعیت کشیده.',
        desc: 'آرنج کنار سر ثابت و بازکردن کنترل‌شدهٔ آرنج؛ کمر قوس نخورد.',
        alt: 'پشت‌بازو بالای سر سیم‌کش.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  },
  0: {
    name: 'یکشنبه — Pull | زیربغل + پشت + پشت‌شانه + جلو بازو',
    parts: 'لات (پهنایی) + پشت میانی (ضخامت) + پشت‌شانه + جلو بازو (دو زاویه) + کول',
    focus: 'روز کشش: تمام حرکات کشیدنی. جلو بازو با سوپرست جفت‌شدنی است تا بازو کامل کار کند.',
    ex: [
      { name: 'بارفیکس', en: 'Pull-Up', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'lats', section: 'main',
        target: 'لاتیسیموس دورسی و ترس ماژور؛ پهنای پشت.',
        desc: 'از آویزان کنترل‌شده، کتف فعال و آرنج به سمت پایین. تاب ممنوع.',
        alt: 'لت سیم‌کش دست باز.',
        superset: 'ندارد؛ حرکت اصلی روز.' },
      { name: 'زیربغل دستگاه تکیه‌دار', en: 'Chest Supported Row', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 10], restText: '۱۲۰–۱۵۰ ثانیه', restSec: 120, muscle: 'lats', section: 'main',
        target: 'پشت میانی و تراپس میانی؛ ضخامت پشت.',
        desc: 'سینه روی تکیه‌گاه، آرنج به عقب و جمع‌شدن کتف در انتها.',
        alt: 'زیربغل هالتر خم یا قایقی.',
        superset: 'ندارد.' },
      { name: 'قایقی سیم‌کش', en: 'Seated Cable Row', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'lats', section: 'main',
        target: 'رومبوئید، تراپس میانی/پایینی و لات.',
        desc: 'تنه ثابت، آرنج به عقب و کتف جمع‌شده در انتها.',
        alt: 'تی‌بار یا زیربغل تک‌دست.',
        superset: 'ندارد.' },
      { name: 'فیس پول سیم‌کش', en: 'Face Pull', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'rear', section: 'main',
        target: 'پشت‌شانه و چرخاننده‌های خارجی؛ سلامت شانه.',
        desc: 'طناب به سمت صورت، آرنج باز و چرخش خارجی در انتها.',
        alt: 'نشر خم سیم‌کش.',
        superset: 'ندارد.' },
      { name: 'جلو بازو EZ', en: 'EZ Bar Curl', type: 'iso', typeText: 'سوپرست · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'arms', section: 'main', group: 'سوپرست بازو',
        target: 'بایسپس براکی و براکیالیس.',
        desc: 'آرنج کنار تنه ثابت، منفی ۲ تا ۳ ثانیه.',
        alt: 'جلو بازو دمبل.',
        superset: 'جفت با جلو بازو چکشی — دو زاویهٔ کامل بایسپس.' },
      { name: 'جلو بازو چکشی دمبل', en: 'Hammer Curl', type: 'iso', typeText: 'سوپرست · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'arms', section: 'main', group: 'سوپرست بازو',
        target: 'براکیالیس و براکیورادیالیس؛ قطر باز از نمای جانبی.',
        desc: 'مچ خنثی (چکشی)، آرنج ثابت و بدون تاب.',
        alt: 'کابل چکشی.',
        superset: 'جفت با جلو بازو EZ.' },
      { name: 'شراگ دمبل', en: 'Dumbbell Shrug', type: 'iso', typeText: 'Isolation', sets: 2, range: [12, 15], restText: '۶۰–۷۵ ثانیه', restSec: 60, muscle: 'traps', section: 'main',
        target: 'تراپس بالایی؛ کول.',
        desc: 'شانه‌ها مستقیم بالا، مکث یک ثانیه و پایین‌آوردن کنترل‌شده.',
        alt: 'شراگ هالتر یا دستگاه.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  },
  2: {
    name: 'سه‌شنبه — Legs | پایین‌تنه کامل',
    parts: 'چهارسر + همسترینگ + باسن + ساق + شکم',
    focus: 'روز پا: اسکوات و رومانیایی به‌عنوان حرکات اصلی مستقل؛ بقیهٔ حجم با حرکات تک‌مفصلی و ساق/شکم.',
    ex: [
      { name: 'اسکوات هالتر', en: 'Barbell Back Squat', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 8], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'legs', section: 'main',
        target: 'چهارسر، گلوتئوس ماکسیموس و مغزی.',
        desc: 'زانو هم‌راستا با پنجه، ستون خنثی و عمق با کنترل لگن.',
        alt: 'هاک اسکات یا گابلت اسکات.',
        superset: 'ندارد؛ حرکت اصلی سنگین.' },
      { name: 'ددلیفت رومانیایی', en: 'Romanian Deadlift', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 10], restText: '۱۵۰ ثانیه', restSec: 150, muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ و باسن؛ زنجیرهٔ پشتی.',
        desc: 'لگن به عقب، هالتر نزدیک پا و کمر خنثی تا حفظ کشش همسترینگ.',
        alt: 'رومانیایی دمبل.',
        superset: 'ندارد.' },
      { name: 'پرس پا', en: 'Leg Press', type: 'compound', typeText: 'Compound', sets: 3, range: [10, 12], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'quads', section: 'main',
        target: 'چهارسر با مشارکت باسن.',
        desc: 'زانو هم‌راستا با پنجه، بدون جداشدن لگن و قفل‌کردن زانو.',
        alt: 'هاک اسکات.',
        superset: 'ندارد.' },
      { name: 'پشت پا نشسته', en: 'Seated Leg Curl', type: 'iso', typeText: 'Isolation', sets: 3, range: [10, 15], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'hamstrings', section: 'main',
        target: 'همسترینگ در طول کشیده.',
        desc: 'لگن چسبیده به پشتی، جمع‌کردن ساق و منفی کنترل‌شده.',
        alt: 'پشت پا خوابیده.',
        superset: 'ندارد.' },
      { name: 'ساق پا ایستاده', en: 'Standing Calf Raise', type: 'iso', typeText: 'Isolation', sets: 4, range: [10, 12], restText: '۷۵–۹۰ ثانیه', restSec: 75, muscle: 'calves', section: 'main',
        target: 'گاستروکنمیوس.',
        desc: 'دامنهٔ کامل با مکث در انقباض؛ بدون حرکت فنری.',
        alt: 'ساق دستگاه.',
        superset: 'ندارد.' },
      { name: 'کرانچ سیم‌کش', en: 'Cable Crunch', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'abs', section: 'main',
        target: 'رکتوس ابدومینیس.',
        desc: 'خم‌شدن کنترل‌شدهٔ تنه به سمت لگن، نه کشیدن با دست.',
        alt: 'کرانچ دستگاه.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  },
  3: {
    name: 'چهارشنبه — Upper & Arms | بالاتنه سبک + بازو + ساعد + گردن',
    parts: 'بالاسینه + سینه + لت + پشت‌شانه + بازو (آنتاگونیست) + ساعد + گردن',
    focus: 'روز بالاتنه سبک و تمرکز بازو: جفت‌های آنتاگونیست بازو و ساعد با سوپرست اجرا می‌شوند.',
    ex: [
      { name: 'پرس بالا سینه هالتر', en: 'Incline Barbell Bench Press', type: 'compound', typeText: 'Compound', sets: 3, range: [6, 10], restText: '۱۵۰–۱۸۰ ثانیه', restSec: 150, muscle: 'chest', section: 'main',
        target: 'بالاسینه (بخش ترقوه‌ای).',
        desc: 'نیمکت ۱۵ تا ۳۰ درجه و میله با کنترل به بالای سینه.',
        alt: 'پرس بالا سینه دمبل.',
        superset: 'ندارد.' },
      { name: 'لت دست جمع', en: 'Close-Grip Lat Pulldown', type: 'compound', typeText: 'Compound', sets: 3, range: [8, 12], restText: '۱۲۰ ثانیه', restSec: 120, muscle: 'lats', section: 'main',
        target: 'لات با تأکید زیربغل پایینی و جلو بازو.',
        desc: 'تنه ثابت، آرنج‌ها به کنار تنه و دسته تا بالای سینه.',
        alt: 'بارفیکس دست جمع.',
        superset: 'ندارد.' },
      { name: 'پرس سینه دستگاه', en: 'Machine Chest Press', type: 'compound', typeText: 'Compound', sets: 2, range: [10, 12], restText: '۹۰ ثانیه', restSec: 90, muscle: 'chest', section: 'main',
        target: 'سینه میانی/جناغی.',
        desc: 'دامنهٔ کامل بدون درد؛ دسته در محدودهٔ میانی سینه.',
        alt: 'پرس سینه دمبل.',
        superset: 'ندارد.' },
      { name: 'نشر خم دستگاه', en: 'Reverse Pec Deck', type: 'iso', typeText: 'Isolation', sets: 3, range: [12, 15], restText: '۷۵ ثانیه', restSec: 75, muscle: 'rear', section: 'main',
        target: 'پشت‌شانه.',
        desc: 'سینه به تکیه‌گاه، بازکردن دست‌ها بدون بالا‌رفتن شانه.',
        alt: 'نشر خم دمبل.',
        superset: 'ندارد.' },
      { name: 'جلو بازو لاری EZ', en: 'Preacher Curl (EZ)', type: 'iso', typeText: 'سوپرست آنتاگونیست · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'arms', section: 'main', group: 'سوپرست بازو',
        target: 'بایسپس براکی در کوتاه‌شده.',
        desc: 'بازو روی لاری ثابت، پایین‌آوردن کنترل‌شده و انقباض در بالا.',
        alt: 'جلو بازو لاری تک‌دست.',
        superset: 'جفت آنتاگونیست با پشت‌بازو میله صاف.' },
      { name: 'پشت‌بازو میله صاف سیم‌کش', en: 'Straight-Bar Pushdown', type: 'iso', typeText: 'سوپرست آنتاگونیست · Isolation', sets: 3, range: [10, 12], restText: 'بدون استراحت بین دو حرکت؛ ۷۵ ثانیه بعد از جفت', restSec: 75, muscle: 'arms', section: 'main', group: 'سوپرست بازو',
        target: 'سه‌سر بازویی (هر سه سر).',
        desc: 'آرنج ثابت، فشار کامل به پایین بدون درگیری شانه.',
        alt: 'پشت‌بازو طنابی.',
        superset: 'جفت آنتاگونیست با جلو بازو لاری.' },
      { name: 'جلو بازو معکوس EZ', en: 'Reverse EZ Curl', type: 'iso', typeText: 'سوپرست ساعد · Isolation', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۶۰ ثانیه بعد از جفت', restSec: 60, muscle: 'forearms', section: 'main', group: 'سوپرست ساعد',
        target: 'اکستنسورهای ساعد و براکیورادیالیس.',
        desc: 'کف دست رو به پایین، مچ ثابت و وزنهٔ سبک.',
        alt: 'جلو بازو معکوس دمبل.',
        superset: 'جفت با مچ‌کرل.' },
      { name: 'مچ‌کرل', en: 'Wrist Curl', type: 'iso', typeText: 'سوپرست ساعد · Isolation', sets: 2, range: [12, 15], restText: 'بدون استراحت بین دو حرکت؛ ۶۰ ثانیه بعد از جفت', restSec: 60, muscle: 'forearms', section: 'main', group: 'سوپرست ساعد',
        target: 'فلکسورهای ساعد.',
        desc: 'حرکت فقط از مچ با دامنهٔ کامل.',
        alt: 'مچ‌کرل دمبل.',
        superset: 'جفت با جلو بازو معکوس EZ.' },
      { name: 'تمرین گردن با کش سبک', en: 'Neck Flexion / Extension', type: 'iso', typeText: 'Isolation', sets: 2, range: [15, 20], setsNote: 'در هر جهت', restText: '۶۰–۹۰ ثانیه', restSec: 60, muscle: 'neck', section: 'main',
        target: 'عضلات گردن.',
        desc: 'مقاومت سبک، دامنهٔ کوتاه و کنترل‌شده در دو جهت.',
        alt: 'ایزومتریک گردن با دست.',
        superset: 'ندارد؛ پایان‌بندی روز.' }
    ]
  }
}

// days of the week that have a gym session (0=Sun..6=Sat): شنبه/یکشنبه/سه‌شنبه/چهارشنبه
export const GYM_DAYS = [6, 0, 2, 3]

// ---------- برنامه: عنوان، هدف و قوانین اجرا (عیناً طبق برنامهٔ کاربر) ----------
export const PROGRAM_TITLE = 'برنامه کامل و پیشرفته بدنسازی'
export const PROGRAM_SUBTITLE = 'چهار روز در هفته | Upper / Lower | Hypertrophy'
export const PROGRAM_GOAL = 'هدف کلی: افزایش حجم عضلانی، تناسب اندام، ضخامت و پهنای عضلات، تکمیل عضلات فرعی و زیبایی بدن.'
export const WEEK_LAYOUT = 'چیدمان هفته: شنبه Upper A · یکشنبه Lower A · دوشنبه استراحت · سه‌شنبه Upper B · چهارشنبه Lower B · پنجشنبه استراحت · جمعه استراحت'

export const EXECUTION_RULES: string[] = [
  'حرکات اصلی (Compound): استراحت ۱۵۰ تا ۱۸۰ ثانیه.',
  'حرکات تک‌مفصلی (Isolation): استراحت ۶۰ تا ۹۰ ثانیه.',
  'سوپرست: بدون استراحت برنامه‌ریزی‌شده بین دو حرکت؛ سپس ۹۰ تا ۱۵۰ ثانیه استراحت.',
  'حرکات اصلی: معمولاً ۱ تا ۳ تکرار ذخیره (RIR).',
  'حرکات تک‌مفصلی: معمولاً ۰ تا ۲ تکرار ذخیره.',
  'فاز منفی حرکت: حدود ۲ تا ۳ ثانیه کنترل‌شده.',
  'فاز مثبت: با قدرت و بدون خراب‌شدن فرم.',
  'ست‌های گرم‌کردنی جزو ست‌های اصلی محاسبه نمی‌شوند.'
]

export interface ProgressPrinciple { title: string; lines: string[] }
export const PROGRESS_PRINCIPLES: ProgressPrinciple[] = [
  {
    title: '۱. سیستم اضافه‌بار تدریجی (Progressive Overload)',
    lines: [
      'برای رشد عضلانی باید به‌مرور محرک تمرین افزایش پیدا کند.',
      'مثال برای پرس سینه:',
      'هفته اول: ۶ تکرار با وزنه مشخص.',
      'هفته دوم: ۷ تکرار با همان وزنه.',
      'هفته سوم: ۸ تکرار با همان وزنه.',
      'پس از رسیدن به بالاترین تعداد تکرار در تمام ست‌ها با فرم صحیح، وزنه را حدود ۲ تا ۵ درصد افزایش بده و دوباره از محدوده پایین تکرار شروع کن.',
      'این روش Double Progression نام دارد.'
    ]
  },
  {
    title: '۲. شدت تمرین (RIR)',
    lines: [
      'RIR یعنی تعداد تکرارهایی که در پایان ست هنوز می‌توانستی با فرم صحیح انجام بدهی.',
      'RIR 3: سه تکرار دیگر توان داشتی.',
      'RIR 2: دو تکرار دیگر توان داشتی.',
      'RIR 1: فقط یک تکرار دیگر توان داشتی.',
      'RIR 0: به ناتوانی فنی رسیدی.',
      'در اسکوات، ددلیفت و پرس‌های سنگین معمولاً به ناتوانی کامل نرو.'
    ]
  },
  {
    title: '۳. مدیریت خستگی و ریکاوری',
    lines: [
      'هر ۵ تا ۸ هفته وضعیت عملکرد و خستگی را بررسی کن. اگر افت عملکرد، خستگی انباشته یا دردهای ناشی از تمرین ایجاد شد، یک هفته حجم تمرین را حدود ۳۰ تا ۵۰ درصد کاهش بده.'
    ]
  },
  {
    title: '۴. گرم‌کردن',
    lines: [
      'پیش از هر جلسه:',
      '۵ تا ۸ دقیقه فعالیت هوازی سبک.',
      'حرکات پویا برای مفاصل مرتبط.',
      '۲ تا ۴ ست گرم‌کردنی تدریجی برای اولین حرکت اصلی.',
      'ست‌های گرم‌کردنی نباید باعث خستگی شوند.'
    ]
  },
  {
    title: '۵. تغذیه و ریکاوری',
    lines: [
      'مازاد کالری ملایم، حدود ۲۰۰ تا ۳۰۰ کیلوکالری در روز به‌عنوان نقطه شروع.',
      'پروتئین روزانه حدود ۱٫۶ تا ۲٫۲ گرم به ازای هر کیلوگرم وزن بدن.',
      'خواب حدود ۷ تا ۹ ساعت.',
      'افزایش وزن تدریجی و پایش دور کمر و عملکرد تمرینی.'
    ]
  }
]

export const FINAL_GOAL = 'هدف نهایی: افزایش حجم عضلانی با حفظ تناسب، رشد متوازن عضلات اصلی و تکمیلی، و جلوگیری از خستگی غیرضروری.'

// ==================== رجیستری برنامه‌های تمرینی ====================
// چند برنامهٔ بدنسازی تعریف می‌شود؛ کاربر یکی را «فعال» انتخاب می‌کند و سشن‌ها
// بر اساس همان برنامه ساخته می‌شوند. سشن‌های ثبت‌شده، اسنپ‌شات حرکات خود را دارند
// و با تغییر برنامهٔ فعال، تاریخچهٔ آن‌ها حفظ می‌شود.
export interface GymProgram {
  id: string
  name: string
  subtitle: string
  goal: string
  layout: string
  rules: string[]
  principles: ProgressPrinciple[]
  finalGoal: string
  days: number[] // روزهای باشگاه (0=Sun..6=Sat)
  sessions: Record<number, SessionTemplate>
}

export const CLASSIC_PROGRAM: GymProgram = {
  id: 'classic',
  name: PROGRAM_TITLE,
  subtitle: PROGRAM_SUBTITLE,
  goal: PROGRAM_GOAL,
  layout: WEEK_LAYOUT,
  rules: EXECUTION_RULES,
  principles: PROGRESS_PRINCIPLES,
  finalGoal: FINAL_GOAL,
  days: GYM_DAYS,
  sessions: SESSIONS
}

export const SUPERSET_PROGRAM: GymProgram = {
  id: 'superset',
  name: 'سوپرست حرفه‌ای — عضلهٔ بزرگ + عضلهٔ کوچک',
  subtitle: '۴ روز در هفته | Superset / Tri-set | حجم + قدرت + صرفه‌جویی زمان',
  goal: 'هدف: رشد حداکثری تمام گروه‌های عضلانی با جفت‌کردن عضلهٔ بزرگ و عضلهٔ کوچک در سوپرست/تریپ‌ست؛ پمپاژ عضلانی بالا، زمان تمرین کوتاه‌تر و حفظ قدرت در حرکات اصلی سنگین.',
  layout: 'چیدمان هفته: شنبه Upper A · یکشنبه Lower A · دوشنبه استراحت · سه‌شنبه Upper B · چهارشنبه Lower B · پنجشنبه استراحت · جمعه استراحت',
  rules: [
    'سوپرست: دو حرکت بدون استراحت بین‌آن‌ها؛ بعد از هر جفت ۷۵ تا ۱۵۰ ثانیه استراحت کن.',
    'ترتیب جفت: اول عضلهٔ بزرگ، بعد عضلهٔ کوچک؛ عضلهٔ کوچک هرگز قبل از حرکت بزرگ آن جفت تمرین نشود.',
    'تریپ‌ست: سه حرکت پشت‌سرهم بدون استراحت؛ بعد از آن ۹۰ تا ۱۲۰ ثانیه استراحت.',
    'حرکات سنگین اصلی (اسکوات، ددلیفت تراپ‌بار، پرس اصلی) همیشه مستقل و با استراحت کامل اجرا می‌شوند.',
    'جفت‌های آنتاگونیست (فشار/کشش مثل سینه+لات) بیشترین پمپاژ و بهترین عملکرد را دارند.',
    'RIR: حرکات اصلی ۱ تا ۳ تکرار ذخیره؛ سوپرست‌ها ۰ تا ۲ تکرار ذخیره.',
    'فاز منفی ۲ تا ۳ ثانیه کنترل‌شده؛ فاز مثبت قدرتی بدون خراب‌شدن فرم.',
    'ست‌های گرم‌کردنی جزو ست‌های اصلی محاسبه نمی‌شوند.'
  ],
  principles: PROGRESS_PRINCIPLES,
  finalGoal: 'هدف نهایی: پوشش هفتگی تمام گروه‌های عضلانی با بالاترین بهره‌وری زمانی — رشد متوازن، قدرت حفظ‌شده و جلوگیری از خستگی غیرضروری.',
  days: GYM_DAYS,
  sessions: SUPERSET_SESSIONS
}

export const PPL_PROGRAM: GymProgram = {
  id: 'ppl',
  name: 'Push / Pull / Legs + Upper',
  subtitle: '۴ روز در هفته | تفکیک کلاسیک + سوپرست بازو و ساعد',
  goal: 'هدف: هر گروه عضلانی در روز اختصاصی خودش با ریکاوری کامل‌تر؛ روز چهارشنبه تمرکز بازو، ساعد و گردن با جفت‌های آنتاگونیست.',
  layout: 'چیدمان هفته: شنبه Push · یکشنبه Pull · دوشنبه استراحت · سه‌شنبه Legs · چهارشنبه Upper & Arms · پنجشنبه استراحت · جمعه استراحت',
  rules: [
    'حرکات اصلی (Compound): استراحت ۱۵۰ تا ۱۸۰ ثانیه.',
    'حرکات تک‌مفصلی (Isolation): استراحت ۶۰ تا ۹۰ ثانیه.',
    'سوپرست‌های بازو/ساعد: بدون استراحت بین دو حرکت، سپس ۶۰ تا ۷۵ ثانیه استراحت.',
    'RIR: حرکات اصلی ۱ تا ۳؛ تک‌مفصلی ۰ تا ۲.',
    'فاز منفی ۲ تا ۳ ثانیه کنترل‌شده؛ فاز مثبت قدرتی.',
    'ست‌های گرم‌کردنی جزو ست‌های اصلی محاسبه نمی‌شوند.'
  ],
  principles: PROGRESS_PRINCIPLES,
  finalGoal: 'هدف نهایی: رشد متوازن تمام عضلات با روزهای اختصاصی و ریکاوری بهینه بین جلسات.',
  days: GYM_DAYS,
  sessions: PPL_SESSIONS
}

export const GYM_PROGRAMS: GymProgram[] = [SUPERSET_PROGRAM, CLASSIC_PROGRAM, PPL_PROGRAM]
export const DEFAULT_PROGRAM_ID = 'superset'

export function getProgram(id?: string): GymProgram {
  return GYM_PROGRAMS.find(p => p.id === id) ?? GYM_PROGRAMS.find(p => p.id === DEFAULT_PROGRAM_ID)!
}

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
// sessions پیش‌فرض = برنامهٔ کلاسیک (سازگار با تست‌ها)؛ برای برنامهٔ فعال،
// سشن‌های همان برنامه پاس داده می‌شود.
export function buildSession(dayISO: string, weekday: number, sessions: Record<number, SessionTemplate> = SESSIONS): SessionRecord {
  const t = sessions[weekday]
  // rest day (no template): empty skeleton for weight/food logging only
  if (!t) return { day: dayISO, ex: [], mini: [], vol: 0, dur: 0 }
  const ex: GymExercise[] = t.ex.map(e => ({
    name: e.name,
    en: e.en,
    type: e.type,
    typeText: e.typeText,
    restText: e.restText,
    group: e.group,
    sets: e.sets,
    range: e.range,
    muscle: e.muscle,
    rest: e.restSec ?? restFor(e.type),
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
