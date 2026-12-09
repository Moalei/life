import { useEffect } from 'react'
import { useStore } from '../store'
import { useDialog, useSnack } from '../lib/dialog'
import { undoLabel, useUndo } from '../lib/undo'
import { Modal, cx } from './ui'

/** Renders the dialog opened by ask() */
export function ConfirmHost() {
  const p = useDialog((s) => s.pending)
  if (!p) return null
  const done = (ok: boolean) => {
    useDialog.setState({ pending: null })
    p.resolve(ok)
  }
  return (
    <Modal
      title={p.title ?? 'Are you sure?'}
      onClose={() => done(false)}
      footer={
        <>
          <button className="btn" onClick={() => done(false)}>
            {p.cancel ?? 'Cancel'}
          </button>
          <button className={cx('btn', p.danger ? 'btn-danger-solid' : 'btn-primary')} autoFocus onClick={() => done(true)}>
            {p.confirm ?? (p.danger ? 'Delete' : 'OK')}
          </button>
        </>
      }
    >
      <p style={{ whiteSpace: 'pre-line' }}>{p.message}</p>
    </Modal>
  )
}

const isTyping = (el: Element | null) => !!el && (el.matches('input,textarea,select') || (el as HTMLElement).isContentEditable)

/** "Task deleted · Undo" bar, plus one-off messages from say() */
export function SnackHost() {
  const entry = useUndo((s) => s.entry)
  const snack = useSnack((s) => s.snack)

  const undo = () => {
    const e = useUndo.getState().entry
    if (!e) return
    useStore.setState(e.snapshot)
    useUndo.getState().clear()
    useSnack.setState({ snack: null })
  }

  useEffect(() => {
    if (!entry) return
    const t = setTimeout(() => useUndo.getState().clear(), 10000)
    return () => clearTimeout(t)
  }, [entry])

  useEffect(() => {
    if (!snack) return
    const t = setTimeout(() => useSnack.setState({ snack: null }), snack.tone === 'error' ? 12000 : 4500)
    return () => clearTimeout(t)
  }, [snack])

  // Ctrl/⌘+Z undoes the last delete when you're not typing somewhere
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && useUndo.getState().entry && !isTyping(document.activeElement)) {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // an undo offer is more important than an info message said at the same moment, an error more important than both;
  // a message said after the offer was made is news, so it shows first and the offer comes back after it
  const showSnack = snack && (snack.tone === 'error' || !entry || snack.at > entry.at)
  return (
    <div className="snack-host" aria-live="polite">
      {showSnack ? (
        <div className={cx('snack', snack.tone === 'error' && 'snack-error')} role={snack.tone === 'error' ? 'alert' : 'status'}>
          <span>{snack.text}</span>
          <button className="snack-btn" onClick={() => useSnack.setState({ snack: null })} aria-label="Dismiss">
            ×
          </button>
        </div>
      ) : entry ? (
        <div className="snack" role="status">
          <span>{undoLabel(entry)}</span>
          <button className="snack-btn snack-undo" onClick={undo}>
            Undo
          </button>
          <button className="snack-btn" onClick={() => useUndo.getState().clear()} aria-label="Dismiss">
            ×
          </button>
        </div>
      ) : null}
    </div>
  )
}
