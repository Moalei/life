import { useState } from 'react'
import { useStore } from '../store'
import type { Habit } from '../types'
import { Card, Check, Empty, Field, IconPicker, Modal, PageHeader, Progress, Swatches, cx } from '../components/ui'
import { DAY_LETTERS, DAY_NAMES, addDays, fmtShort, weekOrder, weekday } from '../lib/date'
import { COLORS, habitDue, habitStreak, useCheckHabit, useToday } from '../lib/hooks'
import { Icon } from '../components/Icon'
import { ask } from '../lib/dialog'
import { CategoryChips, CategorySelect } from '../components/Categories'
import { groupByCategory, matchesCategory, useCategories, type CategoryFilter } from '../lib/categories'

// today is the last column, so the grid opens scrolled to it
const showToday = (el: HTMLDivElement | null) => {
  if (el) el.scrollLeft = el.scrollWidth
}

export default function HabitsPage() {
  const { habits, habitLogs } = useStore()
  const weekStart = useStore((s) => s.settings.weekStart)
  const check = useCheckHabit()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const today = useToday()
  const [edit, setEdit] = useState<Habit | 'new' | null>(null)
  const cats = useCategories('habits')
  const [filter, setFilter] = useState<CategoryFilter>('all')
  const blank = (): Omit<Habit, 'id'> => ({ name: '', icon: '⭐', color: COLORS[0], days: [0, 1, 2, 3, 4, 5, 6], category: cats.some((c) => c.id === filter) ? filter : undefined })
  const [draft, setDraft] = useState<Omit<Habit, 'id'>>(blank())
  const allActive = habits.filter((h) => !h.archived)
  const active = allActive.filter((h) => matchesCategory(filter, h.category, cats))
  const groups = filter === 'all' && cats.length > 0 ? groupByCategory(active, cats) : [{ cat: null, items: active }]
  const showHeads = groups.length > 1 || (groups[0]?.cat ?? null) !== null
  const archived = habits.filter((h) => h.archived)
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))

  const dueToday = allActive.filter((h) => habitDue(h, today))
  const doneToday = dueToday.filter((h) => habitLogs[h.id]?.includes(today)).length

  const rate = (h: Habit, n = 30) => {
    let due = 0
    let done = 0
    for (let i = 0; i < n; i++) {
      const d = addDays(today, -i)
      if (!habitDue(h, d)) continue
      due++
      if (habitLogs[h.id]?.includes(d)) done++
    }
    return due ? Math.round((done / due) * 100) : 0
  }

  return (
    <div>
      <PageHeader
        title="Habits"
        icon="repeat"
        subtitle={dueToday.length ? `${doneToday} of ${dueToday.length} done today` : allActive.length ? 'Nothing due today.' : 'Track the things you repeat.'}
        actions={
          <button
            className="btn btn-primary"
            onClick={() => {
              setDraft(blank())
              setEdit('new')
            }}
          >
            + Habit
          </button>
        }
      />
      {allActive.length > 0 && <CategoryChips scope="habits" value={filter} onChange={setFilter} items={allActive} />}
      {allActive.length === 0 ? (
        <Card>
          <Empty art="sprout" title="No habits yet" text="Start with one small thing you can do every day." />
        </Card>
      ) : (
        <Card pad={false}>
          <div className="table-wrap" ref={showToday}>
            <table className="table habit-table">
              <thead>
                <tr>
                  <th>Habit</th>
                  <th>Streak</th>
                  <th>30d</th>
                  {days.map((d) => (
                    <th key={d} className={cx('center', d === today && 'today-col')} title={fmtShort(d)}>
                      <div>{DAY_LETTERS[weekday(d)]}</div>
                      <div className="tiny">{d.slice(8)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.flatMap(({ cat, items }) => [
                  showHeads && (
                    <tr key={'head-' + (cat?.id ?? 'none')} className="cat-head-row">
                      <td colSpan={3 + days.length}>
                        <span className="cat-group-head" style={{ ['--c' as string]: cat?.color ?? 'var(--muted)', margin: 0 }}>
                          <i /> {cat?.name ?? 'No category'}
                        </span>
                      </td>
                    </tr>
                  ),
                  ...items.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <button className="habit-name" onClick={() => { setDraft({ ...h }); setEdit(h) }}>
                        <span>{h.icon}</span> {h.name}
                      </button>
                    </td>
                    <td className="strong"><span className="streak"><Icon name="flame" size={15} /> {habitStreak(h, habitLogs[h.id] ?? [], today)}</span></td>
                    <td style={{ minWidth: 80 }}>
                      <div className="tiny muted">{rate(h)}%</div>
                      <Progress value={rate(h)} color={h.color} height={5} />
                    </td>
                    {days.map((d) => {
                      const due = habitDue(h, d)
                      const done = habitLogs[h.id]?.includes(d) ?? false
                      return (
                        <td key={d} className={cx('center', d === today && 'today-col')}>
                          {due || done ? <Check checked={done} color={h.color} onChange={() => check(h, d)} label={`${h.name} on ${d}`} /> : <span className="muted">·</span>}
                        </td>
                      )
                    })}
                  </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {archived.length > 0 && (
        <Card title="Archived" className="mt">
          <div className="row gap-s wrap">
            {archived.map((h) => (
              <button key={h.id} className="btn btn-sm" onClick={() => update('habits', h.id, { archived: false })}>
                {h.icon} {h.name} · restore
              </button>
            ))}
          </div>
        </Card>
      )}
      {edit && (
        <Modal
          title={edit === 'new' ? 'New habit' : 'Edit habit'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <>
                  <button
                    className="btn btn-danger spacer"
                    onClick={async () => {
                      if (await ask({ title: 'Delete this habit?', message: 'Its streaks and check-in history will be deleted too.', confirm: 'Delete habit', danger: true })) {
                        remove('habits', edit.id)
                        setEdit(null)
                      }
                    }}
                  >
                    Delete
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      update('habits', edit.id, { archived: true })
                      setEdit(null)
                    }}
                  >
                    Archive
                  </button>
                </>
              )}
              <button
                className="btn btn-primary"
                disabled={!draft.name.trim() || !draft.days.length}
                onClick={() => {
                  if (edit === 'new') add('habits', { ...draft, name: draft.name.trim() })
                  else update('habits', edit.id, { ...draft, name: draft.name.trim() })
                  setEdit(null)
                }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Field label="Name">
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Meditate, stretch, journal…" />
            </Field>
            <Field label="Icon">
              <IconPicker value={draft.icon} onChange={(icon) => setDraft({ ...draft, icon })} />
            </Field>
            <Field label="Days">
              <div className="row gap-s wrap">
                {weekOrder(weekStart).map((i) => (
                  <button
                    key={i}
                    type="button"
                    className={cx('btn btn-sm', draft.days.includes(i) && 'btn-primary')}
                    aria-pressed={draft.days.includes(i)}
                    onClick={() => setDraft({ ...draft, days: draft.days.includes(i) ? draft.days.filter((x) => x !== i) : [...draft.days, i] })}
                  >
                    {DAY_NAMES[i]}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Reminder" hint="Get a nudge on these days if it isn’t done yet.">
              <div className="row gap-s">
                <input type="time" value={draft.remindAt ?? ''} onChange={(e) => setDraft({ ...draft, remindAt: e.target.value || undefined })} />
                {draft.remindAt && (
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft({ ...draft, remindAt: undefined })}>
                    Clear
                  </button>
                )}
              </div>
            </Field>
            <Field label="Category" hint="Group habits, e.g. Morning or Evening. Manage categories in Settings.">
              <CategorySelect scope="habits" value={draft.category} onChange={(category) => setDraft({ ...draft, category })} />
            </Field>
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
            <Field label="Notes">
              <textarea rows={2} value={draft.notes ?? ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value || undefined })} placeholder="Why it matters, how you’ll do it…" />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

