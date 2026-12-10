import { CategoryTag } from '../components/Categories'
import { sortByCategory, useCategories } from '../lib/categories'
import { position } from '../lib/finance'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useStore } from '../store'
import type { ModuleId, Task, WidgetId } from '../types'
import { Card, Check, Empty, Progress, cx } from '../components/ui'
import { Icon } from '../components/Icon'
import { Ring } from '../components/charts'
import EventModal from '../components/EventModal'
import TaskModal from '../components/TaskModal'
import { TxModal } from './Finance'
import { WorkoutModal } from './Fitness'
import { Rating, WaterTracker } from './Journal'
import { addDays, diffDays, fmtHour, fmtShort, fmtTime, occursOn, parse, relativeDay, weekday } from '../lib/date'
import { NAV } from '../lib/nav'
import { PRIORITY, accountBalance, goalProgress, habitDue, habitStreak, monthTotals, useCheckHabit, useMoney, useToday } from '../lib/hooks'
import { useCalendarItems, type CalItem } from './Calendar'
import { toggleTask } from '../lib/actions'
import { atTime } from '../lib/reminders'
import { backupNow, daysSince } from '../lib/backup'
import { isComputerApp } from '../lib/platform'

type Modal = 'task' | 'event' | 'tx' | 'workout' | null

const WIDGET_MODULE: Partial<Record<WidgetId, ModuleId>> = {
  schedule: 'calendar',
  reminders: 'reminders',
  upcoming: 'calendar',
  tasks: 'tasks',
  habits: 'habits',
  health: 'journal',
  meals: 'meals',
  workout: 'fitness',
  money: 'finance',
  goals: 'goals',
  quicknote: 'notes',
}
/** Each widget wears its section's color */
const WIDGET_COLOR: Partial<Record<WidgetId, string>> = {
  schedule: '#3f7cac',
  upcoming: '#3f7cac',
  reminders: '#d98a1f',
  tasks: '#2b8a82',
  habits: '#8c5ba6',
  health: '#c24d6b',
  meals: '#d9692b',
  workout: '#3a62c9',
  money: '#4b8f4e',
  goals: '#c24d6b',
}

const NO_LAYERS = new Set<'tasks' | 'workouts' | 'bills'>(['tasks'])
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export default function Dashboard({ go }: { go: (p: string) => void }) {
  const settings = useStore((s) => s.settings)
  const patchSettings = useStore((s) => s.patchSettings)
  const loadDemo = useStore((s) => s.loadDemo)
  const tasks = useStore((s) => s.tasks)
  const habits = useStore((s) => s.habits)
  const habitLogs = useStore((s) => s.habitLogs)
  const reminders = useStore((s) => s.reminders)
  const isEmpty = useStore((s) => s.events.length + s.tasks.length + s.transactions.length + s.notes.length + s.workouts.length + s.mealPlan.length === 0)
  const today = useToday()
  const itemsFor = useCalendarItems(NO_LAYERS)
  const [modal, setModal] = useState<Modal>(null)
  const [name, setName] = useState(settings.name)
  const [picked, setPicked] = useState(settings.modules)
  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  // A plain-language summary of the day
  const summary = useMemo(() => {
    const items = itemsFor(today)
    const events = items.filter((i) => i.kind === 'event')
    const nowT = new Date().toTimeString().slice(0, 5)
    const next = events.find((e) => !e.allDay && e.start && e.start >= nowT)
    const open = tasks.filter((t) => !t.done && t.due && t.due <= today).length
    const habitsLeft = habits.filter((h) => !h.archived && habitDue(h, today) && !habitLogs[h.id]?.includes(today)).length
    const rem = reminders.filter((r) => (r.repeat === 'none' ? !r.done && r.date === today : occursOn({ ...r, endDate: undefined }, today))).length
    const bits = [
      events.length && plural(events.length, 'event'),
      open && `${plural(open, 'task')} due`,
      rem && plural(rem, 'reminder'),
      habitsLeft && `${plural(habitsLeft, 'habit')} to go`,
    ].filter(Boolean) as string[]
    if (bits.length) bits[0] = `Today: ${bits[0]}`
    const line = bits.length ? `${bits.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : 'A clear day. Nothing on the books.'
    return { line, next }
  }, [itemsFor, tasks, habits, habitLogs, reminders, today])

  const widgets: Record<WidgetId, ReactNode> = {
    focus: null, // lives in the hero
    schedule: <ScheduleWidget date={today} onAdd={() => setModal('event')} />,
    reminders: <RemindersWidget date={today} go={go} />,
    tasks: <TasksWidget date={today} onAdd={() => setModal('task')} go={go} />,
    habits: <HabitsWidget date={today} go={go} />,
    health: <HealthWidget date={today} />,
    meals: <MealsWidget date={today} go={go} />,
    workout: <WorkoutWidget date={today} onLog={() => setModal('workout')} go={go} />,
    money: <MoneyWidget date={today} onAdd={() => setModal('tx')} go={go} />,
    goals: <GoalsWidget go={go} />,
    upcoming: <UpcomingWidget date={today} go={go} />,
    quicknote: <QuickNoteWidget />,
  }
  const focusOn = settings.widgets.find((w) => w.id === 'focus')?.visible
  const stripOn = settings.modules.calendar && settings.widgets.find((w) => w.id === 'schedule')?.visible
  const showBackupNag = !isComputerApp && !isEmpty && settings.onboarded && daysSince(settings.lastBackup) >= 14 && (settings.backupNagUntil ?? 0) < Date.now()

  return (
    <div>
      <section className="hero">
        <div className="hero-main">
          <div className="hero-dow">{parse(today).toLocaleDateString(undefined, { weekday: 'long' })}</div>
          <div className="hero-date">{parse(today).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <p className="hero-greet">
            {greeting}
            {settings.name ? `, ${settings.name}` : ''}.
          </p>
          <p className="hero-summary">
            {summary.line}
            {summary.next && (
              <>
                {' '}
                <span className="muted">
                  Next up: <strong>{summary.next.title}</strong> at {fmtTime(summary.next.start)}.
                </span>
              </>
            )}
          </p>
          <div className="row gap-s wrap" style={{ marginTop: 16 }}>
            {settings.modules.tasks && (
              <button className="btn" onClick={() => setModal('task')}>
                <Icon name="plus" size={15} /> Task
              </button>
            )}
            {settings.modules.calendar && (
              <button className="btn" onClick={() => setModal('event')}>
                <Icon name="plus" size={15} /> Event
              </button>
            )}
            {settings.modules.finance && (
              <button className="btn" onClick={() => setModal('tx')}>
                <Icon name="plus" size={15} /> Expense
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => go('/settings')}>
              <Icon name="sliders" size={15} /> Customize
            </button>
          </div>
        </div>
        {focusOn && <FocusSticky date={today} />}
      </section>

      {stripOn && <DayStrip items={itemsFor(today)} />}

      {showBackupNag && (
        <div className="nudge">
          <Icon name="download" size={18} />
          <span className="grow">
            Your data lives only in this browser. {settings.lastBackup ? `Last backup was ${daysSince(settings.lastBackup)} days ago.` : 'You haven’t made a backup yet.'}
          </span>
          <button className="btn btn-sm btn-primary" onClick={backupNow}>
            Back up now
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => patchSettings({ backupNagUntil: Date.now() + 7 * 86400000 })}>
            Later
          </button>
        </div>
      )}

      {!settings.onboarded && isEmpty && (
        <Card className="welcome mb">
          <h2 style={{ fontSize: '1.35rem' }}>Welcome to Life</h2>
          <p className="muted" style={{ margin: '6px 0 14px', maxWidth: 580 }}>
            Your calendar, tasks, money, meals, workouts and habits in one app. Everything stays on this device. Choose the parts you want in the sidebar; you can change this any time in Settings.
          </p>
          <div className="cat-chips" role="group" aria-label="Parts of Life to use">
            {NAV.filter((n) => n.id !== 'home').map((n) => {
              const on = picked[n.id as ModuleId]
              return (
                <button key={n.id} className={cx('cat-chip', on && 'on')} style={{ '--c': n.color } as CSSProperties} aria-pressed={on} onClick={() => setPicked((p) => ({ ...p, [n.id]: !p[n.id as ModuleId] }))}>
                  <i /> {n.label}
                </button>
              )
            })}
          </div>
          <div className="row gap wrap">
            <input style={{ width: 220 }} placeholder="Your name (optional)" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
            <button className="btn btn-primary" onClick={() => patchSettings({ name: name.trim(), onboarded: true, modules: picked })}>
              Start fresh
            </button>
            <button
              className="btn"
              onClick={() => {
                loadDemo()
                patchSettings({ name: name.trim(), modules: picked })
                document.querySelector('.main')?.scrollTo(0, 0)
              }}
            >
              Look around with sample data
            </button>
          </div>
        </Card>
      )}

      <div className="dash-grid">
        {settings.widgets
          .filter((w) => w.id !== 'focus' && w.visible && (!WIDGET_MODULE[w.id] || settings.modules[WIDGET_MODULE[w.id]!]))
          .map((w, i) => (
            <div key={w.id} className={cx('dash-cell', w.wide && 'wide')} style={{ '--i': i, ...(WIDGET_COLOR[w.id] ? { '--mod': WIDGET_COLOR[w.id] } : {}) } as CSSProperties}>
              {widgets[w.id]}
            </div>
          ))}
      </div>

      {modal === 'task' && <TaskModal due={today} onClose={() => setModal(null)} />}
      {modal === 'event' && <EventModal date={today} onClose={() => setModal(null)} />}
      {modal === 'tx' && <TxModal onClose={() => setModal(null)} />}
      {modal === 'workout' && <WorkoutModal date={today} routineId={useStore.getState().routineSchedule[weekday(today)]} onClose={() => setModal(null)} />}
    </div>
  )
}

/* -------------------------------------------------------------- hero pieces */
function FocusSticky({ date }: { date: string }) {
  const focus = useStore((s) => s.days[date]?.focus ?? '')
  const setDay = useStore((s) => s.setDay)
  return (
    <div className="sticky yellow">
      <label>
        <span className="sticky-label">Today’s one thing</span>
        <textarea rows={2} value={focus} onChange={(e) => setDay(date, { focus: e.target.value })} placeholder="What would make today a win?" aria-label="Focus for today" />
      </label>
    </div>
  )
}

/** A timeline of today's timed events with a "now" marker */
function DayStrip({ items }: { items: CalItem[] }) {
  const timed = items.filter((i) => i.event && !i.event.allDay && i.event.start && !(i.event.endDate && i.event.endDate > i.event.date))
  const allDay = items.filter((i) => i.event && (i.event.allDay || (i.event.endDate && i.event.endDate > i.event.date)))
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const blocks = timed.map((i) => {
    const s = mins(i.event!.start!)
    const e = i.event!.end && mins(i.event!.end) > s ? mins(i.event!.end) : s + 45
    return { i, s, e }
  })
  const from = Math.min(7 * 60, ...blocks.map((b) => Math.floor(b.s / 60) * 60))
  const to = Math.max(21 * 60, ...blocks.map((b) => Math.ceil(b.e / 60) * 60))
  const span = to - from
  // greedy lane packing so overlapping events sit on separate rows
  const lanes: number[] = []
  const placed = blocks
    .sort((a, b) => a.s - b.s)
    .map((b) => {
      let lane = lanes.findIndex((end) => end <= b.s)
      if (lane < 0) lane = lanes.length
      lanes[lane] = Math.max(b.e, b.s + 170) // leave room for the label to the right
      return { ...b, lane }
    })
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const hours: number[] = []
  for (let h = from / 60; h <= to / 60; h += 2) hours.push(h)
  const laneH = 30
  const height = Math.max(1, lanes.length) * laneH + 8

  return (
    <div className="daystrip" aria-label="Today's timeline">
      <div className="ds-track" style={{ height }}>
        {hours.map((h) => (
          <span key={h} className="ds-tick" style={{ left: `${((h * 60 - from) / span) * 100}%` }}>
            <i>{fmtHour(h)}</i>
          </span>
        ))}
        {placed.length === 0 && <span className="ds-empty"><span>No timed plans today</span></span>}
        {placed.map(({ i, s, e, lane }) => (
          <span
            key={i.key}
            className={cx('ds-ev', (s - from) / span > 0.55 && 'flip')}
            title={`${i.title} · ${fmtTime(i.event!.start)}`}
            style={{ left: `${((s - from) / span) * 100}%`, width: `${Math.max(((e - s) / span) * 100, 4)}%`, top: lane * laneH + 4, '--c': i.color } as CSSProperties}
          >
            <span className="ds-label">
              {i.title} <em>{fmtTime(i.event!.start)}</em>
            </span>
          </span>
        ))}
        {nowMin >= from && nowMin <= to && <span className="ds-now" style={{ left: `${((nowMin - from) / span) * 100}%` }} />}
      </div>
      {allDay.length > 0 && (
        <div className="ds-allday">
          {allDay.map((i) => (
            <span key={i.key} className="chip" style={{ background: i.color + '26' }}>
              <span className="dot" style={{ background: i.color, width: 7, height: 7 }} /> {i.title}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ widgets */
function ScheduleWidget({ date, onAdd }: { date: string; onAdd: () => void }) {
  const itemsFor = useCalendarItems(NO_LAYERS)
  const items = itemsFor(date)
  const [editing, setEditing] = useState<CalItem | null>(null)
  const nowTime = new Date().toTimeString().slice(0, 5)
  return (
    <Card title="Today’s schedule" icon="calendar" actions={<button className="btn btn-sm" onClick={onAdd}>+ Add</button>}>
      {items.length === 0 ? (
        <Empty art="sun" title="A clear day" text="Nothing is scheduled for today." />
      ) : (
        <div className="list">
          {items.map((it) => {
            const past = !!it.event && !it.event.allDay && !!(it.event.end ?? it.event.start) && (it.event.end ?? it.event.start)! < nowTime
            return (
              <div key={it.key} className="list-item clickable" onClick={() => setEditing(it)}>
                {it.task ? <Check checked={it.task.done} onChange={() => toggleTask(it.task!.id)} /> : <span className="dot" style={{ background: it.color }} />}
                <span className="muted small" style={{ width: 64, flex: 'none' }}>
                  {it.time ?? (it.task ? 'Due' : 'All day')}
                </span>
                <span className={cx('grow truncate', (it.done || past) && 'done')}>{it.title}</span>
                {it.event?.location && (
                  <span className="muted tiny truncate row gap-s" style={{ maxWidth: 120 }}>
                    <Icon name="pinmap" size={12} /> {it.event.location}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
      {editing?.event && <EventModal event={editing.event} onClose={() => setEditing(null)} />}
      {editing?.task && <TaskModal task={editing.task} onClose={() => setEditing(null)} />}
    </Card>
  )
}

function RemindersWidget({ date, go }: { date: string; go: (p: string) => void }) {
  const reminders = useStore((s) => s.reminders)
  const update = useStore((s) => s.update)
  const now = Date.now()
  const items = reminders
    .filter((r) => (r.repeat === 'none' ? !r.done && r.date <= date : occursOn({ ...r, endDate: undefined }, date)))
    .sort((a, b) => (a.repeat === 'none' ? a.date : date).localeCompare(b.repeat === 'none' ? b.date : date) || a.time.localeCompare(b.time))
  return (
    <Card title="Reminders" icon="bell" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/reminders')}>All →</button>}>
      {items.length === 0 ? (
        <Empty art="bell" title="Nothing to remember today" action={<button className="btn btn-sm" onClick={() => go('/reminders')}>Add one</button>} />
      ) : (
        <div className="list">
          {items.slice(0, 6).map((r) => {
            const late = r.repeat === 'none' && atTime(r.date, r.time) < now
            return (
              <div key={r.id} className="list-item">
                {r.repeat === 'none' ? <Check checked={!!r.done} onChange={() => update('reminders', r.id, { done: !r.done })} /> : <span className="muted" style={{ display: 'inline-grid', width: 20, placeItems: 'center' }}><Icon name="repeat" size={15} /></span>}
                <span className="grow truncate">{r.title}</span>
                <CategoryTag scope="reminders" id={r.category} />
                <span className={cx('small', late ? 'neg' : 'muted')}>{r.date < date && r.repeat === 'none' ? relativeDay(r.date) : fmtTime(r.time)}</span>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

function TasksWidget({ date, onAdd, go }: { date: string; onAdd: () => void; go: (p: string) => void }) {
  const tasks = useStore((s) => s.tasks)
  const [open, setOpen] = useState<Task | null>(null)
  const list = tasks
    .filter((t) => !t.done && ((t.due && t.due <= date) || t.priority === 3))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.priority - a.priority)
  const doneToday = tasks.filter((t) => t.done && t.due === date).length
  return (
    <Card
      title="Tasks"
      icon="tasks"
      actions={
        <>
          <button className="btn btn-sm" onClick={onAdd}>+ Add</button>
          <button className="btn btn-sm btn-ghost" onClick={() => go('/tasks')}>All →</button>
        </>
      }
    >
      {list.length === 0 ? (
        <Empty art="check" title="All caught up" text={doneToday ? `${doneToday} finished today.` : 'Nothing due today.'} />
      ) : (
        <div className="list">
          {list.slice(0, 7).map((t) => (
            <div key={t.id} className="list-item clickable" onClick={() => setOpen(t)}>
              <Check checked={t.done} onChange={() => toggleTask(t.id)} />
              <span className="grow truncate">{t.title}</span>
              {t.priority > 1 && <span className="dot" style={{ background: PRIORITY[t.priority].color }} title={`${PRIORITY[t.priority].label} priority`} />}
              {t.due && <span className={cx('small', t.due < date ? 'neg' : 'muted')}>{t.due < date ? `${diffDays(date, t.due)}d late` : relativeDay(t.due)}</span>}
            </div>
          ))}
          {list.length > 7 && <span className="muted small" style={{ padding: 6 }}>+{list.length - 7} more</span>}
        </div>
      )}
      {open && <TaskModal task={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}

function HabitsWidget({ date, go }: { date: string; go: (p: string) => void }) {
  const habitCats = useCategories('habits')
  const habits = useStore((s) => s.habits)
  const logs = useStore((s) => s.habitLogs)
  const check = useCheckHabit()
  const due = sortByCategory(habits.filter((h) => !h.archived && habitDue(h, date)), habitCats)
  const done = due.filter((h) => logs[h.id]?.includes(date)).length
  return (
    <Card title="Habits" icon="repeat" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/habits')}>All →</button>}>
      {due.length === 0 ? (
        <Empty art="sprout" title="No habits due today" />
      ) : (
        <>
          <div className="row gap" style={{ marginBottom: 10 }}>
            <Ring value={(done / due.length) * 100} size={52}>
              {done}/{due.length}
            </Ring>
            <span className="muted small">{done === due.length ? 'All done. Lovely.' : `${due.length - done} to go today`}</span>
          </div>
          <div className="list">
            {due.map((h) => {
              const on = logs[h.id]?.includes(date) ?? false
              return (
                <div key={h.id} className="list-item" onClick={() => check(h, date)} style={{ cursor: 'pointer' }}>
                  <Check checked={on} color={h.color} onChange={() => check(h, date)} label={h.name} />
                  <span>{h.icon}</span>
                  <span className={cx('grow', on && 'done')}>{h.name}</span>
                  <CategoryTag scope="habits" id={h.category} />
                  <span className="small muted streak">
                    <Icon name="flame" size={14} /> {habitStreak(h, logs[h.id] ?? [], date)}
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </Card>
  )
}

function HealthWidget({ date }: { date: string }) {
  const log = useStore((s) => s.days[date])
  const goal = useStore((s) => s.settings.sleepGoal)
  const setDay = useStore((s) => s.setDay)
  return (
    <Card title="Check-in" icon="heart">
      <div className="stack" style={{ gap: 14 }}>
        <WaterTracker date={date} />
        <div>
          <div className="field-label" style={{ marginBottom: 4 }}>Mood</div>
          <Rating value={log?.mood} kind="mood" onChange={(mood) => setDay(date, { mood })} />
        </div>
        <div>
          <div className="field-label" style={{ marginBottom: 4 }}>Energy</div>
          <Rating value={log?.energy} kind="energy" onChange={(energy) => setDay(date, { energy })} />
        </div>
        <label className="row gap-s small">
          <Icon name="moon" size={15} /> Slept
          <input type="number" min={0} max={24} step={0.25} style={{ width: 80 }} value={log?.sleep ?? ''} onChange={(e) => setDay(date, { sleep: e.target.value ? Number(e.target.value) : undefined })} aria-label="Hours slept" />
          <span className="muted">of {goal} h</span>
        </label>
      </div>
    </Card>
  )
}

function MealsWidget({ date, go }: { date: string; go: (p: string) => void }) {
  const plan = useStore((s) => s.mealPlan)
  const slots = useStore((s) => s.settings.mealSlots)
  const goal = useStore((s) => s.settings.calorieGoal)
  const update = useStore((s) => s.update)
  const today = plan.filter((m) => m.date === date)
  const planned = today.reduce((s, m) => s + (m.calories ?? 0), 0)
  const eaten = today.filter((m) => m.eaten).reduce((s, m) => s + (m.calories ?? 0), 0)
  return (
    <Card title="Meals" icon="meals" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/meals')}>Plan →</button>}>
      {today.length === 0 ? (
        <Empty art="plate" title="Nothing planned" text="Plan today’s meals to see calories here." action={<button className="btn btn-sm" onClick={() => go('/meals')}>Open planner</button>} />
      ) : (
        <>
          <div className="row between small" style={{ marginBottom: 4 }}>
            <span>{eaten} eaten · {planned} planned</span>
            <span className="muted">goal {goal}</span>
          </div>
          <Progress value={(eaten / goal) * 100} color="var(--ok)" />
          <div className="list" style={{ marginTop: 8 }}>
            {slots.map((slot) => {
              const items = today.filter((m) => m.slot === slot)
              return (
                <div key={slot} className="list-item">
                  <span className="muted small" style={{ width: 78, flex: 'none' }}>{slot}</span>
                  <div className="grow stack-s" style={{ minWidth: 0 }}>
                    {items.length === 0 && <span className="muted small">-</span>}
                    {items.map((m) => (
                      <div key={m.id} className="row gap-s">
                        <Check checked={!!m.eaten} onChange={() => update('mealPlan', m.id, { eaten: !m.eaten })} label={`${m.title} eaten`} />
                        <span className={cx('truncate small', m.eaten && 'done')}>{m.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </Card>
  )
}

function WorkoutWidget({ date, onLog, go }: { date: string; onLog: () => void; go: (p: string) => void }) {
  const workouts = useStore((s) => s.workouts)
  const routines = useStore((s) => s.routines)
  const schedule = useStore((s) => s.routineSchedule)
  const dUnit = useStore((s) => s.settings.distanceUnit)
  const logged = workouts.filter((w) => w.date === date)
  const planned = routines.find((r) => r.id === schedule[weekday(date)])
  const last7 = workouts.filter((w) => w.date > addDays(date, -7) && w.date <= date).length
  return (
    <Card title="Workout" icon="fitness" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/fitness')}>Fitness →</button>}>
      <div className="stack">
        {logged.map((w) => (
          <div key={w.id} className="row gap-s">
            <Check checked onChange={() => go('/fitness')} label="Logged" />
            <span className="grow">
              <strong>{w.name}</strong> <span className="muted small">{[w.duration && `${w.duration} min`, w.distance && `${w.distance} ${dUnit}`].filter(Boolean).join(' · ')}</span>
            </span>
          </div>
        ))}
        {!logged.length && planned && (
          <div>
            <div className="field-label">Planned for today</div>
            <div className="serif" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{planned.name}</div>
            {planned.exercises.length > 0 && <p className="muted small">{planned.exercises.join(' · ')}</p>}
          </div>
        )}
        {!logged.length && !planned && <p className="muted">Rest day. Log something anyway if you moved.</p>}
        <div className="row between">
          <button className="btn btn-primary btn-sm" onClick={onLog}>
            {logged.length ? '+ Log another' : planned ? 'Start workout' : '+ Log workout'}
          </button>
          <span className="muted small">{last7} in the last 7 days</span>
        </div>
      </div>
    </Card>
  )
}

function MoneyWidget({ date, onAdd, go }: { date: string; onAdd: () => void; go: (p: string) => void }) {
  const state = useStore()
  const { transactions, accounts, budgets, recurring } = state
  const worth = position(state)
  const money = useMoney()
  const month = date.slice(0, 7)
  const t = monthTotals(transactions, month)
  const spentBy = (c: string) => transactions.filter((x) => x.type === 'expense' && x.category === c && x.date.startsWith(month)).reduce((s, x) => s + x.amount, 0)
  const bTotal = budgets.reduce((s, b) => s + b.monthly, 0)
  const bSpent = budgets.reduce((s, b) => s + spentBy(b.category), 0)
  const soon = recurring.filter((r) => r.nextDate >= date && r.nextDate <= addDays(date, 7)).sort((a, b) => a.nextDate.localeCompare(b.nextDate))
  const todaySpend = transactions.filter((x) => x.date === date && x.type === 'expense').reduce((s, x) => s + x.amount, 0)
  return (
    <Card
      title="Money this month"
      icon="wallet"
      actions={
        <>
          <button className="btn btn-sm" onClick={onAdd}>+ Add</button>
          <button className="btn btn-sm btn-ghost" onClick={() => go('/finance')}>Ledger →</button>
        </>
      }
    >
      <div className="grid-3" style={{ marginBottom: 12 }}>
        <div className="stat">
          <span className="stat-label">In</span>
          <span className="stat-value pos" style={{ fontSize: '1.2rem' }}>{money(t.income)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Out</span>
          <span className="stat-value" style={{ fontSize: '1.2rem' }}>{money(t.expense)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Net</span>
          <span className={cx('stat-value', t.net >= 0 ? 'pos' : 'neg')} style={{ fontSize: '1.2rem' }}>{money(t.net)}</span>
        </div>
      </div>
      {bTotal > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="row between small">
            <span>Budget</span>
            <span className={bSpent > bTotal ? 'neg' : 'muted'}>{money(bSpent)} / {money(bTotal)}</span>
          </div>
          <Progress value={(bSpent / bTotal) * 100} color={bSpent > bTotal ? 'var(--danger)' : 'var(--ok)'} />
        </div>
      )}
      <div className="small muted" style={{ marginBottom: 6 }}>Spent today: {money(todaySpend)}</div>
      {accounts.slice(0, 3).map((a) => (
        <div key={a.id} className="row between small">
          <span className="row gap-s"><span className="dot" style={{ background: a.color }} />{a.name}</span>
          <span className="strong">{money(accountBalance(a, transactions))}</span>
        </div>
      ))}
      {(state.assets.length > 0 || state.loans.length > 0) && (
        <div className="row between small" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--border-strong)' }}>
          <strong>Net worth</strong>
          <strong className={worth.net < 0 ? 'neg' : ''}>{money(worth.net)}</strong>
        </div>
      )}
      {soon.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div className="field-label">Coming up</div>
          {soon.slice(0, 3).map((r) => (
            <div key={r.id} className="row between small">
              <span>{r.title} <span className="muted">· {relativeDay(r.nextDate)}</span></span>
              <span className={r.type === 'income' ? 'pos' : ''}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function GoalsWidget({ go }: { go: (p: string) => void }) {
  const goals = useStore((s) => s.goals).filter((g) => g.status === 'active')
  return (
    <Card title="Goals" icon="target" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/goals')}>All →</button>}>
      {goals.length === 0 ? (
        <Empty art="sprout" title="No active goals" action={<button className="btn btn-sm" onClick={() => go('/goals')}>Set a goal</button>} />
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {goals.slice(0, 4).map((g) => (
            <div key={g.id}>
              <div className="row between small" style={{ marginBottom: 3 }}>
                <span className="truncate">{g.title}</span>
                <span className="muted">{goalProgress(g)}%</span>
              </div>
              <Progress value={goalProgress(g)} />
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function UpcomingWidget({ date, go }: { date: string; go: (p: string) => void }) {
  const itemsFor = useCalendarItems(new Set(['tasks', 'bills']))
  const days = Array.from({ length: 7 }, (_, i) => addDays(date, i + 1))
    .map((d) => ({ d, items: itemsFor(d) }))
    .filter((x) => x.items.length)
  return (
    <Card title="Coming up" icon="clock" actions={<button className="btn btn-sm btn-ghost" onClick={() => go('/calendar')}>Calendar →</button>}>
      {days.length === 0 ? (
        <Empty art="sun" title="A quiet week ahead" />
      ) : (
        <div className="stack">
          {days.slice(0, 5).map(({ d, items }) => (
            <div key={d}>
              <div className="field-label">{relativeDay(d)} · {fmtShort(d)}</div>
              {items.slice(0, 3).map((it) => (
                <div key={it.key} className="row gap-s small" style={{ padding: '2px 0' }}>
                  <span className="dot" style={{ background: it.color }} />
                  <span className="muted" style={{ width: 62, flex: 'none' }}>{it.time ?? ''}</span>
                  <span className="truncate">{it.title}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function QuickNoteWidget() {
  const notes = useStore((s) => s.notes)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  const capture = () => {
    const t = text.trim()
    if (!t) return
    const inbox = notes.find((n) => n.title === 'Inbox')
    if (inbox) update('notes', inbox.id, { body: `${inbox.body}${inbox.body ? '\n' : ''}- ${t}`, updatedAt: Date.now() })
    else add('notes', { title: 'Inbox', icon: '📥', body: `- ${t}`, updatedAt: Date.now() })
    setText('')
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }
  return (
    <div className="sticky mint">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          capture()
        }}
      >
        <label>
          <span className="sticky-label">Jot it down</span>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="A thought, an idea, something to remember…" onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && capture()} aria-label="Quick note" />
        </label>
        <div className="row between" style={{ marginTop: 8 }}>
          <span className="sticky-hint">{saved ? 'Saved to your Inbox note ✓' : 'Goes to a note called “Inbox”'}</span>
          <button className="btn btn-sm">Stick it</button>
        </div>
      </form>
    </div>
  )
}
