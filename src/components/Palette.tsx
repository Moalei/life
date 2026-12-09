import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { NAV } from '../lib/nav'
import { cx } from './ui'
import { Icon, type IconName } from './Icon'
import type { ModuleId } from '../types'

interface Hit {
  key: string
  ico?: IconName
  emoji?: string
  title: string
  kind: string
  path: string
}

export default function Palette({ onClose, go }: { onClose: () => void; go: (p: string) => void }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const hits = useMemo<Hit[]>(() => {
    const out: Hit[] = []
    const query = q.trim().toLowerCase()
    const m = (t?: string) => !!t && t.toLowerCase().includes(query)
    for (const n of NAV) {
      if (n.id !== 'home' && !s.settings.modules[n.id as ModuleId]) continue
      if (!query || m(n.label)) out.push({ key: 'nav' + n.id, ico: n.icon, title: n.label, kind: 'Go to', path: n.path })
    }
    if (!query || m('settings')) out.push({ key: 'nav-settings', ico: 'sliders', title: 'Settings', kind: 'Go to', path: '/settings' })
    for (const c of s.collections) if (!query || m(c.name)) out.push({ key: 'c' + c.id, emoji: c.icon, title: c.name, kind: 'Collection', path: `/c/${c.id}` })
    if (!query) return out
    s.tasks.filter((t) => m(t.title) || t.labels.some(m)).slice(0, 6).forEach((t) => out.push({ key: 't' + t.id, ico: 'tasks', title: t.title, kind: 'Task', path: '/tasks' }))
    s.events.filter((e) => m(e.title) || m(e.location)).slice(0, 5).forEach((e) => out.push({ key: 'e' + e.id, ico: 'calendar', title: e.title, kind: 'Event', path: '/calendar' }))
    s.notes.filter((n) => m(n.title) || m(n.body)).slice(0, 5).forEach((n) => out.push({ key: 'n' + n.id, emoji: n.icon, title: n.title, kind: 'Note', path: '/notes' }))
    s.reminders.filter((r) => m(r.title)).slice(0, 4).forEach((r) => out.push({ key: 'rm' + r.id, ico: 'bell', title: r.title, kind: 'Reminder', path: '/reminders' }))
    s.recipes.filter((r) => m(r.name) || r.ingredients.some(m)).slice(0, 4).forEach((r) => out.push({ key: 'r' + r.id, ico: 'meals', title: r.name, kind: 'Recipe', path: '/meals' }))
    s.transactions.filter((t) => m(t.payee) || m(t.category) || m(t.notes)).slice(0, 5).forEach((t) => out.push({ key: 'x' + t.id, ico: 'wallet', title: `${t.payee} · ${t.date}`, kind: 'Transaction', path: '/finance' }))
    s.goals.filter((g) => m(g.title)).slice(0, 3).forEach((g) => out.push({ key: 'g' + g.id, ico: 'target', title: g.title, kind: 'Goal', path: '/goals' }))
    s.rows.forEach((r) => {
      if (out.length > 40) return
      const col = s.collections.find((c) => c.id === r.collectionId)
      if (!col) return
      const hit = Object.values(r.values).some((v) => (typeof v === 'string' ? m(v) : Array.isArray(v) && v.some((x) => m(String(x)))))
      if (hit) out.push({ key: 'row' + r.id, emoji: col.icon, title: String(r.values[col.fields[0]?.id] ?? 'Untitled'), kind: col.name, path: `/c/${col.id}` })
    })
    return out
  }, [q, s])

  useEffect(() => setSel(0), [q])
  useEffect(() => {
    listRef.current?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const choose = (h?: Hit) => {
    if (!h) return
    go(h.path)
    onClose()
  }

  return (
    <div className="overlay" style={{ alignItems: 'start' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Search">
        <input
          autoFocus
          placeholder="Search tasks, notes, events, recipes… or jump to a page"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            else if (e.key === 'ArrowDown') {
              e.preventDefault()
              setSel((i) => Math.min(hits.length - 1, i + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setSel((i) => Math.max(0, i - 1))
            } else if (e.key === 'Enter') choose(hits[sel])
          }}
        />
        <div className="palette-list" ref={listRef}>
          {hits.length === 0 && <p className="muted center" style={{ padding: 20 }}>Nothing found for “{q}”</p>}
          {hits.map((h, i) => (
            <button key={h.key} className={cx('palette-item', i === sel && 'sel')} onMouseEnter={() => setSel(i)} onClick={() => choose(h)}>
              <span className="pal-ico">{h.ico ? <Icon name={h.ico} size={17} /> : h.emoji}</span>
              <span className="truncate">{h.title}</span>
              <span className="palette-kind">{h.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
