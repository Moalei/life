import { useMemo, useState } from 'react'
import { uid, useStore } from '../store'
import type { Collection, Field as FieldDef, FieldType, Row } from '../types'
import { Card, Chip, Empty, Field, IconPicker, Modal, PageHeader, Segmented, Stars, cx } from '../components/ui'
import { fmtShort } from '../lib/date'
import { download, toCSV } from '../lib/files'
import { Icon } from '../components/Icon'
import { ask } from '../lib/dialog'

const f = (name: string, type: FieldType, options?: string[]): Omit<FieldDef, 'id'> => ({ name, type, options })

interface Template {
  name: string
  icon: string
  blurb: string
  view: Collection['view']
  groupBy?: string
  fields: Omit<FieldDef, 'id'>[]
}

const TEMPLATES: Template[] = [
  { name: 'Blank collection', icon: '🗂️', blurb: 'Start from scratch and add your own fields.', view: 'table', fields: [f('Name', 'text')] },
  { name: 'Reading list', icon: '📚', blurb: 'Books with status and ratings.', view: 'board', groupBy: 'Status', fields: [f('Title', 'text'), f('Author', 'text'), f('Status', 'select', ['Want to read', 'Reading', 'Finished']), f('Rating', 'rating')] },
  { name: 'Watchlist', icon: '🎬', blurb: 'Movies and shows to watch.', view: 'board', groupBy: 'Status', fields: [f('Title', 'text'), f('Type', 'select', ['Movie', 'Series', 'Documentary']), f('Status', 'select', ['To watch', 'Watching', 'Watched']), f('Rating', 'rating')] },
  { name: 'Contacts', icon: '👥', blurb: 'People, birthdays and how to reach them.', view: 'table', fields: [f('Name', 'text'), f('Relationship', 'select', ['Family', 'Friend', 'Work', 'Other']), f('Phone', 'text'), f('Email', 'text'), f('Birthday', 'date'), f('Notes', 'text')] },
  { name: 'Trips', icon: '✈️', blurb: 'Places to go and trips planned.', view: 'board', groupBy: 'Status', fields: [f('Destination', 'text'), f('Status', 'select', ['Dreaming', 'Planning', 'Booked', 'Done']), f('When', 'date'), f('Budget', 'number'), f('Link', 'url')] },
  { name: 'Wishlist', icon: '🎁', blurb: 'Things you want to buy, with prices.', view: 'table', fields: [f('Item', 'text'), f('Price', 'number'), f('Priority', 'select', ['Low', 'Medium', 'High']), f('Link', 'url'), f('Bought', 'checkbox')] },
  { name: 'Home maintenance', icon: '🏠', blurb: 'Recurring chores and repairs.', view: 'table', fields: [f('Task', 'text'), f('Area', 'select', ['Kitchen', 'Bathroom', 'Garden', 'Garage', 'Whole house']), f('Last done', 'date'), f('Next due', 'date'), f('Done', 'checkbox')] },
  { name: 'Subscriptions', icon: '📦', blurb: 'What you pay for each month, and when it renews.', view: 'table', fields: [f('Service', 'text'), f('Cost / month', 'number'), f('Renews', 'date'), f('Category', 'select', ['Entertainment', 'Software', 'Health', 'News', 'Other']), f('Active', 'checkbox')] },
  { name: 'Plants', icon: '🌱', blurb: 'Watering and care for your plants.', view: 'gallery', fields: [f('Plant', 'text'), f('Location', 'text'), f('Last watered', 'date'), f('Light', 'select', ['Low', 'Medium', 'Bright'])] },
  { name: 'Gift ideas', icon: '🎀', blurb: 'Who it’s for, the occasion and what you’d get them.', view: 'table', fields: [f('Idea', 'text'), f('For', 'text'), f('Occasion', 'text'), f('Price', 'number'), f('Got it', 'checkbox')] },
  { name: 'Vehicle log', icon: '🚗', blurb: 'Services, fuel and mileage.', view: 'table', fields: [f('What', 'text'), f('Date', 'date'), f('Mileage', 'number'), f('Cost', 'number'), f('Notes', 'text')] },
]

export function NewCollectionModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const add = useStore((s) => s.add)
  const create = (t: Template) => {
    const fields = t.fields.map((x) => ({ ...x, id: uid() }))
    const id = add('collections', {
      name: t.name === 'Blank collection' ? 'Untitled collection' : t.name,
      icon: t.icon,
      view: t.view,
      fields,
      groupBy: t.groupBy ? fields.find((x) => x.name === t.groupBy)?.id : undefined,
    })
    onCreated(id)
  }
  return (
    <Modal title="Create a collection" onClose={onClose} wide>
      <p className="muted" style={{ marginBottom: 12 }}>
        Collections are your own mini-databases. Pick a template or start blank, then change anything: fields, views, names.
      </p>
      <div className="grid-2">
        {TEMPLATES.map((t) => (
          <button key={t.name} className="template" onClick={() => create(t)}>
            <span style={{ fontSize: '1.6rem' }}>{t.icon}</span>
            <span style={{ textAlign: 'left' }}>
              <strong>{t.name}</strong>
              <br />
              <span className="muted small">{t.blurb}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------- value editors */
function MultiSelect({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <details className="multisel">
      <summary>
        {value.length ? value.map((v) => <Chip key={v}>{v}</Chip>) : <span className="muted small">Select…</span>}
      </summary>
      <div className="multisel-pop">
        {options.length === 0 && <span className="muted small">Add options in “Fields”.</span>}
        {options.map((o) => (
          <label key={o} className="row gap-s small">
            <input type="checkbox" checked={value.includes(o)} onChange={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} /> {o}
          </label>
        ))}
      </div>
    </details>
  )
}

function Cell({ field, value, onChange, bare }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void; bare?: boolean }) {
  const cls = bare ? 'cell-input' : undefined
  switch (field.type) {
    case 'text':
      return <input className={cls} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />
    case 'url':
      return (
        <div className="row gap-s">
          <input className={cls} value={(value as string) ?? ''} placeholder="https://" onChange={(e) => onChange(e.target.value)} />
          {typeof value === 'string' && /^https?:\/\//.test(value) && (
            <a href={value} target="_blank" rel="noreferrer noopener" aria-label="Open link">
              ↗
            </a>
          )}
        </div>
      )
    case 'number':
      return <input className={cls} type="number" value={(value as number) ?? ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
    case 'date':
      return <input className={cls} type="date" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    case 'checkbox':
      return <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
    case 'rating':
      return <Stars value={(value as number) ?? 0} onChange={onChange} />
    case 'select':
      return (
        <select className={cls} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">None</option>
          {(field.options ?? []).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      )
    case 'multiselect':
      return <MultiSelect options={field.options ?? []} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />
  }
}

function Display({ field, value }: { field: FieldDef; value: unknown }) {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return <span className="muted">-</span>
  switch (field.type) {
    case 'checkbox':
      return value ? <Icon name="check" size={16} style={{ color: 'var(--ok)' }} /> : <span className="muted">-</span>
    case 'rating':
      return <Stars value={value as number} size={14} />
    case 'date':
      return <span>{fmtShort(value as string)}</span>
    case 'multiselect':
      return (
        <span className="row gap-s wrap">
          {(value as string[]).map((v) => (
            <Chip key={v}>{v}</Chip>
          ))}
        </span>
      )
    case 'select':
      return <Chip color="var(--accent)">{String(value)}</Chip>
    case 'url':
      return (
        <a href={String(value)} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>
          {String(value).replace(/^https?:\/\//, '').slice(0, 30)}
        </a>
      )
    default:
      return <span>{String(value)}</span>
  }
}

/* ------------------------------------------------------- schema editor */
function FieldsModal({ col, onClose }: { col: Collection; onClose: () => void }) {
  const update = useStore((s) => s.update)
  const rows = useStore((s) => s.rows)
  const setFields = (fields: FieldDef[]) => update('collections', col.id, { fields })
  const patch = (id: string, p: Partial<FieldDef>) => setFields(col.fields.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const move = (i: number, d: number) => {
    const next = [...col.fields]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setFields(next)
  }
  return (
    <Modal title="Fields" onClose={onClose} wide>
      <p className="muted small" style={{ marginBottom: 12 }}>
        Rename fields, change their type, reorder them, or add new ones. The first field is the title.
      </p>
      <div className="stack">
        {col.fields.map((fl, i) => (
          <div key={fl.id} className="field-row">
            <div className="row gap-s">
              <input value={fl.name} onChange={(e) => patch(fl.id, { name: e.target.value })} aria-label="Field name" />
              <select style={{ width: 150 }} value={fl.type} onChange={(e) => patch(fl.id, { type: e.target.value as FieldType })}>
                {['text', 'number', 'date', 'select', 'multiselect', 'checkbox', 'url', 'rating'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button className="icon-btn" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button className="icon-btn" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <button
                className="icon-btn"
                disabled={col.fields.length <= 1}
                onClick={async () => {
                  const used = rows.some((r) => r.collectionId === col.id && r.values[fl.id] !== undefined)
                  if (used && !(await ask({ title: 'Delete this field?', message: `“${fl.name}” and its values will be removed from every item.`, confirm: 'Delete field', danger: true }))) return
                  update('collections', col.id, { fields: col.fields.filter((x) => x.id !== fl.id), groupBy: col.groupBy === fl.id ? undefined : col.groupBy })
                }}
                aria-label="Delete field"
              >
                <Icon name="x" size={14} />
              </button>
            </div>
            {(fl.type === 'select' || fl.type === 'multiselect') && (
              <input
                style={{ marginTop: 6 }}
                placeholder="Options, comma separated"
                defaultValue={(fl.options ?? []).join(', ')}
                onBlur={(e) => patch(fl.id, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
              />
            )}
          </div>
        ))}
        <button className="btn" onClick={() => setFields([...col.fields, { id: uid(), name: 'New field', type: 'text' }])}>
          + Add field
        </button>
      </div>
    </Modal>
  )
}

function RowModal({ col, row, onClose }: { col: Collection; row?: Row; onClose: () => void }) {
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [values, setValues] = useState<Record<string, unknown>>(row?.values ?? {})
  return (
    <Modal
      title={row ? 'Edit item' : 'New item'}
      onClose={onClose}
      footer={
        <>
          {row && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('rows', row.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() => {
              if (row) update('rows', row.id, { values })
              else add('rows', { collectionId: col.id, values, createdAt: Date.now() })
              onClose()
            }}
          >
            Save
          </button>
        </>
      }
    >
      <div className="form">
        {col.fields.map((fl, i) => (
          <Field key={fl.id} label={fl.name}>
            <div>
              {i === 0 && fl.type === 'text' ? (
                <input autoFocus value={(values[fl.id] as string) ?? ''} onChange={(e) => setValues({ ...values, [fl.id]: e.target.value })} />
              ) : (
                <Cell field={fl} value={values[fl.id]} onChange={(v) => setValues({ ...values, [fl.id]: v })} />
              )}
            </div>
          </Field>
        ))}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ page */
export default function CollectionPage({ id }: { id: string }) {
  const col = useStore((s) => s.collections.find((c) => c.id === id))
  const allRows = useStore((s) => s.rows)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const add = useStore((s) => s.add)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null)
  const [fieldsOpen, setFieldsOpen] = useState(false)
  const [rowModal, setRowModal] = useState<{ row?: Row } | null>(null)
  const [iconOpen, setIconOpen] = useState(false)
  const [drag, setDrag] = useState<string | null>(null)

  const rows = useMemo(() => {
    if (!col) return []
    let r = allRows.filter((x) => x.collectionId === col.id)
    if (q) r = r.filter((x) => JSON.stringify(Object.values(x.values)).toLowerCase().includes(q.toLowerCase()))
    if (sort) {
      r = [...r].sort((a, b) => {
        const av = a.values[sort.id] as string | number | undefined
        const bv = b.values[sort.id] as string | number | undefined
        if (av === bv) return 0
        if (av === undefined || av === '') return 1
        if (bv === undefined || bv === '') return -1
        return (av > bv ? 1 : -1) * sort.dir
      })
    } else r = [...r].sort((a, b) => a.createdAt - b.createdAt)
    return r
  }, [allRows, col, q, sort])

  if (!col) return <Empty art="box" title="Collection not found" text="It may have been deleted." />

  const titleField = col.fields[0]
  const titleOf = (r: Row) => String(r.values[titleField?.id] ?? '') || 'Untitled'
  const setValue = (r: Row, fid: string, v: unknown) => update('rows', r.id, { values: { ...r.values, [fid]: v } })
  const selectFields = col.fields.filter((x) => x.type === 'select')
  const groupField = col.fields.find((x) => x.id === col.groupBy && x.type === 'select') ?? selectFields[0]

  const quickAdd = () => {
    if (col.view === 'table') add('rows', { collectionId: col.id, values: {}, createdAt: Date.now() })
    else setRowModal({})
  }

  const exportCsv = () =>
    download(`${col.name}.csv`, toCSV([col.fields.map((x) => x.name), ...rows.map((r) => col.fields.map((x) => (Array.isArray(r.values[x.id]) ? (r.values[x.id] as string[]).join('; ') : r.values[x.id])))]), 'text/csv')

  return (
    <div>
      <PageHeader
        title={col.name}
        emoji={col.icon}
        subtitle={`${rows.length} item${rows.length === 1 ? '' : 's'} · your own tracker`}
        actions={
          <>
            <Segmented<Collection['view']>
              options={[
                { id: 'table', label: 'Table' },
                { id: 'board', label: 'Board' },
                { id: 'gallery', label: 'Gallery' },
              ]}
              value={col.view}
              onChange={(view) => update('collections', col.id, { view })}
            />
            <button className="btn btn-primary" onClick={quickAdd}>
              + New
            </button>
          </>
        }
      />
      <div className="row gap wrap" style={{ marginBottom: 14 }}>
        <input style={{ width: 220 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        {col.view === 'board' && selectFields.length > 0 && (
          <label className="row gap-s small">
            Group by
            <select style={{ width: 140 }} value={groupField?.id} onChange={(e) => update('collections', col.id, { groupBy: e.target.value })}>
              {selectFields.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="grow" />
        <button className="btn btn-sm" onClick={() => setFieldsOpen(true)}>
          <Icon name="sliders" size={14} /> Fields
        </button>
        <button className="btn btn-sm" onClick={() => setIconOpen(!iconOpen)}>
          Rename / icon
        </button>
        <button className="btn btn-sm" onClick={exportCsv} disabled={!rows.length}>
          <Icon name="download" size={14} /> CSV
        </button>
        <button
          className="btn btn-sm btn-danger"
          onClick={async () => {
            if (await ask({ title: 'Delete this collection?', message: `“${col.name}” and all of its items will be deleted.`, confirm: 'Delete collection', danger: true })) {
              remove('collections', col.id)
              window.location.hash = '/'
            }
          }}
        >
          Delete
        </button>
      </div>
      {iconOpen && (
        <Card className="mb">
          <div className="form">
            <Field label="Name">
              <input value={col.name} onChange={(e) => update('collections', col.id, { name: e.target.value })} />
            </Field>
            <Field label="Icon">
              <IconPicker value={col.icon} onChange={(icon) => update('collections', col.id, { icon })} />
            </Field>
          </div>
        </Card>
      )}

      {col.view === 'table' && (
        <Card pad={false}>
          <div className="table-wrap">
            <table className="table coll-table">
              <thead>
                <tr>
                  {col.fields.map((x) => (
                    <th key={x.id} style={{ cursor: 'pointer' }} onClick={() => setSort(sort?.id === x.id ? (sort.dir === 1 ? { id: x.id, dir: -1 } : null) : { id: x.id, dir: 1 })}>
                      {x.name} {sort?.id === x.id && (sort.dir === 1 ? '▲' : '▼')}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {col.fields.map((x) => (
                      <td key={x.id}>
                        <Cell field={x} value={r.values[x.id]} onChange={(v) => setValue(r, x.id, v)} bare />
                      </td>
                    ))}
                    <td className="right" style={{ whiteSpace: 'nowrap' }}>
                      <button className="icon-btn" onClick={() => setRowModal({ row: r })} aria-label="Open">
                        <Icon name="pencil" size={14} />
                      </button>
                      <button className="icon-btn" onClick={() => remove('rows', r.id)} aria-label="Delete row">
                        <Icon name="x" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={col.fields.length + 1}>
                      <Empty icon={col.icon} title="Nothing here yet" text="Click “+ New” to add your first item." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {col.view === 'board' &&
        (!groupField ? (
          <Card>
            <Empty art="box" title="Board view needs a Select field" text="Add a field of type “select” (e.g. Status) in Fields to group your items." action={<button className="btn btn-primary" onClick={() => setFieldsOpen(true)}>Open fields</button>} />
          </Card>
        ) : (
          <div className="kanban">
            {[...(groupField.options ?? []), ''].map((opt) => {
              const items = rows.filter((r) => ((r.values[groupField.id] as string) ?? '') === opt || (opt === '' && !(groupField.options ?? []).includes((r.values[groupField.id] as string) ?? '')))
              if (opt === '' && items.length === 0) return null
              return (
                <div
                  key={opt || '__none'}
                  className="kcol"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    const r = rows.find((x) => x.id === drag)
                    if (r) setValue(r, groupField.id, opt || undefined)
                    setDrag(null)
                  }}
                >
                  <div className="kcol-head">
                    <strong className="grow">{opt || 'No value'}</strong>
                    <span className="muted small">{items.length}</span>
                    {opt && (
                      <button className="icon-btn" aria-label="Add item" onClick={() => { add('rows', { collectionId: col.id, values: { [groupField.id]: opt }, createdAt: Date.now() }) }}>
                        +
                      </button>
                    )}
                  </div>
                  <div className="kcol-body">
                    {items.map((r) => (
                      <div key={r.id} className={cx('kcard', drag === r.id && 'dragging')} draggable onDragStart={() => setDrag(r.id)} onDragEnd={() => setDrag(null)} onClick={() => setRowModal({ row: r })}>
                        <strong>{titleOf(r)}</strong>
                        <div className="stack-s" style={{ marginTop: 6 }}>
                          {col.fields.slice(1).filter((x) => x.id !== groupField.id && r.values[x.id] !== undefined && r.values[x.id] !== '').map((x) => (
                            <div key={x.id} className="small">
                              <Display field={x} value={r.values[x.id]} />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        ))}

      {col.view === 'gallery' && (
        <div className="grid-3">
          {rows.map((r) => (
            <Card key={r.id}>
              <div style={{ cursor: 'pointer' }} onClick={() => setRowModal({ row: r })}>
                <div style={{ fontSize: '1.8rem' }}>{col.icon}</div>
                <h3 style={{ margin: '6px 0 8px' }}>{titleOf(r)}</h3>
                <div className="stack-s">
                  {col.fields.slice(1).map((x) => (
                    <div key={x.id} className="row gap-s small">
                      <span className="muted" style={{ width: 90, flex: 'none' }}>
                        {x.name}
                      </span>
                      <Display field={x} value={r.values[x.id]} />
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ))}
          {rows.length === 0 && <Empty icon={col.icon} title="Nothing here yet" />}
        </div>
      )}

      {fieldsOpen && <FieldsModal col={col} onClose={() => setFieldsOpen(false)} />}
      {rowModal && <RowModal col={col} row={rowModal.row} onClose={() => setRowModal(null)} />}
    </div>
  )
}
