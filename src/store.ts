import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppNotification, Category, CategoryScope, Data, DateStr, DayLog, ID, ListKey, Lists, Settings, Transaction } from './types'
import { addDays, addMonths, todayStr } from './lib/date'
import { makeDemo } from './demo'
import { STORAGE_KEY, createStorage, serialize } from './lib/persist'
import { isDesktop } from './lib/platform'
import { recordChange, recordRemoval } from './lib/undo'

export const uid = (): ID =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const ACCENTS = ['#cb492c', '#b85821', '#9f6913', '#428145', '#27817a', '#3d78a6', '#3a62c9', '#8c5ba6', '#bc4a67', '#3b3226']
const OLD_DEFAULT_ACCENTS = ['#6d5efc', '#d94f30'] // earlier defaults

const cat = (scope: string, name: string, color: string): Category => ({ id: `${scope}-${name.toLowerCase()}`, name, color })
/** Starter groups. All of them can be renamed, recoloured, reordered or deleted in Settings. */
export const defaultCategories = (): Record<CategoryScope, Category[]> => {
  const dayParts = (scope: string) => [cat(scope, 'Morning', '#d98a1f'), cat(scope, 'Afternoon', '#3f7cac'), cat(scope, 'Evening', '#8c5ba6')]
  const life = (scope: string) => [cat(scope, 'Personal', '#cb492c'), cat(scope, 'Work', '#3f7cac'), cat(scope, 'Home', '#4b8f4e')]
  return { habits: dayParts('habits'), reminders: dayParts('reminders'), events: life('events'), notes: life('notes') }
}

export const defaultSettings = (): Settings => ({
  name: '',
  theme: 'system',
  accent: ACCENTS[0],
  paper: 'cream',
  currency: 'USD',
  weekStart: 0,
  modules: {
    calendar: true,
    tasks: true,
    notes: true,
    finance: true,
    meals: true,
    fitness: true,
    habits: true,
    goals: true,
    journal: true,
    reminders: true,
  },
  widgets: [
    { id: 'focus', visible: true },
    { id: 'schedule', visible: true },
    { id: 'reminders', visible: true },
    { id: 'tasks', visible: true },
    { id: 'habits', visible: true },
    { id: 'health', visible: true },
    { id: 'meals', visible: true },
    { id: 'workout', visible: true },
    { id: 'money', visible: true },
    { id: 'goals', visible: true },
    { id: 'upcoming', visible: true },
    { id: 'quicknote', visible: true },
  ],
  calorieGoal: 2200,
  waterGoal: 8,
  sleepGoal: 8,
  mealSlots: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
  goalAreas: ['Health', 'Fitness', 'Money', 'Career', 'Growth', 'Relationships', 'Home', 'Fun', 'Other'],
  workoutKinds: ['Strength', 'Run', 'Walk', 'Cycle', 'Swim', 'Yoga', 'HIIT', 'Sport', 'Other'],
  categories: defaultCategories(),
  planExtraIncome: 0,
  expenseCats: ['Housing', 'Groceries', 'Dining out', 'Transport', 'Utilities', 'Health', 'Fun', 'Shopping', 'Subscriptions', 'Travel', 'Other'],
  incomeCats: ['Salary', 'Freelance', 'Gifts', 'Interest', 'Other'],
  weightUnit: 'kg',
  notify: { enabled: true, toasts: true, sound: true, billDays: 1, defaultEventRemind: 15 },
  onboarded: false,
})

export const defaultData = (): Data => ({
  settings: defaultSettings(),
  events: [],
  boards: [
    {
      id: 'board-personal',
      name: 'Personal',
      columns: [
        { id: 'col-todo', name: 'To do' },
        { id: 'col-doing', name: 'In progress' },
        { id: 'col-done', name: 'Done' },
      ],
    },
  ],
  tasks: [],
  accounts: [{ id: 'acct-checking', name: 'Checking', kind: 'checking', startBalance: 0, color: '#3f7cac' }],
  transactions: [],
  budgets: [],
  savings: [],
  recurring: [],
  assets: [],
  loans: [],
  netWorth: [],
  recipes: [],
  mealPlan: [],
  grocery: [],
  routines: [],
  workouts: [],
  metrics: [],
  habits: [],
  goals: [],
  notes: [],
  collections: [],
  rows: [],
  reminders: [],
  notifications: [],
  habitLogs: {},
  routineSchedule: {},
  days: {},
})

type Item<K extends ListKey> = Lists[K][number]

interface Actions {
  add: <K extends ListKey>(k: K, item: Omit<Item<K>, 'id'> & { id?: ID }) => ID
  update: <K extends ListKey>(k: K, id: ID, patch: Partial<Item<K>>) => void
  remove: (k: ListKey, id: ID) => void
  patchSettings: (p: Partial<Settings>) => void
  toggleHabit: (habitId: ID, date: DateStr) => void
  setDay: (date: DateStr, patch: Partial<DayLog>) => void
  setRoutineDay: (weekday: number, routineId?: ID) => void
  processRecurring: () => number
  exportJSON: () => string
  importData: (data: Data, mode: 'replace' | 'merge') => void
  pushNotifications: (items: Omit<AppNotification, 'id'>[]) => AppNotification[]
  resetAll: () => void
  loadDemo: () => void
}

export type Store = Data & Actions

const DATA_KEYS = Object.keys(defaultData()) as (keyof Data)[]
const LIST_KEYS = DATA_KEYS.filter((k) => Array.isArray(defaultData()[k])) as ListKey[]

const pick = (s: Data, keys: string[]) => Object.fromEntries(keys.map((k) => [k, (s as unknown as Record<string, unknown>)[k]]))
const snapshot = (s: Data) => pick(s, DATA_KEYS)

const nextRecurring = (d: DateStr, f: 'weekly' | 'biweekly' | 'monthly' | 'yearly') =>
  f === 'weekly' ? addDays(d, 7) : f === 'biweekly' ? addDays(d, 14) : f === 'monthly' ? addMonths(d, 1) : addMonths(d, 12)

/** Fill missing keys so older/imported data never crashes the UI */
export const normalize = (raw: Partial<Data>): Data => {
  const base = defaultData()
  const out: Record<string, unknown> = { ...base }
  for (const k of DATA_KEYS) {
    const v = (raw as Record<string, unknown>)[k]
    if (v === undefined || v === null) continue
    if (Array.isArray(base[k]) ? Array.isArray(v) : typeof v === 'object') out[k] = v
  }
  const s = { ...base.settings, ...(raw.settings ?? {}) }
  s.modules = { ...base.settings.modules, ...(raw.settings?.modules ?? {}) }
  if (OLD_DEFAULT_ACCENTS.includes(s.accent)) s.accent = base.settings.accent // retire the original violet default
  s.notify = { ...base.settings.notify, ...(raw.settings?.notify ?? {}) }
  s.categories = { ...base.settings.categories, ...(raw.settings?.categories ?? {}) }
  // make sure any new widgets show up for existing users
  const have = new Set(s.widgets.map((w) => w.id))
  s.widgets = [...s.widgets, ...base.settings.widgets.filter((w) => !have.has(w.id))]
  out.settings = s
  return out as unknown as Data
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...defaultData(),

      add: (k, item) => {
        const id = (item as { id?: ID }).id ?? uid()
        set((s) => ({ [k]: [...(s[k] as unknown[]), { ...item, id }] }) as Partial<Store>)
        return id
      },

      update: (k, id, patch) =>
        set(
          (s) =>
            ({
              [k]: (s[k] as { id: ID }[]).map((it) => (it.id === id ? { ...it, ...patch } : it)),
            }) as Partial<Store>,
        ),

      remove: (k, id) =>
        set((s) => {
          const next: Partial<Store> = { [k]: (s[k] as { id: ID }[]).filter((it) => it.id !== id) } as Partial<Store>
          if (k === 'boards') next.tasks = s.tasks.filter((t) => t.boardId !== id)
          if (k === 'collections') next.rows = s.rows.filter((r) => r.collectionId !== id)
          if (k === 'accounts') next.transactions = s.transactions.filter((t) => t.accountId !== id)
          if (k === 'recipes') next.mealPlan = s.mealPlan.map((m) => (m.recipeId === id ? { ...m, recipeId: undefined } : m))
          if (k === 'routines') {
            next.routineSchedule = Object.fromEntries(Object.entries(s.routineSchedule).filter(([, v]) => v !== id))
          }
          if (k === 'habits') {
            const { [id]: _gone, ...rest } = s.habitLogs
            next.habitLogs = rest
          }
          recordRemoval(k, pick(s, Object.keys(next)))
          return next
        }),

      patchSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      toggleHabit: (habitId, date) =>
        set((s) => {
          const cur = s.habitLogs[habitId] ?? []
          const next = cur.includes(date) ? cur.filter((d) => d !== date) : [...cur, date]
          return { habitLogs: { ...s.habitLogs, [habitId]: next } }
        }),

      setDay: (date, patch) => set((s) => ({ days: { ...s.days, [date]: { ...s.days[date], ...patch } } })),

      setRoutineDay: (weekday, routineId) => set((s) => ({ routineSchedule: { ...s.routineSchedule, [weekday]: routineId } })),

      processRecurring: () => {
        const today = todayStr()
        const created: Transaction[] = []
        const updated = get().recurring.map((r) => {
          let next = r.nextDate
          let guard = 0
          while (next <= today && guard++ < 400) {
            created.push({
              id: uid(),
              date: next,
              type: r.type,
              amount: r.amount,
              accountId: r.accountId,
              category: r.category,
              payee: r.title,
              notes: 'Recurring',
            })
            next = nextRecurring(next, r.frequency)
          }
          return next === r.nextDate ? r : { ...r, nextDate: next }
        })
        if (created.length) set((s) => ({ recurring: updated, transactions: [...s.transactions, ...created] }))
        return created.length
      },

      exportJSON: () => serialize({ _exported: new Date().toISOString(), ...snapshot(get()) }, true),

      importData: (data, mode) => {
        const cur = get()
        recordChange(mode === 'merge' ? 'Backup merged' : 'Backup restored', snapshot(cur))
        if (mode === 'replace') set({ ...data, settings: { ...data.settings, onboarded: true } })
        else set(mergeData(cur, data))
      },

      pushNotifications: (items) => {
        const have = new Set(get().notifications.map((n) => n.key))
        const created = items.filter((i) => !have.has(i.key)).map((i) => ({ ...i, id: uid() }))
        if (created.length) set((s) => ({ notifications: [...s.notifications, ...created].slice(-200) }))
        return created
      },

      resetAll: () => {
        recordChange('All data erased', snapshot(get()))
        set({ ...defaultData(), settings: { ...defaultSettings(), onboarded: true } })
      },

      loadDemo: () => {
        const cur = get()
        recordChange('Sample data loaded', snapshot(cur))
        const demo = makeDemo(cur.settings)
        set(normalize({ ...demo, settings: { ...cur.settings, ...demo.settings, onboarded: true, backupNagUntil: Date.now() + 14 * 86400000 } }))
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createStorage<Store>(),
      partialize: (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Store,
      merge: (persisted, current) => ({ ...current, ...normalize((persisted ?? {}) as Partial<Data>) }),
    },
  ),
)

/** Convenience: the current settings */
export const useSettings = () => useStore((s) => s.settings)

// Web: keep several open tabs of Life in sync — when another tab saves, pick up its data.
if (typeof window !== 'undefined' && !isDesktop) {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue) void useStore.persist.rehydrate()
  })
}

/* ------------------------------------------------------------- backups */

export interface BackupInfo {
  data: Data
  /** when the backup was made, if known (ms) */
  when?: number
  counts: { label: string; n: number }[]
}

/** Read and check a backup (or data) file. Throws a friendly error if it isn't one. */
export function parseBackup(json: string): BackupInfo {
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('That file isn’t a Life backup (it couldn’t be read as JSON).')
  }
  if (!parsed || typeof parsed !== 'object' || parsed._app !== 'life') throw new Error('That file isn’t a Life backup.')
  if (typeof parsed._version === 'number' && parsed._version > 1) throw new Error('This backup was made by a newer version of Life. Update Life, then try again.')
  const data = normalize(parsed as Partial<Data>)
  const stamp = Date.parse(String(parsed._exported ?? parsed._saved ?? ''))
  const c = (one: string, many: string, n: number) => ({ label: n === 1 ? one : many, n })
  return {
    data,
    when: Number.isNaN(stamp) ? undefined : stamp,
    counts: [
      c('event', 'events', data.events.length),
      c('task', 'tasks', data.tasks.length),
      c('reminder', 'reminders', data.reminders.length),
      c('transaction', 'transactions', data.transactions.length),
      c('asset', 'assets', data.assets.length),
      c('loan', 'loans', data.loans.length),
      c('note', 'notes', data.notes.length),
      c('habit', 'habits', data.habits.length),
      c('goal', 'goals', data.goals.length),
      c('recipe', 'recipes', data.recipes.length),
      c('workout', 'workouts', data.workouts.length),
      c('journal day', 'journal days', Object.values(data.days).filter((d) => d.journal || d.mood).length),
      c('collection', 'collections', data.collections.length),
    ].filter((x) => x.n > 0),
  }
}

/**
 * Combine another device's data into this one: everything from both is kept. Items that exist on
 * both (same id) keep this device's version; boards and collections gain any missing columns/fields.
 */
export function mergeData(cur: Data, inc: Data): Data {
  const out = { ...cur } as unknown as Record<string, unknown>
  for (const k of LIST_KEYS) {
    const mine = cur[k] as { id: ID; key?: string }[]
    const have = new Set(mine.map((x) => (k === 'notifications' ? x.key : x.id)))
    out[k] = [...mine, ...(inc[k] as { id: ID; key?: string }[]).filter((x) => !have.has(k === 'notifications' ? x.key : x.id))]
  }
  const unionBy = <T extends { id: ID }>(a: T[], b: T[]) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))]
  out.boards = (out.boards as Data['boards']).map((b) => {
    const other = inc.boards.find((x) => x.id === b.id)
    return other ? { ...b, columns: unionBy(b.columns, other.columns) } : b
  })
  out.collections = (out.collections as Data['collections']).map((c) => {
    const other = inc.collections.find((x) => x.id === c.id)
    return other ? { ...c, fields: unionBy(c.fields, other.fields) } : c
  })
  const habitLogs = { ...cur.habitLogs }
  for (const [id, dates] of Object.entries(inc.habitLogs)) habitLogs[id] = [...new Set([...(habitLogs[id] ?? []), ...dates])]
  out.habitLogs = habitLogs
  const defined = <T extends object>(o: T | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>
  const days = { ...inc.days }
  for (const [d, log] of Object.entries(cur.days)) days[d] = { ...days[d], ...defined(log) }
  out.days = days
  out.routineSchedule = { ...inc.routineSchedule, ...defined(cur.routineSchedule) }
  out.settings = {
    ...cur.settings,
    expenseCats: [...new Set([...cur.settings.expenseCats, ...inc.settings.expenseCats])],
    incomeCats: [...new Set([...cur.settings.incomeCats, ...inc.settings.incomeCats])],
  }
  return out as unknown as Data
}
