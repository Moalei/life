import { useStore } from '../store'
import type { ID, Repeat } from '../types'
import { addDays, addMonths, todayStr } from './date'

export const nextDue = (due: string, repeat: Repeat, anchorDay?: number) => {
  const step = (d: string) => (repeat === 'daily' ? addDays(d, 1) : repeat === 'weekly' ? addDays(d, 7) : repeat === 'monthly' ? addMonths(d, 1, anchorDay) : addMonths(d, 12, anchorDay))
  let n = step(due)
  while (n <= todayStr()) n = step(n) // never schedule the next one in the past
  return n
}

export const isDoneColumn = (name: string) => /^(done|complete|completed|finished|shipped|archive|archived)$/i.test(name.trim())

/** Complete / reopen a task and keep its board column in sync (moves to a "Done" column if the board has one). */
export function toggleTask(id: ID) {
  const { tasks, boards, update } = useStore.getState()
  const t = tasks.find((x) => x.id === id)
  if (!t) return
  const board = boards.find((b) => b.id === t.boardId)
  // a repeating task isn't finished, it just moves on to its next date
  if (!t.done && t.due && t.repeat && t.repeat !== 'none') {
    update('tasks', id, { due: nextDue(t.due, t.repeat, t.anchorDay), checklist: t.checklist.map((c) => ({ ...c, done: false })) })
    return
  }
  const done = !t.done
  const patch: Partial<typeof t> = { done }
  if (board) {
    const doneCol = board.columns.find((c) => isDoneColumn(c.name))
    const current = board.columns.find((c) => c.id === t.columnId)
    if (done && doneCol && doneCol.id !== t.columnId) patch.columnId = doneCol.id
    if (!done && current && isDoneColumn(current.name)) patch.columnId = board.columns.find((c) => !isDoneColumn(c.name))?.id ?? t.columnId
  }
  update('tasks', id, patch)
}

/** Move a task to a column, placing it before `beforeId` (or at the end). */
export function moveTask(id: ID, columnId: ID, beforeId?: ID) {
  const { tasks, boards, update } = useStore.getState()
  const t = tasks.find((x) => x.id === id)
  if (!t) return
  const board = boards.find((b) => b.id === t.boardId)
  const col = board?.columns.find((c) => c.id === columnId)
  const siblings = tasks.filter((x) => x.columnId === columnId && x.id !== id).sort((a, b) => a.order - b.order)
  const idx = beforeId ? siblings.findIndex((x) => x.id === beforeId) : -1
  siblings.splice(idx < 0 ? siblings.length : idx, 0, t)
  siblings.forEach((s, i) => {
    const patch: Partial<typeof s> = { order: i * 10 }
    if (s.id === id) {
      patch.columnId = columnId
      if (col) patch.done = isDoneColumn(col.name)
    }
    update('tasks', s.id, patch)
  })
}
