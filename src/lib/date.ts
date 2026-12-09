import type { CalEvent, DateStr } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toStr = (d: Date): DateStr => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s: DateStr): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}
export const todayStr = (): DateStr => toStr(new Date())
export const addDays = (s: DateStr, n: number): DateStr => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toStr(d)
}
/** `anchorDay` keeps a "the 31st" schedule on the 31st after a short month has pulled it back to the 28th */
export const addMonths = (s: DateStr, n: number, anchorDay?: number): DateStr => {
  const d = parse(s)
  const day = anchorDay ?? d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toStr(d)
}
/** Is `date` the monthly repeat day? Short months use their last day ("the 31st" falls on the 30th or the 28th). */
export const isMonthlyDay = (date: DateStr, anchorDay: number) => {
  const d = parse(date)
  return d.getDate() === Math.min(anchorDay, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())
}
export const diffDays = (a: DateStr, b: DateStr) => Math.round((parse(a).getTime() - parse(b).getTime()) / 86400000)
export const weekday = (s: DateStr) => parse(s).getDay()
export const monthKey = (s: DateStr) => s.slice(0, 7)

/** 0 = Sunday, 1 = Monday, 6 = Saturday */
export type WeekStart = 0 | 1 | 6

export const startOfWeek = (s: DateStr, weekStart: WeekStart): DateStr => {
  const wd = weekday(s)
  const delta = (wd - weekStart + 7) % 7
  return addDays(s, -delta)
}
export const weekDays = (s: DateStr, weekStart: WeekStart): DateStr[] => {
  const start = startOfWeek(s, weekStart)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
/** 6x7 grid of dates for the month containing `s` */
export const monthGrid = (s: DateStr, weekStart: WeekStart): DateStr[] => {
  const first = s.slice(0, 7) + '-01'
  const start = startOfWeek(first, weekStart)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

/** Weekday names in the device's language, Sunday first (2023-01-01 was a Sunday) */
const dayNames = (width: 'short' | 'narrow') => Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i, 12).toLocaleDateString(undefined, { weekday: width }))
export const DAY_NAMES = dayNames('short')
export const DAY_LETTERS = dayNames('narrow')
/** The day indexes (0 = Sunday) in the order a week shows them */
export const weekOrder = (weekStart: WeekStart) => Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7)
export const orderedDayNames = (weekStart: WeekStart) => weekOrder(weekStart).map((i) => DAY_NAMES[i])

export const fmtLong = (s: DateStr) =>
  parse(s).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
export const fmtShort = (s: DateStr) => parse(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export const fmtDow = (s: DateStr) => parse(s).toLocaleDateString(undefined, { weekday: 'short' })
export const fmtMonth = (s: DateStr) => parse(s).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
/** The clock the person picked in Settings. undefined = whatever the device uses. */
let hour12: boolean | undefined
export const setClock = (c: 'auto' | '12' | '24' | undefined) => {
  hour12 = c === '12' ? true : c === '24' ? false : undefined
}
export const fmtTime = (t?: string) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const d = new Date(2000, 0, 1, h, m)
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12 })
}
/** A date and time from a timestamp, following the clock setting */
export const fmtStamp = (ms: number, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }) => new Date(ms).toLocaleString(undefined, { ...opts, hour12 })
const uses12h = () => hour12 ?? new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? false
/** A compact hour for timeline axes: "9a", "1p" on a 12-hour clock, "09", "13" on a 24-hour one */
export const fmtHour = (h: number) => (uses12h() ? `${h % 12 || 12}${h % 24 < 12 ? 'a' : 'p'}` : String(h % 24).padStart(2, '0'))
export const relativeDay = (s: DateStr) => {
  const d = diffDays(s, todayStr())
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1 && d < 7) return fmtDow(s)
  return fmtShort(s)
}

/** Does an event occur on `date`? Handles multi-day spans and simple recurrence. */
export type Recurs = Pick<CalEvent, 'date' | 'endDate' | 'repeat' | 'repeatUntil'>
export const occursOn = (e: Recurs, date: DateStr): boolean => {
  if (date < e.date) return false
  if (e.repeatUntil && date > e.repeatUntil) return false
  const span = e.endDate && e.endDate > e.date ? diffDays(e.endDate, e.date) : 0
  switch (e.repeat) {
    case 'none':
      return date <= (e.endDate && e.endDate > e.date ? e.endDate : e.date)
    case 'daily':
      return true
    case 'weekly':
      for (let i = 0; i <= span; i++) if (weekday(addDays(date, -i)) === weekday(e.date) && addDays(date, -i) >= e.date) return true
      return false
    case 'monthly':
      for (let i = 0; i <= span; i++) {
        const d = addDays(date, -i)
        if (d >= e.date && parse(d).getDate() === parse(e.date).getDate()) return true
      }
      return false
    case 'yearly':
      for (let i = 0; i <= span; i++) {
        const d = addDays(date, -i)
        if (d >= e.date && d.slice(5) === e.date.slice(5)) return true
      }
      return false
  }
}

export const timeSort = (a: { allDay?: boolean; start?: string }, b: { allDay?: boolean; start?: string }) => {
  if (a.allDay && !b.allDay) return -1
  if (!a.allDay && b.allDay) return 1
  return (a.start ?? '').localeCompare(b.start ?? '')
}
