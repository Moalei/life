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
export const addMonths = (s: DateStr, n: number): DateStr => {
  const d = parse(s)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toStr(d)
}
export const diffDays = (a: DateStr, b: DateStr) => Math.round((parse(a).getTime() - parse(b).getTime()) / 86400000)
export const weekday = (s: DateStr) => parse(s).getDay()
export const monthKey = (s: DateStr) => s.slice(0, 7)

export const startOfWeek = (s: DateStr, weekStart: 0 | 1): DateStr => {
  const wd = weekday(s)
  const delta = (wd - weekStart + 7) % 7
  return addDays(s, -delta)
}
export const weekDays = (s: DateStr, weekStart: 0 | 1): DateStr[] => {
  const start = startOfWeek(s, weekStart)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
/** 6x7 grid of dates for the month containing `s` */
export const monthGrid = (s: DateStr, weekStart: 0 | 1): DateStr[] => {
  const first = s.slice(0, 7) + '-01'
  const start = startOfWeek(first, weekStart)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const orderedDayNames = (weekStart: 0 | 1) => (weekStart === 1 ? [...DAY_NAMES.slice(1), DAY_NAMES[0]] : DAY_NAMES)

export const fmtLong = (s: DateStr) =>
  parse(s).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
export const fmtShort = (s: DateStr) => parse(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export const fmtDow = (s: DateStr) => parse(s).toLocaleDateString(undefined, { weekday: 'short' })
export const fmtMonth = (s: DateStr) => parse(s).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
export const fmtTime = (t?: string) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const d = new Date(2000, 0, 1, h, m)
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}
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
