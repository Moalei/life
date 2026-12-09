import type { IconName } from '../components/Icon'
import type { ModuleId } from '../types'

export interface NavItem {
  id: ModuleId | 'home'
  path: string
  label: string
  icon: IconName
  /** Section color, used for icon tiles, charts and highlights on that page */
  color: string
  group: 'plan' | 'grow' | 'admin'
  /** the letter that follows G in the keyboard shortcut for this page */
  key: string
}

export const NAV: NavItem[] = [
  { id: 'home', path: '/', label: 'Today', icon: 'home', color: '#cb492c', group: 'plan', key: 'h' },
  { id: 'calendar', path: '/calendar', label: 'Calendar', icon: 'calendar', color: '#3f7cac', group: 'plan', key: 'c' },
  { id: 'reminders', path: '/reminders', label: 'Reminders', icon: 'bell', color: '#d98a1f', group: 'plan', key: 'r' },
  { id: 'tasks', path: '/tasks', label: 'Tasks', icon: 'tasks', color: '#2b8a82', group: 'plan', key: 't' },
  { id: 'habits', path: '/habits', label: 'Habits', icon: 'repeat', color: '#8c5ba6', group: 'grow', key: 'b' },
  { id: 'goals', path: '/goals', label: 'Goals', icon: 'target', color: '#c24d6b', group: 'grow', key: 'g' },
  { id: 'journal', path: '/journal', label: 'Journal', icon: 'journal', color: '#a07a3a', group: 'grow', key: 'j' },
  { id: 'notes', path: '/notes', label: 'Notes', icon: 'note', color: '#667a92', group: 'grow', key: 'n' },
  { id: 'review', path: '/review', label: 'Review', icon: 'trend', color: '#7d8f3a', group: 'grow', key: 'w' },
  { id: 'finance', path: '/finance', label: 'Money', icon: 'wallet', color: '#4b8f4e', group: 'admin', key: 'm' },
  { id: 'meals', path: '/meals', label: 'Meals', icon: 'meals', color: '#d9692b', group: 'admin', key: 'e' },
  { id: 'fitness', path: '/fitness', label: 'Fitness', icon: 'fitness', color: '#3a62c9', group: 'admin', key: 'f' },
]

export const GROUP_LABEL: Record<NavItem['group'], string> = { plan: 'Plan', grow: 'Reflect & grow', admin: 'Look after' }

export const COLLECTION_COLOR = '#7a6a55'
export const SETTINGS_COLOR = '#6c6252'

/** Color for whatever page is at `path` (falls back to the user's accent) */
export const colorForPath = (path: string): string | undefined => {
  if (path.startsWith('/c/')) return COLLECTION_COLOR
  if (path.startsWith('/settings')) return SETTINGS_COLOR
  const hit = NAV.find((n) => n.path !== '/' && path.startsWith(n.path))
  return hit?.color
}
