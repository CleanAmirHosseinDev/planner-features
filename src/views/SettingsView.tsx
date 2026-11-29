import { useRef, useState } from 'react'
import type { DBShape } from '../ports/storage'
import { exportJSON, importJSON, updateDB } from '../store'
import { toFaDigits } from '../lib/jalali'

export default function SettingsView({ db }: { db: DBShape }) {
  const [inflation, setInflation] = useState((db.settings.inflation as number) ?? 0.8)
  const [unit, setUnit] = useState<'toman' | 'rial'>((db.settings.unit as 'toman' | 'rial') ?? 'toman')
  const [careerYears, setCareerYears] = useState((db.settings.careerYears as number) ?? 0)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = () => {
    updateDB({ settings: { ...db.settings, inflation, unit, careerYears } })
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
        save()
      } catch (e) {
        alert('فایل نامعتبر: ' + String(e))
      }
    }
    reader.readAsText(f)
  }

  return (
    <>
      <div className="card">
        <h3>تنظیمات عمومی</h3>
        <label className="f"><span>واحد پول</span>
          <select value={unit} onChange={e => { setUnit(e.target.value as 'toman'|'rial'); }} onClick={save}>
            <option value="toman">تومان</option>
            <option value="rial">ریال</option>
          </select>
        </label>
        <label className="f"><span>نرخ تورم سالانه (برای اهداف و ارزش واقعی)</span>
          <input type="number" step="0.05" value={inflation} onChange={e => setInflation(+e.target.value || 0)} onBlur={save} />
        </label>
        <p className="note">پیش‌فرض: {toFaDigits(Math.round(inflation * 100))}٪ — این عدد در محاسبهٔ «ارزش واقعی» اقساط و اهداف استفاده می‌شود.</p>
      </div>

      <div className="card">
        <h3>پروفایل کاربر</h3>
        <label className="f"><span>سابقهٔ کاری (سال) [نیاز به تأیید]</span>
          <input type="number" value={careerYears || ''} onChange={e => setCareerYears(+e.target.value || 0)} onBlur={save} placeholder="مثلا ۷ یا ۹" />
        </label>
        <p className="note">سابقهٔ شغلی برای بخش رشد حرفه‌ای و OKR استفاده می‌شود.</p>
      </div>

      <div className="card">
        <h3>پشتیبان‌گیری (Export / Import)</h3>
        <p className="note">همهٔ داده‌ها به‌صورت JSON محلی ذخیره می‌شوند. برای انتقال بین دستگاه‌ها یا آیفون، از Export/Import استفاده کنید.</p>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button className="btn ac" onClick={doExport}>⬇ خروجی JSON</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>⬆ ورودی JSON</button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
        </div>
      </div>

      <div className="card">
        <h3>حریم خصوصی</h3>
        <p className="note">
          هیچ دادهٔ شخصی به سرویس بیرونی ارسال نمی‌شود. شمارهٔ ملی، شمارهٔ حساب و اطلاعات هویتی ذخیره نمی‌شوند.<br/>
          قیمت‌ها فقط از منابع عمومی بازار گرفته می‌شوند و دادهٔ تراکنش‌ها هرگز ارسال نمی‌شود.
        </p>
      </div>

      <div className="card">
        <h3>دربارهٔ سیستم</h3>
        <p className="note">
          این ابزار «مشاورهٔ مالی رسمی» نیست. همهٔ محاسبات بر پایهٔ داده‌های واردشده‌ی شماست و قابل‌ردیابی‌اند.<br/>
          PWA — قابل نصب روی Home Screen. آفلاین کار می‌کند (قیمت‌ها آخرین مقدار کش‌شده).<br/>
          مسیر ارتقا: افزودن دیتابیس (پشت StoragePort) و سرور Push (cron Job برای reminderEngine).
        </p>
      </div>
    </>
  )
}
