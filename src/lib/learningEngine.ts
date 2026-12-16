import type { LearningData, LearnTopicState, LearnStatus, MockInterview } from '../types'
import { addDaysISO } from './jalali'

// ==================== تعریف مسیرها و مباحث (طبق ماسترپلن) ====================
export type TopicPriority = 'must' | 'should' | 'nice'

export interface LearnTopicDef {
  id: string
  fa: string
  en: string
  priority: TopicPriority
}

export interface LearnPathDef {
  id: string
  name: string
  ico: string
  weight: number // درصد از زمان توسعه فردی
  color: string
  topics: LearnTopicDef[]
}

// مسیر اول: C#/.NET — اولویت ۴۰٪ (۱۵ بخش Roadmap مصاحبه Mid-Level)
const DOTNET_TOPICS: LearnTopicDef[] = [
  { id: 'fundamentals', fa: 'C# Fundamentals', en: 'C# Fundamentals', priority: 'must' },
  { id: 'oop', fa: 'شی‌گرایی (OOP)', en: 'Object-Oriented Programming', priority: 'must' },
  { id: 'memory', fa: 'مدیریت حافظه و GC', en: 'Memory Management & Garbage Collection', priority: 'must' },
  { id: 'async', fa: 'Async/Await و هم‌روندی', en: 'Async / Await & Concurrency', priority: 'must' },
  { id: 'linq', fa: 'LINQ و Collectionها', en: 'LINQ & Collections', priority: 'must' },
  { id: 'exceptions', fa: 'خطاها و Logging', en: 'Exception Handling & Logging', priority: 'should' },
  { id: 'di', fa: 'Dependency Injection', en: 'Dependency Injection', priority: 'must' },
  { id: 'aspnet', fa: 'ASP.NET Core و Web API', en: 'ASP.NET Core & Web API', priority: 'must' },
  { id: 'efcore', fa: 'Entity Framework Core و دیتابیس', en: 'Entity Framework Core & Database', priority: 'must' },
  { id: 'auth', fa: 'احراز و مجوز (AuthN/AuthZ)', en: 'Authentication & Authorization', priority: 'should' },
  { id: 'testing', fa: 'تست و کیفیت کد', en: 'Testing & Code Quality', priority: 'should' },
  { id: 'architecture', fa: 'معماری نرم‌افزار و الگوها', en: 'Software Architecture & Design Patterns', priority: 'should' },
  { id: 'perf', fa: 'بهینه‌سازی عملکرد', en: 'Performance Optimization', priority: 'nice' },
  { id: 'devops', fa: 'DevOps و Deployment', en: 'DevOps & Deployment', priority: 'nice' },
  { id: 'syshdesign', fa: 'طراحی سیستم', en: 'System Design', priority: 'nice' }
]

// مسیر دوم: Blockchain/Web3 — اولویت ۳۵٪
const BLOCKCHAIN_TOPICS: LearnTopicDef[] = [
  { id: 'fundamentals', fa: 'مبانی بلاکچین', en: 'Blockchain Fundamentals', priority: 'must' },
  { id: 'dlT', fa: 'دفتر کل توزیع‌شده', en: 'Distributed Ledger Technology', priority: 'should' },
  { id: 'crypto', fa: 'رمزنگاری و توابع هش', en: 'Cryptography & Hash Functions', priority: 'must' },
  { id: 'signatures', fa: 'امضای دیجیتال', en: 'Digital Signatures', priority: 'must' },
  { id: 'keys', fa: 'کلید عمومی و خصوصی', en: 'Public Key & Private Key', priority: 'must' },
  { id: 'wallet', fa: 'معماری کیف پول', en: 'Wallet Architecture', priority: 'should' },
  { id: 'eth-arch', fa: 'معماری اتریوم', en: 'Ethereum Architecture', priority: 'must' },
  { id: 'evm', fa: 'مجازی اتریوم (EVM)', en: 'EVM (Ethereum Virtual Machine)', priority: 'must' },
  { id: 'gas', fa: 'Gas و چرخهٔ تراکنش', en: 'Gas & Transaction Lifecycle', priority: 'must' },
  { id: 'solidity', fa: 'برنامه‌نویسی Solidity', en: 'Solidity Programming', priority: 'must' },
  { id: 'sc-dev', fa: 'توسعه قرارداد هوشمند', en: 'Smart Contract Development', priority: 'must' },
  { id: 'erc', fa: 'استانداردهای ERC', en: 'ERC Standards', priority: 'must' },
  { id: 'tokenization', fa: 'توکن‌سازی', en: 'Tokenization', priority: 'should' },
  { id: 'defi', fa: 'مبانی DeFi', en: 'DeFi Fundamentals', priority: 'should' },
  { id: 'security', fa: 'امنیت قرارداد هوشمند', en: 'Smart Contract Security', priority: 'must' },
  { id: 'testing-audit', fa: 'تست و ممیزی', en: 'Testing & Auditing', priority: 'must' },
  { id: 'deployment', fa: 'Deployment', en: 'Deployment', priority: 'should' },
  { id: 'dotnet-integration', fa: 'یکپارچه‌سازی Backend با .NET', en: 'Backend Integration with .NET', priority: 'should' },
  { id: 'events', fa: 'رویدادها و ایندکس‌کردن', en: 'Blockchain Events & Indexing', priority: 'should' },
  { id: 'monitoring', fa: 'نظارت و Observability', en: 'Monitoring & Observability', priority: 'nice' }
]

// مسیر سوم: کوانتوم — اولویت ۱۵٪ (مسیر بلندمدت و مستمر)
const QUANTUM_TOPICS: LearnTopicDef[] = [
  { id: 'history', fa: 'تاریخ فیزیک کوانتوم', en: 'History of Quantum Physics', priority: 'nice' },
  { id: 'classical-vs', fa: 'فیزیک کلاسیک در برابر کوانتوم', en: 'Classical Physics vs Quantum Physics', priority: 'should' },
  { id: 'complex', fa: 'اعداد مختلط', en: 'Complex Numbers', priority: 'must' },
  { id: 'linalg', fa: 'جبر خطی', en: 'Linear Algebra', priority: 'must' },
  { id: 'vectors', fa: 'بردارها', en: 'Vectors', priority: 'must' },
  { id: 'matrices', fa: 'ماتریس‌ها', en: 'Matrices', priority: 'must' },
  { id: 'inner', fa: 'ضرب داخلی', en: 'Inner Product', priority: 'must' },
  { id: 'norm', fa: 'نُرم', en: 'Norm', priority: 'must' },
  { id: 'probability', fa: 'نظریهٔ احتمال', en: 'Probability Theory', priority: 'must' },
  { id: 'bra-ket', fa: 'نوتیشن Bra-Ket', en: 'Bra-Ket Notation', priority: 'must' },
  { id: 'hilbert', fa: 'فضای هیلبرت', en: 'Hilbert Space', priority: 'should' },
  { id: 'qubit', fa: 'کیوبیت', en: 'Qubit', priority: 'must' },
  { id: 'superposition', fa: 'برهم‌نهی (Superposition)', en: 'Superposition', priority: 'must' },
  { id: 'measurement', fa: 'اندازه‌گیری کوانتومی', en: 'Quantum Measurement', priority: 'must' },
  { id: 'gates', fa: 'گیت‌های کوانتومی', en: 'Quantum Gates', priority: 'must' },
  { id: 'circuits', fa: 'مدارهای کوانتومی', en: 'Quantum Circuits', priority: 'should' },
  { id: 'entanglement', fa: 'درهم‌تنیدگی', en: 'Quantum Entanglement', priority: 'should' },
  { id: 'algorithms', fa: 'الگوریتم‌های کوانتومی', en: 'Quantum Algorithms', priority: 'nice' },
  { id: 'hardware', fa: 'سخت‌افزار کامپیوتر کوانتومی', en: 'Quantum Computing Hardware', priority: 'nice' },
  { id: 'qiskit', fa: 'Qiskit', en: 'Qiskit', priority: 'should' }
]

export const LEARN_PATHS: LearnPathDef[] = [
  { id: 'dotnet', name: 'C# / .NET Engineering', ico: '🔷', weight: 40, color: 'var(--ac)', topics: DOTNET_TOPICS },
  { id: 'blockchain', name: 'Blockchain / Web3', ico: '⛓️', weight: 35, color: 'var(--purple)', topics: BLOCKCHAIN_TOPICS },
  { id: 'quantum', name: 'Quantum Computing', ico: '⚛️', weight: 15, color: 'var(--cyan)', topics: QUANTUM_TOPICS }
]

// ==================== تسک‌های تمرینی هر مبحث ====================
// برای هر مبحث، سه تسک/دستاورد تمرینیِ مخصوصِ خودش — نه متن پیش‌فرض مشترک.
// کلید: `${pathId}:${topicId}`
const TASKS: Record<string, string[]> = {
  // ---------- C# / .NET ----------
  'dotnet:fundamentals': [
    'پیاده‌سازی کنسولی که تفاوت struct و class را با مثال value/reference نشان دهد',
    'نوشتن ۱۰ سؤال مصاحبه دربارهٔ type system و پاسخ تشریحی هرکدام',
    'کار با nullable reference types روی یک پروژهٔ واقعی و رفع همهٔ warningها'
  ],
  'dotnet:oop': [
    'طراحی مدل domain کوچک (مثلاً انبار) با encapsulation و polymorphism واقعی',
    'پیاده‌سازی چهار اصل SOLID در یک ماژول با مثال قبل/بعد',
    'توضیح شفاهی تفاوت abstract class و interface با مثال .NET و کی کدام را ببریم'
  ],
  'dotnet:memory': [
    'آزمایش stack و heap با BenchmarkDotNet و ثبت نتیجه در یادداشت',
    'پیاده‌سازی IDisposable/فاینالایزر درست و توضیح نسل‌های GC با دیاگرام',
    'پیدا کردن و رفع یک memory leak با dotnet-counters/dotMemory'
  ],
  'dotnet:async': [
    'ساخت سرویس I/O-bound با async/await و مقایسهٔ throughput با نسخهٔ sync',
    'پیاده‌سازی CancellationToken و Task.WhenAll برای سه عملیات موازی با مدیریت خطا',
    'نوشتن مثال race condition و رفع آن با lock/Interlocked + توضیح memory model'
  ],
  'dotnet:linq': [
    'نوشتن ۳ تست Unit برای کوئری LINQ پیچیده (join + group by + orderby)',
    'نشان دادن تفاوت IEnumerable و IQueryable و deferred execution با مثال کد',
    'حل ۱۰ مسئلهٔ LINQ مصاحبه (فلت‌مپ، گروه‌بندی، projection) و ثبت پاسخ‌ها'
  ],
  'dotnet:exceptions': [
    'طراحی exception handling policy برای Web API با ProblemDetails',
    'افزودن structured logging با Serilog و correlation id به یک پروژه',
    'پیاده‌سازی retry و circuit breaker با Polly روی یک call خارجی'
  ],
  'dotnet:di': [
    'پیاده‌سازی هر سه lifetime (Singleton/Scoped/Transient) با مثال تفاوت captivity',
    'رفاکتور کلاسی به constructor injection و نوشتن تست با mock',
    'توضیح مکتوب چرا service location ضدالگو است و جایگزینش چیست'
  ],
  'dotnet:aspnet': [
    'ساخت Web API کامل CRUD با validation و error handling',
    'پیاده‌سازی middleware سفارشی (logging یا global exception) و تست آن',
    'مستندسازی API با Swagger/OpenAPI و نوشتن یک integration test روی endpoint'
  ],
  'dotnet:efcore': [
    'طراحی مدل EF Core با رابطه، ایندکس و query filter و دیباگ SQL تولیدشده',
    'شناسایی و رفع مشکل N+1 با Include/AsNoTracking و مقایسهٔ SQL قبل/بعد',
    'نوشتن migration، اعمال روی دیتابیس واقعی و تست backward-compatibility'
  ],
  'dotnet:auth': [
    'پیاده‌سازی JWT کامل: login، refresh token و role-based access روی API',
    'مقایسهٔ cookie و token با سناریوی انتخاب و نوشتن نتیجه',
    'افزودن policy-based authorization با policy سفارشی و تست آن'
  ],
  'dotnet:testing': [
    'نوشتن تست unit + integration برای یک ماژول با xUnit و NSubstitute',
    'تست integration با WebApplicationFactory یا in-memory database',
    'تحلیل coverage یک پروژه و پوشش‌دادن کد حیاتیِ پوشش‌داده‌نشده'
  ],
  'dotnet:architecture': [
    'پیاده‌سازی Clean Architecture (لایه‌بندی onion) برای یک پروژهٔ کوچک',
    'کاربرد سه الگو (Repository، Mediator/CQRS، Factory) با مثال کد واقعی',
    'نقد معماری یک پروژهٔ آشنا و نوشتن سند پیشنهادی بهبود با دلایل'
  ],
  'dotnet:perf': [
    'پروفایل یک endpoint کند با BenchmarkDotNet و بهینه‌سازی اندازه‌گیری‌شده',
    'مقایسهٔ allocation/string با Span<T>، StringBuilder و pool و ثبت اعداد',
    'کاهش GC pressure یک سرویس و گزارش قبل/بعد با dotnet-counters'
  ],
  'dotnet:devops': [
    'نوشتن Dockerfile چندنوعی برای اپ .NET و docker-compose با دیتابیس',
    'ساخت pipeline CI (build + test) در GitHub Actions برای یک ریپو',
    'افزودن health check و graceful shutdown به یک سرویس و تست سناریو'
  ],
  'dotnet:syshdesign': [
    'طراحی URL shortener با دیاگرام، مقیاس‌پذیری و trade-offها',
    'طراحی rate limiter و مقایسهٔ الگوریتم‌ها (token bucket، sliding window)',
    'مقایسهٔ SQL و NoSQL برای سه سناریو با تصمیم مکتوب'
  ],

  // ---------- Blockchain / Web3 ----------
  'blockchain:fundamentals': [
    'رسم دیاگرام ساختار یک بلوک (hash، merkle root، nonce، prev hash) با توضیح',
    'پیاده‌سازی زنجیرهٔ بلوک ساده که زنجیرهٔ جعلی را reject کند',
    'مقایسهٔ public/consortium/private chain با مثال کاربرد هرکدام'
  ],
  'blockchain:dlT': [
    'پیاده‌سازی دفتر کل توزیع‌شدهٔ کوچک با همگام‌سازی بین دو گره',
    'تحلیل CAP theorem و جایگاه بلاکچین در آن با نوشتن نتیجه',
    'نوشتن خلاصهٔ یک‌صفحه‌ای: چرا DLT واسطهٔ مورد اعتماد را حذف می‌کند'
  ],
  'blockchain:crypto': [
    'پیاده‌سازی SHA-256 و نشان دادن avalanche effect با تغییر یک بیت',
    'ساخت merkle tree و نوشتن proof of inclusion برای یک تراکنش',
    'توضیح سه ویژگی تابع هش و کاربرد هرکدام در بلاکچین (مصاحبه‌ای)'
  ],
  'blockchain:signatures': [
    'امضا و verify پیام با ECDSA (secp256k1) در کتابخانه و پوشش خطاها',
    'شبیه‌سازی جریان امضای تراکنش اتریوم و اثبات عدم‌تغییر پیام با امضا',
    'توضیح recovery id و ecrecover با مثال کد'
  ],
  'blockchain:keys': [
    'تولید کیف پول با BIP-39: seed phrase → seed → کلیدهای مشتق‌شده',
    'نشان دادن زنجیرهٔ private key → public key → address با کتابخانه',
    'نوشتن threat model امنیتی کلیدها (hot/cold، backup، اشتباهات رایج)'
  ],
  'blockchain:wallet': [
    'طراحی معماری کیف پول (custodial/non-custodial، HD) با دیاگرام',
    'پیاده‌سازی watch-only wallet با RPC و نمایش موجودی/تراکنش',
    'بررسی hardware wallet و سناریوی recovery.seed با نوشتن راهنما'
  ],
  'blockchain:eth-arch': [
    'رسم دیاگرام execution client + consensus client و نقش هرکدام پس از merge',
    'اتصال به testnet با Nethereum/Ethers و خواندن بلوک، تراکنش و state',
    'توضیح world state trie، nonce و balance با مثال عددی'
  ],
  'blockchain:evm': [
    'اجرای opcodeهای ساده و توضیح stack-based بودن EVM با رسم پشته',
    'مقایسهٔ هزینهٔ gas عملیات arithmetic و storage با اندازه‌گیری واقعی',
    'دیباگ یک قرارداد با debugger (Remain/hardhat) و ردیابی step به step'
  ],
  'blockchain:gas': [
    'اندازه‌گیری gas هر عملیات یک قرارداد با hardhat و ساخت جدول قبل/بهینه‌سازی',
    'شبیه‌سازی چرخهٔ کامل تراکنش: sign → broadcast → receipt → logs',
    'بهینه‌سازی gas یک قرارداد با سه تکنیک و گزارش درصد صرفه‌جویی'
  ],
  'blockchain:solidity': [
    'نوشتن ۱۰ قرارداد کوچک تمرینی (mapping، modifier، event، inheritance، abstract)',
    'پیاده‌سازی ERC-20 کامل از صفر بدون استارتر + تست',
    'کار با payable، fallback/receive و custom errors با مثال و تست'
  ],
  'blockchain:sc-dev': [
    'شروع پروژهٔ انبار بورس کالا: نوشتن قرارداد موجودی + transfer ownership',
    'طراحی interface و  طراحی رویدادهای استاندارد برای قرارداد انبار',
    'استفاده از OpenZeppelin برای access control و امنیت پایه'
  ],
  'blockchain:erc': [
    'پیاده‌سازی ERC-20 و نوشتن تست کامل (transfer، approve، event‌ها)',
    'پیاده‌سازی ERC-721 با metadata و تست',
    'مقایسهٔ ERC-20/721/1155 و انتخاب استاندارد برای سناریوی انبار کالا'
  ],
  'blockchain:tokenization': [
    'توکن‌سازی یک دارایی واقعی (گواهی انبار) با ERC-20 یا ERC-721',
    'طراحی چرخهٔ کامل tokenize → transfer → redeem با دیاگرام',
    'نوشتن سند trade-offهای فنی/حقوقی توکن‌سازی برای پروژهٔ انبار'
  ],
  'blockchain:defi': [
    'پیاده‌سازی AMM ساده (constant product) با تست swap و slippage',
    'بررسی مکانیزم lending و liquidation در Aave با نوشتن خلاصه',
    'شبیه‌سازی yield farming و فهرست ریسک‌ها (impermanent loss و…)'
  ],
  'blockchain:security': [
    'حل ۵ باگ کلاسیک (reentrancy، access control، overflow…) و نوشتن گزارش هرکدام',
    'اجرای Slither/Mythril روی یک قرارداد، رفع findings و مستندسازی',
    'نوشتن چک‌لیست امنیتی ۲۰ موردی مخصوص قرارداد انبار بورس کالا'
  ],
  'blockchain:testing-audit': [
    'نوشتن test suite کامل hardhat/Foundry برای یک قرارداد (happy + edge case)',
    'fuzzing یک قرارداد و گزارش نتایج و باگ‌های پیدا شده',
    'خواندن یک audit report عمومی و نوشتن خلاصهٔ یادگیری از آن'
  ],
  'blockchain:deployment': [
    'دیپلوی قرارداد روی testnet و verify در explorer با اسکریپت',
    'نوشتن script دیپلوی environment-aware (آدرس‌ها و کلیدها از config)',
    'بررسی upgrade patternها (proxy/UUPS) و پیاده‌سازی یک مثال ساده'
  ],
  'blockchain:dotnet-integration': [
    'ساخت backend .NET با Nethereum که رویدادهای on-chain را بخواند و در دیتابیس ذخیره کند',
    'پیاده‌سازی امضا و ارسال تراکنش از backend با مدیریت امن کلید',
    'اتصال Web API دات‌نت به node اتریوم با retry و health check'
  ],
  'blockchain:events': [
    'ایندکس کردن eventهای یک قرارداد با Nethereum و ذخیرهٔ سازگار در دیتابیس',
    'مقایسهٔ event-based و polling و طراحی indexer قابل restart',
    'پیاده‌سازی reorg-safe indexing با تأیید چندبلوکی'
  ],
  'blockchain:monitoring': [
    'ساخت داشبورد نظارت بر قرارداد (تراکنش/خطا/gas)',
    'افزودن alert برای رویدادهای بحرانی (تغییر مالکیت، توقف قرارداد)',
    'نوشتن runbook واکنش به incident برای قرارداد پروژه'
  ],

  // ---------- Quantum ----------
  'quantum:history': [
    'نوشتن خلاصهٔ یک‌صفحه‌ای از انقلاب کوانتومی با ۵ آزمایش فکری کلیدی',
    'مقایسهٔ تفسیر کپنهاگی و چندعالمی با مثال',
    'مطالعهٔ آزمایش شکاف دوگانه و نوشتن جمع‌بندی شخصی از آن'
  ],
  'quantum:classical-vs': [
    'نوشتن پنج تفاوت بنیادی کلاسیک/کوانتومی با مثال ریاضی هرکدام',
    'شبیه‌سازی محدودیت محاسبهٔ کلاسیک (مثلاً فاکتورگیری) در برابر برهم‌نهی',
    'توضیح مکتوب چرا فیزیک کلاسیک در مقیاس اتمی شکست می‌خورد'
  ],
  'quantum:complex': [
    'حل ۱۰ تمرین اعداد مختلط: جمع، ضرب، تقسیم، مزدوج و اندازه',
    'کار با فرم اویلر: تبدیل قطبی/دیکارتی و رسم روی مثلث واحد',
    'اثبات |e^{iθ}|=1 و تفسیر phase در کیوبیت با مثال عددی'
  ],
  'quantum:linalg': [
    'حل ۱۰ مسئلهٔ ماتریس/بردار: ضرب، transpose، مزدوج هرمی',
    'پیاده‌سازی ضرب ماتریس و eigenvalue با NumPy و verify دستی',
    'یافتن eigenvalue/eigenvectorهای ماتریس پائولی X و تفسیر فیزیکی'
  ],
  'quantum:vectors': [
    'نرمال‌سازی و ضرب داخلی |0⟩، |1⟩، |+⟩، |−⟩ را دست‌نویس حساب کن',
    'نمایش کیوبیت در C^2 و رسم بردارهای حالت روی کرهٔ بلوخ',
    'تبدیل بین نمایش ستونی و Bra-Ket برای پنج حالت داده‌شده'
  ],
  'quantum:matrices': [
    'نوشتن ماتریس‌های I/X/Y/Z/H و ضرب‌هایشان را دست‌نویس حل کن',
    'بررسی unitary بودن (U†U=I) برای پنج ماتریس با کد',
    'نمایش ترکیب عملیات: مدار دوبعدی را به‌صورت ضرب ماتریس بنویس'
  ],
  'quantum:inner': [
    'محاسبهٔ ⟨ψ|φ⟩ برای پنج جفت حالت و تفسیر هندسی نتیجه',
    'اثبات orthogonality ⟨0|1⟩=0 و نقش آن در اندازه‌گیری',
    'نرمال‌سازی بردار داده‌شده و محاسبهٔ احتمال با ضرب داخلی'
  ],
  'quantum:norm': [
    'بررسی شرط نرمال‌سازی برای پنج حالت از جمله برهم‌نهی‌ها',
    'محاسبهٔ norm و فاصلهٔ برداری بین دو حالت کوانتومی',
    'توضیح اینکه چرا norm=1 یعنی مجموع احتمالات یک است'
  ],
  'quantum:probability': [
    'محاسبهٔ احتمال اندازه‌گیری برای ده حالت برهم‌نهی داده‌شده',
    'شبیه‌سازی Monte Carlo اندازه‌گیری کیوبیت (۱۰۰۰ بار) و مقایسه با مقدار نظری',
    'بیان قانون بورن و اثبات آن با مثال عددی'
  ],
  'quantum:bra-ket': [
    'تبدیل ده حالت بین ستون برداری و Bra-Ket همراه با operatorها',
    'نوشتن operator اندازه‌گیری و محاسبهٔ expectation value ⟨ψ|A|ψ⟩',
    'محاسبهٔ کامل ⟨0|H|0⟩ و تفسیر نتیجه با گام‌های Bra-Ket'
  ],
  'quantum:hilbert': [
    'توضیح فضای هیلبرت با مثال C^2 (یک کیوبیت) و C^4 (دو کیوبیت)',
    'ساخت دو پایگاه مختلف (computational و Hadamard) و تبدیل بین آن‌ها',
    'مقایسهٔ فضای متناهی‌بعدی کیوبیت با فضای بی‌نهایت‌بعدی مکانیک کوانتومی'
  ],
  'quantum:qubit': [
    'نمایش پنج حالت |ψ⟩=α|0⟩+β|1⟩ با شرط نرمال‌سازی و رسم روی کرهٔ بلوخ',
    'ساخت و اندازه‌گیری همان پنج حالت با Qiskit و مقایسه با محاسبه دستی',
    'نوشتن مقایسهٔ اطلاعات کلاسیک و کوانتومی با مثال qubit و bit'
  ],
  'quantum:superposition': [
    'ساخت برهم‌نهی با گیت H و محاسبهٔ احتمال قبل و بعد از مدار',
    'پیش‌بینی خروجی H دوباره روی |0⟩ و |1⟩ و راستی‌آزمایی با Qiskit',
    'توضیح تفاوت برهم‌نهی و عدم‌قطعیت کلاسیک (mixed state) با مثال'
  ],
  'quantum:measurement': [
    'اندازه‌گیری یک مدار برهم‌نهی ۱۰۰۰ بار و ساخت histogram در Qiskit',
    'محاسبهٔ دستی احتمال پنج مدار و مقایسه با شبیه‌سازی',
    'بررسی collapse: اندازه‌گیری میانی و اثر آن بر گیت‌های بعدی'
  ],
  'quantum:gates': [
    'حل ده تبدیل گیتی (X/H/S/CNOT/…) به‌صورت جدول صحت دست‌نویس',
    'ساخت هر گیت پایه با ترکیب گیت‌های موجود در Qiskit',
    'طراحی مدار سه‌گیتی که حالت هدف را تولید کند و verify با اندازه‌گیری'
  ],
  'quantum:circuits': [
    'نوشتن پنج مدار کامل (Bell، GHZ، QFT کوچک) در Qiskit و رسم آن‌ها',
    'تجزیهٔ یک مدار به زیرمدارها و بهینه‌سازی تعداد گیت‌ها',
    'مقایسهٔ شبیه‌سازی statevector و shot-based و خطای نمونه‌گیری'
  ],
  'quantum:entanglement': [
    'ساخت حالت Bell با CNOT+H و verify همبستگی اندازه‌گیری‌ها',
    'توضیح پارادوکس EPR و آزمون بل با مثال عددی',
    'شبیه‌سازی teleportation کوانتومی گام‌به‌گام در Qiskit'
  ],
  'quantum:algorithms': [
    'پیاده‌سازی الگوریتم Deutsch-Jozsa و توضیح برتری نسبت به کلاسیک',
    'حل Grover برای جستجوی چهار/هشت عنصری و رسم amplitudeها',
    'مقایسهٔ Shor با RSA/ECC و نوشتن چرا تهدید بلندمدت است'
  ],
  'quantum:hardware': [
    'مقایسهٔ superconducting/ion trap/photonic با جدول مزایا و معایب',
    'بررسی مفهوم NISQ و خطاهای decoherence (T1/T2) با مثال',
    'کار با backend واقعی IBM یا simulation و خواندن noise model آن'
  ],
  'quantum:qiskit': [
    'انجام ده عملیات پایهٔ Qiskit: ساخت مدار، افزودن گیت، measure و تبدیل',
    'اجرای اولین مدار روی simulator و ساخت histogram و مقایسه با نظری',
    'آشنایی با ساختار جدید Qiskit و نوشتن یک script کامل قابل اجرا'
  ]
}

// سه تسک/دستاورد تمرینی مخصوصِ هر مبحث
export function topicTasks(pathId: string, topicId: string): string[] {
  return TASKS[topicKey(pathId, topicId)] ?? []
}

// تسک‌هایی که از لاگ فعالیت، برای این مبحث انجام‌شده‌اند (حالت ایشو)
export function completedTasks(data: LearningData, pathId: string, topicId: string): string[] {
  const done = new Set<string>()
  for (const e of data.log) {
    if (e.pathId !== pathId || e.topicId !== topicId) continue
    for (const t of e.tasks ?? []) done.add(t)
  }
  return [...done]
}

// وزن بخش «مرور و بازیابی دانش» در پیشرفت کل
export const REVIEW_WEIGHT = 10

// ==================== وضعیت و امتیاز مبحث ====================
export const STATUS_FA: Record<LearnStatus, string> = {
  'not-started': 'شروع‌نشده',
  'in-progress': 'در حال یادگیری',
  'needs-review': 'نیاز به مرور',
  'practicing': 'در حال تمرین',
  'completed': 'تکمیل‌شده',
  'mastered': 'تسلط‌یافته'
}

export const STATUS_COLORS: Record<LearnStatus, string> = {
  'not-started': 'var(--dim)',
  'in-progress': 'var(--ac)',
  'needs-review': 'var(--warn)',
  'practicing': 'var(--cyan)',
  'completed': 'var(--ok)',
  'mastered': 'var(--ok)'
}

export function topicKey(pathId: string, topicId: string): string {
  return `${pathId}:${topicId}`
}

export function defaultTopicState(): LearnTopicState {
  return { status: 'not-started', concept: 0, explain: 0, problem: 0, practice: 0, review: 0, reviewCount: 0 }
}

export function getTopicState(data: LearningData, pathId: string, topicId: string): LearnTopicState {
  return data.topics[topicKey(pathId, topicId)] ?? defaultTopicState()
}

// وزن معیارها: درک ۲۵٪، توضیح شفاهی ۲۰٪، حل مسئله ۲۰٪، پیاده‌سازی ۲۵٪، مرور ۱۰٪
export const CRITERIA_WEIGHTS = { concept: 0.25, explain: 0.20, problem: 0.20, practice: 0.25, review: 0.10 } as const

export function topicScore(s: LearnTopicState): number {
  const v =
    s.concept * CRITERIA_WEIGHTS.concept +
    s.explain * CRITERIA_WEIGHTS.explain +
    s.problem * CRITERIA_WEIGHTS.problem +
    s.practice * CRITERIA_WEIGHTS.practice +
    s.review * CRITERIA_WEIGHTS.review
  return Math.round(v)
}

// دانش (مفهوم/توضیح/مسئله) در برابر خروجی عملی (پیاده‌سازی/مرور) — جدا گزارش می‌شوند
export function topicLearningScore(s: LearnTopicState): number {
  return Math.round((s.concept * 0.25 + s.explain * 0.20 + s.problem * 0.20) / 0.65)
}
export function topicExecutionScore(s: LearnTopicState): number {
  return Math.round((s.practice * 0.25 + s.review * 0.10) / 0.35)
}

// ==================== پیشرفت مسیر و کل ====================
export interface PathProgress {
  pathId: string
  pct: number            // میانگین وزنی همهٔ مباحث
  learningPct: number    // پیشرفت دانش
  executionPct: number   // پیشرفت خروجی عملی
  mustPct: number        // میانگین مباحث Must-Know
  mastered: number
  completed: number
  inProgress: number
  needsReview: number
  mustTotal: number
  mustDone: number       // تعداد Must-Knowهای completed یا mastered
  total: number
}

export function pathProgress(path: LearnPathDef, data: LearningData): PathProgress {
  let sum = 0, learnSum = 0, execSum = 0, mustSum = 0, mustN = 0, mustDone = 0
  let mastered = 0, completed = 0, inProgress = 0, needsReview = 0
  for (const t of path.topics) {
    const s = getTopicState(data, path.id, t.id)
    const sc = topicScore(s)
    sum += sc
    learnSum += topicLearningScore(s)
    execSum += topicExecutionScore(s)
    if (t.priority === 'must') {
      mustSum += sc
      mustN++
      if (s.status === 'completed' || s.status === 'mastered') mustDone++
    }
    if (s.status === 'mastered') mastered++
    else if (s.status === 'completed') completed++
    else if (s.status === 'in-progress' || s.status === 'practicing') inProgress++
    if (s.status === 'needs-review') needsReview++
  }
  const n = path.topics.length
  return {
    pathId: path.id,
    pct: n ? Math.round(sum / n) : 0,
    learningPct: n ? Math.round(learnSum / n) : 0,
    executionPct: n ? Math.round(execSum / n) : 0,
    mustPct: mustN ? Math.round(mustSum / mustN) : 0,
    mastered, completed, inProgress, needsReview,
    mustTotal: mustN,
    mustDone,
    total: n
  }
}

// امتیاز مرور: تا وقتی مبحثی نیاز به مرور ندارد ۱۰۰ است و با هر مبحثِ
// نیازمندمرور افت می‌کند (وزن ۱۰٪ پیشرفت کل)
export function reviewScore(data: LearningData): number {
  let total = 0, needs = 0
  for (const p of LEARN_PATHS) {
    for (const t of p.topics) {
      total++
      if (getTopicState(data, p.id, t.id).status === 'needs-review') needs++
    }
  }
  if (!total) return 100
  return Math.round(100 - (needs / total) * 100)
}

export interface OverallProgress {
  pct: number
  perPath: Record<string, number> // { dotnet: 40, blockchain: 35, quantum: 15, review: 10 }
  learningPct: number
  executionPct: number
  review: number
}

export function overallProgress(data: LearningData): OverallProgress {
  const perPath: Record<string, number> = {}
  let weighted = 0, wSum = 0
  let learnSum = 0, execSum = 0, topicN = 0
  for (const p of LEARN_PATHS) {
    const pr = pathProgress(p, data)
    perPath[p.id] = pr.pct
    weighted += pr.pct * p.weight
    wSum += p.weight
    for (const t of p.topics) {
      const s = getTopicState(data, p.id, t.id)
      learnSum += topicLearningScore(s)
      execSum += topicExecutionScore(s)
      topicN++
    }
  }
  const rev = reviewScore(data)
  perPath['review'] = rev
  const pct = Math.round((weighted / wSum) * (1 - REVIEW_WEIGHT / 100) + rev * (REVIEW_WEIGHT / 100))
  return {
    pct,
    perPath,
    learningPct: topicN ? Math.round(learnSum / topicN) : 0,
    executionPct: topicN ? Math.round(execSum / topicN) : 0,
    review: rev
  }
}

// ==================== تکرار فاصله‌دار (Spaced Repetition) ====================
// مرور در روزهای ۱، ۳، ۷، ۱۴ و ۳۰ پس از مطالعه
export const REVIEW_SCHEDULE = [1, 3, 7, 14, 30]

export function nextReviewDate(lastStudied: string, reviewCount: number): string {
  const day = REVIEW_SCHEDULE[Math.min(reviewCount, REVIEW_SCHEDULE.length - 1)]
  return addDaysISO(lastStudied, day)
}

// ثبت مرور/مطالعه: شمارنده جلو می‌رود و موعد بعدی از همین روز محاسبه می‌شود.
// فاصله‌ها بین رویدادهای پی‌درپی: +۱، +۳، +۷، +۱۴ و سپس +۳۰ روز
export function registerReview(s: LearnTopicState, todayISOStr: string): LearnTopicState {
  const reviewCount = s.reviewCount + 1
  return {
    ...s,
    reviewCount,
    lastStudied: todayISOStr,
    nextReview: addDaysISO(todayISOStr, REVIEW_SCHEDULE[Math.min(reviewCount - 1, REVIEW_SCHEDULE.length - 1)]),
    review: Math.min(100, s.review + 10),
    status: s.status === 'needs-review' ? 'in-progress' : s.status
  }
}

export interface DueReview {
  pathId: string
  topicId: string
  topicFa: string
  nextReview: string
  overdueDays: number
}

// مرورهای امروز و عقب‌افتاده (مرتب‌شده از قدیمی‌تر به جدیدتر)
export function dueReviews(data: LearningData, todayISOStr: string): DueReview[] {
  const out: DueReview[] = []
  for (const p of LEARN_PATHS) {
    for (const t of p.topics) {
      const s = getTopicState(data, p.id, t.id)
      if (!s.nextReview) continue
      if (s.nextReview > todayISOStr) continue
      const overdueDays = Math.round((new Date(todayISOStr).getTime() - new Date(s.nextReview).getTime()) / 86400000)
      out.push({ pathId: p.id, topicId: t.id, topicFa: t.fa, nextReview: s.nextReview, overdueDays })
    }
  }
  return out.sort((a, b) => a.nextReview.localeCompare(b.nextReview))
}

// ==================== آمادگی Mid-Level ====================
// معیارهای رسیدن به سطحی که «نتیجهٔ Mid-Level» نشان می‌دهد:
// ۱) پیشرفت مسیر .NET حداقل ۷۵٪
// ۲) همهٔ مباحث Must-Know مسیر .NET وضعیت تکمیل‌شده/تسلط داشته باشند
// ۳) حداقل یک مصاحبهٔ آزمایشی ثبت‌شده با میانگین CTO+TL حداقل ۷۰
// ۴) هیچ مبحثی از مسیر .NET در وضعیت «نیاز به مرور» نباشد
export interface ReadinessCriterion {
  label: string
  ok: boolean
  detail: string
}

export interface MidLevelReadiness {
  pct: number                       // ۰–۱۰۰ آمادگی کلی
  level: 'growing' | 'near' | 'mid-level'
  ready: boolean
  criteria: ReadinessCriterion[]
  dotnetPct: number
  mustPct: number
  mustDone: number
  mustTotal: number
  mockPct: number
  lastMock?: MockInterview
}

export const MIDLEVEL_PCT = 75        // آستانهٔ پیشرفت مسیر .NET
export const MOCK_PASS = 70           // آستانهٔ میانگین مصاحبه

export function midLevelReadiness(data: LearningData): MidLevelReadiness {
  const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
  const pr = pathProgress(dotnet, data)
  const interviews = [...data.interviews].sort((a, b) => a.date.localeCompare(b.date))
  const last = interviews[interviews.length - 1]
  const mockPct = last ? Math.round((last.cto + last.lead) / 2) : 0

  const criteria: ReadinessCriterion[] = [
    {
      label: `پیشرفت مسیر .NET حداقل ${MIDLEVEL_PCT}٪`,
      ok: pr.pct >= MIDLEVEL_PCT,
      detail: `فعلی: ${pr.pct}٪`
    },
    {
      label: 'همهٔ مباحث Must-Know دات‌نت تکمیل/تسلط شده باشند',
      ok: pr.mustDone >= pr.mustTotal && pr.mustTotal > 0,
      detail: `${pr.mustDone} از ${pr.mustTotal} مبحث Must-Know تکمیل شده`
    },
    {
      label: `مصاحبهٔ آزمایشی با میانگین حداقل ${MOCK_PASS}`,
      ok: mockPct >= MOCK_PASS,
      detail: last ? `آخرین مصاحبه: CTO ${last.cto} + Lead ${last.lead} → میانگین ${mockPct}` : 'هنوز مصاحبه‌ای ثبت نشده'
    },
    {
      label: 'هیچ مبحث دات‌نتی «نیاز به مرور» نباشد',
      ok: pr.needsReview === 0,
      detail: pr.needsReview === 0 ? 'همهٔ مباحث پایدارند' : `${pr.needsReview} مبحث نیاز به مرور دارد`
    }
  ]

  const ready = criteria.every(c => c.ok)
  const pct = Math.round(0.45 * pr.pct + 0.30 * pr.mustPct + 0.25 * mockPct)
  const level: MidLevelReadiness['level'] = ready ? 'mid-level' : pct >= 60 ? 'near' : 'growing'
  return { pct, level, ready, criteria, dotnetPct: pr.pct, mustPct: pr.mustPct, mustDone: pr.mustDone, mustTotal: pr.mustTotal, mockPct, lastMock: last }
}

// پیام داشبورد: کی به کاربر بگوییم «داری به نتیجهٔ Mid-Level می‌رسی»
export function readinessMessage(r: MidLevelReadiness): { text: string; tone: 'ok' | 'warn' | 'dim' } {
  if (r.ready) return { text: 'تبریک — شاخص‌های Mid-Level محقق شده. آمادهٔ مصاحبه‌های فنی هستی؛ مصاحبهٔ آزمایشی جامع بعدی را ثبت کن.', tone: 'ok' }
  if (r.level === 'near') {
    const missing = r.criteria.filter(c => !c.ok).map(c => c.label)
    return { text: `داری به نتیجهٔ Mid-Level می‌رسی (${r.pct}٪ آمادگی). باقی‌مانده: ${missing.join(' · ')}`, tone: 'warn' }
  }
  return { text: `هنوز در مسیر رشد هستی (${r.pct}٪ آمادگی Mid-Level). با ثبت پیشرفت مباحث، آستانهٔ اعلان خودکار فعال می‌شود.`, tone: 'dim' }
}

// ==================== لاگ فعالیت ====================
export function weekMinutes(data: LearningData, weekStartISOStr: string): Record<string, number> {
  const out: Record<string, number> = {}
  const weekEnd = addDaysISO(weekStartISOStr, 6)
  for (const e of data.log) {
    if (e.date < weekStartISOStr || e.date > weekEnd) continue
    out[e.pathId] = (out[e.pathId] ?? 0) + e.minutes
  }
  return out
}

export function totalMinutes(data: LearningData): number {
  return data.log.reduce((s, e) => s + e.minutes, 0)
}
