import { addDays, addMonths, fmtLong, fmtShort, parse, relativeDay, startOfWeek, toStr, type WeekStart } from './date'
import type { DateStr } from '../types'

/**
 * Understands what you type into a quick-add box: "call the plumber tomorrow at 5pm",
 * "pay rent on the 1st", "dentist friday 14:30 #health !high". Plain pattern matching, nothing is sent anywhere.
 */
export interface QuickParse {
  /** what is left once the dates, times and tags are taken out */
  title: string
  date?: DateStr
  /** HH:mm */
  time?: string
  priority?: 1 | 2 | 3
  labels: string[]
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAYS: [string, number][] = [['sun', 0], ['mon', 1], ['tue', 2], ['wed', 3], ['thu', 4], ['fri', 5], ['sat', 6]]
const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }
const COUNT = '(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)'
const MONTH_NAME = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const pad = (n: number) => String(n).padStart(2, '0')
/** an optional "on", "at", "by"... in front of a date or time, so it goes with it */
const PREP = '(?:\\b(?:on|at|by|due|until|before|from|for)\\s+)?'

/** Does this device write dates day-first (31/12) or month-first (12/31)? */
const dayFirst = () => {
  try {
    const parts = new Intl.DateTimeFormat(undefined).formatToParts(new Date(2000, 11, 31))
    return parts.findIndex((p) => p.type === 'day') < parts.findIndex((p) => p.type === 'month')
  } catch {
    return false
  }
}

const validDate = (y: number, m: number, d: number) => {
  const t = new Date(y, m - 1, d, 12)
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d
}
const count = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUMBER_WORDS[w.toLowerCase()])

interface State {
  text: string
  date?: DateStr
  time?: [number, number]
  /** "at 5": which half of the day is decided once the date is known */
  bareHour?: number
  /** "in 2 hours" */
  minutesAhead?: number
  tonight: boolean
}

export function parseQuick(input: string, now: Date = new Date(), weekStart: WeekStart = 1): QuickParse {
  const today = toStr(now)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const out: QuickParse = { title: '', labels: [] }
  const s: State = { text: ` ${input} `, tonight: false }
  /** find the first match, cut it out of the text, and let `fn` read it (returning false puts it back) */
  const take = (re: RegExp, fn: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(s.text)
    if (!m || fn(m) === false) return false
    s.text = s.text.slice(0, m.index) + ' ' + s.text.slice(m.index + m[0].length)
    return true
  }
  const place = (monthIndex: number, d: number, yearText?: string) => {
    let y = yearText ? Number(yearText) : now.getFullYear()
    if (!validDate(y, monthIndex + 1, d)) return false
    if (!yearText && `${y}-${pad(monthIndex + 1)}-${pad(d)}` < today) y++
    if (!validDate(y, monthIndex + 1, d)) return false
    s.date = `${y}-${pad(monthIndex + 1)}-${pad(d)}`
  }

  // #labels and !priority
  while (take(/(?:^|\s)#([\p{L}\p{N}_-]+)/u, (m) => void out.labels.push(m[1].toLowerCase())));
  take(/(?:^|\s)!(high|urgent|h|3|med|medium|m|2|low|l|1)(?=\s)/i, (m) => {
    const w = m[1].toLowerCase()
    out.priority = ['high', 'urgent', 'h', '3'].includes(w) ? 3 : ['med', 'medium', 'm', '2'].includes(w) ? 2 : 1
  })

  // ---- time
  take(new RegExp(`\\bin\\s+${COUNT}\\s*(hours?|hrs?|h|minutes?|mins?|m)\\b`, 'i'), (m) => {
    s.minutesAhead = /^h/i.test(m[2]) ? count(m[1]) * 60 : count(m[1])
  })
  const noTimeYet = () => !s.time && s.minutesAhead === undefined
  // "5pm", "5:30 pm", "at 5 p.m."
  if (noTimeYet())
    take(new RegExp(`${PREP}(?<![\\d:])(\\d{1,2})(?::(\\d{2}))?\\s*([ap])\\.?m\\.?(?![a-z])`, 'i'), (m) => {
      const h = Number(m[1])
      if (h < 1 || h > 12 || Number(m[2] ?? 0) > 59) return false
      s.time = [(h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0), Number(m[2] ?? 0)]
    })
  // "17:30", "at 9:15"
  if (noTimeYet()) take(new RegExp(`${PREP}(?<![\\d:])([01]?\\d|2[0-3]):([0-5]\\d)(?![\\d:])`, 'i'), (m) => void (s.time = [Number(m[1]), Number(m[2])]))
  if (noTimeYet()) take(/\b(?:at\s+)?noon\b/i, () => void (s.time = [12, 0]))
  if (noTimeYet()) take(/\b(?:at\s+)?midnight\b/i, () => void (s.time = [0, 0]))
  // "at 5" with no am/pm
  if (noTimeYet())
    take(/\b(?:at|@)\s+(\d{1,2})(?![\d:a-z])(?!\s*(?:days?|weeks?|months?|minutes?|hours?|min|km|mi|%))/i, (m) => {
      if (Number(m[1]) > 23) return false
      s.bareHour = Number(m[1])
    })
  // morning / afternoon / evening / tonight
  if (noTimeYet() && s.bareHour === undefined)
    take(/\b(?:this\s+)?(morning|afternoon|evening|tonight|night)\b/i, (m) => {
      const w = m[1].toLowerCase()
      if (w === 'tonight') s.tonight = true
      s.time = w === 'morning' ? [9, 0] : w === 'afternoon' ? [15, 0] : w === 'evening' ? [18, 0] : w === 'tonight' ? [20, 0] : [21, 0]
    })

  // ---- date
  take(new RegExp(`${PREP}\\b(today|tomorrow|tmrw|tmr)\\b`, 'i'), (m) => void (s.date = m[1].toLowerCase() === 'today' ? today : addDays(today, 1)))
  if (!s.date)
    take(new RegExp(`\\bin\\s+${COUNT}\\s+(days?|weeks?|months?|years?)\\b`, 'i'), (m) => {
      const n = count(m[1])
      const u = m[2].toLowerCase()
      s.date = u.startsWith('day') ? addDays(today, n) : u.startsWith('week') ? addDays(today, n * 7) : u.startsWith('month') ? addMonths(today, n) : addMonths(today, n * 12)
    })
  if (!s.date)
    take(/\bnext\s+(week|month|year)\b/i, (m) => {
      const u = m[1].toLowerCase()
      s.date = u === 'week' ? addDays(today, 7) : u === 'month' ? addMonths(today, 1) : addMonths(today, 12)
    })
  if (!s.date)
    take(new RegExp(`${PREP}\\b(?:(next|this)\\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu|thur|thurs|fri|sat)\\b`, 'i'), (m) => {
      const target = DAYS.find(([k]) => m[2].toLowerCase().startsWith(k))![1]
      const ahead = (target - now.getDay() + 7) % 7
      const which = m[1]?.toLowerCase()
      if (which === 'this') s.date = addDays(today, ahead)
      else if (which === 'next') {
        // the first one in next week, where weeks start on the day chosen in Settings
        const nextWeek = addDays(startOfWeek(today, weekStart), 7)
        s.date = addDays(nextWeek, (target - parse(nextWeek).getDay() + 7) % 7)
      } else s.date = addDays(today, ahead === 0 ? 7 : ahead)
    })
  // "Dec 25", "December 25th", "25 dec", with a year if you like
  if (!s.date) take(new RegExp(`${PREP}\\b${MONTH_NAME}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?\\b`, 'i'), (m) => place(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), Number(m[2]), m[3]))
  if (!s.date) take(new RegExp(`${PREP}\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_NAME}\\b(?:,?\\s+(20\\d\\d))?`, 'i'), (m) => place(MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), Number(m[1]), m[3]))
  if (!s.date)
    take(new RegExp(`${PREP}\\b(20\\d\\d)-(\\d{2})-(\\d{2})\\b`), (m) => {
      if (!validDate(Number(m[1]), Number(m[2]), Number(m[3]))) return false
      s.date = `${m[1]}-${m[2]}-${m[3]}`
    })
  if (!s.date)
    take(new RegExp(`${PREP}\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?\\b`), (m) => {
      const [a, b] = [Number(m[1]), Number(m[2])]
      const [mo, d] = dayFirst() ? [b, a] : [a, b]
      return place(mo - 1, d, m[3] ? String(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : undefined)
    })
  // "on the 1st", "the 15th": the next time that day of the month comes round
  if (!s.date)
    take(new RegExp(`${PREP}\\bthe\\s+(\\d{1,2})(?:st|nd|rd|th)\\b`, 'i'), (m) => {
      const d = Number(m[1])
      if (d < 1 || d > 31) return false
      let probe = `${today.slice(0, 7)}-01`
      for (let i = 0; i < 14 && !s.date; i++) {
        const [y, mo] = probe.split('-').map(Number)
        const cand = `${y}-${pad(mo)}-${pad(d)}`
        if (validDate(y, mo, d) && cand >= today) s.date = cand
        probe = addMonths(probe, 1)
      }
      return !!s.date
    })

  // ---- settle the time of day
  if (s.minutesAhead !== undefined) {
    const at = new Date(now.getTime() + s.minutesAhead * 60000)
    s.date = toStr(at)
    s.time = [at.getHours(), at.getMinutes()]
  } else if (s.bareHour !== undefined) {
    const h = s.bareHour
    if (h >= 1 && h <= 11) {
      if (!s.date || s.date === today) {
        // the next time that hour comes round
        s.time = [h * 60 > nowMinutes ? h : (h + 12) * 60 > nowMinutes ? h + 12 : h, 0]
      } else s.time = [h <= 6 ? h + 12 : h, 0] // on later days 1 to 6 means the afternoon, 7 to 11 the morning
    } else s.time = [h, 0]
  }
  // a time with no day goes to today, or to tomorrow when it has already passed
  if (s.time && !s.date) {
    const passed = s.time[0] * 60 + s.time[1] <= nowMinutes
    s.date = passed && !s.tonight && s.minutesAhead === undefined ? addDays(today, 1) : today
  }
  if (s.date) out.date = s.date
  if (s.time) out.time = `${pad(s.time[0])}:${pad(s.time[1])}`

  let title = s.text.replace(/\s+/g, ' ').trim().replace(/\b(?:on|at|by|due|until|before|from|for)$/i, '').replace(/[,;:\s]+$/, '').trim()
  if (!title) return { title: input.trim(), labels: [] } // it was all a date or tag, so keep it as the title instead of nothing
  title = title.charAt(0).toUpperCase() + title.slice(1)
  out.title = title
  return out
}

/** "Today, Dec 9", "Tomorrow, Dec 10" or "Friday, December 11" */
export const quickDay = (d: DateStr) => {
  const r = relativeDay(d)
  return r === 'Today' || r === 'Tomorrow' ? `${r}, ${fmtShort(d)}` : fmtLong(d)
}

/** What was understood, in words: "Thursday · 5:00 PM · #home" (empty when nothing was) */
export const describeQuick = (q: QuickParse, dayLabel: (d: DateStr) => string, timeLabel: (t: string) => string): string =>
  [q.date && dayLabel(q.date), q.time && timeLabel(q.time), q.priority && ['', 'low priority', 'medium priority', 'high priority'][q.priority], ...q.labels.map((l) => `#${l}`)].filter(Boolean).join(' · ')
