import { useEffect, useMemo, useState } from 'react'
import { initDB, useDB } from './store'
import { ensureSeed } from './init'
import { useTheme } from './hooks/useTheme'
import { alertsForDay, type ReminderRule } from './lib/reminderEngine'
import { todayISO, dateToJalali, formatJalali, jalaliWeekdayName, toFaDigits } from './lib/jalali'
import { Icon, type IconName } from './components/Icon'
import { ToastHost } from './components/Toast'
import DashboardView from './views/DashboardView'
import PlannerView from './views/PlannerView'
import FinanceView from './views/FinanceView'
import GoalsView from './views/GoalsView'
import MarketView from './views/MarketView'
import GymView from './views/GymView'
import LearningView from './views/LearningView'
import ReportView from './views/ReportView'
import AnalysisView from './views/AnalysisView'
import AlertsView from './views/AlertsView'
import NotesView from './views/NotesView'
import SettingsView from './views/SettingsView'

interface TabDef {
  id: string
  name: string
  desc: string
  ico: IconName
  group: string
}

const TABS: TabDef[] = [
  { id: 'dashboard', name: 'داشبورد', desc: 'نمای کلی زندگی و امور مالی', ico: 'dashboard', group: 'مرور' },
  { id: 'market', name: 'بازار', desc: 'نرخ‌ها، کامودیتی‌ها و مقایسهٔ قیمت', ico: 'market', group: 'مرور' },

  { id: 'planner', name: 'برنامهٔ روزانه', desc: 'کارهای هر روز، استریک و درصد انجام', ico: 'planner', group: 'برنامه و رشد' },
  { id: 'gym', name: 'باشگاه', desc: 'تمرین، تغذیه، اندازه‌گیری و ریکاوری', ico: 'gym', group: 'برنامه و رشد' },
  { id: 'learn', name: 'یادگیری', desc: 'مسیرهای یادگیری، مرور و مصاحبهٔ آزمایشی', ico: 'learn', group: 'برنامه و رشد' },
  { id: 'goals', name: 'اهداف', desc: 'هدف‌های مالی و درصد پیشرفت', ico: 'goals', group: 'برنامه و رشد' },
  { id: 'report', name: 'گزارش هفتگی', desc: 'خلاصهٔ هفته و خروجی PDF', ico: 'report', group: 'برنامه و رشد' },
  { id: 'analysis', name: 'تحلیل', desc: 'امتیاز تلاش، ریتم و پیش‌بینی روند', ico: 'analysis', group: 'برنامه و رشد' },

  { id: 'finance', name: 'مالی', desc: 'حساب‌ها، وام‌ها، دارایی‌ها، تراکنش‌ها و بودجه', ico: 'finance', group: 'مالی و امور' },
  { id: 'alerts', name: 'هشدارها', desc: 'یادآوری‌ها و رویدادهای مهم', ico: 'alerts', group: 'مالی و امور' },

  { id: 'notes', name: 'یادداشت‌ها', desc: 'نوت‌بوک و استیکی‌نوت‌ها', ico: 'notes', group: 'شخصی' },
  { id: 'settings', name: 'تنظیمات', desc: 'تم، واحد پول، پشتیبان‌گیری و باشگاه', ico: 'settings', group: 'شخصی' },
]

const GROUPS = ['مرور', 'برنامه و رشد', 'مالی و امور', 'شخصی']
const MOBILE_TABS = ['dashboard', 'market', 'planner', 'finance']

function tabFromHash(): string {
  const h = (window.location.hash || '').replace(/^#\/?/, '')
  return TABS.some(t => t.id === h) ? h : 'dashboard'
}

const SIDEBAR_KEY = 'lifesystem-sidebar-collapsed'

export default function App() {
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<string>(() => tabFromHash())
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1' } catch { return false }
  })
  const [drawer, setDrawer] = useState(false)
  const db = useDB()
  const [theme, toggleTheme] = useTheme()

  useEffect(() => {
    void initDB().then(() => ensureSeed()).then(() => setReady(true))
  }, [])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (id: string) => {
    setTab(id)
    setDrawer(false)
    if (window.location.hash !== `#/${id}`) window.history.replaceState(null, '', `#/${id}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleCollapsed = () => {
    setCollapsed(c => {
      const next = !c
      try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0') } catch { /* ignore */ }
      return next
    })
  }

  // notification on alerts (if enabled)
  useEffect(() => {
    const enabled = (db.settings.notifications as boolean) ?? true
    if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return
    const rules = (db.planner.rules as ReminderRule[]) ?? []
    const today = todayISO()
    const fired = alertsForDay(rules, today)
    for (const a of fired) new Notification(a.title, { body: a.message })
  }, [db.planner, db.settings.notifications])

  const activeCount = useMemo(() => {
    const rules = (db.planner.rules as ReminderRule[]) ?? []
    return alertsForDay(rules, todayISO()).length
  }, [db.planner])

  if (!ready) {
    return (
      <div className="boot">
        <div className="boot-logo"><Icon name="sparkle" size={26} /></div>
        <b>در حال بارگذاری سیستم زندگی…</b>
      </div>
    )
  }

  const current = TABS.find(t => t.id === tab) ?? TABS[0]
  const today = dateToJalali(todayISO())

  return (
    <div className={'app-shell' + (collapsed ? ' collapsed' : '')}>
      <aside className={'sidebar' + (drawer ? ' open' : '')} aria-label="منوی اصلی">
        <div className="brand">
          <div className="brand-mark"><Icon name="sparkle" size={22} /></div>
          <div className="brand-text">
            <b>سیستم زندگی</b>
            <span>LIFE SYSTEM</span>
          </div>
        </div>

        <div className="side-scroll">
          {GROUPS.map(g => (
            <div className="side-group" key={g}>
              <div className="side-label">{g}</div>
              {TABS.filter(t => t.group === g).map(t => (
                <button
                  key={t.id}
                  className={'side-item' + (tab === t.id ? ' active' : '')}
                  onClick={() => go(t.id)}
                  title={t.name}
                >
                  <Icon name={t.ico} size={18} />
                  <span className="side-name">{t.name}</span>
                  {t.id === 'alerts' && activeCount > 0 && <span className="side-badge">{toFaDigits(activeCount)}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="side-foot">
          <div className="side-user">
            <div className="avatar">{((db.settings.userName as string) || 'کاربر').trim().charAt(0)}</div>
            <div>
              <b>{(db.settings.userName as string) || 'کاربر'}</b>
              <span>داده‌ها محلی و خصوصی</span>
            </div>
          </div>
          <button className="collapse-btn" onClick={toggleCollapsed} title={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}>
            <Icon name="panel" size={16} />
            {!collapsed && <span>جمع کردن منو</span>}
          </button>
        </div>
      </aside>

      <div className={'sidebar-scrim' + (drawer ? ' show' : '')} onClick={() => setDrawer(false)} />

      <div className="main">
        <header className="topbar">
          <div className="topbar-lead">
            <button className="icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="باز کردن منو">
              <Icon name="menu" size={20} />
            </button>
            <div className="topbar-title">
              <h2>{current.name}</h2>
              <p>{current.desc}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="badge-soft" style={{ display: 'none' }} aria-hidden="true">
              <Icon name="calendar" size={14} />
              {jalaliWeekdayName(today)}، {formatJalali(today)}
            </span>
            <button className="icon-btn" onClick={toggleTheme} title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'} aria-label="تغییر تم">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>
          </div>
        </header>

        <main className="content" key={tab}>
          {tab === 'dashboard' && <DashboardView db={db} onNavigate={go} />}
          {tab === 'market' && <MarketView db={db} />}
          {tab === 'planner' && <PlannerView db={db} />}
          {tab === 'gym' && <GymView db={db} />}
          {tab === 'learn' && <LearningView db={db} />}
          {tab === 'finance' && <FinanceView db={db} />}
          {tab === 'goals' && <GoalsView db={db} />}
          {tab === 'report' && <ReportView db={db} />}
          {tab === 'analysis' && <AnalysisView db={db} />}
          {tab === 'notes' && <NotesView db={db} />}
          {tab === 'alerts' && <AlertsView db={db} />}
          {tab === 'settings' && <SettingsView db={db} />}
        </main>
      </div>

      <nav className="mnav" aria-label="منوی موبایل">
        {MOBILE_TABS.map(id => {
          const t = TABS.find(x => x.id === id)!
          return (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>
              <Icon name={t.ico} size={20} />
              <span>{t.name}</span>
            </button>
          )
        })}
        <button className={drawer ? 'on' : ''} onClick={() => setDrawer(true)}>
          <Icon name="menu" size={20} />
          <span>بیشتر</span>
        </button>
      </nav>

      <ToastHost />
    </div>
  )
}
