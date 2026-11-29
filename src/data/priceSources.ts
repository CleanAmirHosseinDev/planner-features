export interface SourceDef {
  id: string
  name: string
  kind: 'iran' | 'global' | 'retail'
  base: string
  // list of symbols this source provides
  symbols: string[]
  // endpoint template; {sym} replaced
  url?: (sym: string) => string
  needsProxy: boolean
}

export interface SymbolDef {
  sym: string
  name: string
  nameEn: string
  unit: string
  currency: 'IRR' | 'TOMAN' | 'USD' | 'EUR' | 'JPY' | 'GBP' | 'CNY' | 'crypto' | 'gold' | 'silver' | 'copper'
  sources: string[] // source ids, in priority order
}

export const SYMBOLS: SymbolDef[] = [
  { sym: 'usd', name: 'دلار', nameEn: 'USD', unit: 'تومان', currency: 'TOMAN', sources: ['bonbast', 'okapi', 'tgju'] },
  { sym: 'tether', name: 'تتر (USDT)', nameEn: 'USDT', unit: 'تومان', currency: 'TOMAN', sources: ['bonbast', 'okapi', 'coingecko'] },
  { sym: 'btc', name: 'بیت‌کوین', nameEn: 'BTC', unit: 'تومان', currency: 'TOMAN', sources: ['bonbast', 'okapi', 'coingecko'] },
  { sym: 'eth', name: 'اتریوم', nameEn: 'ETH', unit: 'تومان', currency: 'TOMAN', sources: ['bonbast', 'okapi', 'coingecko'] },
  { sym: 'gold24', name: 'طلای ۲۴ عیار', nameEn: 'Gold 24K', unit: 'تومان/گرم', currency: 'gold', sources: ['bonbast', 'okapi', 'tgju'] },
  { sym: 'gold18', name: 'طلای ۱۸ عیار', nameEn: 'Gold 18K', unit: 'تومان/گرم', currency: 'gold', sources: ['bonbast', 'okapi', 'tgju'] },
  { sym: 'gold-melt', name: 'طلای آب‌شده', nameEn: 'Melted Gold', unit: 'تومان/گرم', currency: 'gold', sources: ['bonbast', 'okapi'] },
  { sym: 'coin-imami', name: 'سکهٔ تمام امامی', nameEn: 'Imami Coin', unit: 'تومان', currency: 'gold', sources: ['bonbast', 'okapi', 'tgju'] },
  { sym: 'oz-gold', name: 'انس طلا (جهانی)', nameEn: 'Gold Ounce', unit: 'دولار', currency: 'USD', sources: ['coingecko', 'kitco'] },
  { sym: 'oz-silver', name: 'انس نقره (جهانی)', nameEn: 'Silver Ounce', unit: 'دولار', currency: 'USD', sources: ['coingecko', 'kitco'] },
  { sym: 'silver', name: 'نقره (داخلی)', nameEn: 'Silver (IR)', unit: 'تومان/گرم', currency: 'silver', sources: ['bonbast', 'okapi'] },
  { sym: 'copper', name: 'مس (جهانی)', nameEn: 'Copper', unit: 'دولار/تن', currency: 'USD', sources: ['kitco', 'proxy'] },
]

export const SOURCES: SourceDef[] = [
  { id: 'bonbast', name: 'بن‌بست', kind: 'iran', base: 'https://bonbast.ir', symbols: ['usd','tether','btc','eth','gold24','gold18','gold-melt','coin-imami','silver'], needsProxy: true },
  { id: 'okapi', name: 'Okapi (پارس‌تلکام)', kind: 'iran', base: 'https://okapi.com', symbols: ['usd','tether','btc','eth','gold24','gold18','gold-melt','coin-imami','silver'], needsProxy: true },
  { id: 'tgju', name: 'tgju.org', kind: 'iran', base: 'https://tgju.org', symbols: ['usd','gold24','gold18','coin-imami'], needsProxy: true },
  { id: 'coingecko', name: 'CoinGecko', kind: 'global', base: 'https://api.coingecko.com', symbols: ['tether','btc','eth','oz-gold','oz-silver'], needsProxy: true },
  { id: 'kitco', name: 'Kitco', kind: 'global', base: 'https://www.kitco.com', symbols: ['oz-gold','oz-silver','copper'], needsProxy: true },
  { id: 'proxy', name: 'پروکسی محلی (cache)', kind: 'global', base: 'http://127.0.0.1:8787', symbols: ['copper'], needsProxy: false },
]

export const RETAIL_SOURCES = [
  { id: 'digikala', name: 'دیجی‌کالا', country: 'Iran', currency: 'IRR', url: 'https://www.digikala.com', needsProxy: true },
  { id: 'snapp', name: 'اسنپ‌شاپ', country: 'Iran', currency: 'IRR', url: 'https://shop.snapp.ir', needsProxy: true },
  { id: 'trip', name: 'ترپ', country: 'Iran', currency: 'IRR', url: 'https://trip.ir', needsProxy: true },
  { id: 'amazon-us', name: 'Amazon US', country: 'USA', currency: 'USD', url: 'https://www.amazon.com', needsProxy: true },
  { id: 'amazon-de', name: 'Amazon DE', country: 'Germany', currency: 'EUR', url: 'https://www.amazon.de', needsProxy: true },
  { id: 'otto', name: 'OTTO', country: 'Germany', currency: 'EUR', url: 'https://www.otto.de', needsProxy: true },
  { id: 'media-markt', name: 'MediaMarkt', country: 'Germany', currency: 'EUR', url: 'https://www.mediamarkt.de', needsProxy: true },
  { id: 'zalando', name: 'Zalando', country: 'Europe', currency: 'EUR', url: 'https://www.zalando.com', needsProxy: true },
  { id: 'bol', name: 'Bol.com', country: 'Netherlands', currency: 'EUR', url: 'https://www.bol.com', needsProxy: true },
  { id: 'elcorte', name: 'El Corte Inglés', country: 'Spain', currency: 'EUR', url: 'https://www.elcorteingles.es', needsProxy: true },
  { id: 'cdiscount', name: 'Cdiscount', country: 'France', currency: 'EUR', url: 'https://www.cdiscount.com', needsProxy: true },
  { id: 'bestbuy', name: 'Best Buy', country: 'USA', currency: 'USD', url: 'https://www.bestbuy.com', needsProxy: true },
  { id: 'costco', name: 'Costco', country: 'USA', currency: 'USD', url: 'https://www.costco.com', needsProxy: true },
  { id: 'ikea', name: 'IKEA', country: 'Global', currency: 'EUR', url: 'https://www.ikea.com', needsProxy: true },
  { id: 'rakuten', name: 'Rakuten', country: 'Japan', currency: 'JPY', url: 'https://search.rakuten.co.jp', needsProxy: true },
  { id: 'amazon-jp', name: 'Amazon JP', country: 'Japan', currency: 'JPY', url: 'https://www.amazon.co.jp', needsProxy: true },
  { id: 'jd', name: 'JD.com', country: 'China', currency: 'CNY', url: 'https://www.jd.com', needsProxy: true },
  { id: 'taobao', name: 'Taobao', country: 'China', currency: 'CNY', url: 'https://www.taobao.com', needsProxy: true },
]

export const FX: Record<string, { name: string; symbol: string }> = {
  USD: { name: 'دولار آمریکا', symbol: '$' },
  EUR: { name: 'یورو', symbol: '€' },
  GBP: { name: 'پوند انگلیس', symbol: '£' },
  JPY: { name: 'ین ژاپن', symbol: '¥' },
  CNY: { name: 'یوان چین', symbol: '¥' },
  IRR: { name: 'ریال ایران', symbol: '﷼' },
  TOMAN: { name: 'تومان', symbol: 'ت' },
}
