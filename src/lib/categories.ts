import type { Category, CategoryScope, ID } from '../types'
import { useStore } from '../store'

export const CATEGORY_SCOPES: { id: CategoryScope; label: string; noun: string; hint: string }[] = [
  { id: 'habits', label: 'Habits', noun: 'habit', hint: 'e.g. Morning, Afternoon, Evening' },
  { id: 'reminders', label: 'Reminders', noun: 'reminder', hint: 'e.g. Morning, Errands, Bills' },
  { id: 'events', label: 'Calendar', noun: 'event', hint: 'e.g. Work, Family, Health' },
  { id: 'notes', label: 'Notes', noun: 'note', hint: 'e.g. Ideas, Recipes, Reference' },
]

/** The categories for one part of the app, in the order you arranged them */
export const useCategories = (scope: CategoryScope): Category[] => useStore((s) => s.settings.categories[scope])

/** 'all' shows everything, 'none' shows what has no category, otherwise a category id */
export type CategoryFilter = 'all' | 'none' | ID

export const matchesCategory = (filter: CategoryFilter, category: ID | undefined, cats: Category[]) => {
  if (filter === 'all') return true
  const known = category && cats.some((c) => c.id === category) ? category : undefined
  return filter === 'none' ? !known : known === filter
}

/** The category an item belongs to (ignores ids that were deleted) */
export const categoryOf = (cats: Category[], id: ID | undefined) => (id ? cats.find((c) => c.id === id) : undefined)

/** Items split into one group per category (in your order), with anything uncategorised last */
export function groupByCategory<T extends { category?: ID }>(items: T[], cats: Category[]): { cat: Category | null; items: T[] }[] {
  const groups = cats.map((cat) => ({ cat: cat as Category | null, items: items.filter((i) => i.category === cat.id) }))
  const known = new Set(cats.map((c) => c.id))
  const rest = items.filter((i) => !i.category || !known.has(i.category))
  return [...groups, { cat: null, items: rest }].filter((g) => g.items.length > 0)
}

/** Sort so categories keep your order and uncategorised items come last */
export function sortByCategory<T extends { category?: ID }>(items: T[], cats: Category[]): T[] {
  const rank = (i: T) => {
    const n = cats.findIndex((c) => c.id === i.category)
    return n < 0 ? cats.length : n
  }
  return [...items].sort((a, b) => rank(a) - rank(b))
}
