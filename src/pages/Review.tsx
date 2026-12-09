import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import type { Data, DateStr } from '../types'
import { Card, Empty, Field, PageHeader, cx } from '../components/ui'
import { Icon } from '../components/Icon'
import { DAY_LETTERS, addDays, fmtShort, fmtTime, startOfWeek, todayStr, weekDays, weekday } from '../lib/date'
import { habitDue, useMoney } from '../lib/hooks'
import { useCalendarItems } from './Calendar'

interface Stats {
  tasksDone: number
  habitDone: number
  habitDue: number
  workouts: number
  minutes: number
  income: number
  spent: number
  mood?: number
  energy?: number
  sleep?: number
  journalDays: number
  mealsEaten: number
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : undefined)

/** Numbers for a week: `days` are the seven dates, anything after today is left out. */
function weekStats(d: Data, days: DateStr[], today: DateStr): Stats {
  const past = days.filter((x) => x <= today)
  const set = new Set(days)
  const from = new Date(days[0] + 'T00:00:00').getTime()
  const to = new Date(addDays(days[6], 1) + 'T00:00:00').getTime()
  let habitDone = 0
  let habitDueCount = 0
  for (const h of d.habits) {
    if (h.archived) continue
    const logs = new Set(d.habitLogs[h.id] ?? [])
    for (const x of past) {
      if (!habitDue(h, x)) continue
      habitDueCount++
      if (logs.has(x)) habitDone++
    }
  }
  const wk = d.workouts.filter((w) => set.has(w.date))
  const tx = d.transactions.filter((t) => set.has(t.date))
  const logs = past.map((x) => d.days[x]).filter(Boolean)
  const nums = (pick: (l: NonNullable<(typeof logs)[number]>) => number | undefined) => logs.map(pick).filter((n): n is number => typeof n === 'number' && n > 0)
  return {
    tasksDone: d.tasks.filter((t) => t.done && t.doneAt !== undefined && t.doneAt >= from && t.doneAt < to).length,
    habitDone,
    habitDue: habitDueCount,
    workouts: wk.length,
    minutes: wk.reduce((s, w) => s + (w.duration ?? 0), 0),
    income: tx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    spent: tx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    mood: avg(nums((l) => l.mood)),
    energy: avg(nums((l) => l.energy)),
    sleep: avg(nums((l) => l.sleep)),
    journalDays: logs.filter((l) => (l.journal ?? '').trim()).length,
    mealsEaten: d.mealPlan.filter((m) => set.has(m.date) && m.eaten).length,
  }
}

/** "+3" or "-2" next to a number, green when the change is the good kind */
function Delta({ now, before, better = 'up', unit = '', format }: { now?: number; before?: number; better?: 'up' | 'down'; unit?: string; format?: (n: number) => string }) {
  if (now === undefined || before === undefined || now === before) return null
  const diff = Math.round((now - before) * 10) / 10
  const good = better === 'up' ? diff > 0 : diff < 0
  return (
    <span className={cx('rv-delta', good ? 'up' : 'down')} title="Compared with the week before">
      {diff > 0 ? '+' : '-'}
      {format ? format(Math.abs(diff)) : Math.abs(diff)}
      {unit}
    </span>
  )
}

export default function ReviewPage() {
  const data = useStore()
  const { settings, reviews, setReview } = data
  const money = useMoney()
  const today = todayStr()
  const thisWeek = startOfWeek(today, settings.weekStart)
  // early in the week, the week that matters is the one that just ended
  const [start, setStart] = useState<DateStr>(() => (today <= addDays(thisWeek, 1) ? addDays(thisWeek, -7) : thisWeek))
  const days = useMemo(() => weekDays(start, settings.weekStart), [start, settings.weekStart])
  const before = useMemo(() => weekDays(addDays(start, -7), settings.weekStart), [start, settings.weekStart])
  const s = useMemo(() => weekStats(data, days, today), [data, days, today])
  const p = useMemo(() => weekStats(data, before, today), [data, before, today])
  const end = days[6]
  const isThisWeek = start === thisWeek
  const review = reviews[start] ?? {}

  // what is coming in the week after this one
  const items = useCalendarItems(useMemo(() => new Set<'tasks' | 'bills'>(['tasks', 'bills']), []))
  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(end, i + 1))
  const ahead = nextDays.flatMap((d) => items(d).filter((i) => !i.done).map((i) => ({ d, i })))
  const rate = s.habitDue ? Math.round((s.habitDone / s.habitDue) * 100) : undefined
  const prevRate = p.habitDue ? Math.round((p.habitDone / p.habitDue) * 100) : undefined
  const quiet = !s.tasksDone && !s.habitDone && !s.workouts && !s.income && !s.spent && !s.journalDays && !s.mealsEaten && s.mood === undefined && s.sleep === undefined

  const habits = data.habits.filter((h) => !h.archived)
  const on = settings.modules
  const stat = (label: string, value: string, note?: ReactNode) => (
    <Card>
      <div className="stat">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        {note && <span className="small muted">{note}</span>}
      </div>
    </Card>
  )

  return (
    <div>
      <PageHeader
        title="Review"
        icon="trend"
        subtitle={`${fmtShort(start)} to ${fmtShort(end)}${isThisWeek ? ' (this week so far)' : ''}`}
        actions={
          <>
            <button className="btn btn-sm" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week">
              <Icon name="chevL" size={16} />
            </button>
            <button className="btn btn-sm" onClick={() => setStart(thisWeek)} disabled={isThisWeek}>
              This week
            </button>
            <button className="btn btn-sm" onClick={() => setStart(addDays(start, 7))} disabled={start >= thisWeek} aria-label="Next week">
              <Icon name="chevR" size={16} />
            </button>
          </>
        }
      />

      {quiet ? (
        <Card className="mb">
          <Empty art="box" title="A quiet week" text="Nothing was logged for these days. Tick off a task, check in a habit or log a workout and it shows up here." />
        </Card>
      ) : (
        <>
          <div className="grid-4 mb">
            {on.tasks && stat('Tasks done', String(s.tasksDone), <Delta now={s.tasksDone} before={p.tasksDone} />)}
            {on.habits && stat('Habits kept', rate === undefined ? '-' : `${rate}%`, <Delta now={rate} before={prevRate} unit="%" />)}
            {on.fitness && stat('Workouts', String(s.workouts), s.minutes ? `${s.minutes} min` : <Delta now={s.workouts} before={p.workouts} />)}
            {on.finance && stat('Spent', money(s.spent), s.income ? `${money(s.income)} came in` : <Delta now={Math.round(s.spent)} before={Math.round(p.spent)} better="down" format={money} />)}
          </div>
          <div className="grid-4 mb">
            {on.journal && s.mood !== undefined && stat('Mood', `${s.mood} / 5`, <><Delta now={s.mood} before={p.mood} />{s.energy !== undefined && <span> Energy {s.energy} / 5</span>}</>)}
            {on.journal && s.sleep !== undefined && stat('Sleep', `${s.sleep} h`, <Delta now={s.sleep} before={p.sleep} unit=" h" />)}
            {on.journal && stat('Journal days', `${s.journalDays} of 7`, <Delta now={s.journalDays} before={p.journalDays} />)}
            {on.meals && s.mealsEaten > 0 && stat('Meals eaten', String(s.mealsEaten), <Delta now={s.mealsEaten} before={p.mealsEaten} />)}
          </div>
        </>
      )}

      {on.habits && habits.length > 0 && (
        <Card title="Habits" className="mb">
          <div className="rv-row rv-head" aria-hidden>
            <span />
            {days.map((d) => (
              <span key={d} style={{ textAlign: 'center' }}>
                {DAY_LETTERS[weekday(d)]}
              </span>
            ))}
            <span style={{ textAlign: 'right' }}>Kept</span>
          </div>
          {habits.map((h) => {
            const logs = new Set(data.habitLogs[h.id] ?? [])
            const due = days.filter((d) => d <= today && habitDue(h, d))
            const done = due.filter((d) => logs.has(d)).length
            return (
              <div key={h.id} className="rv-row" style={{ ['--c' as string]: h.color }}>
                <span className="truncate">
                  <span style={{ marginRight: 6 }}>{h.icon}</span>
                  {h.name}
                </span>
                {days.map((d) => (
                  <i
                    key={d}
                    className={cx('rv-dot', logs.has(d) ? 'done' : d > today ? 'future' : habitDue(h, d) ? 'miss' : 'off')}
                    title={`${fmtShort(d)}: ${logs.has(d) ? 'done' : habitDue(h, d) ? (d > today ? 'still to come' : 'missed') : 'not scheduled'}`}
                  />
                ))}
                <span className="small muted" style={{ textAlign: 'right' }}>
                  {due.length ? `${done}/${due.length}` : '-'}
                </span>
              </div>
            )
          })}
        </Card>
      )}

      <div className="grid-2 mb">
        <Card title="Looking back">
          <div className="form">
            <Field label="What went well?">
              <textarea rows={3} value={review.wins ?? ''} onChange={(e) => setReview(start, { wins: e.target.value })} placeholder="Small wins count." />
            </Field>
            <Field label="What was hard?">
              <textarea rows={3} value={review.hard ?? ''} onChange={(e) => setReview(start, { hard: e.target.value })} placeholder="What got in the way?" />
            </Field>
          </div>
        </Card>
        <Card title="Looking ahead">
          <div className="form">
            <Field label="What matters next week?">
              <textarea rows={3} value={review.next ?? ''} onChange={(e) => setReview(start, { next: e.target.value })} placeholder="The one or two things worth protecting time for." />
            </Field>
          </div>
          <div className="list" style={{ marginTop: 10 }}>
            {ahead.length === 0 && <p className="muted small">{fmtShort(nextDays[0])} to {fmtShort(nextDays[6])}: nothing scheduled yet.</p>}
            {ahead.slice(0, 8).map(({ d, i }) => (
              <div key={i.key + d} className="list-item" style={{ gap: 10 }}>
                <span className="muted small" style={{ width: 54 }}>
                  {fmtShort(d)}
                </span>
                <span className="grow truncate">{i.title}</span>
                {i.event?.start && !i.event.allDay && <span className="muted small">{fmtTime(i.event.start)}</span>}
              </div>
            ))}
            {ahead.length > 8 && <p className="muted small">and {ahead.length - 8} more</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}
