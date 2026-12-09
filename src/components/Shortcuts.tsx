import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useStore } from '../store'
import { NAV } from '../lib/nav'
import { modKey } from '../lib/platform'
import { Modal } from './ui'
import type { ModuleId } from '../types'

export const useShortcutSheet = create<{ open: boolean }>(() => ({ open: false }))
export const showShortcuts = () => useShortcutSheet.setState({ open: true })

// somewhere letters would be typed or would pick an option (a ticked checkbox or a button doesn't count)
const typing = (el: Element | null) => !!el && (el.matches('textarea,select,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range],[type=color])') || (el as HTMLElement).isContentEditable)

/**
 * Keyboard shortcuts that work anywhere you aren't typing: "?" lists them, "/" searches,
 * and G followed by a letter jumps to a page (G then C for the calendar, as in Gmail).
 */
export default function Shortcuts({ go, openSearch }: { go: (path: string) => void; openSearch: () => void }) {
  const open = useShortcutSheet((s) => s.open)
  const modules = useStore((s) => s.settings.modules)
  const gAt = useRef(0)
  // the listener is set up once and reads the latest values from here, so it isn't rebuilt on every render
  const latest = useRef({ go, openSearch, modules })
  latest.current = { go, openSearch, modules }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (typing(document.activeElement) || document.querySelector('.overlay')) return
      const { go, openSearch, modules } = latest.current
      const k = e.key
      if (k === '?') {
        e.preventDefault()
        showShortcuts()
      } else if (k === '/') {
        e.preventDefault()
        openSearch()
      } else if (gAt.current && Date.now() - gAt.current < 1500) {
        gAt.current = 0
        const letter = k.toLowerCase()
        const hit = NAV.find((n) => n.key === letter && (n.id === 'home' || modules[n.id as ModuleId]))
        if (hit) {
          e.preventDefault()
          go(hit.path)
        } else if (letter === 's') {
          e.preventDefault()
          go('/settings')
        }
      } else if (k === 'g') gAt.current = Date.now()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!open) return null
  const close = () => useShortcutSheet.setState({ open: false })
  const pages = NAV.filter((n) => n.id === 'home' || modules[n.id as ModuleId])
  const keys = (list: string[]) =>
    list.map((k, i) => (
      <span key={i} className="kbd">
        {k}
      </span>
    ))
  const row = (list: string[], what: string, or?: string[]) => (
    <div className="shortcut-row" key={list.join('+') + what}>
      <span>{what}</span>
      <span className="row gap-s">
        {keys(list)}
        {or && (
          <>
            <span className="muted small">or</span>
            {keys(or)}
          </>
        )}
      </span>
    </div>
  )
  return (
    <Modal title="Keyboard shortcuts" onClose={close} wide>
      <div className="shortcut-cols">
        <div>
          <h4 className="shortcut-head">Anywhere</h4>
          {row([modKey, 'K'], 'Search everything', ['/'])}
          {row([modKey, 'Z'], 'Undo a delete or import')}
          {row(['?'], 'Show this list')}
          {row(['Esc'], 'Close a window')}
        </div>
        <div>
          <h4 className="shortcut-head">Jump to a page: press G, then</h4>
          {pages.map((n) => row(['G', n.key.toUpperCase()], n.label))}
          {row(['G', 'S'], 'Settings')}
        </div>
      </div>
    </Modal>
  )
}
