import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ACCENTS } from '../store'
import { Icon, IconTile, Spot, type IconName, type SpotName } from './Icon'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // remember what had focus *before* the dialog mounts (autoFocus inputs steal it during commit)
  const [previous] = useState(() => document.activeElement as HTMLElement | null)

  // Focus handling: move focus in, keep Tab inside the topmost dialog, give focus back on close
  useEffect(() => {
    const el = ref.current
    if (el && !el.contains(document.activeElement)) {
      ;(el.querySelector<HTMLElement>('input:not([type=checkbox]),select,textarea') ?? el.querySelector<HTMLElement>('.modal-foot .btn-primary') ?? el).focus()
    }
    const onKey = (e: KeyboardEvent) => {
      if (!el) return
      const open = document.querySelectorAll('.modal')
      if (open[open.length - 1] !== el) return // only the top-most dialog reacts
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      } else if (e.key === 'Tab') {
        const f = [...el.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')].filter((x) => x.offsetParent !== null)
        if (!f.length) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (previous && document.contains(previous)) previous.focus()
    }
  }, [previous])

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} className={cx('modal', wide && 'modal-wide')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label
      className="field"
      // A label passes clicks on its empty space to its first control: right for a text box, wrong for a row
      // of choice buttons (clicking beside them would pick the first one)
      onClick={(e) => {
        if (e.currentTarget.control instanceof HTMLButtonElement && !(e.target as Element).closest('button')) e.preventDefault()
      }}
    >
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function PageHeader({ title, subtitle, actions, icon, emoji }: { title: string; subtitle?: ReactNode; actions?: ReactNode; icon?: IconName; emoji?: string }) {
  return (
    <header className="page-head">
      <div>
        <div className="page-title-wrap">
          <h1>
            {icon && <IconTile name={icon} size={22} />}
            {emoji && <span className="icon-tile"><span style={{ fontSize: '1.4rem', lineHeight: 1 }}>{emoji}</span></span>}
            {title}
          </h1>
        </div>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row gap wrap">{actions}</div>}
    </header>
  )
}

export function Card({
  title,
  icon,
  color,
  actions,
  children,
  className,
  pad = true,
}: {
  title?: ReactNode
  icon?: IconName
  color?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  pad?: boolean
}) {
  return (
    <section className={cx('card', className)}>
      {(title || actions) && (
        <div className="card-head">
          <h2>
            {icon && <IconTile name={icon} size={15} color={color} />}
            {title}
          </h2>
          <div className="row gap-s">{actions}</div>
        </div>
      )}
      <div className={pad ? 'card-body' : undefined}>{children}</div>
    </section>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={cx('tab', value === t.id && 'active')} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ icon, art = 'box', title, text, action }: { icon?: string; art?: SpotName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon ? <div className="empty-icon">{icon}</div> : <Spot name={art} />}
      <strong>{title}</strong>
      {text && <p className="muted small">{text}</p>}
      {action}
    </div>
  )
}

export function Progress({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="progress" style={{ height }}>
      <div style={{ width: `${v}%`, backgroundColor: color ?? 'var(--mod)' }} />
    </div>
  )
}

export function Check({ checked, onChange, color, label }: { checked: boolean; onChange: () => void; color?: string; label?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? 'Toggle'}
      className={cx('check', checked && 'on')}
      style={color ? ({ '--mod': color } as React.CSSProperties) : undefined}
      onClick={(e) => {
        e.stopPropagation()
        onChange()
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.4 8.6 6.6 11.8 12.6 5" />
      </svg>
    </button>
  )
}

export function Swatches({ value, onChange, colors = ACCENTS }: { value: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button key={c} type="button" aria-label={c} className={cx('swatch', value === c && 'on')} style={{ background: c }} onClick={() => onChange(c)} />
      ))}
    </div>
  )
}

const EMOJIS = ['📝', '📚', '🎬', '🎮', '🍽️', '🌱', '✈️', '🏠', '🎁', '👥', '💼', '🎵', '🐾', '🧰', '💡', '🛒', '📦', '🎯', '💪', '🧘', '❤️', '⭐', '🔥', '☕']
export function IconPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <div className="emoji-row">
      {EMOJIS.map((e) => (
        <button key={e} type="button" className={cx('emoji', value === e && 'on')} onClick={() => onChange(e)}>
          {e}
        </button>
      ))}
      <input className="emoji-input" value={value} maxLength={4} onChange={(e) => onChange(e.target.value)} aria-label="Custom icon" />
    </div>
  )
}

export function Stars({ value = 0, onChange, size = 16 }: { value?: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <span className="stars" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          className={cx('star', n <= value && 'on')}
          onClick={() => onChange?.(n === value ? 0 : n)}
          aria-label={`${n} star`}
        >
          ★
        </button>
      ))}
    </span>
  )
}

export function Chip({ children, color, onRemove }: { children: ReactNode; color?: string; onRemove?: () => void }) {
  return (
    <span className="chip" style={color ? { background: color + '22', color } : undefined}>
      {children}
      {onRemove && (
        <button type="button" className="chip-x" onClick={onRemove} aria-label="Remove">
          ×
        </button>
      )}
    </span>
  )
}

/** Comma/Enter separated tag editor */
export function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState('')
  const commit = () => {
    const parts = draft.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts.length) onChange([...new Set([...value, ...parts])])
    setDraft('')
  }
  return (
    <div className="taginput">
      {value.map((t) => (
        <Chip key={t} onRemove={() => onChange(value.filter((x) => x !== t))}>
          {t}
        </Chip>
      ))}
      <input
        value={draft}
        placeholder={placeholder ?? 'Add…'}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            commit()
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
        }}
      />
    </div>
  )
}

/** Inline text input that commits on Enter, used for quick-add rows */
export function QuickAdd({ placeholder, onAdd, button = 'Add', preview }: { placeholder: string; onAdd: (text: string) => void; button?: string; /** a line shown under the box while typing, e.g. what a date in the text was understood as */ preview?: (text: string) => string }) {
  const [v, setV] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  const submit = () => {
    const t = v.trim()
    if (!t) return
    onAdd(t)
    setV('')
    ref.current?.focus()
  }
  const hint = preview && v.trim() ? preview(v) : ''
  return (
    <div className="quickadd-wrap">
      <form
        className="quickadd"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
        <button className="btn" type="submit">
          {button}
        </button>
      </form>
      {hint && <div className="quick-hint">{hint}</div>}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.id} className={cx(value === o.id && 'on')} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
