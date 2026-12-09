import { create } from 'zustand'
import type { ListKey } from '../types'

/**
 * One level of undo for destructive actions (deleting things, importing, erasing).
 * Holds the previous value of every top-level data key the action changed.
 */
export interface UndoEntry {
  id: number
  /** what was removed, for "3 tasks deleted"; or a fixed label */
  kind?: ListKey
  label?: string
  count: number
  snapshot: Record<string, unknown>
  at: number
}

interface UndoStore {
  entry: UndoEntry | null
  clear: () => void
}

export const useUndo = create<UndoStore>((set) => ({
  entry: null,
  clear: () => set({ entry: null }),
}))

let seq = 0

/** Record a deletion. Deletions of the same kind within a moment (e.g. "clear completed") merge into one undo. */
export function recordRemoval(kind: ListKey, previous: Record<string, unknown>) {
  if (kind === 'notifications') return
  const cur = useUndo.getState().entry
  const now = Date.now()
  if (cur && cur.kind === kind && now - cur.at < 250) {
    useUndo.setState({ entry: { ...cur, count: cur.count + 1, snapshot: { ...previous, ...cur.snapshot }, at: now } })
  } else {
    useUndo.setState({ entry: { id: ++seq, kind, count: 1, snapshot: previous, at: now } })
  }
}

/** Record a whole-data change such as an import. */
export function recordChange(label: string, previous: Record<string, unknown>) {
  useUndo.setState({ entry: { id: ++seq, label, count: 1, snapshot: previous, at: Date.now() } })
}

const NOUNS: Partial<Record<ListKey, [string, string]>> = {
  events: ['Event', 'events'],
  tasks: ['Task', 'tasks'],
  boards: ['Board', 'boards'],
  accounts: ['Account', 'accounts'],
  transactions: ['Transaction', 'transactions'],
  budgets: ['Budget', 'budgets'],
  savings: ['Savings goal', 'savings goals'],
  recurring: ['Recurring item', 'recurring items'],
  assets: ['Asset', 'assets'],
  loans: ['Loan', 'loans'],
  netWorth: ['Net worth snapshot', 'net worth snapshots'],
  recipes: ['Recipe', 'recipes'],
  mealPlan: ['Meal', 'meals'],
  grocery: ['Grocery item', 'grocery items'],
  routines: ['Routine', 'routines'],
  workouts: ['Workout', 'workouts'],
  metrics: ['Measurement', 'measurements'],
  habits: ['Habit', 'habits'],
  goals: ['Goal', 'goals'],
  notes: ['Note', 'notes'],
  collections: ['Collection', 'collections'],
  rows: ['Item', 'items'],
  reminders: ['Reminder', 'reminders'],
}

export const undoLabel = (e: UndoEntry) => {
  if (e.label) return e.label
  const [one, many] = (e.kind && NOUNS[e.kind]) || ['Item', 'items']
  return e.count > 1 ? `${e.count} ${many} deleted` : `${one} deleted`
}
