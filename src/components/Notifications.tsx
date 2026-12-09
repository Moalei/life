import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import { useToasts, snooze } from '../lib/notify'
import { KIND_ICON, ago, dueReminders, inFuture } from '../lib/reminders'
import type { AppNotification } from '../types'
import { cx } from './ui'
import { fmtStamp, fmtTime } from '../lib/date'
import { Icon, Spot } from './Icon'

export const useUnreadCount = () => useStore((s) => s.notifications.filter((n) => !n.read && !n.snoozeUntil).length)

function SnoozeMenu({ id }: { id: string }) {
  return (
    <select
      className="snooze-select"
      value=""
      aria-label="Snooze"
      onChange={(e) => {
        const v = e.target.value
        if (v) snooze(id, v === 'tomorrow' ? 'tomorrow' : Number(v))
      }}
    >
      <option value="">Snooze…</option>
      <option value="10">10 minutes</option>
      <option value="60">1 hour</option>
      <option value="180">3 hours</option>
      <option value="tomorrow">Tomorrow {fmtTime('09:00')}</option>
    </select>
  )
}

export function NotificationCenter({ onClose, go }: { onClose: () => void; go: (p: string) => void }) {
  const notifications = useStore((s) => s.notifications)
  const settings = useStore((s) => s.settings)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    const t = setInterval(() => setNow(Date.now()), 15000)
    return () => {
      window.removeEventListener('keydown', h)
      clearInterval(t)
    }
  }, [onClose])

  const active = useMemo(() => notifications.filter((n) => !n.snoozeUntil).sort((a, b) => b.at - a.at), [notifications])
  const snoozed = useMemo(() => notifications.filter((n) => n.snoozeUntil).sort((a, b) => a.snoozeUntil! - b.snoozeUntil!), [notifications])
  const unread = active.filter((n) => !n.read).length

  const scheduled = useStore((s) => s)
  const upcoming = useMemo(() => dueReminders(scheduled, now, now + 48 * 3600 * 1000).slice(0, 8), [scheduled, now])

  const open = (n: AppNotification) => {
    update('notifications', n.id, { read: true })
    if (n.link) go(n.link)
    onClose()
  }
  const markAll = () => active.filter((n) => !n.read).forEach((n) => update('notifications', n.id, { read: true }))
  const clearAll = () => notifications.forEach((n) => remove('notifications', n.id))

  return (
    <div className="drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-label="Notifications">
        <div className="drawer-head">
          <h2>
            Notifications {unread > 0 && <span className="badge">{unread}</span>}
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        {!settings.notify.enabled && (
          <div className="notice">
            Notifications are turned off. <a href="#/settings" onClick={onClose}>Turn them on in Settings</a>
          </div>
        )}
        <div className="row gap-s" style={{ padding: '0 16px 10px' }}>
          <button className="btn btn-sm" onClick={markAll} disabled={!unread}>
            Mark all read
          </button>
          <button className="btn btn-sm btn-ghost" onClick={clearAll} disabled={!notifications.length}>
            Clear all
          </button>
        </div>
        <div className="drawer-body">
          {active.length === 0 && (
            <div className="empty">
              <Spot name="bell" size={96} />
              <strong>You’re all caught up</strong>
              <p className="muted small">Reminders for events, tasks, habits and bills show up here.</p>
            </div>
          )}
          {active.map((n) => (
            <div key={n.id} className={cx('notif', !n.read && 'unread')}>
              <span className="notif-ico"><Icon name={KIND_ICON[n.kind]} size={18} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <button className="notif-main" onClick={() => open(n)}>
                  <strong>{n.title}</strong>
                  {n.body && <span className="muted small">{n.body}</span>}
                </button>
                <div className="row gap-s" style={{ marginTop: 6 }}>
                  <span className="tiny muted">{ago(n.at, now)}</span>
                  <span className="grow" />
                  {n.kind !== 'system' && <SnoozeMenu id={n.id} />}
                  {!n.read && (
                    <button className="btn btn-sm btn-ghost" onClick={() => update('notifications', n.id, { read: true })}>
                      <Icon name="check" size={13} /> Read
                    </button>
                  )}
                  <button className="icon-btn" onClick={() => remove('notifications', n.id)} aria-label="Dismiss">
                    <Icon name="x" size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {snoozed.length > 0 && (
            <>
              <div className="drawer-section">Snoozed</div>
              {snoozed.map((n) => (
                <div key={n.id} className="notif snoozed">
                  <span className="notif-ico"><Icon name="moon" size={18} /></span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <strong>{n.title}</strong>
                    <div className="tiny muted">Returns {inFuture(n.snoozeUntil!, now)}</div>
                  </div>
                  <button className="btn btn-sm btn-ghost" onClick={() => update('notifications', n.id, { snoozeUntil: undefined, read: false })}>
                    Show now
                  </button>
                </div>
              ))}
            </>
          )}

          <div className="drawer-section">Scheduled · next 48 hours</div>
          {upcoming.length === 0 && <p className="muted small" style={{ padding: '4px 16px 16px' }}>Nothing scheduled. Add a reminder to an event, task or habit, or create one on the Reminders page.</p>}
          {upcoming.map((u) => (
            <div key={u.key} className="notif upcoming">
              <span className="notif-ico"><Icon name={KIND_ICON[u.kind]} size={18} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="truncate">{u.title}</div>
                <div className="tiny muted">
                  {fmtStamp(u.at, { weekday: 'short', hour: 'numeric', minute: '2-digit' })} · {inFuture(u.at, now)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}

export function ToastHost({ go }: { go: (p: string) => void }) {
  const items = useToasts((s) => s.items)
  const dismiss = useToasts((s) => s.dismiss)
  const update = useStore((s) => s.update)

  return (
    <div className="toast-host" aria-live="polite">
      {items.map((t) => (
        <ToastItem
          key={t.id}
          toast={t}
          onDismiss={() => dismiss(t.id)}
          onOpen={() => {
            update('notifications', t.id, { read: true })
            if (t.link) go(t.link)
            dismiss(t.id)
          }}
        />
      ))}
    </div>
  )
}

function ToastItem({ toast, onDismiss, onOpen }: { toast: ReturnType<typeof useToasts.getState>['items'][number]; onDismiss: () => void; onOpen: () => void }) {
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (hover) return
    const t = setTimeout(onDismiss, 10000)
    return () => clearTimeout(t)
  }, [hover, onDismiss])
  return (
    <div className="toast-card" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} role="status">
      <span className="notif-ico"><Icon name={KIND_ICON[toast.kind]} size={18} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <strong>{toast.title}</strong>
        {toast.body && <div className="muted small">{toast.body}</div>}
        <div className="row gap-s" style={{ marginTop: 8 }}>
          {toast.link && (
            <button className="btn btn-sm btn-primary" onClick={onOpen}>
              Open
            </button>
          )}
          {toast.kind !== 'system' && (
            <button className="btn btn-sm" onClick={() => snooze(toast.id, 10)}>
              Snooze 10m
            </button>
          )}
        </div>
      </div>
      <button className="icon-btn" onClick={onDismiss} aria-label="Dismiss notification">
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}
