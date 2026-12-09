import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { useStore } from './store'
import { useRoute } from './lib/hooks'
import { cx } from './components/ui'
import { Icon, Logo } from './components/Icon'
import type { ModuleId } from './types'
import { COLLECTION_COLOR, GROUP_LABEL, NAV, SETTINGS_COLOR, colorForPath, type NavItem } from './lib/nav'
import Palette from './components/Palette'
import Shortcuts from './components/Shortcuts'
import { NotificationCenter, ToastHost, useUnreadCount } from './components/Notifications'
import { useReminderEngine } from './lib/notify'
import Dashboard from './pages/Dashboard'
import CalendarPage from './pages/Calendar'
import TasksPage from './pages/Tasks'
import NotesPage from './pages/Notes'
import FinancePage from './pages/Finance'
import MealsPage from './pages/Meals'
import FitnessPage from './pages/Fitness'
import HabitsPage from './pages/Habits'
import GoalsPage from './pages/Goals'
import JournalPage from './pages/Journal'
import ReviewPage from './pages/Review'
import RemindersPage from './pages/Reminders'
import CollectionPage, { NewCollectionModal } from './pages/Collections'
import SettingsPage from './pages/Settings'
import { ConfirmHost, SnackHost } from './components/Overlays'
import { ImportHost, checkSyncFolder } from './components/DataSettings'
import { flushSave, onSaveError, takeStartupWarning } from './lib/persist'
import { desktop, isComputerApp, isDesktop, modKey, openExternal } from './lib/platform'
import TitleBar from './components/TitleBar'
import { say } from './lib/dialog'
import { useNavGestures } from './lib/gestures'
import { setClock } from './lib/date'
import { getCurrentWindow } from '@tauri-apps/api/window'

export default function App() {
  const settings = useStore((s) => s.settings)
  // the clock format has to be known before any page formats a time, so set it while rendering
  setClock(settings.clock)
  const collections = useStore((s) => s.collections)
  const processRecurring = useStore((s) => s.processRecurring)
  const [path, go] = useRoute()
  const [navOpen, setNavOpen] = useState(false)
  const [palette, setPalette] = useState(false)
  const [newCol, setNewCol] = useState(false)
  const [bell, setBell] = useState(false)
  const unread = useUnreadCount()
  useReminderEngine()
  useNavGestures(navOpen, setNavOpen)

  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const title = unread > 0 ? `(${unread}) Life` : 'Life'
    document.title = title
    if (isComputerApp) void getCurrentWindow().setTitle(title).catch(() => {})
  }, [unread])

  // Start each page at the top
  const section = path.split('/')[1] ?? ''
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [section, path.startsWith('/c/') ? path : ''])

  // Saving problems, start-up warnings, and (desktop) newer data from another computer
  useEffect(() => {
    onSaveError((m) => say(m, 'error'))
    const w = takeStartupWarning()
    if (w) say(w, 'error')
    const t = setTimeout(() => void checkSyncFolder(), 1500)
    return () => clearTimeout(t)
  }, [])

  // Desktop app behavior
  useEffect(() => {
    if (!isDesktop) return
    // Save everything before the app exits
    const unlisten = desktop.onQuitRequested(async () => {
      await flushSave(true).catch(() => {})
      await desktop.quit()
    })
    // Web links open in the system browser instead of inside Life's window
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (a && /^(https?:|mailto:)/i.test(a.getAttribute('href') ?? '')) {
        e.preventDefault()
        openExternal(a.href)
      }
    }
    // No browser right-click menu (Back / Reload / Save page…) except where text can be edited or is selected
    const onMenu = (e: MouseEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input,textarea,[contenteditable=true]') || window.getSelection()?.toString()) return
      e.preventDefault()
    }
    // Reloading would only lose the last moment of typing
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) e.preventDefault()
    }
    document.addEventListener('click', onClick)
    document.addEventListener('contextmenu', onMenu)
    window.addEventListener('keydown', onKey)
    return () => {
      void unlisten.then((f) => f())
      document.removeEventListener('click', onClick)
      document.removeEventListener('contextmenu', onMenu)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // Apply theme, paper tint + accent
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--accent', settings.accent)
    root.setAttribute('data-paper', settings.paper ?? 'cream')
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      root.setAttribute('data-theme', settings.theme === 'system' ? (mq.matches ? 'dark' : 'light') : settings.theme)
      // On Android, color the status bar to match the top bar (see MainActivity)
      const native = (window as unknown as { LifeNative?: { setBars(color: string, dark: boolean): void } }).LifeNative
      if (native) native.setBars(getComputedStyle(root).getPropertyValue('--surface').trim(), root.getAttribute('data-theme') === 'dark')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.theme, settings.accent, settings.paper])

  // Post any recurring transactions that came due
  useEffect(() => {
    processRecurring()
  }, [processRecurring])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      } else if (e.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  useEffect(() => setNavOpen(false), [path])

  const enabled = NAV.filter((n) => n.id === 'home' || settings.modules[n.id as ModuleId])
  const closeNav = () => setNavOpen(false)
  const link = (n: NavItem) => (
    <a key={n.id} href={`#${n.path}`} onClick={closeNav} style={{ '--c': n.color } as CSSProperties} className={cx('nav-link', (n.path === '/' ? path === '/' : path.startsWith(n.path)) && 'active')}>
      <span className="nav-ico">
        <Icon name={n.icon} size={18} />
      </span>
      {n.label}
    </a>
  )

  let page
  const colMatch = /^\/c\/(.+)$/.exec(path)
  if (colMatch) page = <CollectionPage id={colMatch[1]} />
  else {
    const route = '/' + (path.split('/')[1] ?? '')
    const gated = (m: ModuleId, el: ReactElement) => (settings.modules[m] ? el : <Dashboard go={go} />)
    switch (route) {
      case '/calendar':
        page = gated('calendar', <CalendarPage />)
        break
      case '/reminders':
        page = gated('reminders', <RemindersPage />)
        break
      case '/tasks':
        page = gated('tasks', <TasksPage />)
        break
      case '/notes':
        page = gated('notes', <NotesPage />)
        break
      case '/finance':
        page = gated('finance', <FinancePage />)
        break
      case '/meals':
        page = gated('meals', <MealsPage />)
        break
      case '/fitness':
        page = gated('fitness', <FitnessPage />)
        break
      case '/habits':
        page = gated('habits', <HabitsPage />)
        break
      case '/goals':
        page = gated('goals', <GoalsPage />)
        break
      case '/journal':
        page = gated('journal', <JournalPage />)
        break
      case '/review':
        page = gated('review', <ReviewPage />)
        break
      case '/settings':
        page = <SettingsPage />
        break
      default:
        page = <Dashboard go={go} />
    }
  }
  const mod = colorForPath(path)
  const bellBtn = (
    <button className="icon-btn bell" onClick={() => (setNavOpen(false), setBell(true))} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} title="Notifications">
      <Icon name="bell" size={19} />
      {unread > 0 && <span className="badge bell-badge">{unread}</span>}
    </button>
  )

  return (
    <div className="app">
      {isComputerApp && <TitleBar />}
      <div className="mobile-bar">
        <button className="icon-btn" onClick={() => setNavOpen(true)} aria-label="Menu" aria-expanded={navOpen}>
          <Icon name="menu" size={20} />
        </button>
        <Logo size={24} />
        <span>Life</span>
        <span style={{ marginLeft: 'auto' }} />
        {bellBtn}
        <button className="icon-btn" onClick={() => setPalette(true)} aria-label="Search">
          <Icon name="search" size={19} />
        </button>
      </div>
      {navOpen && <div className="nav-scrim" onClick={closeNav} aria-hidden />}
      <aside className={cx('sidebar', navOpen && 'open')}>
        <div className="brand">
          <Logo size={32} />
          Life
          <span style={{ marginLeft: 'auto' }} />
          {bellBtn}
          <button className="icon-btn nav-close" onClick={closeNav} aria-label="Close menu" title="Close menu">
            <Icon name="x" size={19} />
          </button>
        </div>
        <button className="search-btn" onClick={() => (setNavOpen(false), setPalette(true))}>
          <span>
            <Icon name="search" size={15} /> Search or jump to…
          </span>
          <span className="kbd">{modKey} K</span>
        </button>
        {(['plan', 'grow', 'admin'] as const).map((g) => {
          const items = enabled.filter((n) => n.group === g)
          return items.length ? (
            <div key={g} style={{ display: 'contents' }}>
              <div className="nav-section">{GROUP_LABEL[g]}</div>
              {items.map(link)}
            </div>
          ) : null
        })}
        <div className="nav-section">
          <span>My collections</span>
          <button className="icon-btn" style={{ width: 22, height: 22 }} title="New collection" aria-label="New collection" onClick={() => setNewCol(true)}>
            <Icon name="plus" size={14} />
          </button>
        </div>
        {collections.map((c) => (
          <a key={c.id} href={`#/c/${c.id}`} onClick={closeNav} style={{ '--c': COLLECTION_COLOR } as CSSProperties} className={cx('nav-link', path === `/c/${c.id}` && 'active')}>
            <span className="nav-emoji">{c.icon}</span>
            <span className="truncate">{c.name}</span>
          </a>
        ))}
        {collections.length === 0 && (
          <button className="nav-link btn-ghost" style={{ border: 'none', background: 'none', textAlign: 'left' }} onClick={() => setNewCol(true)}>
            <span className="nav-ico">
              <Icon name="layers" size={18} />
            </span>
            <span className="muted">Build your own tracker</span>
          </button>
        )}
        <div className="nav-foot">
          <a href="#/settings" onClick={closeNav} style={{ '--c': SETTINGS_COLOR } as CSSProperties} className={cx('nav-link', path === '/settings' && 'active')}>
            <span className="nav-ico">
              <Icon name="sliders" size={18} />
            </span>
            Settings
          </a>
        </div>
      </aside>
      <main className="main" ref={mainRef}>
        <div className="page" key={`${path.split('/')[1] ?? ''}|${settings.clock}`} style={mod ? ({ '--mod': mod } as CSSProperties) : undefined}>
          {page}
        </div>
      </main>
      {bell && <NotificationCenter onClose={() => setBell(false)} go={go} />}
      <ToastHost go={go} />
      <ImportHost />
      <ConfirmHost />
      <SnackHost />
      {palette && <Palette onClose={() => setPalette(false)} go={go} />}
      <Shortcuts go={go} openSearch={() => setPalette(true)} />
      {newCol && (
        <NewCollectionModal
          onClose={() => setNewCol(false)}
          onCreated={(id) => {
            setNewCol(false)
            go(`/c/${id}`)
          }}
        />
      )}
    </div>
  )
}
