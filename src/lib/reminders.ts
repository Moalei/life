import type { AppNotification, Data, DateStr, Reminder } from '../types'
import type { IconName } from '../components/Icon'
import { addDays, fmtTime, occursOn, relativeDay, toStr, weekday } from './date'

export interface DueItem {
  key: string
  kind: AppNotification['kind']
  title: string
  body?: string
  link: string
  at: number // fire time (ms)
}

export const REMIND_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'At the time' },
  { value: 5, label: '5 minutes before' },
  { value: 10, label: '10 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 1440, label: '1 day before' },
]

export const atTime = (date: DateStr, hhmm: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = hhmm.split(':').map(Number)
  return new Date(y, m - 1, d, h || 0, mi || 0).getTime()
}

const ALL_DAY_TIME = '09:00'

const fmtMoney = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n)
  } catch {
    return n.toFixed(2)
  }
}

type Source = Pick<Data, 'events' | 'tasks' | 'reminders' | 'habits' | 'habitLogs' | 'recurring' | 'settings'> & Partial<Pick<Data, 'loans'>>

/**
 * Every notification that is scheduled to fire in the window (from, to].
 * Pure function of the data, so it powers both the live engine and the "scheduled soon" preview.
 */
export function dueReminders(s: Source, from: number, to: number): DueItem[] {
  const out: DueItem[] = []
  const inWindow = (at: number) => at > from && at <= to
  const firstDay = toStr(new Date(from))
  const lastDay = addDays(toStr(new Date(to)), 2)
  const days: DateStr[] = []
  for (let d = firstDay, n = 0; d <= lastDay && n < 40; d = addDays(d, 1), n++) days.push(d)

  // Events
  for (const e of s.events) {
    if (e.remind === undefined) continue
    const single = { ...e, endDate: undefined } // only notify for the start of multi-day events
    for (const d of days) {
      if (!occursOn(single, d)) continue
      const start = atTime(d, e.allDay ? ALL_DAY_TIME : e.start ?? ALL_DAY_TIME)
      const at = start - e.remind * 60000
      if (!inWindow(at)) continue
      const when = e.allDay ? `All day · ${relativeDay(d)}` : e.remind === 0 ? 'Starting now' : `Starts at ${fmtTime(e.start)}`
      out.push({
        key: `event:${e.id}:${d}:${e.remind}`,
        kind: 'event',
        title: e.title,
        body: [when, e.location].filter(Boolean).join(' · '),
        link: '/calendar',
        at,
      })
    }
  }

  // Tasks with a due date + reminder
  for (const t of s.tasks) {
    if (t.done || !t.due || t.remind === undefined) continue
    const at = atTime(t.due, t.dueTime ?? ALL_DAY_TIME) - t.remind * 60000
    if (!inWindow(at)) continue
    out.push({
      key: `task:${t.id}:${t.due}:${t.remind}`,
      kind: 'task',
      title: t.title,
      body: `Due ${relativeDay(t.due).toLowerCase()}${t.dueTime ? ` at ${fmtTime(t.dueTime)}` : ''}`,
      link: '/tasks',
      at,
    })
  }

  // Standalone reminders
  for (const r of s.reminders) {
    if (r.done && r.repeat === 'none') continue
    for (const d of days) {
      if (r.repeat === 'none' ? d !== r.date : !occursOn({ ...r, endDate: undefined }, d)) continue
      const at = atTime(d, r.time)
      if (!inWindow(at)) continue
      out.push({ key: `reminder:${r.id}:${d}`, kind: 'reminder', title: r.title, body: r.notes || undefined, link: '/reminders', at })
    }
  }

  // Habit nudges (skipped if already done that day)
  for (const h of s.habits) {
    if (h.archived || !h.remindAt) continue
    for (const d of days) {
      if (!h.days.includes(weekday(d)) || s.habitLogs[h.id]?.includes(d)) continue
      const at = atTime(d, h.remindAt)
      if (!inWindow(at)) continue
      out.push({ key: `habit:${h.id}:${d}`, kind: 'habit', title: `${h.icon} ${h.name}`, body: 'Not done yet today', link: '/habits', at })
    }
  }

  // Bills & paychecks due soon
  const lead = s.settings.notify.billDays
  if (lead > 0) {
    for (const r of s.recurring) {
      const d = addDays(r.nextDate, -lead)
      const at = atTime(d, ALL_DAY_TIME)
      if (!inWindow(at)) continue
      out.push({
        key: `bill:${r.id}:${r.nextDate}`,
        kind: 'bill',
        title: `${r.type === 'income' ? 'Incoming' : 'Due'}: ${r.title}`,
        body: `${fmtMoney(r.amount, s.settings.currency)} · ${relativeDay(r.nextDate)}`,
        link: '/finance',
        at,
      })
    }
  }

  // Loan payments due soon (the day of the month each loan is due)
  if (lead > 0) {
    for (const l of s.loans ?? []) {
      if (l.balance <= 0.005) continue
      for (const d of days) {
        if (Number(d.slice(8, 10)) !== l.dueDay) continue
        const at = atTime(addDays(d, -lead), ALL_DAY_TIME)
        if (!inWindow(at)) continue
        out.push({ key: `loan:${l.id}:${d}`, kind: 'bill', title: `Due: ${l.name} payment`, body: `${fmtMoney(l.payment + l.extra, s.settings.currency)} · ${relativeDay(d)}`, link: '/finance', at })
      }
    }
  }

  return out.sort((a, b) => a.at - b.at)
}

/** Next time a standalone reminder will fire at/after `from` (ms), or null. */
export function nextOccurrence(r: Reminder, from: number): number | null {
  if (r.repeat === 'none') return r.done ? null : atTime(r.date, r.time)
  let d = toStr(new Date(from))
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) {
    if (occursOn({ ...r, endDate: undefined }, d) && atTime(d, r.time) >= from) return atTime(d, r.time)
  }
  return null
}

export const ago = (ms: number, now = Date.now()) => {
  const m = Math.round((now - ms) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

export const inFuture = (ms: number, now = Date.now()) => {
  const m = Math.round((ms - now) / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `in ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `in ${h} h`
  return `in ${Math.round(h / 24)} d`
}

export const KIND_ICON: Record<AppNotification['kind'], IconName> = {
  event: 'calendar',
  task: 'tasks',
  reminder: 'bell',
  habit: 'repeat',
  bill: 'wallet',
  system: 'bell',
}
