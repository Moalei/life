import { useState } from 'react'
import { useStore } from '../store'
import { Empty, IconPicker, PageHeader, Segmented, cx } from '../components/ui'
import { Markdown } from '../lib/markdown'
import { fmtShort, toStr } from '../lib/date'
import { Icon } from '../components/Icon'
import { CategoryChips, CategorySelect, CategoryTag } from '../components/Categories'
import { matchesCategory, useCategories, type CategoryFilter } from '../lib/categories'

export default function NotesPage() {
  const notes = useStore((s) => s.notes)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const [selId, setSelId] = useState<string | null>(notes[0]?.id ?? null)
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'preview' | 'edit'>('preview')
  const [iconOpen, setIconOpen] = useState(false)
  const cats = useCategories('notes')
  const [filter, setFilter] = useState<CategoryFilter>('all')

  const list = [...notes]
    .filter((n) => matchesCategory(filter, n.category, cats))
    .filter((n) => !q || (n.title + n.body).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt)
  const note = notes.find((n) => n.id === selId) ?? null

  const create = () => {
    const id = add('notes', { title: 'Untitled', icon: '📝', body: '', updatedAt: Date.now(), category: cats.some((c) => c.id === filter) ? filter : undefined })
    setSelId(id)
    setMode('edit')
  }
  const patch = (p: Partial<NonNullable<typeof note>>) => note && update('notes', note.id, { ...p, updatedAt: Date.now() })

  return (
    <div>
      <PageHeader
        title="Notes"
        icon="note"
        subtitle={`${notes.length} page${notes.length === 1 ? '' : 's'} · markdown, checklists and loose thoughts`}
        actions={
          <button className="btn btn-primary" onClick={create}>
            + New note
          </button>
        }
      />
      <div className="notes-layout">
        <div className="card notes-list">
          <div style={{ padding: 10 }}>
            <input placeholder="Search notes…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {notes.length > 0 && cats.length > 0 && (
            <div style={{ padding: '0 10px' }}>
              <CategoryChips scope="notes" value={filter} onChange={setFilter} items={notes} />
            </div>
          )}
          <div className="list" style={{ padding: '0 6px 8px' }}>
            {list.map((n) => (
              <button key={n.id} className={cx('note-row', n.id === selId && 'sel')} onClick={() => { setSelId(n.id); setMode('preview') }}>
                <span>{n.icon}</span>
                <span className="grow truncate" style={{ textAlign: 'left' }}>
                  {n.pinned && <Icon name="pin" size={12} />}{n.pinned && ' '}
                  {n.title || 'Untitled'} <CategoryTag scope="notes" id={n.category} />
                </span>
                <span className="tiny muted">{fmtShort(toStr(new Date(n.updatedAt)))}</span>
              </button>
            ))}
            {list.length === 0 && <p className="muted small center" style={{ padding: 16 }}>No notes</p>}
          </div>
        </div>
        <div className="card notes-editor">
          {!note ? (
            <Empty art="page" title="Pick a note, or start a new one" />
          ) : (
            <div style={{ padding: 20 }}>
              <div className="row gap between wrap" style={{ marginBottom: 12 }}>
                <div className="row gap grow" style={{ minWidth: 260 }}>
                  <button className="note-icon" onClick={() => setIconOpen(!iconOpen)} aria-label="Change icon">
                    {note.icon}
                  </button>
                  <input className="note-title" value={note.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Title" />
                </div>
                <div className="row gap-s">
                  <Segmented options={[{ id: 'preview', label: 'Read' }, { id: 'edit', label: 'Edit' }]} value={mode} onChange={setMode} />
                  <button className="btn btn-sm" onClick={() => patch({ pinned: !note.pinned })}>
                    <Icon name="pin" size={13} /> {note.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      remove('notes', note.id)
                      setSelId(null)
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
              {cats.length > 0 && (
                <div className="row gap-s" style={{ marginBottom: 12 }}>
                  <span className="small muted">Category</span>
                  <div style={{ width: 180 }}>
                    <CategorySelect scope="notes" value={note.category} onChange={(category) => patch({ category })} />
                  </div>
                </div>
              )}
              {iconOpen && <div style={{ marginBottom: 12 }}><IconPicker value={note.icon} onChange={(icon) => patch({ icon })} /></div>}
              {mode === 'edit' ? (
                <textarea
                  className="note-body lined"
                  autoFocus
                  value={note.body}
                  onChange={(e) => patch({ body: e.target.value })}
                  placeholder={'# Heading\n- bullet\n- [ ] checkbox\n**bold**, *italic*, `code`, [link](https://…)'}
                />
              ) : note.body.trim() ? (
                <Markdown
                  source={note.body}
                  onToggleCheck={(i) => {
                    const lines = note.body.split('\n')
                    lines[i] = /\[ \]/.test(lines[i]) ? lines[i].replace('[ ]', '[x]') : lines[i].replace(/\[[xX]\]/, '[ ]')
                    patch({ body: lines.join('\n') })
                  }}
                />
              ) : (
                <p className="muted">Empty note. Switch to Edit to start writing.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
