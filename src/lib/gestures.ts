import { useEffect, useRef } from 'react'
import { isMobileApp } from './platform'

const PHONE = '(max-width: 860px)'
/** Elements where a sideways drag means something else (typing, sliding, scrolling a wide table) */
function ownsHorizontalDrag(start: EventTarget | null): boolean {
  let el = start instanceof Element ? start : null
  while (el && el !== document.body) {
    if (el.matches('input, textarea, select, [contenteditable="true"], [draggable="true"], .sidebar')) return true
    const style = getComputedStyle(el)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) return true
    el = el.parentElement
  }
  return false
}

/**
 * Phone gestures for the side menu: swipe right to open it, swipe left to close it. A sideways swipe that starts on
 * something that scrolls sideways (a wide table, the board columns, the week of meals) is left alone, unless it starts at the very left edge. In the Android
 * app the back button closes the menu or an open dialog first, then goes back, then leaves the app.
 */
export function useNavGestures(open: boolean, setOpen: (v: boolean) => void) {
  const state = useRef({ open, setOpen })
  state.current = { open, setOpen }

  useEffect(() => {
    let sx = 0
    let sy = 0
    let st = 0
    let live = false
    const start = (e: TouchEvent) => {
      live = false
      if (e.touches.length !== 1 || !window.matchMedia(PHONE).matches) return
      const t = e.touches[0]
      // when the menu is open a left swipe closes it from anywhere; otherwise skip sideways-scrolling things
      if (!state.current.open && t.clientX > 24 && ownsHorizontalDrag(e.target)) return
      sx = t.clientX
      sy = t.clientY
      st = Date.now()
      live = true
    }
    // decide as soon as the finger has clearly swiped sideways, so it feels immediate and doesn't depend on touchend
    const move = (e: TouchEvent) => {
      if (!live) return
      const t = e.touches[0]
      const dx = t.clientX - sx
      const dy = t.clientY - sy
      if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx)) {
        live = false // it's a scroll
        return
      }
      if (Date.now() - st > 800 || Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
      live = false
      const { open: isOpen, setOpen: set } = state.current
      if (dx > 0 && !isOpen) set(true)
      else if (dx < 0 && isOpen) set(false)
    }
    const stop = () => {
      live = false
    }
    document.addEventListener('touchstart', start, { passive: true })
    document.addEventListener('touchmove', move, { passive: true })
    document.addEventListener('touchend', stop, { passive: true })
    document.addEventListener('touchcancel', stop, { passive: true })
    return () => {
      document.removeEventListener('touchstart', start)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', stop)
      document.removeEventListener('touchcancel', stop)
    }
  }, [])

  useEffect(() => {
    if (!isMobileApp) return
    let off: (() => void) | undefined
    let cancelled = false
    void import('@tauri-apps/api/app').then(async ({ onBackButtonPress, exit }) => {
      const l = await onBackButtonPress(({ canGoBack }) => {
        const { open: isOpen, setOpen: set } = state.current
        if (isOpen) set(false)
        else if (document.querySelector('.modal, .palette, .drawer')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        else if (canGoBack) window.history.back()
        else void exit(0)
      })
      if (cancelled) void l.unregister()
      else off = () => void l.unregister()
    })
    return () => {
      cancelled = true
      off?.()
    }
  }, [])
}
