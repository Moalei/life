import { useMemo, useState } from 'react'
import { uid, useStore } from '../store'
import type { Board, Task } from '../types'
import { Check, Empty, Field, Modal, PageHeader, QuickAdd, Segmented, cx } from '../components/ui'
import TaskModal from '../components/TaskModal'
import { PRIORITY } from '../lib/hooks'
import { diffDays, fmtTime, relativeDay, todayStr } from '../lib/date'
import { describeQuick, parseQuick, quickDay } from '../lib/quick'
import { isDoneColumn, moveTask, toggleTask } from '../lib/actions'
import { Icon } from '../components/Icon'
import { ask } from '../lib/dialog'
import { recordChange } from '../lib/undo'

export function TaskCard({ task, onOpen, showBoard }: { task: Task; onOpen: () => void; showBoard?: string }) {
  const today = todayStr()
  const overdue = !task.done && task.due && task.due < today
  const doneItems = task.checklist.filter((c) => c.done).length
  return (
    <div className={cx('kcard', task.done && 'is-done')} onClick={onOpen}>
      <div className="row gap-s" style={{ alignItems: 'flex-start' }}>
        <Check checked={task.done} onChange={() => toggleTask(task.id)} label="Complete task" />
        <span className={cx('grow', task.done && 'done')} style={{ fontWeight: 500, lineHeight: 1.35 }}>
          {task.title}
        </span>
        {task.priority > 0 && <span className="dot" style={{ background: PRIORITY[task.priority].color, marginTop: 5 }} title={PRIORITY[task.priority].label + ' priority'} />}
      </div>
      {(task.due || task.labels.length > 0 || task.checklist.length > 0 || showBoard) && (
        <div className="row gap-s wrap" style={{ marginTop: 8 }}>
          {showBoard && <span className="chip">{showBoard}</span>}
          {task.due && (
            <span className="chip" style={overdue ? { background: '#e5484d22', color: 'var(--danger)' } : task.due === today ? { background: 'var(--accent-soft)', color: 'var(--accent)' } : undefined}>
              <Icon name="calendar" size={12} /> {relativeDay(task.due)}
            </span>
          )}
          {task.checklist.length > 0 && (
            <span className="chip">
              <Icon name="check" size={12} /> {doneItems}/{task.checklist.length}
            </span>
          )}
          {task.labels.map((l) => (
            <span key={l} className="chip">
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function BoardView({ board, onOpen }: { board: Board; onOpen: (t: Task) => void }) {
  const tasks = useStore((s) => s.tasks)
  const weekStart = useStore((s) => s.settings.weekStart)
  const update = useStore((s) => s.update)
  const add = useStore((s) => s.add)
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<{ col: string; before?: string } | null>(null)

  const setColumns = (columns: Board['columns']) => update('boards', board.id, { columns })

  return (
    <div className="kanban">
      {board.columns.map((col) => {
        const items = tasks.filter((t) => t.boardId === board.id && t.columnId === col.id).sort((a, b) => a.order - b.order)
        return (
          <div
            key={col.id}
            className={cx('kcol', over?.col === col.id && drag && 'over')}
            onDragOver={(e) => {
              e.preventDefault()
              if (over?.col !== col.id || over.before) setOver({ col: col.id })
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag) moveTask(drag, col.id, over?.col === col.id ? over.before : undefined)
              setDrag(null)
              setOver(null)
            }}
          >
            <div className="kcol-head">
              <input
                className="inline-input strong"
                value={col.name}
                onChange={(e) => setColumns(board.columns.map((c) => (c.id === col.id ? { ...c, name: e.target.value } : c)))}
                aria-label="List name"
              />
              <span className="muted small">{items.length}</span>
              <button
                className="icon-btn"
                title="Delete list"
                onClick={async () => {
                  if (items.length && !(await ask({ title: 'Delete this list?', message: `“${col.name}” and its ${items.length} task${items.length === 1 ? '' : 's'} will be deleted.`, confirm: 'Delete list', danger: true }))) return
                  const before = useStore.getState()
                  const previous = { tasks: before.tasks, boards: before.boards }
                  items.forEach((t) => before.remove('tasks', t.id))
                  setColumns(board.columns.filter((c) => c.id !== col.id))
                  recordChange(`List “${col.name}” deleted`, previous)
                }}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
            <div className="kcol-body">
              {items.map((t) => (
                <div
                  key={t.id}
                  draggable
                  className={cx(drag === t.id && 'dragging', over?.before === t.id && over.col === col.id && 'drop-before')}
                  onDragStart={() => setDrag(t.id)}
                  onDragEnd={() => {
                    setDrag(null)
                    setOver(null)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    if (drag && drag !== t.id) setOver({ col: col.id, before: t.id })
                  }}
                >
                  <TaskCard task={t} onOpen={() => onOpen(t)} />
                </div>
              ))}
            </div>
            <QuickAdd
              placeholder="+ Add a task"
              button="Add"
              preview={(text) => describeQuick(parseQuick(text, new Date(), weekStart), quickDay, fmtTime)}
              onAdd={(text) => {
                const q = parseQuick(text, new Date(), weekStart)
                add('tasks', {
                  boardId: board.id,
                  columnId: col.id,
                  title: q.title,
                  due: q.date,
                  dueTime: q.date ? q.time : undefined,
                  priority: q.priority ?? 0,
                  labels: q.labels,
                  checklist: [],
                  done: isDoneColumn(col.name),
                  order: Date.now(),
                  createdAt: Date.now(),
                })
              }}
            />
          </div>
        )
      })}
      <div className="kcol kcol-new">
        <button className="btn" onClick={() => setColumns([...board.columns, { id: uid(), name: 'New list' }])}>
          + Add list
        </button>
      </div>
    </div>
  )
}

type Filter = 'open' | 'today' | 'overdue' | 'upcoming' | 'done' | 'all'

function ListView({ boards, onOpen }: { boards: Board[]; onOpen: (t: Task) => void }) {
  const tasks = useStore((s) => s.tasks)
  const [filter, setFilter] = useState<Filter>('open')
  const [q, setQ] = useState('')
  const [label, setLabel] = useState('')
  const today = todayStr()
  const labels = [...new Set(tasks.flatMap((t) => t.labels))]

  const list = useMemo(() => {
    return tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q.toLowerCase())) return false
        if (label && !t.labels.includes(label)) return false
        switch (filter) {
          case 'open':
            return !t.done
          case 'today':
            return !t.done && t.due === today
          case 'overdue':
            return !t.done && !!t.due && t.due < today
          case 'upcoming':
            return !t.done && !!t.due && t.due > today
          case 'done':
            return t.done
          default:
            return true
        }
      })
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.priority - a.priority)
  }, [tasks, filter, q, label, today])

  return (
    <div className="stack">
      <div className="row gap wrap">
        <Segmented<Filter>
          options={[
            { id: 'open', label: 'Open' },
            { id: 'today', label: 'Today' },
            { id: 'overdue', label: 'Overdue' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'done', label: 'Done' },
            { id: 'all', label: 'All' },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <input style={{ width: 200 }} placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} />
        {labels.length > 0 && (
          <select style={{ width: 150 }} value={label} onChange={(e) => setLabel(e.target.value)}>
            <option value="">All labels</option>
            {labels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        )}
      </div>
      <div className="card">
        {list.length === 0 ? (
          <Empty art="check" title="Nothing here" text="No tasks match this filter." />
        ) : (
          <div className="list" style={{ padding: '4px 12px' }}>
            {list.map((t) => {
              const overdue = !t.done && t.due && diffDays(t.due, today) < 0
              return (
                <div key={t.id} className="list-item clickable" onClick={() => onOpen(t)}>
                  <Check checked={t.done} onChange={() => toggleTask(t.id)} />
                  <span className={cx('grow truncate', t.done && 'done')}>{t.title}</span>
                  {t.labels.map((l) => (
                    <span key={l} className="chip">
                      {l}
                    </span>
                  ))}
                  <span className="chip">{boards.find((b) => b.id === t.boardId)?.name}</span>
                  {t.priority > 0 && <span className="dot" style={{ background: PRIORITY[t.priority].color }} />}
                  <span className={cx('small', overdue ? 'neg' : 'muted')} style={{ width: 80, textAlign: 'right' }}>
                    {t.due ? relativeDay(t.due) : ''}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default function TasksPage() {
  const boards = useStore((s) => s.boards)
  const tasks = useStore((s) => s.tasks)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const overdueCount = tasks.filter((t) => !t.done && t.due && t.due < todayStr()).length
  const [boardId, setBoardId] = useState(boards[0]?.id ?? '')
  const [view, setView] = useState<'board' | 'list'>('board')
  const [modal, setModal] = useState<{ task?: Task } | null>(null)
  const [manage, setManage] = useState(false)
  const [newName, setNewName] = useState('')

  const board = boards.find((b) => b.id === boardId) ?? boards[0]

  return (
    <div>
      <PageHeader
        title="Tasks"
        icon="tasks"
        subtitle={`${tasks.filter((t) => !t.done).length} open${overdueCount ? ` · ${overdueCount} overdue` : ''}`}
        actions={
          <>
            <Segmented options={[{ id: 'board', label: 'Board' }, { id: 'list', label: 'All tasks' }]} value={view} onChange={setView} />
            <button className="btn btn-primary" onClick={() => setModal({})} disabled={!boards.length}>
              + Task
            </button>
          </>
        }
      />
      {view === 'board' && (
        <div className="row gap-s wrap" style={{ marginBottom: 16 }}>
          {boards.map((b) => (
            <button key={b.id} className={cx('btn btn-sm', board?.id === b.id && 'btn-primary')} onClick={() => setBoardId(b.id)}>
              {b.name}
            </button>
          ))}
          <button className="btn btn-sm btn-ghost" onClick={() => setManage(true)}>
            + New / manage boards
          </button>
        </div>
      )}
      {view === 'board' ? (
        board ? (
          <BoardView board={board} onOpen={(t) => setModal({ task: t })} />
        ) : (
          <Empty art="box" title="No boards yet" action={<button className="btn btn-primary" onClick={() => setManage(true)}>Create a board</button>} />
        )
      ) : (
        <ListView boards={boards} onOpen={(t) => setModal({ task: t })} />
      )}

      {modal && <TaskModal task={modal.task} boardId={board?.id} onClose={() => setModal(null)} />}
      {manage && (
        <Modal title="Boards" onClose={() => setManage(false)}>
          <div className="form">
            <div className="stack-s">
              {boards.map((b) => (
                <div key={b.id} className="row gap-s">
                  <input value={b.name} onChange={(e) => update('boards', b.id, { name: e.target.value })} />
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={async () => {
                      if (await ask({ title: 'Delete this board?', message: `“${b.name}” and all of its tasks will be deleted.`, confirm: 'Delete board', danger: true })) {
                        remove('boards', b.id)
                        if (boardId === b.id) setBoardId('')
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
            <Field label="New board">
              <form
                className="quickadd"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newName.trim()) return
                  const id = add('boards', { name: newName.trim(), columns: [{ id: uid(), name: 'To do' }, { id: uid(), name: 'Doing' }, { id: uid(), name: 'Done' }] })
                  setBoardId(id)
                  setNewName('')
                  setManage(false)
                }}
              >
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Home renovation" />
                <button className="btn btn-primary" type="submit">
                  Create
                </button>
              </form>
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}
