import type { DateStr, Transaction } from '../types'

/**
 * Reading a bank's CSV export. Every bank formats these a little differently, so nothing here assumes much:
 * the separator, the column names, the date order and the way amounts are written are all worked out from the file.
 */

/* ---------------------------------------------------------------- the table */

const SEPARATORS = [',', ';', '\t', '|']

const countOutsideQuotes = (line: string, sep: string) => {
  let quoted = false
  let n = 0
  for (const c of line) {
    if (c === '"') quoted = !quoted
    else if (c === sep && !quoted) n++
  }
  return n
}

/** The separator that splits the first lines of the file into the same number of cells every time */
export function detectSeparator(text: string): string {
  const lines = text
    .slice(0, 6000)
    .split(/\r\n|\r|\n/)
    .filter((l) => l.trim())
    .slice(0, 10)
  let best = ','
  let bestLines = 0
  let bestCells = 0
  for (const sep of SEPARATORS) {
    // how often each count shows up: the right separator splits most lines into the same number of cells
    const seen = new Map<number, number>()
    for (const l of lines) {
      const n = countOutsideQuotes(l, sep)
      if (n > 0) seen.set(n, (seen.get(n) ?? 0) + 1)
    }
    for (const [cells, count] of seen) {
      if (count > bestLines || (count === bestLines && cells > bestCells)) {
        best = sep
        bestLines = count
        bestCells = cells
      }
    }
  }
  return best
}

/** Cells of a CSV file, row by row. Handles quoted cells (with commas, line breaks and doubled quotes inside) and blank lines. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, '')
  const sep = detectSeparator(text)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endRow = () => {
    row.push(cell)
    cell = ''
    if (row.some((x) => x.trim() !== '')) rows.push(row)
    row = []
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (c === sep) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      endRow()
    } else cell += c
  }
  endRow()
  return rows
}

/* ---------------------------------------------------------------- columns */

export const FIELDS = ['date', 'payee', 'amount', 'debit', 'credit', 'category', 'notes', 'type', 'account'] as const
export type Field = (typeof FIELDS)[number]
/** the position of each field in a row, or -1 when the file has no such column */
export type Columns = Record<Field, number>

// header names banks use, most likely first
const NAMES: Record<Field, string[]> = {
  date: ['date', 'transaction date', 'posted date', 'post date', 'posting date', 'date posted', 'booking date', 'trans date', 'value date', 'datum', 'fecha'],
  payee: ['payee', 'description', 'merchant', 'name', 'transaction description', 'details', 'narrative', 'counterparty', 'beneficiary', 'reference', 'memo', 'title'],
  amount: ['amount', 'transaction amount', 'value', 'sum', 'betrag', 'importe'],
  debit: ['debit', 'withdrawal', 'withdrawals', 'money out', 'paid out', 'outflow', 'debit amount', 'spent'],
  credit: ['credit', 'deposit', 'deposits', 'money in', 'paid in', 'inflow', 'credit amount', 'received'],
  category: ['category', 'categories'],
  notes: ['notes', 'note', 'memo', 'comment', 'comments'],
  type: ['type', 'transaction type', 'income/expense', 'dr/cr', 'cr/dr'],
  account: ['account', 'account name'],
}
const ORDER: Field[] = ['date', 'amount', 'debit', 'credit', 'category', 'type', 'account', 'payee', 'notes']

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}/ ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Match a header row against the names banks use. Fields the file doesn't have get -1. */
export function detectColumns(header: string[]): Columns {
  const names = header.map(clean)
  const cols = Object.fromEntries(FIELDS.map((f) => [f, -1])) as Columns
  const taken = new Set<number>()
  for (const f of ORDER) {
    for (const alias of NAMES[f]) {
      const at = names.findIndex((n, i) => n === alias && !taken.has(i))
      if (at >= 0) {
        cols[f] = at
        taken.add(at)
        break
      }
    }
  }
  return cols
}

/** How many of a row's cells look like header names (used to skip the lines some banks put above the table) */
const headerScore = (row: string[]) => {
  const names = new Set(row.map(clean))
  return FIELDS.filter((f) => NAMES[f].some((a) => names.has(a))).length
}

/** The row with the column names: the best match among the first lines. -1 when the file has no header (the first row is already a transaction). */
export function findHeader(rows: string[][]): number {
  let best = 0
  let bestScore = 0
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const s = headerScore(rows[i])
    if (s > bestScore) {
      best = i
      bestScore = s
    }
  }
  if (bestScore >= 2) return best
  // names we don't know: it's a header unless the first row already holds a date
  const first = rows[0] ?? []
  return first.some((v) => parseDate(v, 'mdy') !== null || parseDate(v, 'dmy') !== null) ? -1 : 0
}

/**
 * For columns the header names didn't reveal (another language, no header at all), look at what the cells hold:
 * a column of dates, a column of numbers, a column of text.
 */
export function fillFromData(cols: Columns, body: string[][]): Columns {
  const out = { ...cols }
  const sample = body.slice(0, 40)
  if (!sample.length) return out
  const width = Math.max(...sample.map((r) => r.length))
  const used = new Set(Object.values(out).filter((i) => i >= 0))
  const share = (i: number, ok: (v: string) => boolean) => sample.filter((r) => ok((r[i] ?? '').trim())).length / sample.length
  const isDate = (v: string) => parseDate(v, 'mdy') !== null || parseDate(v, 'dmy') !== null
  const take = (field: Field, test: (i: number) => boolean) => {
    for (let i = 0; i < width; i++) {
      if (!used.has(i) && test(i)) {
        out[field] = i
        used.add(i)
        return
      }
    }
  }
  if (out.date < 0) take('date', (i) => share(i, isDate) >= 0.8)
  if (out.amount < 0 && out.debit < 0 && out.credit < 0) take('amount', (i) => share(i, isDate) < 0.5 && share(i, (v) => parseAmount(v) !== null) >= 0.8)
  if (out.payee < 0) take('payee', (i) => share(i, (v) => v.length > 0 && parseAmount(v) === null && !isDate(v)) >= 0.8)
  return out
}

/* ---------------------------------------------------------------- amounts */

/** "$1,234.56", "1.234,56 €", "(45.00)", "45.00-", "12,50 DR" → a number (negative for money out). Null when there is no number. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/\s+/g, '')
  if (!s) return null
  let neg = false
  if (/^\(.*\)$/.test(s)) {
    neg = true
    s = s.slice(1, -1)
  }
  if (/DR$/i.test(s)) {
    neg = true
    s = s.slice(0, -2)
  } else if (/CR$/i.test(s)) s = s.slice(0, -2)
  if (/[-−–]/.test(s)) neg = true
  s = s.replace(/[^\d.,]/g, '')
  if (!/\d/.test(s)) return null

  const dot = s.lastIndexOf('.')
  const comma = s.lastIndexOf(',')
  let decimal = ''
  if (dot >= 0 && comma >= 0) decimal = dot > comma ? '.' : ','
  else if (dot >= 0 || comma >= 0) {
    const sep = dot >= 0 ? '.' : ','
    const parts = s.split(sep)
    // "1,234" and "1.234.567" are thousands; "12,50" and "3.5" are decimals
    if (parts.length === 2 && !(parts[1].length === 3 && parts[0] !== '' && Number(parts[0]) !== 0)) decimal = sep
  }
  let whole = s
  let frac = ''
  if (decimal) {
    const at = s.lastIndexOf(decimal)
    whole = s.slice(0, at)
    frac = s.slice(at + 1)
  }
  const n = Number(`${whole.replace(/[.,]/g, '') || '0'}${frac ? '.' + frac : ''}`)
  if (!Number.isFinite(n)) return null
  return neg ? -n : n
}

/* ---------------------------------------------------------------- dates */

export type DateOrder = 'mdy' | 'dmy'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')

const make = (y: number, m: number, d: number): DateStr | null => {
  if (m < 1 || m > 12 || d < 1 || y < 1900 || y > 2100) return null
  if (d > new Date(y, m, 0).getDate()) return null
  return `${y}-${pad(m)}-${pad(d)}`
}
const fullYear = (s: string) => (s.length === 2 ? (Number(s) < 70 ? 2000 : 1900) + Number(s) : Number(s))
const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1

/** A date written the way banks write them: 2026-12-09, 12/09/2026, 9.12.26, 9 Dec 2026, Dec 9, 2026, 20261209 */
export function parseDate(raw: string, order: DateOrder): DateStr | null {
  const s = raw.trim().replace(/\s+/g, ' ')
  let r: RegExpExecArray | null
  if ((r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(s))) return make(+r[1], +r[2], +r[3])
  if ((r = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return make(+r[1], +r[2], +r[3])
  if ((r = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?:[T ,].*)?$/.exec(s))) return order === 'mdy' ? make(fullYear(r[3]), +r[1], +r[2]) : make(fullYear(r[3]), +r[2], +r[1])
  if ((r = /^(\d{1,2})[-. ]([A-Za-z]{3,9})\.?,?[-. ](\d{4}|\d{2})\b/.exec(s))) return monthNumber(r[2]) ? make(fullYear(r[3]), monthNumber(r[2]), +r[1]) : null
  if ((r = /^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4}|\d{2})\b/.exec(s))) return monthNumber(r[1]) ? make(fullYear(r[3]), monthNumber(r[1]), +r[2]) : null
  return null
}

/** Month first or day first? A date like 25/12/2026 settles it; if nothing does, use the order of the person's own region. */
export function guessDateOrder(samples: string[], fallback: DateOrder): DateOrder {
  let dayFirst = false
  let monthFirst = false
  for (const s of samples) {
    const r = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](?:\d{4}|\d{2})\b/.exec(s.trim())
    if (!r) continue
    if (+r[1] > 12) dayFirst = true
    if (+r[2] > 12) monthFirst = true
  }
  return dayFirst && !monthFirst ? 'dmy' : monthFirst && !dayFirst ? 'mdy' : fallback
}

/* ---------------------------------------------------------------- rows to transactions */

export interface ImportOptions {
  cols: Columns
  order: DateOrder
  /** card statements list purchases as positive numbers */
  positiveIsSpending: boolean
}

export interface ParsedRow {
  date: DateStr
  type: Transaction['type']
  /** always positive, to the cent */
  amount: number
  payee: string
  category?: string
  notes?: string
  account?: string
}

const OUT = /^(debit|expense|withdrawal|dr|purchase|spend|spending|out|sale)\b/i
const IN = /^(credit|income|deposit|cr|refund|in)\b/i

/** Turn the rows under the header into transactions. Rows with no readable date or amount are counted, not guessed at. */
export function readRows(body: string[][], o: ImportOptions): { rows: ParsedRow[]; unreadable: number } {
  const { cols } = o
  const cell = (row: string[], f: Field) => (cols[f] >= 0 ? (row[cols[f]] ?? '').trim() : '')
  const rows: ParsedRow[] = []
  let unreadable = 0
  for (const row of body) {
    const date = parseDate(cell(row, 'date'), o.order)
    let value: number | null = null
    if (cols.amount >= 0) {
      value = parseAmount(cell(row, 'amount'))
      if (value !== null && cols.type >= 0) {
        const kind = cell(row, 'type')
        if (OUT.test(kind)) value = -Math.abs(value)
        else if (IN.test(kind)) value = Math.abs(value)
      }
    } else if (cols.debit >= 0 || cols.credit >= 0) {
      const out = parseAmount(cell(row, 'debit'))
      const into = parseAmount(cell(row, 'credit'))
      if (out !== null || into !== null) value = Math.abs(into ?? 0) - Math.abs(out ?? 0)
    }
    if (!date || value === null) {
      unreadable++
      continue
    }
    if (o.positiveIsSpending) value = -value
    const amount = Math.round(Math.abs(value) * 100) / 100
    if (amount === 0) {
      unreadable++
      continue
    }
    const payee = cell(row, 'payee').replace(/\s+/g, ' ')
    rows.push({
      date,
      type: value > 0 ? 'income' : 'expense',
      amount,
      payee,
      category: cell(row, 'category') || undefined,
      notes: cell(row, 'notes') || undefined,
      account: cell(row, 'account') || undefined,
    })
  }
  return { rows, unreadable }
}
