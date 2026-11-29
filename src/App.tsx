import { useEffect, useState } from 'react'
import { initDB, useDB } from './store'
import { ensureSeed } from './init'
import PlannerView from './views/PlannerView'
import FinanceView from './views/FinanceView'
import GoalsView from './views/GoalsView'
import MarketView from './views/MarketView'
import AlertsView from './views/AlertsView'
import SettingsView from './views/SettingsView'

const TABS = [
  { id: 'planner', name: 'برنامه', ico: '📅' },
  { id: 'finance', name: 'مالی', ico: '💰' },
  { id: 'goals', name: 'اهداف', ico: '🎯' },
  { id: 'market', name: 'بازار', ico: '📈' },
  { id: 'alerts', name: 'هشدارها', ico: '🔔' },
  { id: 'settings', name: 'تنظیمات', ico: '⚙️' },
] as const

type Tab = typeof TABS[number]['id']

export default function App() {
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>('planner')
  const db = useDB()

  useEffect(() => {
    void initDB().then(() => ensureSeed()).then(() => setReady(true))
  }, [])

  if (!ready) {
    return <div className="empty"><b>در حال بارگذاری…</b>سیستم زندگی</div>
  }

  return (
    <>
      <h1>سیستم زندگی <span className="pill dim">امیر</span></h1>
      <p className="sub">برنامه‌ریزی روزانه + مالی خانوار + بازار و کالا · داده‌ها محلی و خصوصی</p>
      <div className="view on">
        {tab === 'planner' && <PlannerView db={db} />}
        {tab === 'finance' && <FinanceView db={db} />}
        {tab === 'goals' && <GoalsView db={db} />}
        {tab === 'market' && <MarketView db={db} />}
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
