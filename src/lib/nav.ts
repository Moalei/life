import type { IconName } from '../components/Icon'
import type { ModuleId } from '../types'

export interface NavItem {
  id: ModuleId | 'home'
  path: string
  label: string
  icon: IconName
  /** Section colour — used for icon tiles, charts and highlights on that page */
  color: string
  group: 'plan' | 'grow' | 'admin'
}

export const NAV: NavItem[] = [
  { id: 'home', path: '/', label: 'Today', icon: 'home', color: '#cb492c', group: 'plan' },
  { id: 'calendar', path: '/calendar', label: 'Calendar', icon: 'calendar', color: '#3f7cac', group: 'plan' },
  { id: 'reminders', path: '/reminders', label: 'Reminders', icon: 'bell', color: '#d98a1f', group: 'plan' },
  { id: 'tasks', path: '/tasks', label: 'Tasks', icon: 'tasks', color: '#2b8a82', group: 'plan' },
  { id: 'habits', path: '/habits', label: 'Habits', icon: 'repeat', color: '#8c5ba6', group: 'grow' },
  { id: 'goals', path: '/goals', label: 'Goals', icon: 'target', color: '#c24d6b', group: 'grow' },
  { id: 'journal', path: '/journal', label: 'Journal', icon: 'journal', color: '#a07a3a', group: 'grow' },
  { id: 'notes', path: '/notes', label: 'Notes', icon: 'note', color: '#667a92', group: 'grow' },
  { id: 'finance', path: '/finance', label: 'Money', icon: 'wallet', color: '#4b8f4e', group: 'admin' },
  { id: 'meals', path: '/meals', label: 'Meals', icon: 'meals', color: '#d9692b', group: 'admin' },
  { id: 'fitness', path: '/fitness', label: 'Fitness', icon: 'fitness', color: '#3a62c9', group: 'admin' },
]

export const GROUP_LABEL: Record<NavItem['group'], string> = { plan: 'Plan', grow: 'Reflect & grow', admin: 'Look after' }

export const COLLECTION_COLOR = '#7a6a55'
export const SETTINGS_COLOR = '#6c6252'

/** Colour for whatever page is at `path` (falls back to the user's accent) */
export const colorForPath = (path: string): string | undefined => {
  if (path.startsWith('/c/')) return COLLECTION_COLOR
  if (path.startsWith('/settings')) return SETTINGS_COLOR
  const hit = NAV.find((n) => n.path !== '/' && path.startsWith(n.path))
  return hit?.color
}
