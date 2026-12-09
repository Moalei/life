import { useState } from 'react'
import { useStore } from '../store'
import type { DateStr, MealEntry, Recipe } from '../types'
import { Card, Check, Empty, Field, Modal, PageHeader, Progress, QuickAdd, TagInput, Tabs, cx } from '../components/ui'
import { addDays, fmtShort, todayStr, weekDays, DAY_NAMES, weekday, parse } from '../lib/date'
import { Icon } from '../components/Icon'

type Tab = 'plan' | 'recipes' | 'grocery'

export default function MealsPage() {
  const [tab, setTab] = useState<Tab>('plan')
  const mealPlan = useStore((s) => s.mealPlan)
  const recipes = useStore((s) => s.recipes)
  const weekStart = useStore((s) => s.settings.weekStart)
  const week = weekDays(todayStr(), weekStart)
  const planned = mealPlan.filter((m) => week.includes(m.date)).length
  return (
    <div>
      <PageHeader title="Meals" icon="meals" subtitle={`${planned} meal${planned === 1 ? '' : 's'} planned this week · ${recipes.length} recipe${recipes.length === 1 ? '' : 's'} saved`} />
      <Tabs<Tab>
        tabs={[
          { id: 'plan', label: 'Meal plan' },
          { id: 'recipes', label: 'Recipes' },
          { id: 'grocery', label: 'Grocery list' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'plan' && <Plan />}
      {tab === 'recipes' && <Recipes />}
      {tab === 'grocery' && <Grocery />}
    </div>
  )
}

function MealModal({ entry, date, slot, onClose }: { entry?: MealEntry; date?: DateStr; slot?: string; onClose: () => void }) {
  const { recipes, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [m, setM] = useState<Omit<MealEntry, 'id'>>(entry ?? { date: date ?? todayStr(), slot: slot ?? settings.mealSlots[0], title: '', eaten: false })
  const pick = (id: string) => {
    const r = recipes.find((x) => x.id === id)
    setM(r ? { ...m, recipeId: r.id, title: r.name, calories: r.calories } : { ...m, recipeId: undefined })
  }
  const save = () => {
    if (!m.title.trim()) return
    if (entry) update('mealPlan', entry.id, { ...m, title: m.title.trim() })
    else add('mealPlan', { ...m, title: m.title.trim() })
    onClose()
  }
  return (
    <Modal
      title={entry ? 'Edit meal' : 'Plan a meal'}
      onClose={onClose}
      footer={
        <>
          {entry && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('mealPlan', entry.id)
                onClose()
              }}
            >
              Remove
            </button>
          )}
          <button className="btn btn-primary" disabled={!m.title.trim()} onClick={save}>
            Save
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="form-row">
          <Field label="Day">
            <input type="date" value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} />
          </Field>
          <Field label="Meal">
            <select value={m.slot} onChange={(e) => setM({ ...m, slot: e.target.value })}>
              {[...new Set([...settings.mealSlots, m.slot])].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        {recipes.length > 0 && (
          <Field label="From a recipe">
            <select value={m.recipeId ?? ''} onChange={(e) => pick(e.target.value)}>
              <option value="">— Custom meal —</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="form-row">
          <Field label="Name">
            <input autoFocus value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} placeholder="Leftover pasta" />
          </Field>
          <Field label="Calories">
            <input type="number" min={0} value={m.calories ?? ''} onChange={(e) => setM({ ...m, calories: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}

function Plan() {
  const { mealPlan, recipes, grocery, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const [cursor, setCursor] = useState(todayStr())
  const [modal, setModal] = useState<{ entry?: MealEntry; date?: DateStr; slot?: string } | null>(null)
  const [toast, setToast] = useState('')
  const days = weekDays(cursor, settings.weekStart)
  const today = todayStr()
  const note = (t: string) => {
    setToast(t)
    setTimeout(() => setToast(''), 2500)
  }

  const weekEntries = mealPlan.filter((m) => days.includes(m.date))

  const buildGroceries = () => {
    const have = new Set(grocery.map((g) => g.text.toLowerCase()))
    let n = 0
    for (const m of weekEntries) {
      const r = recipes.find((x) => x.id === m.recipeId)
      for (const ing of r?.ingredients ?? []) {
        const key = ing.trim().toLowerCase()
        if (!key || have.has(key)) continue
        have.add(key)
        add('grocery', { text: ing.trim(), done: false })
        n++
      }
    }
    note(n ? `Added ${n} item${n > 1 ? 's' : ''} to your grocery list` : 'Nothing new to add')
  }

  const copyLastWeek = () => {
    const prev = days.map((d) => addDays(d, -7))
    let n = 0
    for (const m of mealPlan.filter((x) => prev.includes(x.date))) {
      const target = addDays(m.date, 7)
      if (mealPlan.some((x) => x.date === target && x.slot === m.slot && x.title === m.title)) continue
      add('mealPlan', { ...m, date: target, eaten: false })
      n++
    }
    note(n ? `Copied ${n} meals from last week` : 'Nothing to copy')
  }

  return (
    <div className="stack">
      <div className="row gap wrap">
        <button className="btn btn-sm" onClick={() => setCursor(addDays(cursor, -7))}>
          <Icon name="chevL" size={16} />
        </button>
        <strong>
          {fmtShort(days[0])} – {fmtShort(days[6])}
        </strong>
        <button className="btn btn-sm" onClick={() => setCursor(addDays(cursor, 7))}>
          <Icon name="chevR" size={16} />
        </button>
        <button className="btn btn-sm btn-ghost" onClick={() => setCursor(today)}>
          This week
        </button>
        <div className="grow" />
        <button className="btn" onClick={copyLastWeek}>
          <Icon name="copy" size={15} /> Copy last week
        </button>
        <button className="btn btn-primary" onClick={buildGroceries}>
          <Icon name="cart" size={15} /> Add week’s ingredients to grocery list
        </button>
      </div>
      <div className="meal-grid">
        {days.map((d) => {
          const entries = mealPlan.filter((m) => m.date === d)
          const cals = entries.reduce((s, m) => s + (m.calories ?? 0), 0)
          return (
            <div key={d} className={cx('card meal-day', d === today && 'today')}>
              <div className="meal-day-head">
                <div>
                  <strong>{DAY_NAMES[weekday(d)]}</strong> <span className="muted small">{parse(d).getDate()}</span>
                </div>
                <span className="tiny muted">{cals ? `${cals} kcal` : ''}</span>
              </div>
              {cals > 0 && <Progress value={(cals / settings.calorieGoal) * 100} height={4} color={cals > settings.calorieGoal * 1.1 ? 'var(--warn)' : 'var(--ok)'} />}
              {settings.mealSlots.map((slot) => {
                const items = entries.filter((m) => m.slot === slot)
                return (
                  <div key={slot} className="meal-slot">
                    <div className="row between">
                      <span className="tiny muted strong">{slot.toUpperCase()}</span>
                      <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => setModal({ date: d, slot })} aria-label={`Add ${slot}`}>
                        +
                      </button>
                    </div>
                    {items.map((m) => (
                      <div key={m.id} className="meal-item" onClick={() => setModal({ entry: m })}>
                        <Check checked={!!m.eaten} onChange={() => update('mealPlan', m.id, { eaten: !m.eaten })} label="Mark eaten" />
                        <span className={cx('grow truncate small', m.eaten && 'done')}>{m.title}</span>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      {toast && <div className="toast">{toast}</div>}
      {modal && <MealModal {...modal} onClose={() => setModal(null)} />}
    </div>
  )
}

function Recipes() {
  const { recipes } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [edit, setEdit] = useState<Recipe | 'new' | null>(null)
  const [view, setView] = useState<Recipe | null>(null)
  const blank = (): Omit<Recipe, 'id'> => ({ name: '', servings: 2, tags: [], ingredients: [], instructions: '' })
  const [draft, setDraft] = useState<Omit<Recipe, 'id'>>(blank())
  const [ingText, setIngText] = useState('')
  const tags = [...new Set(recipes.flatMap((r) => r.tags))]
  const list = recipes.filter((r) => (!q || (r.name + r.ingredients.join(' ')).toLowerCase().includes(q.toLowerCase())) && (!tag || r.tags.includes(tag)))

  const open = (r: Recipe | 'new') => {
    const d = r === 'new' ? blank() : { ...r }
    setDraft(d)
    setIngText(d.ingredients.join('\n'))
    setEdit(r)
    setView(null)
  }
  const save = () => {
    const data = { ...draft, name: draft.name.trim(), ingredients: ingText.split('\n').map((l) => l.trim()).filter(Boolean) }
    if (!data.name) return
    if (edit === 'new') add('recipes', data)
    else if (edit) update('recipes', edit.id, data)
    setEdit(null)
  }

  return (
    <div className="stack">
      <div className="row gap wrap">
        <input style={{ width: 220 }} placeholder="Search recipes or ingredients…" value={q} onChange={(e) => setQ(e.target.value)} />
        {tags.length > 0 && (
          <select style={{ width: 150 }} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        <div className="grow" />
        <button className="btn btn-primary" onClick={() => open('new')}>
          + Recipe
        </button>
      </div>
      {list.length === 0 ? (
        <Card>
          <Empty art="plate" title="No recipes yet" text="Save your go-to meals with ingredients to feed the planner and grocery list." />
        </Card>
      ) : (
        <div className="grid-3">
          {list.map((r) => (
            <Card key={r.id} className="recipe">
              <div style={{ cursor: 'pointer' }} onClick={() => setView(r)}>
                <strong>{r.name}</strong>
                <div className="row gap-s wrap" style={{ margin: '8px 0' }}>
                  {r.calories && <span className="chip">{r.calories} kcal</span>}
                  {r.protein && <span className="chip">{r.protein}g protein</span>}
                  <span className="chip">serves {r.servings}</span>
                </div>
                <div className="row gap-s wrap">
                  {r.tags.map((t) => (
                    <span key={t} className="chip" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      {t}
                    </span>
                  ))}
                </div>
                <p className="muted small truncate" style={{ marginTop: 8 }}>
                  {r.ingredients.length} ingredients
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
      {view && (
        <Modal
          title={view.name}
          onClose={() => setView(null)}
          footer={
            <>
              <button
                className="btn btn-danger spacer"
                onClick={() => {
                  remove('recipes', view.id)
                  setView(null)
                }}
              >
                Delete
              </button>
              <button className="btn" onClick={() => open(view)}>
                Edit
              </button>
            </>
          }
        >
          <div className="stack">
            <div className="row gap-s wrap">
              {view.calories && <span className="chip">{view.calories} kcal</span>}
              {view.protein && <span className="chip">{view.protein}g protein</span>}
              <span className="chip">serves {view.servings}</span>
            </div>
            <div>
              <h4>Ingredients</h4>
              <ul style={{ margin: '6px 0', paddingLeft: 20 }}>
                {view.ingredients.map((i, n) => (
                  <li key={n}>{i}</li>
                ))}
              </ul>
            </div>
            {view.instructions && (
              <div>
                <h4>Method</h4>
                <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, marginTop: 6 }}>{view.instructions}</p>
              </div>
            )}
          </div>
        </Modal>
      )}
      {edit && (
        <Modal
          title={edit === 'new' ? 'New recipe' : 'Edit recipe'}
          onClose={() => setEdit(null)}
          wide
          footer={
            <button className="btn btn-primary" disabled={!draft.name.trim()} onClick={save}>
              Save
            </button>
          }
        >
          <div className="form">
            <Field label="Name">
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="form-row">
              <Field label="Servings">
                <input type="number" min={1} value={draft.servings} onChange={(e) => setDraft({ ...draft, servings: Number(e.target.value) || 1 })} />
              </Field>
              <Field label="Calories / serving">
                <input type="number" min={0} value={draft.calories ?? ''} onChange={(e) => setDraft({ ...draft, calories: e.target.value ? Number(e.target.value) : undefined })} />
              </Field>
              <Field label="Protein (g)">
                <input type="number" min={0} value={draft.protein ?? ''} onChange={(e) => setDraft({ ...draft, protein: e.target.value ? Number(e.target.value) : undefined })} />
              </Field>
            </div>
            <Field label="Tags">
              <TagInput value={draft.tags} onChange={(tags) => setDraft({ ...draft, tags })} placeholder="breakfast, vegetarian…" />
            </Field>
            <Field label="Ingredients" hint="One per line">
              <textarea rows={6} value={ingText} onChange={(e) => setIngText(e.target.value)} />
            </Field>
            <Field label="Method">
              <textarea rows={5} value={draft.instructions ?? ''} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Grocery() {
  const { grocery } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const open = grocery.filter((g) => !g.done)
  const done = grocery.filter((g) => g.done)
  return (
    <div style={{ maxWidth: 640 }} className="stack">
      <QuickAdd placeholder="Add an item…" onAdd={(text) => add('grocery', { text, done: false })} />
      <Card
        title={`To buy (${open.length})`}
        actions={
          grocery.length > 0 && (
            <>
              {done.length > 0 && (
                <button className="btn btn-sm" onClick={() => done.forEach((g) => remove('grocery', g.id))}>
                  Clear checked
                </button>
              )}
              <button className="btn btn-sm btn-danger" onClick={() => grocery.forEach((g) => remove('grocery', g.id))}>
                Clear all
              </button>
            </>
          )
        }
      >
        {grocery.length === 0 && <Empty art="box" title="List is empty" text="Add items by hand, or build it from your meal plan." />}
        <div className="list">
          {[...open, ...done].map((g) => (
            <div key={g.id} className="list-item">
              <Check checked={g.done} onChange={() => update('grocery', g.id, { done: !g.done })} />
              <span className={cx('grow', g.done && 'done')}>{g.text}</span>
              <button className="icon-btn" onClick={() => remove('grocery', g.id)} aria-label="Remove">
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

