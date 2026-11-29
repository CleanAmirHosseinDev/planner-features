import type { Loan, Transaction, Goal, Asset, Product } from '../types'
import { tomanToRial } from '../lib/money'

// Reference: credit report 10 Aban 1405. Amounts in toman in prompt → converted to RIAL.
export function seedLoans(): Loan[] {
  const mk = (
    id: string, name: string, bank: string, instT: number, day: number,
    tot: number, paid: number, startISO: string, endISO?: string, principalT?: number
  ): Loan => ({
    id, name, bank,
    installment: tomanToRial(instT),
    dayOfMonth: day,
    totalInstallments: tot,
    paidInstallments: paid,
    startDate: startISO,
    endEstimated: endISO,
    principal: principalT !== undefined ? tomanToRial(principalT) : undefined,
    isGuarantee: false,
    person: 'amir'
  })
  return [
    mk('loan-g1', 'گردشگری ۱', 'گردشگری', 2220400, 2, 60, 32, '2023-08-02', '2029-02-20', 133224000),
    mk('loan-g2', 'گردشگری ۲', 'گردشگری', 3336600, 15, 60, 24, '2024-04-15', '2029-10-13'),
    mk('loan-mlt-gh', 'ملت قرض‌الحسنه', 'ملت', 2500000, 28, 120, 14, '2024-05-28', '2035-08-20'),
    mk('loan-mlt-mrh', 'ملت مرابحه', 'ملت', 7136900, 7, 60, 2, '2024-08-07', '2031-08-05'),
    mk('loan-tj1', 'تجارت ۱', 'تجارت', 3226721, 26, 36, 17, '2025-07-26', '2028-04-21', 100000000),
    mk('loan-tj2', 'تجارت ۲', 'تجارت', 7741944, 26, 36, 7, '2025-07-26', '2028-10-21', 200000000),
    mk('loan-day', 'دی', 'ایران‌زمین/دی', 6453437, 4, 36, 10, '2025-07-04', '2028-08-02', 200000000),
    mk('loan-meh', 'مهر', 'ایران‌زمین/مهر', 6061000, 4, 36, 9, '2025-07-04', '2028-09-02', 200000000),
    mk('loan-msk', 'مسکن', 'مسکن', 19110200, 4, 144, 6, '2024-07-04', '2038-02-02'),
    mk('loan-shhr', 'شهر', 'شهر', 5530970, 30, 60, 6, '2024-08-30', '2031-04-29', 196200000),
    // Spouse loans paid by Amir
    mk('loan-sp-mlt8', 'ملت ۸ میلیونی (همسر)', 'ملت', 8000000, 27, 24, 9, '2025-12-27', '2027-11-26', undefined, ),
    mk('loan-sp-zdj', 'ملت ازدواج (همسر)', 'ملت', 3450000, 28, 120, 12, '2025-12-28', undefined),
    mk('loan-sp-sph', 'سپه (همسر)', 'سپه', 18181800, 19, 24, 13, '2024-11-19', '2026-10-18'),
  ]
}

// Incomes & recurring expenses. UNKNOWN values are 0 with note "نیاز به ورودی".
export function seedTransactions(): Transaction[] {
  const t = (
    id: string, title: string, amtT: number, cat: string, dir: 'in' | 'out',
    person: 'amir' | 'spouse' | 'shared', rec: Transaction['recurrence'], day: number,
    dateISO: string, paid: boolean, note?: string
  ): Transaction => ({
    id, title, amount: tomanToRial(amtT), category: cat,
    kind: 'cash', direction: dir, person, recurrence: rec, recurDay: day,
    date: dateISO, paid, note
  })
  return [
    t('inc-salary', 'حقوق ماهانه (ملت)', 55000000, 'درآمد', 'in', 'amir', 'monthly', 22, '2026-02-01', true),
    t('inc-bonus', 'پاداش ماهانه (پاسارگاد)', 37500000, 'درآمد', 'in', 'amir', 'monthly', 10, '2026-02-01', true),
    t('inc-friend', 'بازگشت ماهانه وام دوست', 7000000, 'درآمد', 'in', 'amir', 'monthly', 1, '2026-02-01', true),
    t('inc-kalebar', 'کالابرگ ماهانه', 2000000, 'بن و اعتبار', 'in', 'shared', 'monthly', 1, '2026-02-01', true),
    // spouse income — NEEDS INPUT
    t('inc-spouse', 'درآمد همسر [نیاز به ورودی]', 0, 'درآمد', 'in', 'spouse', 'monthly', 1, '2026-02-01', false, 'نیاز به ورودی: مبلغ و روز'),
    // one-off
    t('inc-friend-full', 'بازگشت ۳۰۰ میلیون از دوست', 300000000, 'درآمد', 'in', 'amir', 'none', 1, '2027-02-12', false, 'اسفند ۱۴۰۵'),
    t('inc-gold-wd', 'برداشت سرمایه طلا ۲۴', 250000000, 'سرمایه‌گذاری', 'in', 'amir', 'none', 1, '2027-02-01', false, 'اسفند ۱۴۰۵'),
    // expenses
    t('exp-gym', 'شهریه باشگاه', 3500000, 'باشگاه و سلامت', 'out', 'amir', 'monthly', 1, '2026-02-01', true),
    t('exp-creat', 'کراتین (هر ۳ ماه)', 3000000, 'باشگاه و سلامت', 'out', 'amir', 'quarterly', 5, '2026-02-01', true),
    t('exp-uni', 'شهریه دانشگاه (ترمی)', 15000000, 'دانشگاه', 'out', 'amir', 'quarterly', 5, '2026-03-01', true),
    t('exp-snap', 'اسنپ‌پی [نیاز به ورودی]', 0, 'خرید کالا', 'out', 'shared', 'monthly', 28, '2026-02-01', false, 'متغیر، آخر ماه، ۴ ماه — مبلغ از کاربر'),
    t('exp-life', 'زندگی روزمره [نیاز به ورودی]', 0, 'خوراک', 'out', 'shared', 'monthly', 15, '2026-02-01', false, 'نیاز به ورودی'),
    t('exp-trans', 'رفت‌وآمد و اسنپ [نیاز به ورودی]', 0, 'رفت‌وآمد', 'out', 'amir', 'monthly', 15, '2026-02-01', false, 'نیاز به ورودی'),
    t('exp-dep', 'ودیعه مستأجر (۱۲ اسفند)', 500000000, 'مسکن', 'out', 'shared', 'none', 12, '2027-02-12', false),
  ]
}

export function seedGoals(): Goal[] {
  return [
    { id: 'goal-emg', title: 'صندوق اضطراری (۶ ماه هزینه)', targetAmount: tomanToRial(200000000), createdAt: '2026-02-01', deadline: '2027-08-01', priority: 1, category: 'پس‌انداز', savedSoFar: 0 },
    { id: 'goal-car', title: 'خرید خودرو', targetAmount: tomanToRial(1000000000), createdAt: '2026-02-01', deadline: '2028-02-01', priority: 2, category: 'خودرو', savedSoFar: 0 },
    { id: 'goal-debt', title: 'تسویه وام‌ها', targetAmount: 0, createdAt: '2026-02-01', deadline: '2031-02-01', priority: 3, category: 'بدهی', savedSoFar: 0 },
  ]
}

export function seedAssets(): Asset[] {
  return [
    { id: 'ast-gold', name: 'طلای ۲۴ عیار', type: 'gold24', quantity: 25, unit: 'گرم', valueAt: tomanToRial(250000000), date: '2026-02-01', note: 'برداشت تا اسفند' },
  ]
}

// Generic product catalog (user can add more via UI)
export function seedProducts(): Product[] {
  return [
    { id: 'prod-fridge-lg', name: 'یخچال ساید‌باید‌ساید LG', category: 'یخچال', brand: 'LG', spec: 'ساید‌باید‌ساید' },
    { id: 'prod-fridge-samy', name: 'یخچال سامسونگ', category: 'یخچال', brand: 'Samsung', spec: '' },
    { id: 'prod-fridge-bosch', name: 'یخچال بوش', category: 'یخچال', brand: 'Bosch', spec: '' },
    { id: 'prod-washer-lg', name: 'ماشین لباسشویی LG', category: 'ماشین لباسشویی', brand: 'LG', spec: '' },
    { id: 'prod-washer-philips', name: 'ماشین لباسشویی فلیپس', category: 'ماشین لباسشویی', brand: 'Philips', spec: '' },
    { id: 'prod-tv-sony55', name: 'تلویزیون سونی ۵۵ اینچ', category: 'تلویزیون', brand: 'Sony', spec: '55"' },
    { id: 'prod-tv-samy55', name: 'تلویزیون سامسونگ ۵۵ اینچ', category: 'تلویزیون', brand: 'Samsung', spec: '55"' },
    { id: 'prod-tv-lg55', name: 'تلویزیون LG ۵۵ اینچ', category: 'تلویزیون', brand: 'LG', spec: '55"' },
    { id: 'prod-tv-ninja', name: 'تلویزیون نینجا', category: 'تلویزیون', brand: 'Ninja', spec: '' },
    { id: 'prod-ac-giri', name: 'کولر گازی', category: 'کولر', brand: '', spec: '۱۸۰۰۰ BTU' },
    { id: 'prod-iphone', name: 'آیفون', category: 'گوشی', brand: 'Apple', spec: '' },
    { id: 'prod-samy-g', name: 'گوشی سامسونگ', category: 'گوشی', brand: 'Samsung', spec: '' },
    { id: 'prod-dishwasher', name: 'ماشین ظرفشویی', category: 'ماشین ظرفشویی', brand: 'Bosch', spec: '' },
    { id: 'prod-oven', name: 'فر گازی/برقی', category: 'فر', brand: '', spec: '' },
  ]
}
