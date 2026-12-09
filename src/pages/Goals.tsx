import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Goal } from '../types'
import { Card, Check, Empty, Field, Modal, PageHeader, Progress, Segmented } from '../components/ui'
import { Ring } from '../components/charts'
import { diffDays, fmtShort, todayStr } from '../lib/date'
import { goalProgress } from '../lib/hooks'
import { Icon } from '../components/Icon'

const AREAS = ['Health', 'Fitness', 'Money', 'Career', 'Growth', 'Relationships', 'Home', 'Fun', 'Other']

export default function GoalsPage() {
  const { goals } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [edit, setEdit] = useState<Goal | 'new' | null>(null)
  const blank = (): Omit<Goal, 'id'> => ({ title: '', area: 'Growth', milestones: [], progress: 0, status: 'active' })
  const [draft, setDraft] = useState<Omit<Goal, 'id'>>(blank())
  const [newMs, setNewMs] = useState('')
  const [filter, setFilter] = useState<'active' | 'done' | 'paused' | 'all'>('active')
  const list = goals.filter((g) => filter === 'all' || g.status === filter)

  const open = (g: Goal | 'new') => {
    setDraft(g === 'new' ? blank() : { ...g })
    setEdit(g)
  }

  return (
    <div>
      <PageHeader
        title="Goals"
        icon="target"
        subtitle={`${goals.filter((g) => g.status === 'active').length} in progress · ${goals.filter((g) => g.status === 'done').length} achieved`}
        actions={
          <>
            <Segmented
              options={[
                { id: 'active', label: 'Active' },
                { id: 'done', label: 'Achieved' },
                { id: 'paused', label: 'Paused' },
                { id: 'all', label: 'All' },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <button className="btn btn-primary" onClick={() => open('new')}>
              + Goal
            </button>
          </>
        }
      />
      {list.length === 0 ? (
        <Card>
          <Empty art="sprout" title="No goals here" text="Pick something you want to have done by the end of the year." />
        </Card>
      ) : (
        <div className="grid-3">
          {list.map((g) => {
            const p = goalProgress(g)
            const left = g.target ? diffDays(g.target, todayStr()) : null
            return (
              <Card key={g.id}>
                <div className="row gap" style={{ alignItems: 'flex-start' }}>
                  <Ring value={p} size={64}>
                    {p}%
                  </Ring>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <span className="chip">{g.area}</span>
                    <h3 style={{ margin: '6px 0 2px' }}>{g.title}</h3>
                    {g.target && (
                      <span className={left! < 0 && g.status === 'active' ? 'neg small' : 'muted small'}>
                        {left! < 0 ? `${-left!} days overdue` : left === 0 ? 'Due today' : `${left} days left`} · {fmtShort(g.target)}
                      </span>
                    )}
                  </div>
                  <button className="icon-btn" onClick={() => open(g)} aria-label="Edit goal">
                    <Icon name="pencil" size={15} />
                  </button>
                </div>
                {g.description && <p className="muted small" style={{ marginTop: 10 }}>{g.description}</p>}
                {g.milestones.length > 0 && (
                  <div className="stack-s" style={{ marginTop: 12 }}>
                    {g.milestones.map((m) => (
                      <div key={m.id} className="row gap-s small">
                        <Check checked={m.done} onChange={() => update('goals', g.id, { milestones: g.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) })} />
                        <span className={m.done ? 'done' : undefined}>{m.text}</span>
                      </div>
                    ))}
                  </div>
                )}
                {g.milestones.length === 0 && (
                  <div style={{ marginTop: 12 }}>
                    <Progress value={g.progress} />
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
      {edit && (
        <Modal
          title={edit === 'new' ? 'New goal' : 'Edit goal'}
          onClose={() => setEdit(null)}
          wide
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={() => {
                    remove('goals', edit.id)
                    setEdit(null)
                  }}
                >
                  Delete
                </button>
              )}
              <button
                className="btn btn-primary"
                disabled={!draft.title.trim()}
                onClick={() => {
                  const data = { ...draft, title: draft.title.trim() }
                  if (edit === 'new') add('goals', data)
                  else update('goals', edit.id, data)
                  setEdit(null)
                }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Field label="Goal">
              <input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Run a half marathon" />
            </Field>
            <div className="form-row">
              <Field label="Area of life">
                <input list="areas" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />
                <datalist id="areas">
                  {AREAS.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </Field>
              <Field label="Target date">
                <input type="date" value={draft.target ?? ''} onChange={(e) => setDraft({ ...draft, target: e.target.value || undefined })} />
              </Field>
              <Field label="Status">
                <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Goal['status'] })}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="done">Achieved</option>
                </select>
              </Field>
            </div>
            <Field label="Why does it matter?">
              <textarea value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
            <Field label="Milestones" hint="Progress is calculated from completed milestones.">
              <div className="stack-s">
                {draft.milestones.map((m) => (
                  <div key={m.id} className="row gap-s">
                    <Check checked={m.done} onChange={() => setDraft({ ...draft, milestones: draft.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) })} />
                    <input value={m.text} onChange={(e) => setDraft({ ...draft, milestones: draft.milestones.map((x) => (x.id === m.id ? { ...x, text: e.target.value } : x)) })} />
                    <button className="icon-btn" onClick={() => setDraft({ ...draft, milestones: draft.milestones.filter((x) => x.id !== m.id) })} aria-label="Remove">
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                ))}
                <form
                  className="quickadd"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!newMs.trim()) return
                    setDraft({ ...draft, milestones: [...draft.milestones, { id: uid(), text: newMs.trim(), done: false }] })
                    setNewMs('')
                  }}
                >
                  <input value={newMs} onChange={(e) => setNewMs(e.target.value)} placeholder="Add a milestone" />
                  <button className="btn">Add</button>
                </form>
              </div>
            </Field>
            {draft.milestones.length === 0 && (
              <Field label={`Manual progress: ${draft.progress}%`}>
                <input type="range" min={0} max={100} value={draft.progress} onChange={(e) => setDraft({ ...draft, progress: Number(e.target.value) })} />
              </Field>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
