import type { Data, Settings, Transaction, Workout, DateStr } from './types'
import { addDays, addMonths, startOfWeek, todayStr, weekday } from './lib/date'
import { defaultData } from './store'

/** Deterministic pseudo-random so the demo looks the same each time */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}

export function makeDemo(settings: Settings): Data {
  const d = defaultData()
  const r = rng(42)
  const today = todayStr()
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)]
  const mondayThisWeek = startOfWeek(today, 1)
  // the sample numbers are written in kg and km, so convert them to whatever units are set
  const lb = settings.weightUnit === 'lb'
  const mi = settings.distanceUnit === 'mi'
  const heavy = (kg: number) => (lb ? Math.round((kg * 2.20462) / 5) * 5 : Math.round(kg / 2.5) * 2.5)
  const dist = (km: number) => (mi ? Math.round(km * 0.621371 * 10) / 10 : km)

  d.settings = { ...settings }

  // ---- Calendar
  d.events = [
    { id: 'e1', title: 'Team standup', date: addDays(mondayThisWeek, -28), allDay: false, start: '09:30', end: '09:45', color: '#3f7cac', repeat: 'weekly', remind: 10, category: 'events-work' },
    { id: 'e2', title: 'Yoga class', date: addDays(mondayThisWeek, 2 - 28), allDay: false, start: '18:00', end: '19:00', color: '#4b8f4e', repeat: 'weekly', location: 'Studio on 5th', category: 'events-personal' },
    { id: 'e3', title: 'Dentist', date: addDays(today, 3), allDay: false, start: '14:00', end: '15:00', color: '#c93a3a', repeat: 'none', location: 'Downtown clinic', remind: 60, category: 'events-personal' },
    { id: 'e4', title: 'Dinner with Sam', date: addDays(today, 1), allDay: false, start: '19:00', end: '21:00', color: '#c24d6b', repeat: 'none', remind: 30, category: 'events-personal' },
    { id: 'e5', title: "Mom’s birthday", date: addDays(today, 12), allDay: true, color: '#d98a1f', repeat: 'yearly', remind: 1440, category: 'events-home' },
    { id: 'e6', title: 'Weekend trip', date: addDays(today, 9), endDate: addDays(today, 11), allDay: true, color: '#2b8a82', repeat: 'none', category: 'events-personal' },
    { id: 'e7', title: 'Deep work block', date: today, allDay: false, start: '10:00', end: '12:00', color: '#8c5ba6', repeat: 'none', category: 'events-work' },
    { id: 'e8', title: 'Call the landlord', date: today, allDay: false, start: '16:30', end: '16:45', color: '#667a92', repeat: 'none', category: 'events-home' },
  ]

  // ---- Tasks & boards
  d.boards.push({
    id: 'board-trip',
    name: 'Trip planning',
    columns: [
      { id: 'tc1', name: 'Ideas' },
      { id: 'tc2', name: 'Booked' },
      { id: 'tc3', name: 'Packed' },
    ],
  })
  const t = (title: string, columnId: string, extra: Partial<Data['tasks'][number]> = {}, boardId = 'board-personal') => ({
    id: 't' + d.tasks.length,
    boardId,
    columnId,
    title,
    priority: 0 as const,
    labels: [],
    checklist: [],
    done: false,
    order: d.tasks.length,
    createdAt: Date.now(),
    doneAt: extra.done ? Date.now() - (d.tasks.length % 4) * 86400000 - 3600000 : undefined,
    ...extra,
  })
  d.tasks = []
  d.tasks.push(t('Renew passport', 'col-todo', { due: addDays(today, 5), priority: 3, labels: ['admin'] }))
  d.tasks.push(t('Book flights', 'col-todo', { due: addDays(today, 2), dueTime: '17:00', remind: 60, priority: 2, labels: ['travel'] }))
  d.tasks.push(t('Plan next week’s meals', 'col-doing', { due: today, priority: 1, labels: ['home'] }))
  d.tasks.push(
    t('Declutter the closet', 'col-todo', {
      priority: 1,
      labels: ['home'],
      checklist: [
        { id: 'c1', text: 'Sort into keep / donate', done: true },
        { id: 'c2', text: 'Drop off donations', done: false },
        { id: 'c3', text: 'Reorganize shelves', done: false },
      ],
    }),
  )
  d.tasks.push(t('Reply to Alex’s email', 'col-doing', { due: today, priority: 2 }))
  d.tasks.push(t('Pay electricity bill', 'col-done', { done: true, labels: ['money'] }))
  d.tasks.push(t('Back up photos', 'col-done', { done: true }))
  d.tasks.push(t('Hotel shortlist', 'tc1', {}, 'board-trip'))
  d.tasks.push(t('Rent a car', 'tc1', {}, 'board-trip'))
  d.tasks.push(t('Flights', 'tc2', { done: true }, 'board-trip'))
  d.tasks.forEach((x, i) => (x.id = 't' + i))

  // ---- Finance
  d.accounts = [
    { id: 'acct-checking', name: 'Checking', kind: 'checking', startBalance: 2400, color: '#3f7cac' },
    { id: 'acct-savings', name: 'Savings', kind: 'savings', startBalance: 8000, color: '#4b8f4e' },
    { id: 'acct-credit', name: 'Credit card', kind: 'credit', startBalance: -350, color: '#c93a3a' },
  ]
  const tx: Transaction[] = []
  const addTx = (date: DateStr, type: 'income' | 'expense', amount: number, category: string, payee: string, accountId = 'acct-checking') =>
    tx.push({ id: 'tx' + tx.length, date, type, amount: Math.round(amount * 100) / 100, category, payee, accountId })
  for (let m = 0; m < 3; m++) {
    const base = addMonths(today.slice(0, 7) + '-01', -m)
    const ds = (day: number) => addDays(base, day - 1)
    if (ds(1) <= today) addTx(ds(1), 'expense', 1450, 'Housing', 'Rent')
    if (ds(1) <= today) addTx(ds(1), 'income', 3200, 'Salary', 'Acme Corp')
    if (ds(15) <= today) addTx(ds(15), 'income', 3200, 'Salary', 'Acme Corp')
    if (ds(5) <= today) addTx(ds(5), 'expense', 96, 'Utilities', 'Electric & Water')
    if (ds(8) <= today) addTx(ds(8), 'expense', 15.99, 'Subscriptions', 'Streaming', 'acct-credit')
    if (ds(8) <= today) addTx(ds(8), 'expense', 9.99, 'Subscriptions', 'Music', 'acct-credit')
    if (ds(20) <= today) addTx(ds(20), 'income', 400 + Math.round(r() * 300), 'Freelance', 'Side project')
    for (let i = 0; i < 9; i++) {
      const day = 2 + Math.floor(r() * 26)
      if (ds(day) > today) continue
      const kind = pick([
        ['Groceries', 'Whole Foods', 60, 70],
        ['Groceries', 'Trader Joe’s', 40, 50],
        ['Dining out', 'Taco place', 14, 20],
        ['Dining out', 'Ramen bar', 22, 25],
        ['Transport', 'Gas station', 35, 25],
        ['Fun', 'Cinema', 18, 15],
        ['Health', 'Pharmacy', 12, 25],
        ['Shopping', 'Online order', 30, 90],
      ] as [string, string, number, number][])
      addTx(ds(day), 'expense', kind[2] + r() * kind[3], kind[0], kind[1], r() > 0.5 ? 'acct-credit' : 'acct-checking')
    }
  }
  d.transactions = tx
  d.budgets = [
    { id: 'bd1', category: 'Groceries', monthly: 450 },
    { id: 'bd2', category: 'Dining out', monthly: 150 },
    { id: 'bd3', category: 'Transport', monthly: 120 },
    { id: 'bd4', category: 'Fun', monthly: 100 },
    { id: 'bd5', category: 'Shopping', monthly: 150 },
  ]
  d.savings = [
    { id: 'sv1', name: 'Emergency fund', target: 10000, saved: 8000, color: '#4b8f4e' },
    { id: 'sv2', name: 'Japan trip', target: 3500, saved: 1200, deadline: addMonths(today, 8), color: '#c24d6b' },
  ]
  d.recurring = [
    { id: 'rc1', title: 'Rent', type: 'expense', amount: 1450, accountId: 'acct-checking', category: 'Housing', frequency: 'monthly', nextDate: addMonths(today.slice(0, 7) + '-01', 1) },
    { id: 'rc2', title: 'Streaming', type: 'expense', amount: 15.99, accountId: 'acct-credit', category: 'Subscriptions', frequency: 'monthly', nextDate: addDays(today, 6) },
    { id: 'rc3', title: 'Acme Corp paycheck', type: 'income', amount: 3200, accountId: 'acct-checking', category: 'Salary', frequency: 'biweekly', nextDate: addDays(today, 4) },
  ]

  const hist = (start: number, end: number, n = 6) => Array.from({ length: n }, (_, i) => ({ date: addMonths(today, i - (n - 1)), value: Math.round(start + ((end - start) * i) / (n - 1)) }))
  d.assets = [
    { id: 'as1', name: 'Index fund', kind: 'fund', value: 18400, costBasis: 15200, growth: 7, monthlyAdd: 300, color: '#3f7cac', notes: '', history: hist(15900, 18400) },
    { id: 'as2', name: 'Retirement account', kind: 'retirement', value: 42600, costBasis: 36000, growth: 6, monthlyAdd: 450, color: '#4b8f4e', notes: '', history: hist(39200, 42600) },
    { id: 'as3', name: 'Crypto', kind: 'crypto', value: 1900, costBasis: 1500, growth: 4, monthlyAdd: 0, color: '#d98a1f', notes: '', history: hist(2300, 1900) },
    { id: 'as4', name: 'Car', kind: 'vehicle', value: 11200, costBasis: 17500, growth: -9, monthlyAdd: 0, color: '#8c5ba6', notes: '', history: hist(12600, 11200) },
  ]
  d.loans = [
    { id: 'ln1', name: 'Car loan', kind: 'auto', principal: 14000, balance: 7350, apr: 5.9, payment: 310, extra: 0, dueDay: 12, color: '#c24d6b', notes: '', payments: [] },
    { id: 'ln2', name: 'Student loan', kind: 'student', principal: 22000, balance: 14800, apr: 4.5, payment: 240, extra: 0, dueDay: 20, color: '#3f7cac', notes: '', payments: [] },
  ]
  d.netWorth = Array.from({ length: 10 }, (_, i) => ({ id: `nw${i}`, date: addDays(today, -7 * (9 - i)), assets: 96150 - (9 - i) * 640, debts: 23100 + (9 - i) * 215 }))

  // ---- Meals
  d.recipes = [
    { id: 'r1', name: 'Overnight oats', servings: 1, calories: 380, protein: 18, tags: ['breakfast', 'quick'], ingredients: ['1/2 cup rolled oats', '1/2 cup milk', '1/2 cup Greek yogurt', '1 tbsp chia seeds', '1 banana'], instructions: 'Mix everything in a jar, refrigerate overnight, top with fruit.' },
    { id: 'r2', name: 'Chicken burrito bowl', servings: 2, calories: 640, protein: 45, tags: ['lunch', 'meal prep'], ingredients: ['2 chicken breasts', '1 cup rice', '1 can black beans', '1 avocado', 'Salsa', 'Lime'], instructions: 'Cook rice and chicken, assemble bowls, top with beans, avocado and salsa.' },
    { id: 'r3', name: 'Veggie stir-fry', servings: 2, calories: 520, protein: 22, tags: ['dinner', 'vegetarian'], ingredients: ['1 block tofu', 'Broccoli', '2 bell peppers', 'Soy sauce', 'Garlic', '1 cup rice'], instructions: 'Crisp the tofu, stir-fry the veg with garlic and soy, serve over rice.' },
    { id: 'r4', name: 'Salmon & potatoes', servings: 2, calories: 710, protein: 42, tags: ['dinner'], ingredients: ['2 salmon fillets', '500g baby potatoes', 'Asparagus', 'Lemon', 'Olive oil'], instructions: 'Roast potatoes 20 min, add salmon and asparagus for 12 more.' },
    { id: 'r5', name: 'Greek yogurt & berries', servings: 1, calories: 220, protein: 20, tags: ['snack', 'quick'], ingredients: ['1 cup Greek yogurt', '1/2 cup berries', 'Honey'] },
  ]
  const slots = d.settings.mealSlots
  const week = Array.from({ length: 7 }, (_, i) => addDays(mondayThisWeek, i))
  d.mealPlan = []
  week.forEach((date, i) => {
    const push = (slot: string, recipeId: string) => {
      const rec = d.recipes.find((x) => x.id === recipeId)!
      d.mealPlan.push({ id: 'mp' + d.mealPlan.length, date, slot, recipeId, title: rec.name, calories: rec.calories, eaten: date < today })
    }
    push(slots[0], 'r1')
    push(slots[1], 'r2')
    push(slots[2], i % 2 ? 'r3' : 'r4')
    if (i % 2 === 0) push(slots[3], 'r5')
  })
  d.grocery = [
    { id: 'g1', text: 'Oats', done: false },
    { id: 'g2', text: 'Chicken breasts', done: false },
    { id: 'g3', text: 'Avocados (3)', done: true },
  ]

  // ---- Fitness
  d.routines = [
    { id: 'ro1', name: 'Push day', exercises: ['Bench press', 'Overhead press', 'Incline dumbbell press', 'Triceps pushdown'] },
    { id: 'ro2', name: 'Pull day', exercises: ['Deadlift', 'Pull-ups', 'Barbell row', 'Biceps curl'] },
    { id: 'ro3', name: 'Leg day', exercises: ['Squat', 'Romanian deadlift', 'Lunges', 'Calf raise'] },
    { id: 'ro4', name: 'Easy run', exercises: [] },
  ]
  d.routineSchedule = { 1: 'ro1', 2: 'ro4', 3: 'ro2', 5: 'ro3' }
  const workouts: Workout[] = []
  for (let i = 1; i <= 28; i++) {
    const date = addDays(today, -i)
    const rid = d.routineSchedule[weekday(date)]
    if (!rid || r() < 0.15) continue
    const ro = d.routines.find((x) => x.id === rid)!
    const progress = (28 - i) / 28
    workouts.push({
      id: 'w' + workouts.length,
      date,
      name: ro.name,
      kind: ro.exercises.length ? 'Strength' : 'Run',
      duration: ro.exercises.length ? 50 + Math.round(r() * 15) : 35,
      distance: ro.exercises.length ? undefined : dist(5 + Math.round(r() * 20) / 10),
      exercises: ro.exercises.map((name, n) => ({
        id: 'x' + workouts.length + n,
        name,
        sets: Array.from({ length: 3 }, () => ({ reps: 8 + Math.floor(r() * 3), weight: heavy(40 + n * 5 + progress * 10) })),
      })),
    })
  }
  d.workouts = workouts
  d.metrics = Array.from({ length: 9 }, (_, i) => ({
    id: 'm' + i,
    date: addDays(today, -7 * (8 - i)),
    weight: Math.round((82 - i * 0.4 + (r() - 0.5)) * (lb ? 2.20462 : 1) * 10) / 10,
  }))

  // ---- Habits & daily logs
  d.habits = [
    { id: 'habit-vitamins', name: 'Take vitamins', icon: '💊', color: '#d98a1f', days: [0, 1, 2, 3, 4, 5, 6], category: 'habits-morning' },
    { id: 'habit-read', name: 'Read 20 minutes', icon: '📖', color: '#8c5ba6', days: [0, 1, 2, 3, 4, 5, 6], category: 'habits-evening' },
    { id: 'habit-move', name: 'Move your body', icon: '🏃', color: '#4b8f4e', days: [0, 1, 2, 3, 4, 5, 6], category: 'habits-afternoon' },
    { id: 'habit-tidy', name: '10-minute tidy', icon: '🧹', color: '#d98a1f', days: [1, 2, 3, 4, 5], category: 'habits-evening' },
  ]
  d.habitLogs = {}
  for (const h of d.habits) {
    d.habitLogs[h.id] = []
    for (let i = 1; i <= 40; i++) {
      const date = addDays(today, -i)
      if (h.days.includes(weekday(date)) && r() < 0.78) d.habitLogs[h.id].push(date)
    }
  }
  d.days = {}
  for (let i = 1; i <= 10; i++) {
    d.days[addDays(today, -i)] = {
      mood: 2 + Math.floor(r() * 4),
      energy: 2 + Math.floor(r() * 4),
      sleep: Math.round((6 + r() * 2.5) * 2) / 2,
      water: 4 + Math.floor(r() * 6),
      journal: i === 1 ? 'Good, steady day. Finished the report early and went for a long walk after dinner.' : undefined,
    }
  }
  d.days[today] = { focus: 'Finish the report and book flights', water: 3 }

  d.habits[1].remindAt = '20:00'
  d.reminders = [
    { id: 'rm1', title: 'Take vitamins', date: addDays(today, -30), time: '08:30', repeat: 'daily', category: 'reminders-morning' },
    { id: 'rm2', title: 'Water the plants', date: addDays(today, -14), time: '18:00', repeat: 'weekly', category: 'reminders-evening' },
    { id: 'rm3', title: 'Call Mom back', date: addDays(today, 1), time: '18:30', repeat: 'none', category: 'reminders-evening' },
    { id: 'rm4', title: 'Submit expense report', date: addDays(today, 3), time: '10:00', repeat: 'none', notes: 'Attach the receipts from the trip', category: 'reminders-morning' },
  ]

  // ---- Goals
  d.goals = [
    {
      id: 'go1',
      title: 'Run a half marathon',
      area: 'Fitness',
      description: 'Autumn race. Build up gradually.',
      target: addMonths(today, 5),
      progress: 0,
      status: 'active',
      milestones: [
        { id: 'm1', text: 'Run 5k without stopping', done: true },
        { id: 'm2', text: 'Run 10k', done: true },
        { id: 'm3', text: 'Run 15k', done: false },
        { id: 'm4', text: 'Register for the race', done: false },
      ],
    },
    { id: 'go2', title: 'Build the emergency fund', area: 'Money', target: addMonths(today, 4), progress: 80, status: 'active', milestones: [] },
    {
      id: 'go3',
      title: 'Read 24 books this year',
      area: 'Growth',
      progress: 0,
      status: 'active',
      milestones: Array.from({ length: 6 }, (_, i) => ({ id: 'rb' + i, text: `${(i + 1) * 4} books`, done: i < 4 })),
    },
  ]

  // ---- Notes
  d.notes = [
    {
      id: 'n1',
      category: 'notes-personal',
      title: 'Welcome to Life',
      icon: '👋',
      pinned: true,
      updatedAt: Date.now(),
      body: `# Welcome to Life\n\nThis is a sample note. Everything in Life stays on your device and nothing is uploaded.\n\n## Make it yours\n- Turn parts of Life on or off in *Settings*\n- Rearrange the Today screen with *Customize*\n- Build your own trackers with **Collections** (books, plants, gift ideas…)\n\n## Handy to know\n- [x] Press Ctrl/⌘ + K to search or jump anywhere\n- [ ] Add your first event in the Calendar\n- [ ] Make a backup from Settings\n\n> Notes support markdown: headings, lists, checkboxes, **bold**, *italic*, \`code\` and [links](https://example.com).`,
    },
    { id: 'n2', title: 'Gift ideas', category: 'notes-personal', icon: '🎁', updatedAt: Date.now() - 86400000, body: "## Mom\n- Pottery class voucher\n- Herb garden kit\n\n## Sam\n- Trail running shoes\n- Good coffee beans" },
  ]

  // ---- Custom collection
  d.collections = [
    {
      id: 'col-books',
      name: 'Reading list',
      icon: '📚',
      view: 'board',
      groupBy: 'f-status',
      fields: [
        { id: 'f-title', name: 'Title', type: 'text' },
        { id: 'f-author', name: 'Author', type: 'text' },
        { id: 'f-status', name: 'Status', type: 'select', options: ['Want to read', 'Reading', 'Finished'] },
        { id: 'f-rating', name: 'Rating', type: 'rating' },
        { id: 'f-genre', name: 'Genre', type: 'multiselect', options: ['Fiction', 'Non-fiction', 'Sci-fi', 'Biography'] },
      ],
    },
  ]
  let bookN = 0
  const book = (title: string, author: string, status: string, rating?: number, genre: string[] = []) => ({
    id: 'row' + bookN++,
    collectionId: 'col-books',
    createdAt: Date.now(),
    values: { 'f-title': title, 'f-author': author, 'f-status': status, 'f-rating': rating, 'f-genre': genre },
  })
  d.rows = [
    book('Project Hail Mary', 'Andy Weir', 'Finished', 5, ['Sci-fi', 'Fiction']),
    book('Atomic Habits', 'James Clear', 'Finished', 4, ['Non-fiction']),
    book('Educated', 'Tara Westover', 'Reading', undefined, ['Biography']),
    book('The Overstory', 'Richard Powers', 'Want to read', undefined, ['Fiction']),
    book('Born to Run', 'Christopher McDougall', 'Want to read', undefined, ['Non-fiction']),
  ]

  return d
}
