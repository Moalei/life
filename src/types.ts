export type ID = string
/** Local calendar date in YYYY-MM-DD form */
export type DateStr = string

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface CalEvent {
  id: ID
  title: string
  date: DateStr
  endDate?: DateStr
  allDay: boolean
  start?: string // HH:mm
  end?: string // HH:mm
  color: string
  location?: string
  notes?: string
  repeat: Repeat
  repeatUntil?: DateStr
  /** minutes before the start to notify (0 = at the time). All-day events count from 9:00 AM. */
  remind?: number
  category?: ID
}

export interface Column {
  id: ID
  name: string
}
export interface Board {
  id: ID
  name: string
  columns: Column[]
}
export interface ChecklistItem {
  id: ID
  text: string
  done: boolean
}
export interface Task {
  id: ID
  boardId: ID
  columnId: ID
  title: string
  notes?: string
  due?: DateStr
  dueTime?: string // HH:mm, used for reminders
  /** minutes before due date/time to notify (needs `due`) */
  remind?: number
  /** completing it schedules the next one instead (needs `due`) */
  repeat?: Repeat
  /** day of the month a monthly or yearly repeat is set for (see Recurring.anchorDay) */
  anchorDay?: number
  priority: 0 | 1 | 2 | 3
  labels: string[]
  checklist: ChecklistItem[]
  done: boolean
  order: number
  createdAt: number
  /** when it was ticked off (the weekly review counts these) */
  doneAt?: number
}

// ---- Finance
export interface Account {
  id: ID
  name: string
  kind: 'checking' | 'savings' | 'credit' | 'cash' | 'investment'
  startBalance: number
  color: string
}
export interface Transaction {
  id: ID
  date: DateStr
  type: 'income' | 'expense'
  amount: number // always positive
  accountId: ID
  category: string
  payee: string
  notes?: string
}
export interface Budget {
  id: ID
  category: string
  monthly: number
}
export interface SavingsGoal {
  id: ID
  name: string
  target: number
  saved: number
  deadline?: DateStr
  color: string
}
export interface Recurring {
  id: ID
  title: string
  type: 'income' | 'expense'
  amount: number
  accountId: ID
  category: string
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'yearly'
  nextDate: DateStr
  /** day of the month it was set up for, so a bill on the 31st stays on the 31st (or the last day) */
  anchorDay?: number
}

export type AssetKind = 'stock' | 'fund' | 'crypto' | 'retirement' | 'property' | 'vehicle' | 'cash' | 'other'
export interface Asset {
  id: ID
  name: string
  kind: AssetKind
  /** current value */
  value: number
  /** what you paid / put in (for gain or loss) */
  costBasis: number
  /** expected yearly growth in percent, used for projections */
  growth: number
  /** how much you add each month */
  monthlyAdd: number
  color: string
  notes?: string
  /** dated value updates, oldest first */
  history: { date: DateStr; value: number }[]
}
export type LoanKind = 'mortgage' | 'auto' | 'student' | 'personal' | 'credit' | 'other'
export interface LoanPayment {
  date: DateStr
  amount: number
  interest: number
  principal: number
}
export interface Loan {
  id: ID
  name: string
  kind: LoanKind
  /** amount borrowed at the start */
  principal: number
  /** what is still owed */
  balance: number
  /** yearly interest rate in percent */
  apr: number
  /** regular monthly payment */
  payment: number
  /** extra paid on top each month (for the payoff plan) */
  extra: number
  /** day of the month the payment is due (1-28) */
  dueDay: number
  color: string
  notes?: string
  payments: LoanPayment[]
}
/** A dated snapshot of net worth so the trend can be charted */
export interface NetWorthSnap {
  id: ID
  date: DateStr
  assets: number
  debts: number
}

// ---- Meals
export interface Recipe {
  id: ID
  name: string
  servings: number
  calories?: number
  protein?: number
  tags: string[]
  ingredients: string[] // one per line
  instructions?: string
}
export interface MealEntry {
  id: ID
  date: DateStr
  slot: string
  recipeId?: ID
  title: string
  calories?: number
  eaten?: boolean
}
export interface GroceryItem {
  id: ID
  text: string
  done: boolean
}

// ---- Fitness
export interface SetEntry {
  reps: number
  weight: number
}
export interface ExerciseEntry {
  id: ID
  name: string
  sets: SetEntry[]
}
export interface Routine {
  id: ID
  name: string
  exercises: string[]
}
export interface Workout {
  id: ID
  date: DateStr
  name: string
  kind: string
  duration?: number // minutes
  distance?: number // in Settings.distanceUnit
  notes?: string
  exercises: ExerciseEntry[]
}
export interface BodyMetric {
  id: ID
  date: DateStr
  weight?: number
  bodyFat?: number
  waist?: number
}

// ---- Habits / goals / journal
export interface Habit {
  id: ID
  name: string
  icon: string
  color: string
  days: number[] // 0 = Sunday ... 6 = Saturday
  archived?: boolean
  /** HH:mm. Nudge me on scheduled days if not yet done */
  remindAt?: string
  category?: ID
  notes?: string
}

export interface Reminder {
  id: ID
  title: string
  date: DateStr
  time: string // HH:mm
  repeat: Repeat
  repeatUntil?: DateStr
  notes?: string
  done?: boolean
  category?: ID
}

export type NotificationKind = 'event' | 'task' | 'reminder' | 'habit' | 'bill' | 'system'
export interface AppNotification {
  id: ID
  /** dedupe key, e.g. event:abc:2026-12-09:15 */
  key: string
  kind: NotificationKind
  title: string
  body?: string
  link?: string
  at: number // when it fired (ms)
  read: boolean
  snoozeUntil?: number
}
export interface Milestone {
  id: ID
  text: string
  done: boolean
}
export interface Goal {
  id: ID
  title: string
  area: string
  description?: string
  target?: DateStr
  milestones: Milestone[]
  progress: number // manual 0-100 used when there are no milestones
  status: 'active' | 'done' | 'paused'
}
/** Reflections written for one week */
export interface WeekReview {
  wins?: string
  hard?: string
  next?: string
}
export interface DayLog {
  focus?: string
  mood?: number // 1-5
  energy?: number // 1-5
  sleep?: number // hours
  water?: number // glasses
  journal?: string
  gratitude?: string
}

// ---- Notes & custom collections
export interface Note {
  id: ID
  title: string
  icon: string
  body: string
  pinned?: boolean
  updatedAt: number
  category?: ID
}
export type FieldType = 'text' | 'number' | 'date' | 'select' | 'multiselect' | 'checkbox' | 'url' | 'rating'
export interface Field {
  id: ID
  name: string
  type: FieldType
  options?: string[]
}
export interface Collection {
  id: ID
  name: string
  icon: string
  fields: Field[]
  view: 'table' | 'board' | 'gallery'
  groupBy?: ID // select field id for board view
}
export interface Row {
  id: ID
  collectionId: ID
  values: Record<ID, unknown>
  createdAt: number
}

// ---- Categories: your own groups (Morning, Afternoon, Work…) for filtering and grouping
export interface Category {
  id: ID
  name: string
  color: string
}
export type CategoryScope = 'habits' | 'reminders' | 'events' | 'notes'

// ---- Settings
export type ModuleId =
  | 'calendar'
  | 'tasks'
  | 'notes'
  | 'finance'
  | 'meals'
  | 'fitness'
  | 'habits'
  | 'goals'
  | 'journal'
  | 'reminders'
  | 'review'

export type WidgetId =
  | 'focus'
  | 'schedule'
  | 'reminders'
  | 'tasks'
  | 'habits'
  | 'meals'
  | 'workout'
  | 'health'
  | 'money'
  | 'goals'
  | 'upcoming'
  | 'quicknote'

export interface WidgetPref {
  id: WidgetId
  visible: boolean
  wide?: boolean
}

export interface NotifySettings {
  enabled: boolean
  toasts: boolean
  sound: boolean
  /** desktop app: also show a system notification when Life's window isn't focused */
  system?: boolean
  /** remind N days before recurring bills/paychecks (0 = off) */
  billDays: number
  /** default reminder applied to new events (undefined = none) */
  defaultEventRemind?: number
}

export interface Settings {
  name: string
  theme: 'light' | 'dark' | 'system'
  accent: string
  paper: 'cream' | 'sage' | 'blush' | 'mist'
  currency: string
  /** first day of the week: 0 = Sunday, 1 = Monday, 6 = Saturday */
  weekStart: 0 | 1 | 6
  /** 12-hour or 24-hour clock; "auto" follows the device */
  clock: 'auto' | '12' | '24'
  modules: Record<ModuleId, boolean>
  widgets: WidgetPref[]
  calorieGoal: number
  waterGoal: number
  sleepGoal: number
  mealSlots: string[]
  /** the areas goals can belong to */
  goalAreas: string[]
  /** the kinds of workout you log */
  workoutKinds: string[]
  /** your own groups for habits, reminders, events and notes */
  categories: Record<CategoryScope, Category[]>
  expenseCats: string[]
  /** extra monthly income to plan with, on top of recurring income */
  planExtraIncome: number
  incomeCats: string[]
  weightUnit: 'kg' | 'lb'
  /** workout distances. Body measurements (waist) follow the weight unit: cm with kg, in with lb */
  distanceUnit: 'km' | 'mi'
  notify: NotifySettings
  onboarded: boolean
  /** ms timestamp of the last exported backup */
  lastBackup?: number
  /** hide the backup nudge until this time */
  backupNagUntil?: number
}

export interface Lists {
  events: CalEvent[]
  boards: Board[]
  tasks: Task[]
  accounts: Account[]
  transactions: Transaction[]
  budgets: Budget[]
  savings: SavingsGoal[]
  recurring: Recurring[]
  assets: Asset[]
  loans: Loan[]
  netWorth: NetWorthSnap[]
  recipes: Recipe[]
  mealPlan: MealEntry[]
  grocery: GroceryItem[]
  routines: Routine[]
  workouts: Workout[]
  metrics: BodyMetric[]
  habits: Habit[]
  goals: Goal[]
  notes: Note[]
  collections: Collection[]
  rows: Row[]
  reminders: Reminder[]
  notifications: AppNotification[]
}
export type ListKey = keyof Lists

export interface Data extends Lists {
  settings: Settings
  /** habitId -> dates completed */
  habitLogs: Record<ID, DateStr[]>
  /** weekday (0-6) -> routine id */
  routineSchedule: Record<number, ID | undefined>
  days: Record<DateStr, DayLog>
  /** the notes you wrote in the weekly review, keyed by the first day of that week */
  reviews: Record<DateStr, WeekReview>
}
