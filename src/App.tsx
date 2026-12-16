import { useEffect, useState } from 'react'
import { initDB, useDB } from './store'
import { ensureSeed } from './init'
import { useTheme } from './hooks/useTheme'
import { alertsForDay, type ReminderRule } from './lib/reminderEngine'
import { todayISO } from './lib/jalali'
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

const TABS = [
  { id: 'planner', name: 'برنامه', ico: '📅' },
  { id: 'gym', name: 'باشگاه', ico: '🏋️' },
  { id: 'learn', name: 'یادگیری', ico: '🎓' },
  { id: 'finance', name: 'مالی', ico: '💰' },
  { id: 'goals', name: 'اهداف', ico: '🎯' },
  { id: 'report', name: 'گزارش', ico: '📋' },
  { id: 'analysis', name: 'تحلیل', ico: '📊' },
  { id: 'market', name: 'بازار', ico: '📈' },
  { id: 'notes', name: 'یادداشت', ico: '📝' },
  { id: 'alerts', name: 'هشدارها', ico: '🔔' },
  { id: 'settings', name: 'تنظیمات', ico: '⚙️' },
] as const

type Tab = typeof TABS[number]['id']

export default function App() {
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>('planner')
  const db = useDB()
  const [, toggleTheme] = useTheme()

  useEffect(() => {
    void initDB().then(() => ensureSeed()).then(() => setReady(true))
  }, [])

  // notification on alerts (if enabled)
  useEffect(() => {
    const enabled = (db.settings.notifications as boolean) ?? true
    if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return
    const rules = (db.planner.rules as ReminderRule[]) ?? []
    const today = todayISO()
    const fired = alertsForDay(rules, today)
    for (const a of fired) {
      new Notification(a.title, { body: a.message })
    }
  }, [db.planner, db.settings.notifications])

  if (!ready) {
    return <div className="empty"><b>در حال بارگذاری…</b>سیستم زندگی</div>
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 14px' }}>
        <h1 style={{ margin: '18px 0 2px' }}>سیستم زندگی</h1>
        <button className="btn sm" onClick={toggleTheme} title="تغییر تم">🌓</button>
      </div>
      <p className="sub">برنامه‌ریزی + مالی + بازار + باشگاه/فیتنس + یادگیری + یادداشت · داده‌ها محلی و خصوصی</p>
      <div className="view on">
        {tab === 'planner' && <PlannerView db={db} />}
        {tab === 'gym' && <GymView db={db} />}
        {tab === 'learn' && <LearningView db={db} />}
        {tab === 'finance' && <FinanceView db={db} />}
        {tab === 'goals' && <GoalsView db={db} />}
        {tab === 'report' && <ReportView db={db} />}
        {tab === 'analysis' && <AnalysisView db={db} />}
        {tab === 'market' && <MarketView db={db} />}
        {tab === 'notes' && <NotesView db={db} />}
        {tab === 'alerts' && <AlertsView db={db} />}
        {tab === 'settings' && <SettingsView db={db} />}
      </div>
      <nav className="bnav">
        {TABS.map(t => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span className="ico">{t.ico}</span>
            <span>{t.name}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
