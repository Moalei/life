import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Category, CategoryScope, ID } from '../types'
import { CATEGORY_SCOPES, matchesCategory, useCategories, type CategoryFilter } from '../lib/categories'
import { COLORS } from '../lib/hooks'
import { QuickAdd, Segmented, cx } from './ui'
import { Icon } from './Icon'
import { ask } from '../lib/dialog'

/** A small coloured label for an item's category (nothing when it has none) */
export function CategoryTag({ scope, id }: { scope: CategoryScope; id?: ID }) {
  const cats = useCategories(scope)
  const c = id ? cats.find((x) => x.id === id) : undefined
  if (!c) return null
  return (
    <span className="cat-tag" style={{ background: c.color + '22', color: c.color }}>
      {c.name}
    </span>
  )
}

/** Dropdown for choosing a category in a form */
export function CategorySelect({ scope, value, onChange }: { scope: CategoryScope; value?: ID; onChange: (id: ID | undefined) => void }) {
  const cats = useCategories(scope)
  return (
    <select value={cats.some((c) => c.id === value) ? value : ''} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">No category</option>
      {cats.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  )
}

/** A row of filter pills: All, each category, and (when needed) items without one */
export function CategoryChips({
  scope,
  value,
  onChange,
  items,
}: {
  scope: CategoryScope
  value: CategoryFilter
  onChange: (v: CategoryFilter) => void
  /** the items being filtered, so empty categories and "No category" only appear when useful */
  items: { category?: ID }[]
}) {
  const cats = useCategories(scope)
  if (cats.length === 0) return null
  const count = (f: CategoryFilter) => items.filter((i) => matchesCategory(f, i.category, cats)).length
  const hasNone = count('none') > 0 && items.length > count('none')
  const chip = (id: CategoryFilter, label: string, color?: string) => (
    <button key={id} type="button" className={cx('cat-chip', value === id && 'on')} onClick={() => onChange(id)} style={color ? ({ '--c': color } as React.CSSProperties) : undefined}>
      {color && <i />}
      {label} <span className="cat-count">{count(id)}</span>
    </button>
  )
  return (
    <div className="cat-chips" role="group" aria-label="Filter by category">
      {chip('all', 'All')}
      {cats.map((c) => chip(c.id, c.name, c.color))}
      {hasNone && chip('none', 'No category')}
    </div>
  )
}

const LIST_FOR_SCOPE = { habits: 'habits', reminders: 'reminders', events: 'events', notes: 'notes' } as const

/** Settings editor: rename, recolour, reorder, add and delete categories for each part of the app */
export function CategoriesEditor() {
  const [scope, setScope] = useState<CategoryScope>('habits')
  const all = useStore((s) => s.settings.categories)
  const patchSettings = useStore((s) => s.patchSettings)
  const items = useStore((s) => s[LIST_FOR_SCOPE[scope]]) as { id: ID; category?: ID }[]
  const update = useStore((s) => s.update)
  const cats = all[scope]
  const info = CATEGORY_SCOPES.find((s) => s.id === scope)!
  const save = (next: Category[]) => patchSettings({ categories: { ...all, [scope]: next } })
  const edit = (id: ID, patch: Partial<Category>) => save(cats.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const move = (i: number, dir: -1 | 1) => {
    const next = [...cats]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    save(next)
  }
  const remove = async (c: Category) => {
    const used = items.filter((i) => i.category === c.id)
    const ok = await ask({
      title: `Delete “${c.name}”?`,
      message: used.length ? `${used.length} ${used.length === 1 ? 'item uses' : 'items use'} it. They’ll stay, just without a category.` : 'Nothing uses this category.',
      confirm: 'Delete category',
      danger: true,
    })
    if (!ok) return
    used.forEach((i) => update(LIST_FOR_SCOPE[scope], i.id, { category: undefined } as never))
    save(cats.filter((x) => x.id !== c.id))
  }

  return (
    <div className="form">
      <p className="muted small">Group and filter things your own way. Each part of Life has its own list ({info.hint}).</p>
      <Segmented options={CATEGORY_SCOPES.map((s) => ({ id: s.id, label: s.label }))} value={scope} onChange={setScope} />
      <div className="list">
        {cats.map((c, i) => (
          <div key={c.id} className="list-item cat-row">
            <input type="color" className="cat-color" value={c.color} onChange={(e) => edit(c.id, { color: e.target.value })} aria-label={`Colour for ${c.name}`} />
            <input className="grow" defaultValue={c.name} key={c.id + c.name} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== c.name && edit(c.id, { name: e.target.value.trim() })} aria-label="Category name" />
            <span className="tiny muted">{items.filter((x) => x.category === c.id).length}</span>
            <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
            <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === cats.length - 1} aria-label="Move down">↓</button>
            <button className="icon-btn" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>
              <Icon name="trash" size={15} />
            </button>
          </div>
        ))}
        {cats.length === 0 && <p className="muted small">No categories yet. Add your first below.</p>}
      </div>
      <QuickAdd placeholder={`New ${info.noun} category…`} button="Add" onAdd={(name) => save([...cats, { id: uid(), name, color: COLORS[cats.length % COLORS.length] }])} />
    </div>
  )
}
