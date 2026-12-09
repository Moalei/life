import { addDays, addMonths, diffDays, parse, toStr, weekday } from './date'
import { REMIND_OPTIONS } from './reminders'
import type { CalEvent, DateStr, Repeat } from '../types'

/**
 * Calendar files (.ics): the format Google Calendar, Apple Calendar and Outlook all export and import.
 * Export writes your events; import reads a file and turns each event into one of yours.
 */

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/* ---------------------------------------------------------------- export */

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
/** lines are folded at 75 characters, continuing with a leading space */
const fold = (line: string) => {
  // the limit is 75 bytes, and a character (an accent, an emoji) must never be cut in half
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const cp = ch.codePointAt(0)!
    const n = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4
    if (bytes + n > 75) {
      out.push(cur)
      cur = ' '
      bytes = 1
    }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n')
}
const ymd = (d: DateStr) => d.replace(/-/g, '')
const hms = (t: string) => t.replace(':', '') + '00'

export function eventsToIcs(events: CalEvent[], now = new Date()): string {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Life//Calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Life']
  for (const e of events) {
    const multiDay = !!e.endDate && e.endDate > e.date
    lines.push('BEGIN:VEVENT', `UID:${e.id}@life`, `DTSTAMP:${stamp}`)
    if (e.allDay || !e.start) {
      lines.push(`DTSTART;VALUE=DATE:${ymd(e.date)}`, `DTEND;VALUE=DATE:${ymd(addDays(multiDay ? e.endDate! : e.date, 1))}`)
    } else {
      // no time zone: the times mean "wherever you are", as they do in Life
      lines.push(`DTSTART:${ymd(e.date)}T${hms(e.start)}`)
      lines.push(`DTEND:${ymd(multiDay ? e.endDate! : e.date)}T${hms(e.end && (multiDay || e.end > e.start) ? e.end : e.start)}`)
    }
    lines.push(`SUMMARY:${esc(e.title)}`)
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`)
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`)
    if (e.repeat !== 'none') {
      const until = e.repeatUntil ? `;UNTIL=${e.allDay || !e.start ? ymd(e.repeatUntil) : `${ymd(e.repeatUntil)}T235959`}` : ''
      lines.push(`RRULE:FREQ=${e.repeat.toUpperCase()}${until}`)
    }
    if (e.remind !== undefined && e.remind >= 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.remind}M`, 'END:VALARM')
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/* ---------------------------------------------------------------- import */

export interface IcsResult {
  events: Omit<CalEvent, 'color' | 'category'>[]
  /** repeating events whose pattern Life can't express (every 2 weeks, "second Tuesday"...): added once, without repeating */
  simplified: number
  /** cancelled events, single changed occurrences of a series, and anything unreadable */
  skipped: number
}

const unesc = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')

interface Prop {
  name: string
  params: Record<string, string>
  value: string
}
const parseLine = (line: string): Prop | null => {
  // split at the first colon that is not inside quotes
  let inQuote = false
  let at = -1
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') inQuote = !inQuote
    else if (c === ':' && !inQuote) {
      at = i
      break
    }
  }
  if (at < 0) return null
  const [name, ...rawParams] = line.slice(0, at).split(';')
  const params: Record<string, string> = {}
  for (const p of rawParams) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name: name.toUpperCase(), params, value: line.slice(at + 1) }
}

/** Outlook names its time zones its own way; these are the common ones, as the names this device understands */
const WINDOWS_ZONES: Record<string, string> = {
  'Pacific Standard Time': 'America/Los_Angeles',
  'Mountain Standard Time': 'America/Denver',
  'US Mountain Standard Time': 'America/Phoenix',
  'Central Standard Time': 'America/Chicago',
  'Eastern Standard Time': 'America/New_York',
  'Alaskan Standard Time': 'America/Anchorage',
  'Hawaiian Standard Time': 'Pacific/Honolulu',
  'Atlantic Standard Time': 'America/Halifax',
  'Newfoundland Standard Time': 'America/St_Johns',
  'Canada Central Standard Time': 'America/Regina',
  'Mexico Standard Time': 'America/Mexico_City',
  'SA Pacific Standard Time': 'America/Bogota',
  'E. South America Standard Time': 'America/Sao_Paulo',
  'Argentina Standard Time': 'America/Buenos_Aires',
  'GMT Standard Time': 'Europe/London',
  'Greenwich Standard Time': 'Atlantic/Reykjavik',
  'W. Europe Standard Time': 'Europe/Berlin',
  'Romance Standard Time': 'Europe/Paris',
  'Central Europe Standard Time': 'Europe/Budapest',
  'Central European Standard Time': 'Europe/Warsaw',
  'GTB Standard Time': 'Europe/Bucharest',
  'FLE Standard Time': 'Europe/Kiev',
  'E. Europe Standard Time': 'Europe/Chisinau',
  'Russian Standard Time': 'Europe/Moscow',
  'Turkey Standard Time': 'Europe/Istanbul',
  'Israel Standard Time': 'Asia/Jerusalem',
  'Egypt Standard Time': 'Africa/Cairo',
  'South Africa Standard Time': 'Africa/Johannesburg',
  'W. Central Africa Standard Time': 'Africa/Lagos',
  'E. Africa Standard Time': 'Africa/Nairobi',
  'Arab Standard Time': 'Asia/Riyadh',
  'Arabian Standard Time': 'Asia/Dubai',
  'Pakistan Standard Time': 'Asia/Karachi',
  'India Standard Time': 'Asia/Kolkata',
  'SE Asia Standard Time': 'Asia/Bangkok',
  'China Standard Time': 'Asia/Shanghai',
  'Singapore Standard Time': 'Asia/Singapore',
  'Taipei Standard Time': 'Asia/Taipei',
  'Tokyo Standard Time': 'Asia/Tokyo',
  'Korea Standard Time': 'Asia/Seoul',
  'W. Australia Standard Time': 'Australia/Perth',
  'Cen. Australia Standard Time': 'Australia/Adelaide',
  'E. Australia Standard Time': 'Australia/Brisbane',
  'AUS Eastern Standard Time': 'Australia/Sydney',
  'Tasmania Standard Time': 'Australia/Hobart',
  'New Zealand Standard Time': 'Pacific/Auckland',
}
const zoneName = (tz: string) => WINDOWS_ZONES[tz] ?? (tz.startsWith('/') ? tz.split('/').slice(-2).join('/') : tz)

/** The offset (ms) a time zone is ahead of UTC at a given moment */
const zoneOffset = (ms: number, tz: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}

interface Moment {
  date: DateStr
  time?: string
  allDay: boolean
}
/** A DTSTART / DTEND value as a local date and time */
function moment(p: Prop): Moment | null {
  const v = p.value.trim()
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (m[4] === undefined || p.params.VALUE === 'DATE') return { date: `${m[1]}-${m[2]}-${m[3]}`, allDay: true }
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6] ?? 0)]
  let at: Date
  if (m[7]) at = new Date(Date.UTC(y, mo - 1, d, h, mi, s)) // UTC
  else if (p.params.TZID) {
    try {
      const tz = zoneName(p.params.TZID)
      const wall = Date.UTC(y, mo - 1, d, h, mi, s)
      let guess = wall - zoneOffset(wall, tz)
      guess = wall - zoneOffset(guess, tz) // once more, in case the zone changes offset in between
      at = new Date(guess)
    } catch {
      at = new Date(y, mo - 1, d, h, mi, s) // a zone name this device doesn't know: treat it as local time
    }
  } else at = new Date(y, mo - 1, d, h, mi, s) // floating = local
  return { date: toStr(at), time: `${pad(at.getHours())}:${pad(at.getMinutes())}`, allDay: false }
}

const durationMinutes = (v: string): number | undefined => {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim())
  if (!m) return undefined
  const mins = Number(m[2] ?? 0) * 10080 + Number(m[3] ?? 0) * 1440 + Number(m[4] ?? 0) * 60 + Number(m[5] ?? 0) + Math.round(Number(m[6] ?? 0) / 60)
  return m[1] === '-' ? -mins : mins
}

/** A short stable id from the event's UID, so importing the same file twice doesn't add everything again */
const idFor = (uid: string) => {
  let h = 5381
  for (let i = 0; i < uid.length; i++) h = ((h << 5) + h + uid.charCodeAt(i)) >>> 0
  return `ics-${h.toString(36)}`
}

export function parseIcs(text: string): IcsResult {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const out: IcsResult = { events: [], simplified: 0, skipped: 0 }
  let cur: Prop[] | null = null
  let alarm: Prop[] | null = null
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (/^BEGIN:VEVENT$/i.test(line)) cur = []
    else if (/^END:VEVENT$/i.test(line)) {
      if (cur) addEvent(cur, out)
      cur = null
    } else if (cur) {
      if (/^BEGIN:VALARM$/i.test(line)) alarm = []
      else if (/^END:VALARM$/i.test(line)) {
        const t = alarm?.find((p) => p.name === 'TRIGGER')
        if (t && !cur.some((p) => p.name === 'X-REMIND')) {
          const mins = durationMinutes(t.value)
          if (mins !== undefined && mins <= 0 && !t.params.RELATED?.toUpperCase().includes('END')) cur.push({ name: 'X-REMIND', params: {}, value: String(-mins) })
        }
        alarm = null
      } else {
        const p = parseLine(line)
        if (p) (alarm ?? cur).push(p)
      }
    }
  }
  return out
}

function addEvent(props: Prop[], out: IcsResult) {
  const get = (n: string) => props.find((p) => p.name === n)
  const start = get('DTSTART')
  const s = start && moment(start)
  if (!s || get('RECURRENCE-ID') || get('STATUS')?.value.toUpperCase() === 'CANCELLED') {
    out.skipped++
    return
  }
  const title = unesc(get('SUMMARY')?.value ?? '').trim() || 'Untitled event'
  const ev: Omit<CalEvent, 'color' | 'category'> = {
    id: idFor(get('UID')?.value ?? `${title}|${s.date}|${s.time ?? ''}`),
    title,
    date: s.date,
    allDay: s.allDay,
    repeat: 'none',
  }
  // end
  const endProp = get('DTEND')
  const dur = get('DURATION')
  if (s.allDay) {
    const e = endProp ? moment(endProp) : null
    const last = e ? addDays(e.date, -1) : dur ? addDays(s.date, Math.max(0, Math.ceil((durationMinutes(dur.value) ?? 0) / 1440) - 1)) : s.date
    if (last > s.date) ev.endDate = last
  } else {
    ev.start = s.time
    const e = endProp ? moment(endProp) : null
    if (e && !e.allDay) {
      ev.end = e.time
      if (e.date > s.date) ev.endDate = e.date
    } else if (dur) {
      const mins = durationMinutes(dur.value) ?? 0
      const at = parse(s.date)
      at.setHours(Number(s.time!.slice(0, 2)), Number(s.time!.slice(3, 5)) + mins)
      ev.end = `${pad(at.getHours())}:${pad(at.getMinutes())}`
      if (toStr(at) > s.date) ev.endDate = toStr(at)
    }
  }
  const loc = get('LOCATION')?.value
  if (loc) ev.location = unesc(loc).trim() || undefined
  const desc = get('DESCRIPTION')?.value
  if (desc) ev.notes = unesc(desc).trim() || undefined
  const remind = get('X-REMIND')
  // Life offers a few set lead times (5 minutes, an hour, a day...), so another calendar's alarm becomes the nearest one
  if (remind) ev.remind = REMIND_OPTIONS.reduce((best, o) => (Math.abs(o.value - Number(remind.value)) < Math.abs(best - Number(remind.value)) ? o.value : best), 0)

  // repeating
  const rule = get('RRULE')
  const extra: typeof ev[] = []
  if (rule) {
    const r = Object.fromEntries(rule.value.split(';').map((kv) => kv.split('=') as [string, string]))
    const freq = (r.FREQ ?? '').toLowerCase()
    const known: Repeat | undefined = (['daily', 'weekly', 'monthly', 'yearly'] as const).find((f) => f === freq)
    const interval = Number(r.INTERVAL ?? 1)
    const days = (r.BYDAY ?? '').split(',').filter(Boolean)
    const plainDays = days.length > 0 && days.every((d) => /^[A-Z]{2}$/.test(d))
    const mine = DAY_CODES[weekday(s.date)]
    const begin = parse(s.date)
    let ok = !!known && interval === 1 && (days.length === 0 || (known === 'weekly' && plainDays))
    // anything Life has no way to say ("the last Friday", "every March 3rd and 9th"...) is simplified rather than guessed at
    if (Object.keys(r).some((k) => !['FREQ', 'INTERVAL', 'UNTIL', 'COUNT', 'BYDAY', 'BYMONTHDAY', 'BYMONTH', 'WKST'].includes(k))) ok = false
    if (r.BYMONTHDAY && (known === 'daily' || known === 'weekly' || Number(r.BYMONTHDAY) !== begin.getDate())) ok = false
    if (r.BYMONTH && (known !== 'yearly' || Number(r.BYMONTH) !== begin.getMonth() + 1)) ok = false
    if (days.length > 0 && known !== 'weekly') ok = false
    // days taken out of a series ("not this Tuesday") can't be copied either
    if (ok && props.some((p) => p.name === 'EXDATE')) out.simplified++
    if (ok && known) {
      ev.repeat = known
      let until: DateStr | undefined
      if (r.UNTIL) {
        const u = moment({ name: 'UNTIL', params: {}, value: r.UNTIL })
        if (u) until = u.date
      } else if (r.COUNT) {
        const n = Math.max(1, Number(r.COUNT)) - 1
        until = known === 'daily' ? addDays(s.date, n) : known === 'weekly' ? addDays(s.date, n * 7) : known === 'monthly' ? addMonths(s.date, n) : addMonths(s.date, n * 12)
      }
      if (until && until >= s.date) ev.repeatUntil = until
      // "every Monday, Wednesday and Friday" becomes one weekly event for each of those days
      if (known === 'weekly' && plainDays && !(days.length === 1 && days[0] === mine)) {
        const first = ev.endDate ? diffDays(ev.endDate, ev.date) : 0
        const others = days.filter((d) => d !== mine && DAY_CODES.includes(d))
        const hasMine = days.includes(mine)
        const dayEvents = others.map((code) => {
          const ahead = (DAY_CODES.indexOf(code) - weekday(s.date) + 7) % 7
          const date = addDays(s.date, ahead)
          return { ...ev, id: `${ev.id}-${code.toLowerCase()}`, date, endDate: first > 0 ? addDays(date, first) : undefined }
        })
        if (!hasMine && dayEvents.length) {
          // the first listed day replaces the start date itself
          const [head, ...rest] = dayEvents
          Object.assign(ev, { date: head.date, endDate: head.endDate, id: head.id })
          extra.push(...rest)
        } else extra.push(...dayEvents)
        // a day that would only begin after the series ends isn't part of it
        if (until) extra.splice(0, extra.length, ...extra.filter((x) => x.date <= until))
      }
    } else {
      out.simplified++
    }
  }
  out.events.push(ev, ...extra)
}
