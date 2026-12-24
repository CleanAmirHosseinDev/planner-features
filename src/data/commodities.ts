export interface CommodityCategory {
  id: string
  nameFa: string
  nameEn: string
  icon: string
  description: string
}

export type RelationUnit = 'gram' | 'ounce' | 'kg' | 'ton' | 'barrel' | 'count' | 'coin'

export interface CommodityInfo {
  symbol: string
  nameFa: string
  nameEn: string
  category: string
  unitLabel: string
  /** نوع تبدیل برای بخش ارتباط کالا با کامودیتی؛ اگر نباشد در آن بخش نمایش داده نمی‌شود */
  relationUnit?: RelationUnit
}

export const COMMODITY_CATEGORIES: CommodityCategory[] = [
  { id: 'precious', nameFa: 'فلزات گران‌بها', nameEn: 'Precious Metals', icon: 'coins', description: 'طلا، نقره و سکه' },
  { id: 'base', nameFa: 'فلزات پایه', nameEn: 'Base Metals', icon: 'layers', description: 'مس، آلومینیوم، روی، نیکل، سرب و قلع' },
  { id: 'energy', nameFa: 'انرژی', nameEn: 'Energy', icon: 'sparkle', description: 'نفت برنت و گاز طبیعی' },
  { id: 'agriculture', nameFa: 'کشاورزی', nameEn: 'Agriculture', icon: 'globe', description: 'غلات و محصولات کشاورزی' },
  { id: 'livestock', nameFa: 'دام', nameEn: 'Livestock', icon: 'globe', description: 'دام و لبنیات' },
  { id: 'soft', nameFa: 'کالاهای نرم', nameEn: 'Soft Commodities', icon: 'globe', description: 'قهوه، کاکائو، شکر و پنبه' },
  { id: 'other', nameFa: 'سایر کالاها', nameEn: 'Other Commodities', icon: 'layers', description: 'رمزارزها و شاخص بورس' },
]

/** کالاهای واقعی با دادهٔ زنده از منابع ایرانی و جهانی */
export const COMMODITIES: CommodityInfo[] = [
  { symbol: 'gold24', nameFa: 'طلای ۲۴ عیار', nameEn: 'Gold 24K (IR)', category: 'precious', unitLabel: 'گرم', relationUnit: 'gram' },
  { symbol: 'gold18', nameFa: 'طلای ۱۸ عیار', nameEn: 'Gold 18K (IR)', category: 'precious', unitLabel: 'گرم', relationUnit: 'gram' },
  { symbol: 'oz-gold', nameFa: 'اونس جهانی طلا', nameEn: 'Gold Ounce', category: 'precious', unitLabel: 'اونس تروی', relationUnit: 'ounce' },
  { symbol: 'oz-silver', nameFa: 'اونس جهانی نقره', nameEn: 'Silver Ounce', category: 'precious', unitLabel: 'اونس تروی', relationUnit: 'ounce' },
  { symbol: 'silver', nameFa: 'نقره داخلی', nameEn: 'Silver (IR)', category: 'precious', unitLabel: 'گرم', relationUnit: 'gram' },
  { symbol: 'coin-imami', nameFa: 'سکهٔ تمام امامی', nameEn: 'Imami Coin', category: 'precious', unitLabel: 'سکه', relationUnit: 'coin' },

  { symbol: 'copper', nameFa: 'مس جهانی', nameEn: 'Copper', category: 'base', unitLabel: 'تن', relationUnit: 'kg' },
  { symbol: 'aluminum', nameFa: 'آلومینیوم', nameEn: 'Aluminum', category: 'base', unitLabel: 'تن', relationUnit: 'kg' },
  { symbol: 'zinc', nameFa: 'روی', nameEn: 'Zinc', category: 'base', unitLabel: 'تن', relationUnit: 'kg' },
  { symbol: 'nickel', nameFa: 'نیکل', nameEn: 'Nickel', category: 'base', unitLabel: 'تن' },
  { symbol: 'lead', nameFa: 'سرب', nameEn: 'Lead', category: 'base', unitLabel: 'تن' },
  { symbol: 'tin', nameFa: 'قلع', nameEn: 'Tin', category: 'base', unitLabel: 'تن' },

  { symbol: 'oil', nameFa: 'نفت برنت', nameEn: 'Brent Crude', category: 'energy', unitLabel: 'بشکه', relationUnit: 'barrel' },
  { symbol: 'gas', nameFa: 'گاز طبیعی', nameEn: 'Natural Gas', category: 'energy', unitLabel: 'MMBtu' },

  { symbol: 'wheat', nameFa: 'گندم', nameEn: 'Wheat', category: 'agriculture', unitLabel: 'سنت/بوشل' },
  { symbol: 'corn', nameFa: 'ذرت', nameEn: 'Corn', category: 'agriculture', unitLabel: 'سنت/بوشل' },
  { symbol: 'soybeans', nameFa: 'سویا', nameEn: 'Soybeans', category: 'agriculture', unitLabel: 'سنت/بوشل' },
  { symbol: 'rice', nameFa: 'برنج', nameEn: 'Rough Rice', category: 'agriculture', unitLabel: 'دلار/صدپوند' },
  { symbol: 'oats', nameFa: 'جو دوسر', nameEn: 'Oats', category: 'agriculture', unitLabel: 'سنت/بوشل' },

  { symbol: 'cattle', nameFa: 'گاو زنده', nameEn: 'Live Cattle', category: 'livestock', unitLabel: 'سنت/پوند' },
  { symbol: 'milk', nameFa: 'شیر', nameEn: 'Milk', category: 'livestock', unitLabel: 'دلار/صدپوند' },

  { symbol: 'coffee', nameFa: 'قهوه', nameEn: 'Coffee', category: 'soft', unitLabel: 'دلار/تن' },
  { symbol: 'cocoa', nameFa: 'کاکائو', nameEn: 'Cocoa', category: 'soft', unitLabel: 'دلار/تن' },
  { symbol: 'sugar', nameFa: 'شکر', nameEn: 'Sugar', category: 'soft', unitLabel: 'سنت/پوند' },
  { symbol: 'cotton', nameFa: 'پنبه', nameEn: 'Cotton', category: 'soft', unitLabel: 'سنت/پوند' },

  { symbol: 'btc', nameFa: 'بیت‌کوین', nameEn: 'Bitcoin', category: 'other', unitLabel: 'واحد', relationUnit: 'count' },
  { symbol: 'eth', nameFa: 'اتریوم', nameEn: 'Ethereum', category: 'other', unitLabel: 'واحد', relationUnit: 'count' },
  { symbol: 'bourse', nameFa: 'شاخص کل بورس تهران', nameEn: 'TSE Index', category: 'other', unitLabel: 'واحد', relationUnit: 'count' },
  { symbol: 'tether', nameFa: 'تتر', nameEn: 'USDT', category: 'other', unitLabel: 'تومان', relationUnit: 'count' },
]

/** کارت‌های اصلی Market Overview */
export const OVERVIEW_SYMBOLS = [
  'usd', 'eur', 'gold18', 'gold24', 'oz-gold', 'silver', 'oil', 'gas', 'copper', 'btc', 'eth', 'bourse'
]

/** دسته‌های واقعی فروشگاه‌ها برای Product Comparison Studio */
export const STORE_CATEGORIES: Record<string, string[]> = {
  iran: ['موبایل', 'لپ‌تاپ و سیستم', 'کالای دیجیتال', 'تلویزیون و صوت', 'لوازم خانگی', 'آشپزخانه', 'خانه و دکور', 'پوشاک'],
  global: ['موبایل', 'لپ‌تاپ و سیستم', 'کالای دیجیتال', 'تلویزیون و صوت', 'لوازم خانگی', 'آشپزخانه', 'خانه و دکور', 'پوشاک'],
}

/** نگاشت دستهٔ فروشگاه به دسته‌های محصولات */
export const CATEGORY_TO_PRODUCT_CATS: Record<string, string[]> = {
  'موبایل': ['موبایل', 'گوشی'],
  'لپ‌تاپ و سیستم': ['لپ‌تاپ و سیستم'],
  'کالای دیجیتال': ['کالای دیجیتال'],
  'تلویزیون و صوت': ['تلویزیون و صوت', 'تلویزیون'],
  'لوازم خانگی': ['لوازم خانگی', 'یخچال', 'ماشین لباسشویی', 'کولر', 'ماشین ظرفشویی', 'فر'],
  'آشپزخانه': ['آشپزخانه', 'فر'],
  'خانه و دکور': ['خانه و دکور'],
  'پوشاک': ['پوشاک'],
}

/** کامودیتی‌هایی که برای بخش «رابطهٔ کالا و کامودیتی» واحد تبدیل مشخص دارند */
export const RELATION_COMMODITIES = COMMODITIES.filter(c => !!c.relationUnit)

export const MEASURE_UNITS = ['دستگاه / عدد', 'کیلوگرم', 'گرم', 'لیتر', 'تن', 'متر']
