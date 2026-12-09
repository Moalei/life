import { useCallback, useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import type { Account, DateStr, Habit, Transaction } from '../types'
import { addDays, todayStr, weekday } from './date'
import { say } from './dialog'

export function useMoney() {
  const currency = useStore((s) => s.settings.currency)
  const fmt = useMemo(() => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency })
    } catch {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' })
    }
  }, [currency])
  return useCallback((n: number) => fmt.format(n), [fmt])
}

export function useRoute(): [string, (p: string) => void] {
  const get = () => window.location.hash.replace(/^#/, '') || '/'
  const [path, setPath] = useState(get)
  useEffect(() => {
    const h = () => setPath(get())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  const go = useCallback((p: string) => {
    window.location.hash = p
  }, [])
  return [path, go]
}

/** Re-render when the calendar day rolls over so "today" stays correct in long-lived tabs. */
export function useToday(): DateStr {
  const [today, setToday] = useState(todayStr)
  useEffect(() => {
    const t = setInterval(() => setToday((cur) => (todayStr() !== cur ? todayStr() : cur)), 30000)
    return () => clearInterval(t)
  }, [])
  return today
}

export const habitDue = (h: Habit, date: DateStr) => h.days.includes(weekday(date))

export function habitStreak(h: Habit, logs: DateStr[], today: DateStr) {
  const set = new Set(logs)
  let d = today
  // today not yet done shouldn't break a streak
  if (!set.has(d)) d = addDays(d, -1)
  let n = 0
  for (let guard = 0; guard < 800; guard++) {
    if (habitDue(h, d)) {
      if (set.has(d)) n++
      else break
    }
    d = addDays(d, -1)
  }
  return n
}

const STREAK_MILESTONES = [7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000]

/** Check a habit off (or back on), and say a word when today's check-in makes a round streak */
export function useCheckHabit() {
  const toggle = useStore((s) => s.toggleHabit)
  return useCallback(
    (h: Habit, date: DateStr) => {
      const before = useStore.getState().habitLogs[h.id] ?? []
      toggle(h.id, date)
      if (before.includes(date) || date !== todayStr()) return
      const n = habitStreak(h, [...before, date], date)
      if (STREAK_MILESTONES.includes(n)) say(`That's ${n} in a row for ${h.name}.`)
    },
    [toggle],
  )
}

export function accountBalance(a: Account, txs: Transaction[]) {
  return txs.reduce((sum, t) => (t.accountId === a.id ? sum + (t.type === 'income' ? t.amount : -t.amount) : sum), a.startBalance)
}

export function monthTotals(txs: Transaction[], month: string) {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (!t.date.startsWith(month)) continue
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export const PRIORITY = [
  { label: 'None', color: 'var(--muted)' },
  { label: 'Low', color: '#3f7cac' },
  { label: 'Medium', color: '#d98a1f' },
  { label: 'High', color: '#c93a3a' },
]

export const COLORS = ['#cb492c', '#3f7cac', '#2b8a82', '#4b8f4e', '#8a9a3b', '#d98a1f', '#d9692b', '#c24d6b', '#8c5ba6', '#667a92']

export const goalProgress = (g: { milestones: { done: boolean }[]; progress: number }) =>
  g.milestones.length ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100) : g.progress
