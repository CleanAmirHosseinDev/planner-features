import { useRef, useState } from 'react'
import type { DBShape } from '../ports/storage'
import { exportJSON, importJSON, updateDB } from '../store'
import { useTheme } from '../hooks/useTheme'
import { Field } from '../components/Field'
import { DatePicker } from '../components/DatePicker'
import { toast } from '../components/Toast'

export default function SettingsView({ db }: { db: DBShape }) {
  const [theme, toggleTheme] = useTheme()
  const s = db.settings ?? {}
  const [userName, setUserName] = useState((s.userName as string) ?? '')
  const [inflation, setInflation] = useState((s.inflation as number) ?? 0.8)
  const [unit, setUnit] = useState<'toman' | 'rial'>((s.unit as 'toman' | 'rial') ?? 'toman')
  const [dsrTarget, setDsrTarget] = useState((s.dsrTarget as number) ?? 36)
  const [dsrWarn, setDsrWarn] = useState((s.dsrWarn as number) ?? 28)
  const [savingsTarget, setSavingsTarget] = useState((s.savingsTarget as number) ?? 20)
  const [emergencyMonths, setEmergencyMonths] = useState((s.emergencyMonths as number) ?? 6)
  const [careerYears, setCareerYears] = useState((s.careerYears as number) ?? 0)
  const [notifs, setNotifs] = useState((s.notifications as boolean) ?? true)
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('unsupported')
  const fileRef = useRef<HTMLInputElement>(null)

  const gs = db.gymSettings ?? {}
  const [gStartDate, setGStartDate] = useState(gs.startDate ?? '')
  const [gTarget, setGTarget] = useState(gs.targetWeight ?? 0)
  const [gRemindInj, setGRemindInj] = useState(!!gs.remindInjections)
  const [gRemindTest, setGRemindTest] = useState(!!gs.remindTests)
  const [gPhys, setGPhys] = useState(gs.physicianNote ?? '')

  const save = (patch: Record<string, unknown>) => {
    updateDB({ settings: { ...db.settings, ...patch } })
  }
  const saveGym = () => {
    updateDB({ gymSettings: { ...db.gymSettings, startDate: gStartDate || undefined, targetWeight: gTarget || undefined, remindInjections: gRemindInj, remindTests: gRemindTest, physicianNote: gPhys || undefined } })
  }

  const requestNotif = async () => {
    if (!('Notification' in window)) { setNotifPerm('unsupported'); return }
    const perm = await Notification.requestPermission()
    setNotifPerm(perm)
    if (perm === 'granted') {
      new Notification('سیستم زندگی', { body: 'اعلان فعال شد ✓' })
    }
  }

  const doExport = () => {
    const json = exportJSON()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lifesystem-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const doImport = (f: File) => {
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        await importJSON(String(reader.result))
        toast('داده‌ها با موفقیت وارد شد')
      } catch (e) {
        toast('فایل نامعتبر: ' + String(e), 'error')
      }
    }
    reader.readAsText(f)
  }

  return (
    <>
      <div className="card">
        <h3>ظاهر</h3>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>تم</span>
          <button className="btn" onClick={toggleTheme}>{theme === 'dark' ? '🌙 تیره' : '☀️ روشن'}</button>
        </div>
        <Field label="نام نمایشی (اختیاری)" help="در نوار کناری و کنار آواتار نمایش داده می‌شود. اگر خالی باشد «کاربر» نشان داده می‌شود.">
          <input type="text" value={userName} onChange={e => setUserName(e.target.value)} onBlur={() => save({ userName: userName.trim() })} placeholder="مثلاً: کاربر" style={{ maxWidth: 240 }} />
        </Field>
      </div>

      <div className="card">
        <h3>تنظیمات مالی (روی همهٔ ماژول‌ها اعمال می‌شود)</h3>
        <p className="help">این مقادیر در محاسبات وام، اهداف، بودجه و هشدارها استفاده می‌شوند.</p>
        <Field label="نرخ تورم سالانه" help="برای «ارزش واقعی» اقساط و اهداف. پیش‌فرض ۸۰٪">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="number" step="0.05" value={inflation} onChange={e => setInflation(+e.target.value || 0)} style={{ maxWidth: 100 }} />
            <span className="note">٪</span>
          </div>
        </Field>
        <Field label="واحد پول" help="تومان یا ریال — روی نمایش همه‌چیز اثر دارد">
          <select value={unit} onChange={e => { const v = e.target.value as 'toman'|'rial'; setUnit(v); save({ unit: v }) }}>
            <option value="toman">تومان</option>
            <option value="rial">ریال</option>
          </select>
        </Field>
        <Field label="حد هشدار DSR" help="بدهی/درآمد بالاتر از این = هشدار زرد">
          <input type="number" value={dsrWarn} onChange={e => setDsrWarn(+e.target.value || 0)} onBlur={() => save({ dsrWarn })} style={{ maxWidth: 80 }} />
        </Field>
        <Field label="حد بحرانی DSR" help="بدهی/درآمد بالاتر از این = هشدار قرمز">
          <input type="number" value={dsrTarget} onChange={e => setDsrTarget(+e.target.value || 0)} onBlur={() => save({ dsrTarget })} style={{ maxWidth: 80 }} />
        </Field>
        <Field label="هدف پس‌انداز ماهانه" help="درصد هدف پس‌انداز از درآمد">
          <input type="number" value={savingsTarget} onChange={e => setSavingsTarget(+e.target.value || 0)} onBlur={() => save({ savingsTarget })} style={{ maxWidth: 80 }} />
        </Field>
        <Field label="پوشش صندوق اضطراری" help="تعداد ماه هزینه که باید ذخیره باشد">
          <input type="number" value={emergencyMonths} onChange={e => setEmergencyMonths(+e.target.value || 0)} onBlur={() => save({ emergencyMonths })} style={{ maxWidth: 80 }} />
        </Field>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button className="btn ac" onClick={() => save({ inflation, dsrWarn, dsrTarget, savingsTarget, emergencyMonths, unit })}>ذخیرهٔ همهٔ تنظیمات مالی</button>
        </div>
      </div>

      <div className="card">
        <h3>اعلان‌ها (Notification)</h3>
        <p className="help">
          روی iOS فقط وقتی برنامه به Home Screen اضافه شده باشد کار می‌کند (iOS 16.4+).<br/>
          بدون سرور Push، وقتی برنامه بسته است اعلان قابل‌اتکا نیست — از خروجی ICS در بخش «هشدارها» استفاده کنید.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0' }}>
          <span>فعال‌سازی اعلان</span>
          <label className="switch">
            <input type="checkbox" checked={notifs} onChange={e => { setNotifs(e.target.checked); save({ notifications: e.target.checked }) }} />
            <span className="slider" />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn sm" onClick={() => void requestNotif()}>درخواست مجوز</button>
          <span className="note">وضعیت: {notifPerm}</span>
        </div>
      </div>

      <div className="card">
        <h3>پروفایل کاربر</h3>
        <Field label="سابقهٔ کاری (سال)" help="برای بخش رشد حرفه‌ای و OKR">
          <input type="number" value={careerYears || ''} onChange={e => setCareerYears(+e.target.value || 0)} onBlur={() => save({ careerYears })} placeholder="مثلا ۷" />
        </Field>
      </div>

      <div className="card">
        <h3>باشگاه / فیتنس</h3>
        <Field label="تاریخ شروع دورهٔ تمرینی" help="برای محاسبهٔ هفته‌ها و روند (مثلا ۱ آذر)">
          <DatePicker value={gStartDate} onChange={v => setGStartDate(v)} clearable placeholder="انتخاب تاریخ شروع" />
        </Field>
        <Field label="وزن هدف (kg)" help="هدف نهایی دوره — برای هشدار روند وزن">
          <input type="number" step="0.5" value={gTarget || ''} onChange={e => setGTarget(+e.target.value || 0)} placeholder="مثلا ۷۵" />
        </Field>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
          <input type="checkbox" id="gRemindInj" checked={gRemindInj} onChange={e => setGRemindInj(e.target.checked)} />
          <label htmlFor="gRemindInj" style={{ fontSize: 13 }}>یادآوری برنامهٔ تزریق (در تب باشگاه)</label>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
          <input type="checkbox" id="gRemindTest" checked={gRemindTest} onChange={e => setGRemindTest(e.target.checked)} />
          <label htmlFor="gRemindTest" style={{ fontSize: 13 }}>یادآوری آزمایش دوره‌ای (هر ۸–۱۲ هفته)</label>
        </div>
        <Field label="یادداشت پزشک (اختیاری)" help="مثلاً: دوز‌ها، زمان PCT، هشدارهای خاص">
          <textarea value={gPhys} onChange={e => setGPhys(e.target.value)} placeholder="نکاتی که پزشک گفته…" style={{ minHeight: 60 }} />
        </Field>
        <button className="btn ac" style={{ marginTop: 10 }} onClick={saveGym}>ذخیرهٔ تنظیمات باشگاه</button>
      </div>

      <div className="card">
        <h3>پشتیبان‌گیری (Export / Import)</h3>
        <p className="help">همهٔ داده‌ها به‌صورت JSON محلی ذخیره می‌شوند (IndexedDB + localStorage). برای انتقال بین دستگاه‌ها یا آیفون استفاده کنید.</p>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button className="btn ac" onClick={doExport}>⬇ خروجی JSON</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>⬆ ورودی JSON</button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
        </div>
      </div>

      <div className="card">
        <h3>حریم خصوصی</h3>
        <p className="help">
          هیچ دادهٔ شخصی به سرویس بیرونی ارسال نمی‌شود. شمارهٔ ملی، شمارهٔ حساب و اطلاعات هویتی ذخیره نمی‌شوند.<br/>
          در گزارش اعتبارسنجی فقط مبالغ و نام بانک استخراج می‌شوند؛ متن خام هم محلی می‌ماند.<br/>
          قیمت‌ها فقط از منابع عمومی بازار؛ دادهٔ تراکنش‌ها هرگز ارسال نمی‌شود.
        </p>
      </div>

      <div className="card">
        <h3>دربارهٔ سیستم</h3>
        <p className="help">
          این ابزار «مشاورهٔ مالی رسمی» نیست. همهٔ محاسبات بر پایهٔ داده‌های واردشدهٔ شماست و قابل‌ردیابی‌اند.<br/>
          PWA — قابل نصب روی Home Screen. آفلاین کار می‌کند (قیمت‌ها = آخرین کش).<br/>
          مسیر ارتقا: افزودن دیتابیس (پشت StoragePort) و سرور Push (cron Job برای reminderEngine).
        </p>
      </div>
    </>
  )
}
