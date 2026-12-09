import { useMemo, useState } from 'react'
import { uid, useStore } from '../store'
import type { BodyMetric, DateStr, ExerciseEntry, Workout } from '../types'
import { Card, Empty, Field, Modal, PageHeader, Tabs, cx } from '../components/ui'
import { BarChart, LineChart } from '../components/charts'
import { DAY_NAMES, addDays, fmtShort, orderedDayNames, startOfWeek, todayStr, weekOrder, weekday } from '../lib/date'
import { lengthUnit } from '../lib/units'
import { Icon } from '../components/Icon'

type Tab = 'log' | 'plan' | 'body'

export default function FitnessPage() {
  const [tab, setTab] = useState<Tab>('log')
  const workouts = useStore((s) => s.workouts)
  const weekStart = useStore((s) => s.settings.weekStart)
  const thisWeek = workouts.filter((w) => w.date >= startOfWeek(todayStr(), weekStart)).length
  return (
    <div>
      <PageHeader title="Fitness" icon="fitness" subtitle={thisWeek ? `${thisWeek} workout${thisWeek === 1 ? '' : 's'} this week` : 'No workouts yet this week'} />
      <Tabs<Tab>
        tabs={[
          { id: 'log', label: 'Workout log' },
          { id: 'plan', label: 'Weekly plan & routines' },
          { id: 'body', label: 'Body metrics' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'log' && <Log />}
      {tab === 'plan' && <Plan />}
      {tab === 'body' && <Body />}
    </div>
  )
}

export function WorkoutModal({ workout, date, routineId, onClose }: { workout?: Workout; date?: DateStr; routineId?: string; onClose: () => void }) {
  const { routines } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const unit = useStore((s) => s.settings.weightUnit)
  const dUnit = useStore((s) => s.settings.distanceUnit)
  const kinds = useStore((s) => s.settings.workoutKinds)
  const history = useStore((s) => s.workouts)

  const fromRoutine = (id?: string): Partial<Workout> => {
    const r = routines.find((x) => x.id === id)
    if (!r) return {}
    return {
      name: r.name,
      kind: r.exercises.length ? 'Strength' : 'Other',
      exercises: r.exercises.map((name) => {
        // prefill with the last time this exercise was done
        const last = [...history].sort((a, b) => b.date.localeCompare(a.date)).flatMap((w) => w.exercises).find((e) => e.name.toLowerCase() === name.toLowerCase())
        return { id: uid(), name, sets: last ? last.sets.map((s) => ({ ...s })) : [{ reps: 10, weight: 0 }] }
      }),
    }
  }
  const [w, setW] = useState<Omit<Workout, 'id'>>(() => workout ?? { date: date ?? todayStr(), name: '', kind: 'Strength', exercises: [], ...fromRoutine(routineId) })
  const setEx = (id: string, fn: (e: ExerciseEntry) => ExerciseEntry) => setW((p) => ({ ...p, exercises: p.exercises.map((e) => (e.id === id ? fn(e) : e)) }))
  const volume = w.exercises.reduce((s, e) => s + e.sets.reduce((a, x) => a + x.reps * x.weight, 0), 0)

  const save = () => {
    const data = { ...w, name: w.name.trim() || w.kind }
    if (workout) update('workouts', workout.id, data)
    else add('workouts', data)
    onClose()
  }

  return (
    <Modal
      title={workout ? 'Edit workout' : 'Log a workout'}
      onClose={onClose}
      wide
      footer={
        <>
          {workout && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('workouts', workout.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          {volume > 0 && <span className="muted small spacer">Volume: {Math.round(volume).toLocaleString()} {unit}</span>}
          <button className="btn btn-primary" onClick={save}>
            Save
          </button>
        </>
      }
    >
      <div className="form">
        {!workout && routines.length > 0 && (
          <Field label="Start from a routine">
            <select
              value=""
              onChange={(e) => {
                const f = fromRoutine(e.target.value)
                setW((p) => ({ ...p, ...f }))
              }}
            >
              <option value="">Choose…</option>
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="form-row">
          <Field label="Name">
            <input value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} placeholder="Push day, Morning run…" />
          </Field>
          <Field label="Type">
            <select value={w.kind} onChange={(e) => setW({ ...w, kind: e.target.value })}>
              {[...new Set([...kinds, w.kind])].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" value={w.date} onChange={(e) => setW({ ...w, date: e.target.value })} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Duration (min)">
            <input type="number" min={0} value={w.duration ?? ''} onChange={(e) => setW({ ...w, duration: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
          <Field label={`Distance (${dUnit})`}>
            <input type="number" min={0} step="0.1" value={w.distance ?? ''} onChange={(e) => setW({ ...w, distance: e.target.value ? Number(e.target.value) : undefined })} />
          </Field>
        </div>
        <div className="stack">
          {w.exercises.map((ex) => (
            <div key={ex.id} className="exercise">
              <div className="row gap-s">
                <input className="strong" value={ex.name} onChange={(e) => setEx(ex.id, (x) => ({ ...x, name: e.target.value }))} aria-label="Exercise name" />
                <button className="icon-btn" onClick={() => setW((p) => ({ ...p, exercises: p.exercises.filter((x) => x.id !== ex.id) }))} aria-label="Remove exercise">
                  <Icon name="x" size={14} />
                </button>
              </div>
              <div className="sets">
                {ex.sets.map((s, i) => (
                  <div key={i} className="row gap-s">
                    <span className="muted small" style={{ width: 40 }}>
                      Set {i + 1}
                    </span>
                    <input type="number" min={0} value={s.weight} onChange={(e) => setEx(ex.id, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? { ...y, weight: Number(e.target.value) } : y)) }))} style={{ width: 80 }} aria-label="Weight" />
                    <span className="muted small">{unit} ×</span>
                    <input type="number" min={0} value={s.reps} onChange={(e) => setEx(ex.id, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? { ...y, reps: Number(e.target.value) } : y)) }))} style={{ width: 70 }} aria-label="Reps" />
                    <span className="muted small">reps</span>
                    <button className="icon-btn" onClick={() => setEx(ex.id, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== i) }))} aria-label="Remove set">
                      −
                    </button>
                  </div>
                ))}
                <button className="btn btn-sm btn-ghost" onClick={() => setEx(ex.id, (x) => ({ ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] ?? { reps: 10, weight: 0 }) }] }))}>
                  + Set
                </button>
              </div>
            </div>
          ))}
          <button className="btn" onClick={() => setW((p) => ({ ...p, exercises: [...p.exercises, { id: uid(), name: '', sets: [{ reps: 10, weight: 0 }] }] }))}>
            + Exercise
          </button>
        </div>
        <Field label="Notes">
          <textarea value={w.notes ?? ''} onChange={(e) => setW({ ...w, notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}

function Log() {
  const { workouts, settings } = useStore()
  const [modal, setModal] = useState<{ workout?: Workout } | null>(null)
  const today = todayStr()
  const sorted = useMemo(() => [...workouts].sort((a, b) => b.date.localeCompare(a.date)), [workouts])
  const wkStart = startOfWeek(today, settings.weekStart)
  const thisWeek = workouts.filter((w) => w.date >= wkStart)
  const last8 = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(wkStart, -7 * (7 - i))
    const end = addDays(start, 6)
    return { label: fmtShort(start), value: workouts.filter((w) => w.date >= start && w.date <= end).length }
  })
  const minutes = thisWeek.reduce((s, w) => s + (w.duration ?? 0), 0)
  const dist = thisWeek.reduce((s, w) => s + (w.distance ?? 0), 0)

  return (
    <div className="stack">
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">This week</span>
            <span className="stat-value">{thisWeek.length} workouts</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Active time</span>
            <span className="stat-value">{minutes} min</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Distance</span>
            <span className="stat-value">{Math.round(dist * 10) / 10} {settings.distanceUnit}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">All time</span>
            <span className="stat-value">{workouts.length}</span>
          </div>
        </Card>
      </div>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Card title="Workouts per week">
          <BarChart data={last8} height={120} format={(n) => `${n} workouts`} />
        </Card>
        <Card title="Recent" actions={<button className="btn btn-primary btn-sm" onClick={() => setModal({})}>+ Log workout</button>}>
          {sorted.length === 0 ? (
            <Empty art="dumbbell" title="No workouts yet" text="Log your first session to start your streak." />
          ) : (
            <div className="list">
              {sorted.slice(0, 8).map((w) => (
                <div key={w.id} className="list-item clickable" onClick={() => setModal({ workout: w })}>
                  <span className="grow">
                    <strong>{w.name}</strong>
                    <span className="muted small"> · {w.kind}</span>
                  </span>
                  <span className="muted small">{[w.duration && `${w.duration} min`, w.distance && `${w.distance} ${settings.distanceUnit}`, w.exercises.length && `${w.exercises.length} exercises`].filter(Boolean).join(' · ')}</span>
                  <span className="muted small" style={{ width: 56, textAlign: 'right' }}>
                    {fmtShort(w.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <ExerciseProgress />
      {modal && <WorkoutModal workout={modal.workout} onClose={() => setModal(null)} />}
    </div>
  )
}

function ExerciseProgress() {
  const { workouts, settings } = useStore()
  const names = useMemo(() => [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name)).filter(Boolean))].sort(), [workouts])
  const [name, setName] = useState('')
  const sel = name || names[0]
  if (!names.length) return null
  const points = workouts
    .filter((w) => w.exercises.some((e) => e.name === sel))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((w) => ({
      label: fmtShort(w.date),
      value: Math.max(...w.exercises.filter((e) => e.name === sel).flatMap((e) => e.sets.map((s) => s.weight))),
    }))
  return (
    <Card
      title="Strength progress (top set)"
      actions={
        <select value={sel} onChange={(e) => setName(e.target.value)} style={{ width: 200 }}>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      }
    >
      <LineChart points={points} format={(n) => `${n} ${settings.weightUnit}`} />
    </Card>
  )
}

function Plan() {
  const { routines, routineSchedule, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const setRoutineDay = useStore((s) => s.setRoutineDay)
  const [edit, setEdit] = useState<string | 'new' | null>(null)
  const [name, setName] = useState('')
  const [exText, setExText] = useState('')
  const order = weekOrder(settings.weekStart)
  const names = orderedDayNames(settings.weekStart)
  const today = weekday(todayStr())

  const open = (id: string | 'new') => {
    const r = routines.find((x) => x.id === id)
    setName(r?.name ?? '')
    setExText(r?.exercises.join('\n') ?? '')
    setEdit(id)
  }
  const save = () => {
    const data = { name: name.trim(), exercises: exText.split('\n').map((s) => s.trim()).filter(Boolean) }
    if (!data.name) return
    if (edit === 'new') add('routines', data)
    else if (edit) update('routines', edit, data)
    setEdit(null)
  }

  return (
    <div className="stack">
      <Card title="Weekly schedule">
        <div className="week-plan">
          {order.map((wd, i) => (
            <div key={wd} className={cx('week-plan-day', wd === today && 'today')}>
              <span className="muted small strong">{names[i]}</span>
              <select value={routineSchedule[wd] ?? ''} onChange={(e) => setRoutineDay(wd, e.target.value || undefined)}>
                <option value="">Rest</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Routines" actions={<button className="btn btn-primary btn-sm" onClick={() => open('new')}>+ Routine</button>}>
        {routines.length === 0 ? (
          <Empty art="box" title="No routines" text="Create reusable workouts like “Push day” or “Easy run”, then schedule them above." />
        ) : (
          <div className="grid-3">
            {routines.map((r) => (
              <div key={r.id} className="subcard" onClick={() => open(r.id)}>
                <strong>{r.name}</strong>
                <p className="muted small" style={{ marginTop: 4 }}>
                  {r.exercises.length ? r.exercises.join(' · ') : 'Cardio / free-form'}
                </p>
                <p className="tiny muted" style={{ marginTop: 8 }}>
                  {Object.entries(routineSchedule).filter(([, v]) => v === r.id).map(([k]) => DAY_NAMES[Number(k)]).join(', ') || 'Not scheduled'}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
      {edit && (
        <Modal
          title={edit === 'new' ? 'New routine' : 'Edit routine'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={() => {
                    remove('routines', edit)
                    setEdit(null)
                  }}
                >
                  Delete
                </button>
              )}
              <button className="btn btn-primary" disabled={!name.trim()} onClick={save}>
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Field label="Name">
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Exercises" hint="One per line. Leave empty for cardio or free-form sessions.">
              <textarea rows={6} value={exText} onChange={(e) => setExText(e.target.value)} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Body() {
  const { metrics, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [draft, setDraft] = useState<{ date: DateStr; weight: string; bodyFat: string; waist: string }>({ date: todayStr(), weight: '', bodyFat: '', waist: '' })
  const sorted = [...metrics].sort((a, b) => a.date.localeCompare(b.date))
  const weights = sorted.filter((m) => m.weight !== undefined)
  const latest = weights[weights.length - 1]
  const first = weights[0]

  const submit = () => {
    const m: Omit<BodyMetric, 'id'> = {
      date: draft.date,
      weight: draft.weight ? Number(draft.weight) : undefined,
      bodyFat: draft.bodyFat ? Number(draft.bodyFat) : undefined,
      waist: draft.waist ? Number(draft.waist) : undefined,
    }
    if (m.weight === undefined && m.bodyFat === undefined && m.waist === undefined) return
    const existing = metrics.find((x) => x.date === m.date)
    if (existing) update('metrics', existing.id, m)
    else add('metrics', m)
    setDraft({ ...draft, weight: '', bodyFat: '', waist: '' })
  }

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="stack">
        <Card title={`Weight (${settings.weightUnit})`}>
          {latest && first && (
            <div className="row gap" style={{ gap: 28, marginBottom: 12 }}>
              <div className="stat">
                <span className="stat-label">Current</span>
                <span className="stat-value">{latest.weight}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Change</span>
                <span className="stat-value">{Math.round(((latest.weight ?? 0) - (first.weight ?? 0)) * 10) / 10 > 0 ? '+' : ''}{Math.round(((latest.weight ?? 0) - (first.weight ?? 0)) * 10) / 10}</span>
              </div>
            </div>
          )}
          <LineChart points={weights.map((m) => ({ label: fmtShort(m.date), value: m.weight! }))} format={(n) => `${n} ${settings.weightUnit}`} />
        </Card>
        {sorted.some((m) => m.bodyFat !== undefined) && (
          <Card title="Body fat %">
            <LineChart points={sorted.filter((m) => m.bodyFat !== undefined).map((m) => ({ label: fmtShort(m.date), value: m.bodyFat! }))} color="var(--warn)" format={(n) => `${n}%`} />
          </Card>
        )}
      </div>
      <Card title="Add measurement">
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <div className="form-row">
            <Field label="Date">
              <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </Field>
            <Field label={`Weight (${settings.weightUnit})`}>
              <input type="number" step="0.1" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: e.target.value })} />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Body fat %">
              <input type="number" step="0.1" value={draft.bodyFat} onChange={(e) => setDraft({ ...draft, bodyFat: e.target.value })} />
            </Field>
            <Field label={`Waist (${lengthUnit(settings)})`}>
              <input type="number" step="0.1" value={draft.waist} onChange={(e) => setDraft({ ...draft, waist: e.target.value })} />
            </Field>
          </div>
          <button className="btn btn-primary">Save</button>
        </form>
        <div className="list" style={{ marginTop: 16, maxHeight: 280, overflowY: 'auto' }}>
          {[...sorted].reverse().map((m) => (
            <div key={m.id} className="list-item">
              <span className="muted small" style={{ width: 60 }}>
                {fmtShort(m.date)}
              </span>
              <span className="grow small">{[m.weight !== undefined && `${m.weight} ${settings.weightUnit}`, m.bodyFat !== undefined && `${m.bodyFat}% fat`, m.waist !== undefined && `${m.waist} ${lengthUnit(settings)} waist`].filter(Boolean).join(' · ')}</span>
              <button className="icon-btn" onClick={() => remove('metrics', m.id)} aria-label="Delete">
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
