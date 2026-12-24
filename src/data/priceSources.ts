export interface SourceDef {
  id: string
  name: string
  kind: 'iran' | 'global' | 'retail'
  base: string
  symbols: string[]
  needsProxy: boolean
}

export interface SymbolDef {
  sym: string
  name: string
  nameEn: string
  unit: string
  currency: string
  sources: string[] // source ids, in priority order
}

/**
 * منابع رایگان و زنده (بدون کلید) با CORS باز:
 * - nerkhara   : نرخ‌آرا — همهٔ ارزها، طلا، سکه، رمزارز، نفت و فلزات + تاریخچهٔ روزانه
 * - nerkhsanj  : نرخ‌سنج — نرخ‌های بازار آزاد + دیتای درون‌روزی (۲۴ ساعته)
 * - iranmarket : Iran Market Data (TGJU و ...) — کامودیتی‌ها، بورس، ارز و طلا + تاریخچه
 * - coingecko  : رمزارزها به دلار + تاریخچهٔ ساعتی
 */
export const SOURCES: SourceDef[] = [
  { id: 'nerkhara', name: 'نرخ‌آرا', kind: 'iran', base: 'https://nerkhara.com', symbols: ['usd', 'eur', 'tether', 'gold24', 'gold18', 'coin-imami', 'silver', 'oz-gold', 'oz-silver', 'oil', 'btc', 'eth'], needsProxy: false },
  { id: 'nerkhsanj', name: 'نرخ‌سنج', kind: 'iran', base: 'https://nerkh.jahankhahan.shop', symbols: ['usd', 'eur', 'gold24', 'gold18', 'coin-imami', 'silver', 'tether', 'oz-gold', 'oz-silver'], needsProxy: false },
  { id: 'iranmarket', name: 'Iran Market (TGJU)', kind: 'iran', base: 'https://iran-market.github.io', symbols: ['usd', 'eur', 'gold24', 'gold18', 'coin-imami', 'silver', 'oz-gold', 'oz-silver', 'oil', 'gas', 'copper', 'aluminum', 'zinc', 'nickel', 'lead', 'tin', 'bourse', 'wheat', 'corn', 'soybeans', 'rice', 'oats', 'cotton', 'coffee', 'cocoa', 'sugar', 'cattle', 'milk'], needsProxy: false },
  { id: 'coingecko', name: 'CoinGecko', kind: 'global', base: 'https://api.coingecko.com', symbols: ['btc', 'eth'], needsProxy: false },
]

export const SOURCE_NAMES: Record<string, string> = {
  nerkhara: 'نرخ‌آرا',
  nerkhsanj: 'نرخ‌سنج',
  iranmarket: 'Iran Market (TGJU)',
  coingecko: 'CoinGecko',
  // نام‌های قدیمی که ممکن است در کش ذخیره شده باشند
  bonbast: 'بن‌بست', tgju: 'TGJU', alanchand: 'الان‌چند', arzdigital: 'ارزدیجیتال', okapi: 'Okapi', kitco: 'Kitco',
}

export function sourceName(id: string): string {
  return SOURCE_NAMES[id] ?? id ?? '—'
}

export const SYMBOLS: SymbolDef[] = [
  // ارز و طلای داخلی
  { sym: 'usd', name: 'دلار آزاد ایران', nameEn: 'USD (IR Market)', unit: 'تومان', currency: 'TOMAN', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'eur', name: 'یورو آزاد ایران', nameEn: 'EUR (IR Market)', unit: 'تومان', currency: 'TOMAN', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'tether', name: 'تتر (USDT)', nameEn: 'USDT', unit: 'تومان', currency: 'TOMAN', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'gold24', name: 'طلای ۲۴ عیار', nameEn: 'Gold 24K', unit: 'تومان/گرم', currency: 'gold', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'gold18', name: 'طلای ۱۸ عیار', nameEn: 'Gold 18K', unit: 'تومان/گرم', currency: 'gold', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'coin-imami', name: 'سکهٔ تمام امامی', nameEn: 'Imami Coin', unit: 'تومان', currency: 'gold', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'silver', name: 'نقره (داخلی)', nameEn: 'Silver (IR)', unit: 'تومان/گرم', currency: 'silver', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  // فلزات گران‌بها و انرژی جهانی
  { sym: 'oz-gold', name: 'انس طلا (جهانی)', nameEn: 'Gold Ounce', unit: 'دلار/اونس', currency: 'USD', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'oz-silver', name: 'انس نقره (جهانی)', nameEn: 'Silver Ounce', unit: 'دلار/اونس', currency: 'USD', sources: ['nerkhara', 'iranmarket', 'nerkhsanj'] },
  { sym: 'oil', name: 'نفت برنت', nameEn: 'Brent Crude Oil', unit: 'دلار/بشکه', currency: 'USD', sources: ['nerkhara', 'iranmarket'] },
  { sym: 'gas', name: 'گاز طبیعی', nameEn: 'Natural Gas', unit: 'دلار/MMBtu', currency: 'USD', sources: ['iranmarket'] },
  // فلزات پایه
  { sym: 'copper', name: 'مس (جهانی)', nameEn: 'Copper', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'aluminum', name: 'آلومینیوم', nameEn: 'Aluminum', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'zinc', name: 'روی', nameEn: 'Zinc', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'nickel', name: 'نیکل', nameEn: 'Nickel', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'lead', name: 'سرب', nameEn: 'Lead', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'tin', name: 'قلع', nameEn: 'Tin', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  // رمزارز
  { sym: 'btc', name: 'بیت‌کوین', nameEn: 'BTC', unit: 'دلار', currency: 'USD', sources: ['coingecko', 'iranmarket', 'nerkhara'] },
  { sym: 'eth', name: 'اتریوم', nameEn: 'ETH', unit: 'دلار', currency: 'USD', sources: ['coingecko', 'iranmarket', 'nerkhara'] },
  // بورس
  { sym: 'bourse', name: 'شاخص کل بورس تهران', nameEn: 'TSE Index', unit: 'واحد', currency: 'TOMAN', sources: ['iranmarket'] },
  // کشاورزی
  { sym: 'wheat', name: 'گندم', nameEn: 'Wheat', unit: 'سنت/بوشل', currency: 'USX', sources: ['iranmarket'] },
  { sym: 'corn', name: 'ذرت', nameEn: 'Corn', unit: 'سنت/بوشل', currency: 'USX', sources: ['iranmarket'] },
  { sym: 'soybeans', name: 'سویا', nameEn: 'Soybeans', unit: 'سنت/بوشل', currency: 'USX', sources: ['iranmarket'] },
  { sym: 'rice', name: 'برنج', nameEn: 'Rough Rice', unit: 'دلار/صدپوند', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'oats', name: 'جو دوسر', nameEn: 'Oats', unit: 'سنت/بوشل', currency: 'USX', sources: ['iranmarket'] },
  { sym: 'cotton', name: 'پنبه', nameEn: 'Cotton', unit: 'سنت/پوند', currency: 'USX', sources: ['iranmarket'] },
  // کالاهای نرم
  { sym: 'coffee', name: 'قهوه', nameEn: 'Coffee', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'cocoa', name: 'کاکائو', nameEn: 'Cocoa', unit: 'دلار/تن', currency: 'USD', sources: ['iranmarket'] },
  { sym: 'sugar', name: 'شکر', nameEn: 'Sugar', unit: 'سنت/پوند', currency: 'USX', sources: ['iranmarket'] },
  // دام
  { sym: 'cattle', name: 'گاو زنده', nameEn: 'Live Cattle', unit: 'سنت/پوند', currency: 'USX', sources: ['iranmarket'] },
  { sym: 'milk', name: 'شیر', nameEn: 'Milk', unit: 'دلار/صدپوند', currency: 'USD', sources: ['iranmarket'] },
]

export const RETAIL_SOURCES = [
  // ایران
  { id: 'digikala', name: 'دیجی‌کالا', country: 'Iran', currency: 'TOMAN', url: 'https://www.digikala.com' },
  { id: 'snapp', name: 'اسنپ‌شاپ', country: 'Iran', currency: 'TOMAN', url: 'https://shop.snapp.ir' },
  { id: 'emalls', name: 'ایمالز', country: 'Iran', currency: 'TOMAN', url: 'https://emalls.ir' },
  // آمریکا
  { id: 'amazon-us', name: 'Amazon US', country: 'USA', currency: 'USD', url: 'https://www.amazon.com' },
  { id: 'bestbuy', name: 'Best Buy', country: 'USA', currency: 'USD', url: 'https://www.bestbuy.com' },
  { id: 'walmart', name: 'Walmart', country: 'USA', currency: 'USD', url: 'https://www.walmart.com' },
  { id: 'apple', name: 'Apple Store', country: 'USA', currency: 'USD', url: 'https://www.apple.com' },
  // آلمان
  { id: 'amazon-de', name: 'Amazon DE', country: 'Germany', currency: 'EUR', url: 'https://www.amazon.de' },
  { id: 'media-markt', name: 'MediaMarkt', country: 'Germany', currency: 'EUR', url: 'https://www.mediamarkt.de' },
  { id: 'saturn', name: 'Saturn', country: 'Germany', currency: 'EUR', url: 'https://www.saturn.de' },
  { id: 'otto', name: 'OTTO', country: 'Germany', currency: 'EUR', url: 'https://www.otto.de' },
  // ترکیه
  { id: 'trendyol', name: 'Trendyol', country: 'Turkey', currency: 'TRY', url: 'https://www.trendyol.com' },
  { id: 'hepsiburada', name: 'Hepsiburada', country: 'Turkey', currency: 'TRY', url: 'https://www.hepsiburada.com' },
  { id: 'vatan', name: 'Vatan Bilgisayar', country: 'Turkey', currency: 'TRY', url: 'https://www.vatanbilgisayar.com' },
  // سایر کشورها
  { id: 'amazon-ae', name: 'Amazon AE', country: 'UAE', currency: 'AED', url: 'https://www.amazon.ae' },
  { id: 'noon', name: 'Noon', country: 'UAE', currency: 'AED', url: 'https://www.noon.com' },
  { id: 'amazon-jp', name: 'Amazon JP', country: 'Japan', currency: 'JPY', url: 'https://www.amazon.co.jp' },
  { id: 'jd', name: 'JD.com', country: 'China', currency: 'CNY', url: 'https://www.jd.com' },
  { id: 'bol', name: 'Bol.com', country: 'Netherlands', currency: 'EUR', url: 'https://www.bol.com' },
  { id: 'elcorte', name: 'El Corte Inglés', country: 'Spain', currency: 'EUR', url: 'https://www.elcorteingles.es' },
]

export const FX: Record<string, { name: string; symbol: string }> = {
  USD: { name: 'دلار آمریکا', symbol: '$' },
  EUR: { name: 'یورو', symbol: '€' },
  GBP: { name: 'پوند انگلیس', symbol: '£' },
  JPY: { name: 'ین ژاپن', symbol: '¥' },
  CNY: { name: 'یوان چین', symbol: '¥' },
  TRY: { name: 'لیر ترکیه', symbol: '₺' },
  AED: { name: 'درهم امارات', symbol: 'د.إ' },
  IRR: { name: 'ریال ایران', symbol: '﷼' },
  TOMAN: { name: 'تومان', symbol: 'ت' },
}
