import { useState } from 'react'
import { useStore } from '../store'
import type { CalEvent, DateStr, Repeat } from '../types'
import { Field, Modal, Swatches } from './ui'
import { COLORS } from '../lib/hooks'
import { fmtTime, todayStr } from '../lib/date'
import RemindSelect from './RemindSelect'
import { CategorySelect } from './Categories'
import { useCategories } from '../lib/categories'

export default function EventModal({ event, date, onClose }: { event?: CalEvent; date?: DateStr; onClose: () => void }) {
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const defaultRemind = useStore((s) => s.settings.notify.defaultEventRemind)
  const [e, setE] = useState<Omit<CalEvent, 'id'>>(
    event ?? { title: '', date: date ?? todayStr(), allDay: false, start: '09:00', end: '10:00', color: COLORS[1], repeat: 'none', remind: defaultRemind },
  )
  const cats = useCategories('events')
  const set = <K extends keyof typeof e>(k: K, v: (typeof e)[K]) => setE((p) => ({ ...p, [k]: v }))

  const save = () => {
    if (!e.title.trim()) return
    const clean: Omit<CalEvent, 'id'> = {
      ...e,
      title: e.title.trim(),
      endDate: e.endDate && e.endDate > e.date ? e.endDate : undefined,
      start: e.allDay ? undefined : e.start,
      end: e.allDay ? undefined : e.end,
    }
    if (event) update('events', event.id, clean)
    else add('events', clean)
    onClose()
  }

  return (
    <Modal
      title={event ? 'Edit event' : 'New event'}
      onClose={onClose}
      footer={
        <>
          {event && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('events', event.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={!e.title.trim()}>
            Save
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(ev) => {
          ev.preventDefault()
          save()
        }}
      >
        <Field label="Title">
          <input autoFocus value={e.title} onChange={(ev) => set('title', ev.target.value)} placeholder="What's happening?" />
        </Field>
        <div className="form-row">
          <Field label="Date">
            <input type="date" value={e.date} onChange={(ev) => set('date', ev.target.value)} />
          </Field>
          <Field label="Ends (multi-day)">
            <input type="date" value={e.endDate ?? ''} min={e.date} onChange={(ev) => set('endDate', ev.target.value || undefined)} />
          </Field>
        </div>
        <label className="row gap-s">
          <input type="checkbox" checked={e.allDay} onChange={(ev) => set('allDay', ev.target.checked)} /> All day
        </label>
        {!e.allDay && (
          <div className="form-row">
            <Field label="Start">
              <input type="time" value={e.start ?? ''} onChange={(ev) => set('start', ev.target.value)} />
            </Field>
            <Field label="End">
              <input type="time" value={e.end ?? ''} onChange={(ev) => set('end', ev.target.value)} />
            </Field>
          </div>
        )}
        <div className="form-row">
          <Field label="Repeats">
            <select value={e.repeat} onChange={(ev) => set('repeat', ev.target.value as Repeat)}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </Field>
          {e.repeat !== 'none' && (
            <Field label="Until (optional)">
              <input type="date" value={e.repeatUntil ?? ''} onChange={(ev) => set('repeatUntil', ev.target.value || undefined)} />
            </Field>
          )}
        </div>
        <RemindSelect value={e.remind} onChange={(v) => set('remind', v)} hint={e.allDay ? `All-day events notify relative to ${fmtTime('09:00')}.` : undefined} />
        <Field label="Location">
          <input value={e.location ?? ''} onChange={(ev) => set('location', ev.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea value={e.notes ?? ''} onChange={(ev) => set('notes', ev.target.value)} />
        </Field>
        <Field label="Category" hint="Picking one also sets the color. Manage categories in Settings.">
          <CategorySelect scope="events" value={e.category} onChange={(category) => setE((p) => ({ ...p, category, color: cats.find((c) => c.id === category)?.color ?? p.color }))} />
        </Field>
        <Field label="Color">
          <Swatches value={e.color} onChange={(c) => set('color', c)} />
        </Field>
      </form>
    </Modal>
  )
}
