import { useEffect } from 'react'
import { create } from 'zustand'
import { useStore } from '../store'
import type { AppNotification } from '../types'
import { dueReminders } from './reminders'
import { desktop, isComputerApp, isMobileApp } from './platform'

/* ------------------------------------------------------------------ toasts */
export interface Toast {
  id: string // notification id
  title: string
  body?: string
  kind: AppNotification['kind']
  link?: string
}
interface ToastStore {
  items: Toast[]
  push: (t: Toast[]) => void
  dismiss: (id: string) => void
}
export const useToasts = create<ToastStore>((set) => ({
  items: [],
  push: (t) => set((s) => ({ items: [...s.items, ...t].slice(-4) })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}))

/* ------------------------------------------------------------------- sound */
let ctx: AudioContext | null = null
export function chime() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    ;[880, 1320].forEach((freq, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, now + i * 0.16)
      gain.gain.exponentialRampToValueAtTime(0.15, now + i * 0.16 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.35)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(now + i * 0.16)
      osc.stop(now + i * 0.16 + 0.4)
    })
  } catch {
    /* audio not available, or blocked until the user interacts: ignore */
  }
}

/* ---------------------------------------------------------------- delivery */
/** Show toasts + play a sound for freshly created notifications, per the user's settings. */
export function deliver(created: AppNotification[]) {
  if (!created.length) return
  const { notify } = useStore.getState().settings
  if (notify.toasts) useToasts.getState().push(created.map((n) => ({ id: n.id, title: n.title, body: n.body, kind: n.kind, link: n.link })))
  // Desktop: when Life is in the background or in the tray, let the operating system show it (with its own sound)
  // (On a phone the system shows them from the schedule below, so they are not sent twice)
  if (isComputerApp && notify.system !== false && !document.hasFocus()) {
    const shown = created.slice(0, 3)
    for (const n of shown) void desktop.notify(n.title, n.body).catch(() => {})
    if (created.length > shown.length) void desktop.notify(`${created.length - shown.length} more from Life`, 'Open Life to see them all.').catch(() => {})
    return
  }
  if (notify.sound) chime()
}

export function sendTestNotification() {
  const created = useStore.getState().pushNotifications([
    { key: `system:test:${Date.now()}`, kind: 'system', title: 'Notifications are working', body: 'This is how reminders will appear.', at: Date.now(), read: false },
  ])
  deliver(created)
  if (isMobileApp) void desktop.notify('Notifications are working', 'This is how reminders will appear.').catch(() => {})
}

export function snooze(id: string, minutes: number | 'tomorrow') {
  const until = minutes === 'tomorrow' ? (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime() })() : Date.now() + minutes * 60000
  useStore.getState().update('notifications', id, { snoozeUntil: until, read: true })
  useToasts.getState().dismiss(id)
}

/* ------------------------------------------------------------------ engine */
const LAST_KEY = 'life-reminders-last-check'
const MAX_CATCHUP = 24 * 3600 * 1000

function tick() {
  const s = useStore.getState()
  const now = Date.now()
  const last = Number(localStorage.getItem(LAST_KEY)) || now
  localStorage.setItem(LAST_KEY, String(now))
  if (!s.settings.notify.enabled) return

  // Anything scheduled since we last looked (catches up on things missed while the app was closed, up to 24h)
  const from = Math.max(last, now - MAX_CATCHUP)
  const due = dueReminders(s, from, now)
  if (due.length) {
    const created = s.pushNotifications(due.map((d) => ({ key: d.key, kind: d.kind, title: d.title, body: d.body, link: d.link, at: d.at, read: false })))
    deliver(created)
  }

  // Wake snoozed notifications
  const woke = useStore.getState().notifications.filter((n) => n.snoozeUntil && n.snoozeUntil <= now)
  if (woke.length) {
    for (const n of woke) s.update('notifications', n.id, { snoozeUntil: undefined, read: false, at: now })
    deliver(woke.map((n) => ({ ...n, snoozeUntil: undefined, read: false, at: now })))
  }
}

/** Runs while the app is open: checks every few seconds, and again whenever the tab regains focus. */
export function useReminderEngine() {
  usePhoneSchedule()
  useEffect(() => {
    tick()
    const t = setInterval(tick, 10_000)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])
}

/* -------------------------------------------------- phone: reminders while closed */
const idOf = (key: string) => {
  let h = 7
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0
  return Math.abs(h) % 2_000_000_000
}

/** On a phone the app is asleep most of the time, so give the next week of reminders to the system to show. */
function scheduleForPhone() {
  const s = useStore.getState()
  if (!s.settings.notify.enabled) {
    void desktop.scheduleNotifications([]).catch(() => {})
    return
  }
  const now = Date.now()
  const items = dueReminders(s, now, now + 7 * 86400000)
    .filter((d) => d.at > now + 5000)
    .slice(0, 60)
    .map((d) => ({ id: idOf(d.key), title: d.title, body: d.body ?? '', at: d.at }))
  void desktop.scheduleNotifications(items).catch(() => {})
}

export function usePhoneSchedule() {
  useEffect(() => {
    if (!isMobileApp) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(scheduleForPhone, 4000)
    }
    const onHide = () => document.visibilityState === 'hidden' && (clearTimeout(timer), scheduleForPhone())
    soon()
    const unsub = useStore.subscribe(soon)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearTimeout(timer)
      unsub()
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])
}
