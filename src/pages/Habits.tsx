import { useState } from 'react'
import { useStore } from '../store'
import type { Habit } from '../types'
import { Card, Check, Empty, Field, IconPicker, Modal, PageHeader, Progress, Swatches, cx } from '../components/ui'
import { DAY_NAMES, addDays, fmtShort, weekday } from '../lib/date'
import { COLORS, habitDue, habitStreak, useToday } from '../lib/hooks'
import { Icon } from '../components/Icon'
import { ask } from '../lib/dialog'

export default function HabitsPage() {
  const { habits, habitLogs } = useStore()
  const toggle = useStore((s) => s.toggleHabit)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const today = useToday()
  const [edit, setEdit] = useState<Habit | 'new' | null>(null)
  const blank = (): Omit<Habit, 'id'> => ({ name: '', icon: '⭐', color: COLORS[0], days: [0, 1, 2, 3, 4, 5, 6] })
  const [draft, setDraft] = useState<Omit<Habit, 'id'>>(blank())
  const active = habits.filter((h) => !h.archived)
  const archived = habits.filter((h) => h.archived)
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))

  const dueToday = active.filter((h) => habitDue(h, today))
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
        subtitle={dueToday.length ? `${doneToday} of ${dueToday.length} done today` : 'Build routines that stick.'}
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
      {active.length === 0 ? (
        <Card>
          <Empty art="sprout" title="No habits yet" text="Start with one small thing you can do every day." />
        </Card>
      ) : (
        <Card pad={false}>
          <div className="table-wrap">
            <table className="table habit-table">
              <thead>
                <tr>
                  <th>Habit</th>
                  <th>Streak</th>
                  <th>30d</th>
                  {days.map((d) => (
                    <th key={d} className={cx('center', d === today && 'today-col')} title={fmtShort(d)}>
                      <div>{DAY_NAMES[weekday(d)][0]}</div>
                      <div className="tiny">{d.slice(8)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {active.map((h) => (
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
                          {due || done ? <Check checked={done} color={h.color} onChange={() => toggle(h.id, d)} label={`${h.name} on ${d}`} /> : <span className="muted">·</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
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
                {DAY_NAMES.map((n, i) => (
                  <button
                    key={n}
                    type="button"
                    className={cx('btn btn-sm', draft.days.includes(i) && 'btn-primary')}
                    onClick={() => setDraft({ ...draft, days: draft.days.includes(i) ? draft.days.filter((x) => x !== i) : [...draft.days, i] })}
                  >
                    {n}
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
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

