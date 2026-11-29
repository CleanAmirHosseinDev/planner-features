export interface CategoryRule {
  pattern: RegExp
  category: string
}

const RULES: CategoryRule[] = [
  { pattern: /وام|قسط|مرابحه|قرض/i, category: 'وام و قسط' },
  { pattern: /باشگاه|فیتنس|کراتین|پروتئین|مکمل/i, category: 'باشگاه و سلامت' },
  { pattern: /دانشگاه|شهریه|ترم/i, category: 'دانشگاه' },
  { pattern: /اسنپ|تاکسی|بنزین|مترو|قطار/i, category: 'رفت‌وآمد' },
  { pattern: /خوراک|غذا|ناهار|شام|صبحانه|میوه|گوشت|برنج/i, category: 'خوراک' },
  { pattern: /برق|آب|گاز|اینترنت|موبایل|صندوق|حساب/i, category: 'فاکتورهای ثابت' },
  { pattern: /کالابرگ|بن |اعتبار|کارت نقدی/i, category: 'بن و اعتبار' },
  { pattern: /طلا|سکه|نقره|ارز|دلار|تتر|بیت‌کوین|اتریوم/i, category: 'سرمایه‌گذاری' },
  { pattern: /دارو|طب|بیمه/i, category: 'سلامت' },
  { pattern: /خرید|کالا|دیجی‌کالا|اسنپ‌شاپ/i, category: 'خرید کالا' },
  { pattern: /ودیعه|اجاره|کرایه/i, category: 'مسکن' },
  { pattern: /حقوق|پاداش|عیدی/i, category: 'درآمد' },
  { pattern: /هدیه|کادو|تولد|روزی/i, category: 'هدیه و مناسبت' },
  { pattern: /سرگرمی|کافه|تفریح|سینما/i, category: 'سرگرمی' }
]

export function autoCategorize(title: string): string {
  for (const r of RULES) {
    if (r.pattern.test(title)) return r.category
  }
  return 'سایر'
}

export const ALL_CATEGORIES = [
  'وام و قسط', 'باشگاه و سلامت', 'دانشگاه', 'رفت‌وآمد', 'خوراک',
  'فاکتورهای ثابت', 'بن و اعتبار', 'سرمایه‌گذاری', 'سلامت', 'خرید کالا',
  'مسکن', 'درآمد', 'هدیه و مناسبت', 'سرگرمی', 'سایر'
]
