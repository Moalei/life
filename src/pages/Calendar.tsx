import { useMemo, useState } from 'react'
import { useStore } from '../store'
import type { CalEvent, DateStr, Task } from '../types'
import { DAY_NAMES, addDays, addMonths, diffDays, fmtLong, fmtMonth, fmtShort, fmtTime, isMonthlyDay, monthGrid, occursOn, orderedDayNames, parse, startOfWeek, timeSort, todayStr, weekday, weekDays } from '../lib/date'
import { Check, Modal, PageHeader, Segmented, cx } from '../components/ui'
import EventModal from '../components/EventModal'
import TaskModal from '../components/TaskModal'
import { COLORS, useMoney } from '../lib/hooks'
import { Icon } from '../components/Icon'
import { download, pickFile } from '../lib/files'
import { eventsToIcs, parseIcs } from '../lib/ics'
import { say } from '../lib/dialog'
import { CategoryChips } from '../components/Categories'
import { matchesCategory, useCategories, type CategoryFilter } from '../lib/categories'

export interface CalItem {
  key: string
  kind: 'event' | 'task' | 'workout' | 'bill'
  title: string
  color: string
  time?: string
  allDay?: boolean
  start?: string
  done?: boolean
  event?: CalEvent
  task?: Task
}

type View = 'month' | 'week' | 'agenda'
type Layer = 'tasks' | 'workouts' | 'bills'

export function useCalendarItems(layers: Set<Layer>, category: CategoryFilter = 'all') {
  const { events, tasks, workouts, routines, routineSchedule, recurring } = useStore()
  const cats = useCategories('events')
  const money = useMoney()
  return useMemo(() => {
    const today = todayStr()
    return (date: DateStr): CalItem[] => {
      const items: CalItem[] = []
      for (const e of events) {
        if (matchesCategory(category, e.category, cats) && occursOn(e, date))
          items.push({ key: `e${e.id}`, kind: 'event', title: e.title, color: e.color, allDay: e.allDay || (!!e.endDate && e.endDate > e.date), start: e.start, time: e.allDay ? undefined : fmtTime(e.start), event: e })
      }
      if (layers.has('tasks'))
        for (const t of tasks) if (t.due === date) items.push({ key: `t${t.id}`, kind: 'task', title: t.title, color: '#8b8b9c', done: t.done, task: t, allDay: true })
      if (layers.has('workouts')) {
        const logged = workouts.filter((w) => w.date === date)
        for (const w of logged) items.push({ key: `w${w.id}`, kind: 'workout', title: w.name, color: '#3a62c9', done: true, allDay: true })
        const rid = routineSchedule[weekday(date)]
        const ro = routines.find((r) => r.id === rid)
        if (ro && !logged.length && date >= today) items.push({ key: `p${date}`, kind: 'workout', title: `${ro.name} (planned)`, color: '#3a62c9', allDay: true })
      }
      if (layers.has('bills'))
        for (const r of recurring) {
          if (date < r.nextDate) continue
          const dd = diffDays(date, r.nextDate)
          const hit = r.frequency === 'weekly' ? dd % 7 === 0 : r.frequency === 'biweekly' ? dd % 14 === 0 : r.frequency === 'monthly' ? isMonthlyDay(date, r.anchorDay ?? parse(r.nextDate).getDate()) : date.slice(5) === r.nextDate.slice(5)
          if (hit) items.push({ key: `b${r.id}${date}`, kind: 'bill', title: `${r.title} ${money(r.amount)}`, color: r.type === 'income' ? '#4b8f4e' : '#d9692b', allDay: true })
        }
      return items.sort(timeSort)
    }
  }, [events, tasks, workouts, routines, routineSchedule, recurring, layers, money, category, cats])
}

export default function CalendarPage() {
  const weekStart = useStore((s) => s.settings.weekStart)
  const update = useStore((s) => s.update)
  const [view, setView] = useState<View>('month')
  const [cursor, setCursor] = useState(todayStr())
  const [layers, setLayers] = useState<Set<Layer>>(new Set(['tasks', 'workouts', 'bills']))
  const [eventModal, setEventModal] = useState<{ event?: CalEvent; date?: DateStr } | null>(null)
  const [taskModal, setTaskModal] = useState<{ task?: Task; due?: DateStr } | null>(null)
  const [dayPanel, setDayPanel] = useState<DateStr | null>(null)
  const [category, setCategory] = useState<CategoryFilter>('all')
  const allEvents = useStore((s) => s.events)
  const itemsFor = useCalendarItems(layers, category)
  const today = todayStr()

  const step = (dir: number) => setCursor((c) => (view === 'month' ? addMonths(c, dir) : addDays(c, dir * (view === 'week' ? 7 : 14))))
  const title = view === 'month' ? fmtMonth(cursor) : view === 'week' ? `${fmtShort(startOfWeek(cursor, weekStart))} – ${fmtShort(addDays(startOfWeek(cursor, weekStart), 6))}` : `Next 14 days from ${fmtShort(cursor)}`

  const open = (it: CalItem) => {
    if (it.event) setEventModal({ event: it.event })
    else if (it.task) setTaskModal({ task: it.task })
  }
  const addEvents = useStore((s) => s.addEvents)
  const importFile = async () => {
    const file = await pickFile('.ics,.ical,.icalendar,text/calendar')
    if (!file) return
    const found = parseIcs(file.text)
    if (!found.events.length) {
      say(found.skipped ? 'Nothing to add: those events were cancelled, or are single changed copies of a series.' : 'That doesn’t look like a calendar file.', 'error')
      return
    }
    const have = new Set(allEvents.map((e) => e.id))
    const same = found.events.filter((e) => have.has(e.id)).length
    const notes = [same && `${same} already here`, found.simplified && `${found.simplified} repeating ${found.simplified === 1 ? 'event' : 'events'} simplified`, found.skipped && `${found.skipped} skipped`].filter(Boolean)
    const summary = (n: number) => (n ? `Added ${n} ${n === 1 ? 'event' : 'events'}${notes.length ? ` (${notes.join(', ')})` : ''}` : `Nothing new to add${same ? ` (${same} already here)` : ''}`)
    const added = addEvents(found.events.map((e) => ({ ...e, color: COLORS[1] })), summary)
    if (!added) say(`${summary(0)}.`)
    else setCursor(found.events.map((e) => e.date).sort().find((d) => d >= today) ?? found.events[0].date)
  }
  const exportFile = async () => {
    if (!allEvents.length) {
      say('There are no events to export yet.', 'error')
      return
    }
    if (await download('life-calendar.ics', eventsToIcs(allEvents), 'text/calendar')) say(`Saved ${allEvents.length} ${allEvents.length === 1 ? 'event' : 'events'}. Google, Apple and Outlook can all open this file.`)
  }
  const toggleLayer = (l: Layer) =>
    setLayers((p) => {
      const n = new Set(p)
      n.has(l) ? n.delete(l) : n.add(l)
      return n
    })

  const chip = (it: CalItem, compact = false) => (
    <button
      key={it.key}
      className={cx('cal-chip', it.done && 'is-done', it.kind !== 'event' && 'soft')}
      style={{ '--c': it.color } as React.CSSProperties}
      onClick={(e) => {
        e.stopPropagation()
        open(it)
      }}
      title={it.title}
    >
      {!compact && it.time && <b>{it.time}</b>}
      <span className="truncate">{it.title}</span>
    </button>
  )

  return (
    <div>
      <PageHeader
        title="Calendar"
        icon="calendar"
        subtitle={title}
        actions={
          <>
            <Segmented<View> options={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }, { id: 'agenda', label: 'Agenda' }]} value={view} onChange={setView} />
            <div className="row gap-s">
              <button className="btn btn-sm" onClick={() => step(-1)} aria-label="Previous">
                <Icon name="chevL" size={16} />
              </button>
              <button className="btn btn-sm" onClick={() => setCursor(today)}>
                Today
              </button>
              <button className="btn btn-sm" onClick={() => step(1)} aria-label="Next">
                <Icon name="chevR" size={16} />
              </button>
            </div>
            <button className="btn btn-primary" onClick={() => setEventModal({ date: view === 'month' ? (cursor.slice(0, 7) === today.slice(0, 7) ? today : cursor) : cursor })}>
              + Event
            </button>
          </>
        }
      />
      {allEvents.length > 0 && <CategoryChips scope="events" value={category} onChange={setCategory} items={allEvents} />}
      <div className="row gap wrap" style={{ marginBottom: 14 }}>
        <span className="muted small">Show:</span>
        {(
          [
            ['tasks', 'Task deadlines'],
            ['workouts', 'Workouts'],
            ['bills', 'Recurring money'],
          ] as [Layer, string][]
        ).map(([id, label]) => (
          <label key={id} className="row gap-s small">
            <input type="checkbox" checked={layers.has(id)} onChange={() => toggleLayer(id)} /> {label}
          </label>
        ))}
        <span className="row gap-s" style={{ marginLeft: 'auto' }}>
          <button className="btn btn-sm btn-ghost" onClick={importFile} title="Add events from a calendar file (.ics) exported by Google, Apple or Outlook">
            Import
          </button>
          <button className="btn btn-sm btn-ghost" onClick={exportFile} title="Save your events as a calendar file (.ics)">
            Export
          </button>
        </span>
      </div>

      {view === 'month' && (
        <div className="card cal-month">
          <div className="cal-head">
            {orderedDayNames(weekStart).map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="cal-grid">
            {monthGrid(cursor, weekStart).map((d) => {
              const items = itemsFor(d)
              return (
                <div key={d} className={cx('cal-cell', d.slice(0, 7) !== cursor.slice(0, 7) && 'other', d === today && 'today')} onClick={() => setDayPanel(d)}>
                  <div className="cal-num">{parse(d).getDate()}</div>
                  {items.slice(0, 3).map((it) => chip(it, true))}
                  {items.length > 3 && <div className="tiny muted">+{items.length - 3} more</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="cal-week">
          {weekDays(cursor, weekStart).map((d) => (
            <div key={d} className={cx('card cal-col', d === today && 'today')}>
              <div className="cal-col-head" onClick={() => setDayPanel(d)}>
                <span className="muted small">{DAY_NAMES[weekday(d)]}</span>
                <strong>{parse(d).getDate()}</strong>
              </div>
              <div className="stack-s" style={{ padding: 8 }}>
                {itemsFor(d).map((it) => chip(it))}
                <button className="btn btn-ghost btn-sm" onClick={() => setEventModal({ date: d })}>
                  + Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'agenda' && (
        <div className="stack">
          {Array.from({ length: 14 }, (_, i) => addDays(cursor, i)).map((d) => {
            const items = itemsFor(d)
            if (!items.length && d !== today) return null
            return (
              <div key={d} className="card">
                <div className="card-head">
                  <h2 className={d === today ? 'strong' : undefined} style={d === today ? { color: 'var(--accent)' } : undefined}>
                    {fmtLong(d)} {d === today && '· Today'}
                  </h2>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEventModal({ date: d })}>
                    + Add
                  </button>
                </div>
                <div className="card-body list">
                  {items.length === 0 && <span className="muted small">Nothing scheduled</span>}
                  {items.map((it) => (
                    <div key={it.key} className="list-item clickable" onClick={() => open(it)}>
                      <span className="dot" style={{ background: it.color }} />
                      <span className="muted small" style={{ width: 70 }}>
                        {it.time ?? (it.allDay ? 'All day' : '')}
                      </span>
                      <span className={cx('grow truncate', it.done && 'done')}>{it.title}</span>
                      {it.event?.location && <span className="muted small row gap-s"><Icon name="pinmap" size={13} /> {it.event.location}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {dayPanel && (
        <Modal
          title={fmtLong(dayPanel)}
          onClose={() => setDayPanel(null)}
          footer={
            <>
              <button className="btn" onClick={() => setTaskModal({ due: dayPanel })}>
                + Task
              </button>
              <button className="btn btn-primary" onClick={() => setEventModal({ date: dayPanel })}>
                + Event
              </button>
            </>
          }
        >
          <div className="list">
            {itemsFor(dayPanel).length === 0 && <p className="muted">Nothing planned for this day.</p>}
            {itemsFor(dayPanel).map((it) => (
              <div key={it.key} className="list-item clickable" onClick={() => open(it)}>
                {it.task ? <Check checked={it.task.done} onChange={() => update('tasks', it.task!.id, { done: !it.task!.done })} /> : <span className="dot" style={{ background: it.color }} />}
                <span className="muted small" style={{ width: 62 }}>
                  {it.time ?? ''}
                </span>
                <span className={cx('grow', it.done && 'done')}>{it.title}</span>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {eventModal && <EventModal event={eventModal.event} date={eventModal.date} onClose={() => setEventModal(null)} />}
      {taskModal && <TaskModal task={taskModal.task} due={taskModal.due} onClose={() => setTaskModal(null)} />}
    </div>
  )
}
