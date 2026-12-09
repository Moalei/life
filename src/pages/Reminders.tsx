import { useMemo, useState } from 'react'
import { useStore } from '../store'
import type { DateStr, Reminder, Repeat } from '../types'
import { Card, Check, Empty, Field, Modal, PageHeader, Segmented, cx } from '../components/ui'
import { CategoryChips, CategorySelect, CategoryTag } from '../components/Categories'
import { groupByCategory, matchesCategory, useCategories, type CategoryFilter } from '../lib/categories'
import { addDays, fmtLong, fmtTime, relativeDay, todayStr } from '../lib/date'
import { atTime, nextOccurrence } from '../lib/reminders'
import { describeQuick, parseQuick, quickDay } from '../lib/quick'
import { Icon } from '../components/Icon'

const nextHour = () => {
  const d = new Date()
  d.setHours(d.getHours() + 1, 0, 0, 0)
  return `${String(d.getHours()).padStart(2, '0')}:00`
}
const REPEAT_LABEL: Record<Repeat, string> = { none: '', daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' }

function ReminderModal({ reminder, onClose }: { reminder?: Reminder; onClose: () => void }) {
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [r, setR] = useState<Omit<Reminder, 'id'>>(reminder ?? { title: '', date: todayStr(), time: nextHour(), repeat: 'none' })
  const save = () => {
    if (!r.title.trim()) return
    const data = { ...r, title: r.title.trim(), done: false }
    if (reminder) update('reminders', reminder.id, data)
    else add('reminders', data)
    onClose()
  }
  return (
    <Modal
      title={reminder ? 'Edit reminder' : 'New reminder'}
      onClose={onClose}
      footer={
        <>
          {reminder && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('reminders', reminder.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          <button className="btn btn-primary" disabled={!r.title.trim()} onClick={save}>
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
        <Field label="Remind me to…">
          <input autoFocus value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} placeholder="Call the plumber" />
        </Field>
        <div className="form-row">
          <Field label="Date">
            <input type="date" value={r.date} onChange={(e) => setR({ ...r, date: e.target.value })} />
          </Field>
          <Field label="Time">
            <input type="time" value={r.time} onChange={(e) => setR({ ...r, time: e.target.value })} required />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Repeats">
            <select value={r.repeat} onChange={(e) => setR({ ...r, repeat: e.target.value as Repeat })}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </Field>
          {r.repeat !== 'none' && (
            <Field label="Until (optional)">
              <input type="date" value={r.repeatUntil ?? ''} onChange={(e) => setR({ ...r, repeatUntil: e.target.value || undefined })} />
            </Field>
          )}
        </div>
        <Field label="Category" hint="Group reminders, e.g. Morning or Errands. Manage categories in Settings.">
          <CategorySelect scope="reminders" value={r.category} onChange={(category) => setR({ ...r, category })} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} value={r.notes ?? ''} onChange={(e) => setR({ ...r, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  )
}

const whenLabel = (date: DateStr, time: string) => `${relativeDay(date)} · ${fmtTime(time)}`

export default function RemindersPage() {
  const allReminders = useStore((s) => s.reminders)
  const cats = useCategories('reminders')
  const [filter, setFilter] = useState<CategoryFilter>('all')
  const [view, setView] = useState<'when' | 'category'>('when')
  const [newCat, setNewCat] = useState<string | undefined>(undefined)
  const reminders = useMemo(() => allReminders.filter((r) => matchesCategory(filter, r.category, cats)), [allReminders, filter, cats])
  const notifyOn = useStore((s) => s.settings.notify.enabled)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const [modal, setModal] = useState<{ reminder?: Reminder } | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayStr())
  const [time, setTime] = useState(nextHour())
  const weekStart = useStore((s) => s.settings.weekStart)
  const understood = useMemo(() => parseQuick(title, new Date(), weekStart), [title, weekStart])

  const now = Date.now()
  const groups = useMemo(() => {
    const oneOff = reminders.filter((r) => r.repeat === 'none')
    const pending = oneOff.filter((r) => !r.done).sort((a, b) => atTime(a.date, a.time) - atTime(b.date, b.time))
    return {
      overdue: pending.filter((r) => atTime(r.date, r.time) < now),
      upcoming: pending.filter((r) => atTime(r.date, r.time) >= now),
      repeating: reminders.filter((r) => r.repeat !== 'none').map((r) => ({ r, next: nextOccurrence(r, now) })).sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity)),
      done: oneOff.filter((r) => r.done).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    }
  }, [reminders, now])

  const upcomingOrder = (r: Reminder) => (r.repeat === 'none' ? atTime(r.date, r.time) : (nextOccurrence(r, now) ?? Infinity))
  const byCategory = useMemo(
    () => groupByCategory(reminders.filter((r) => !(r.repeat === 'none' && r.done)).sort((a, b) => upcomingOrder(a) - upcomingOrder(b)), cats),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reminders, cats, now],
  )
  const labelFor = (r: Reminder) =>
    r.repeat === 'none' ? whenLabel(r.date, r.time) : `${REPEAT_LABEL[r.repeat]} · ${fmtTime(r.time)}`

  const row = (r: Reminder, label: string, overdue = false) => (
    <div key={r.id} className="list-item clickable" onClick={() => setModal({ reminder: r })}>
      {r.repeat === 'none' ? <Check checked={!!r.done} onChange={() => update('reminders', r.id, { done: !r.done })} label="Mark done" /> : <span className="muted" style={{ display: 'inline-grid' }}><Icon name="repeat" size={16} /></span>}
      <div className="grow" style={{ minWidth: 0 }}>
        <div className={cx('truncate', r.done && 'done')}>{r.title} {view === 'when' && <CategoryTag scope="reminders" id={r.category} />}</div>
        {r.notes && <div className="tiny muted truncate">{r.notes}</div>}
      </div>
      <span className={cx('small', overdue ? 'neg' : 'muted')}>{label}</span>
    </div>
  )

  return (
    <div style={{ maxWidth: 820 }}>
      <PageHeader
        title="Reminders"
        icon="bell"
        subtitle={`${groups.upcoming.length + groups.overdue.length} waiting · notified while Life is open`}
        actions={
          <button className="btn btn-primary" onClick={() => setModal({})}>
            + Reminder
          </button>
        }
      />
      {!notifyOn && (
        <div className="notice mb">
          Notifications are turned off, so reminders won’t fire. <a href="#/settings">Turn them on in Settings</a>.
        </div>
      )}
      <Card className="mb">
        <form
          className="row gap wrap"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            // a date or time in the sentence wins over the pickers: "call mom tomorrow 5pm"
            add('reminders', { title: understood.title, date: understood.date ?? date, time: understood.time ?? time, repeat: 'none', category: newCat })
            setTitle('')
          }}
        >
          <input className="grow" style={{ minWidth: 200 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Remind me to… (try “call mom tomorrow 5pm”)" aria-label="Reminder text" />
          <input type="date" style={{ width: 150 }} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          <input type="time" style={{ width: 138 }} value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" required />
          {cats.length > 0 && (
            <select style={{ width: 140 }} value={newCat ?? ''} onChange={(e) => setNewCat(e.target.value || undefined)} aria-label="Category">
              <option value="">No category</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button className="btn btn-primary">Add</button>
        </form>
        {(understood.date || understood.time) && (
          <div className="quick-hint" style={{ marginLeft: 0 }}>
            Reminds you {describeQuick({ ...understood, labels: [], priority: undefined, time: understood.time ?? time, date: understood.date ?? date }, quickDay, fmtTime)}
          </div>
        )}
        <div className="row gap-s wrap" style={{ marginTop: 10 }}>
          <span className="tiny muted">Quick:</span>
          {[
            ['In 1 hour', () => { const d = new Date(Date.now() + 3600000); setDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); setTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`) }],
            ['This evening', () => { setDate(todayStr()); setTime('18:00') }],
            ['Tomorrow morning', () => { setDate(addDays(todayStr(), 1)); setTime('09:00') }],
            ['Next week', () => { setDate(addDays(todayStr(), 7)); setTime('09:00') }],
          ].map(([label, fn]) => (
            <button key={label as string} type="button" className="btn btn-sm" onClick={fn as () => void}>
              {label as string}
            </button>
          ))}
        </div>
      </Card>

      {allReminders.length > 0 && (
        <div className="row gap wrap" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <CategoryChips scope="reminders" value={filter} onChange={setFilter} items={allReminders} />
          {cats.length > 0 && <Segmented options={[{ id: 'when', label: 'By date' }, { id: 'category', label: 'By category' }]} value={view} onChange={setView} />}
        </div>
      )}

      {allReminders.length === 0 && (
        <Card>
          <Empty art="bell" title="Nothing to remember yet" text="Add one above, or set reminders on events, tasks and habits." />
        </Card>
      )}

      {view === 'category' && cats.length > 0 ? (
        <div className="stack" style={{ gap: 16 }}>
          {byCategory.map(({ cat, items }) => (
            <Card key={cat?.id ?? 'none'} title={<span className="cat-group-head" style={{ ['--c' as string]: cat?.color ?? 'var(--muted)', margin: 0 }}><i /> {cat?.name ?? 'No category'}</span>} pad={false}>
              <div className="list" style={{ padding: '4px 12px' }}>{items.map((r) => row(r, labelFor(r), r.repeat === 'none' && atTime(r.date, r.time) < now))}</div>
            </Card>
          ))}
        </div>
      ) : (
      <div className="stack" style={{ gap: 16 }}>
        {groups.overdue.length > 0 && (
          <Card title={<span className="neg">Past due</span>} pad={false}>
            <div className="list" style={{ padding: '4px 12px' }}>{groups.overdue.map((r) => row(r, whenLabel(r.date, r.time), true))}</div>
          </Card>
        )}
        {groups.upcoming.length > 0 && (
          <Card title="Upcoming" pad={false}>
            <div className="list" style={{ padding: '4px 12px' }}>{groups.upcoming.map((r) => row(r, whenLabel(r.date, r.time)))}</div>
          </Card>
        )}
        {groups.repeating.length > 0 && (
          <Card title="Repeating" pad={false}>
            <div className="list" style={{ padding: '4px 12px' }}>
              {groups.repeating.map(({ r, next }) =>
                row(r, `${REPEAT_LABEL[r.repeat]} · ${fmtTime(r.time)}${next ? ` · next ${new Date(next).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ' · ended'}`),
              )}
            </div>
          </Card>
        )}
        {groups.done.length > 0 && (
          <Card title="Done" pad={false}>
            <div className="list" style={{ padding: '4px 12px' }}>{groups.done.map((r) => row(r, fmtLong(r.date).split(',')[0]))}</div>
          </Card>
        )}
      </div>
      )}
      {modal && <ReminderModal reminder={modal.reminder} onClose={() => setModal(null)} />}
    </div>
  )
}
