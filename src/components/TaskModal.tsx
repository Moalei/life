import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Repeat, Task } from '../types'
import { Check, Field, Modal, TagInput } from './ui'
import { PRIORITY } from '../lib/hooks'
import { fmtTime, parse } from '../lib/date'
import RemindSelect from './RemindSelect'
import { Icon } from './Icon'

export default function TaskModal({ task, boardId, columnId, due, onClose }: { task?: Task; boardId?: string; columnId?: string; due?: string; onClose: () => void }) {
  const boards = useStore((s) => s.boards)
  const tasks = useStore((s) => s.tasks)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)

  const initialBoard = task?.boardId ?? boardId ?? boards[0]?.id
  const [t, setT] = useState<Omit<Task, 'id'>>(
    task ?? {
      boardId: initialBoard,
      columnId: columnId ?? boards.find((b) => b.id === initialBoard)?.columns[0]?.id ?? '',
      title: '',
      due,
      priority: 0,
      labels: [],
      checklist: [],
      done: false,
      order: Date.now(),
      createdAt: Date.now(),
    },
  )
  const [newItem, setNewItem] = useState('')
  const set = <K extends keyof typeof t>(k: K, v: (typeof t)[K]) => setT((p) => ({ ...p, [k]: v }))
  const board = boards.find((b) => b.id === t.boardId)
  const allLabels = [...new Set(tasks.flatMap((x) => x.labels))]

  const save = () => {
    if (!t.title.trim()) return
    const next = { ...t, title: t.title.trim(), dueTime: t.due ? t.dueTime : undefined, remind: t.due ? t.remind : undefined, repeat: t.due ? t.repeat : undefined, anchorDay: t.due && t.repeat && t.repeat !== 'none' ? parse(t.due).getDate() : undefined }
    if (task) update('tasks', task.id, next)
    else add('tasks', next)
    onClose()
  }

  return (
    <Modal
      title={task ? 'Edit task' : 'New task'}
      onClose={onClose}
      wide
      footer={
        <>
          {task && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('tasks', task.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={!t.title.trim()}>
            Save
          </button>
        </>
      }
    >
      <div className="form">
        <div className="row gap">
          <Check checked={t.done} onChange={() => set('done', !t.done)} label="Mark done" />
          <input autoFocus value={t.title} onChange={(e) => set('title', e.target.value)} placeholder="Task title" onKeyDown={(e) => e.key === 'Enter' && save()} style={{ fontSize: '1.05rem', fontWeight: 600 }} />
        </div>
        <div className="form-row">
          <Field label="Board">
            <select
              value={t.boardId}
              onChange={(e) => {
                const b = boards.find((x) => x.id === e.target.value)
                setT((p) => ({ ...p, boardId: e.target.value, columnId: b?.columns[0]?.id ?? '' }))
              }}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="List">
            <select value={t.columnId} onChange={(e) => set('columnId', e.target.value)}>
              {board?.columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="form-row">
          <Field label="Due date">
            <input type="date" value={t.due ?? ''} onChange={(e) => set('due', e.target.value || undefined)} />
          </Field>
          <Field label="Priority">
            <select value={t.priority} onChange={(e) => set('priority', Number(e.target.value) as Task['priority'])}>
              {PRIORITY.map((p, i) => (
                <option key={i} value={i}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {t.due && (
          <Field label="Repeats" hint="Checking it off schedules the next one.">
            <select value={t.repeat ?? 'none'} onChange={(e) => set('repeat', e.target.value === 'none' ? undefined : (e.target.value as Repeat))}>
              <option value="none">Does not repeat</option>
              <option value="daily">Every day</option>
              <option value="weekly">Every week</option>
              <option value="monthly">Every month</option>
              <option value="yearly">Every year</option>
            </select>
          </Field>
        )}
        {t.due && (
          <div className="form-row">
            <Field label="Due time (optional)">
              <input type="time" value={t.dueTime ?? ''} onChange={(e) => set('dueTime', e.target.value || undefined)} />
            </Field>
            <RemindSelect value={t.remind} onChange={(v) => set('remind', v)} hint={t.dueTime ? undefined : `Without a time, reminders count from ${fmtTime('09:00')}.`} />
          </div>
        )}
        <Field label="Labels" hint={allLabels.length ? `Used before: ${allLabels.slice(0, 8).join(', ')}` : 'Press Enter or comma to add'}>
          <TagInput value={t.labels} onChange={(v) => set('labels', v)} placeholder="e.g. home, work" />
        </Field>
        <Field label="Notes">
          <textarea value={t.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <Field label={`Checklist${t.checklist.length ? ` (${t.checklist.filter((c) => c.done).length}/${t.checklist.length})` : ''}`}>
          <div className="stack-s">
            {t.checklist.map((c) => (
              <div key={c.id} className="row gap-s">
                <Check checked={c.done} onChange={() => set('checklist', t.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />
                <input
                  value={c.text}
                  className={c.done ? 'done' : undefined}
                  onChange={(e) => set('checklist', t.checklist.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)))}
                />
                <button className="icon-btn" onClick={() => set('checklist', t.checklist.filter((x) => x.id !== c.id))} aria-label="Remove item">
                  <Icon name="x" size={14} />
                </button>
              </div>
            ))}
            <form
              className="quickadd"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newItem.trim()) return
                set('checklist', [...t.checklist, { id: uid(), text: newItem.trim(), done: false }])
                setNewItem('')
              }}
            >
              <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a checklist item" />
              <button className="btn" type="submit">
                Add
              </button>
            </form>
          </div>
        </Field>
      </div>
    </Modal>
  )
}
