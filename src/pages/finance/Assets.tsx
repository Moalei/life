import { useState } from 'react'
import { useStore } from '../../store'
import type { Asset, AssetKind } from '../../types'
import { Card, Empty, Field, Modal, Segmented, Swatches, cx } from '../../components/ui'
import { Donut, LineChart } from '../../components/charts'
import { COLORS, useMoney } from '../../lib/hooks'
import { fmtShort, todayStr } from '../../lib/date'
import { assetGain, isInvestment } from '../../lib/finance'
import { ask } from '../../lib/dialog'

export const KINDS: { id: AssetKind; label: string; group: string }[] = [
  { id: 'stock', label: 'Stocks', group: 'Investments' },
  { id: 'fund', label: 'Funds & ETFs', group: 'Investments' },
  { id: 'crypto', label: 'Crypto', group: 'Investments' },
  { id: 'retirement', label: 'Retirement', group: 'Investments' },
  { id: 'property', label: 'Property', group: 'Property' },
  { id: 'vehicle', label: 'Vehicle', group: 'Vehicles' },
  { id: 'cash', label: 'Cash & metals', group: 'Other' },
  { id: 'other', label: 'Other', group: 'Other' },
]
const kindLabel = (k: AssetKind) => KINDS.find((x) => x.id === k)?.label ?? k
const GROUP_COLOR: Record<string, string> = { Investments: '#3f7cac', Property: '#4b8f4e', Vehicles: '#d98a1f', Other: '#8c5ba6' }

const blank = (): Omit<Asset, 'id'> => ({ name: '', kind: 'fund', value: 0, costBasis: 0, growth: 6, monthlyAdd: 0, color: COLORS[1], notes: '', history: [] })

/** Record a new value, one history point per day. */
export const withValue = (a: Pick<Asset, 'history'>, value: number) => ({
  value,
  history: [...a.history.filter((h) => h.date !== todayStr()), { date: todayStr(), value }],
})

export default function Assets() {
  const assets = useStore((s) => s.assets)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const money = useMoney()
  const [edit, setEdit] = useState<Asset | 'new' | null>(null)
  const [draft, setDraft] = useState<Omit<Asset, 'id'>>(blank())
  const [quick, setQuick] = useState(false)
  const [filter, setFilter] = useState<'all' | 'invest' | 'other'>('all')

  const open = (a: Asset | 'new') => {
    setDraft(a === 'new' ? blank() : { ...a })
    setEdit(a)
  }
  const shown = assets.filter((a) => (filter === 'all' ? true : filter === 'invest' ? isInvestment(a) : !isInvestment(a)))
  const total = assets.reduce((s, a) => s + a.value, 0)
  const invested = assets.filter(isInvestment)
  const investedValue = invested.reduce((s, a) => s + a.value, 0)
  const investedCost = invested.reduce((s, a) => s + a.costBasis, 0)
  const gain = investedValue - investedCost
  const monthly = assets.reduce((s, a) => s + a.monthlyAdd, 0)
  const groups = Object.entries(
    assets.reduce<Record<string, number>>((m, a) => {
      const g = KINDS.find((k) => k.id === a.kind)?.group ?? 'Other'
      m[g] = (m[g] ?? 0) + a.value
      return m
    }, {}),
  )
    .map(([label, value]) => ({ label, value, color: GROUP_COLOR[label] }))
    .filter((g) => g.value > 0)

  const save = () => {
    const name = draft.name.trim()
    if (!name) return
    if (edit === 'new') {
      add('assets', { ...draft, name, history: [{ date: todayStr(), value: draft.value }] })
    } else if (edit) {
      const moved = draft.value !== edit.value
      update('assets', edit.id, { ...draft, name, ...(moved ? withValue(edit, draft.value) : {}) })
    }
    setEdit(null)
  }

  return (
    <div className="stack">
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">Total assets</span>
            <span className="stat-value">{money(total)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Invested</span>
            <span className="stat-value">{money(investedValue)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Gain / loss</span>
            <span className={cx('stat-value', gain >= 0 ? 'pos' : 'neg')}>
              {gain >= 0 ? '+' : '−'}
              {money(Math.abs(gain))}
            </span>
            {investedCost > 0 && <span className="muted small">{((gain / investedCost) * 100).toFixed(1)}% on {money(investedCost)} put in</span>}
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Adding each month</span>
            <span className="stat-value">{money(monthly)}</span>
          </div>
        </Card>
      </div>

      <div className="row between wrap gap-s">
        <Segmented
          options={[
            { id: 'all', label: 'Everything' },
            { id: 'invest', label: 'Investments' },
            { id: 'other', label: 'Property & other' },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <div className="row gap-s">
          {assets.length > 0 && (
            <button className={cx('btn', quick && 'btn-primary')} onClick={() => setQuick(!quick)}>
              {quick ? 'Done updating' : 'Update values'}
            </button>
          )}
          <button className="btn btn-primary" onClick={() => open('new')}>
            + Asset
          </button>
        </div>
      </div>

      {assets.length === 0 ? (
        <Card>
          <Empty
            art="jar"
            title="Nothing tracked yet"
            text="Add investments, property, a car or anything else you own. Update the value now and then and Life charts the growth."
            action={
              <button className="btn btn-primary" onClick={() => open('new')}>
                Add your first asset
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="stack">
            {shown.length === 0 && <p className="muted small">Nothing in this group.</p>}
            {shown.map((a) => {
              const g = assetGain(a)
              return (
                <div key={a.id} className="card acct" style={{ borderLeft: `4px solid ${a.color}`, cursor: quick ? 'default' : 'pointer' }} onClick={() => !quick && open(a)}>
                  <div className="card-body">
                    <div className="row between gap-s">
                      <strong>{a.name}</strong>
                      <span className="chip">{kindLabel(a.kind)}</span>
                    </div>
                    <div className="row between gap-s" style={{ marginTop: 6, alignItems: 'flex-end' }}>
                      {quick ? (
                        <input
                          type="number"
                          step="any"
                          aria-label={`Current value of ${a.name}`}
                          defaultValue={a.value}
                          style={{ width: 150 }}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            const v = Number(e.target.value)
                            if (Number.isFinite(v) && v !== a.value) update('assets', a.id, withValue(a, v))
                          }}
                          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                        />
                      ) : (
                        <span className="stat-value">{money(a.value)}</span>
                      )}
                      {a.costBasis > 0 && (
                        <span className={cx('small', g >= 0 ? 'pos' : 'neg')}>
                          {g >= 0 ? '+' : '−'}
                          {money(Math.abs(g))} ({((g / a.costBasis) * 100).toFixed(1)}%)
                        </span>
                      )}
                    </div>
                    <div className="muted small" style={{ marginTop: 4 }}>
                      {a.monthlyAdd > 0 && `+${money(a.monthlyAdd)}/mo · `}
                      {a.growth ? `${a.growth}% growth assumed · ` : ''}
                      updated {a.history.length ? fmtShort(a.history[a.history.length - 1].date) : 'not yet'}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <Card title="Where it is">
            <div className="row gap" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Donut slices={groups} center={<span className="small">{money(total)}</span>} />
              <div className="stack-s grow" style={{ minWidth: 150 }}>
                {groups.map((g) => (
                  <div key={g.label} className="row gap-s small">
                    <span className="dot" style={{ background: g.color }} />
                    <span className="grow">{g.label}</span>
                    <span>{Math.round((g.value / total) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {edit && (
        <Modal
          title={edit === 'new' ? 'New asset' : 'Edit asset'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={async () => {
                    if (await ask({ title: 'Delete this asset?', message: `“${edit.name}” and its value history will be deleted.`, confirm: 'Delete asset', danger: true })) {
                      remove('assets', edit.id)
                      setEdit(null)
                    }
                  }}
                >
                  Delete
                </button>
              )}
              <button className="btn btn-primary" disabled={!draft.name.trim()} onClick={save}>
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Field label="Name">
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Index fund, House, Car" />
            </Field>
            <div className="form-row">
              <Field label="Type">
                <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as AssetKind })}>
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Current value">
                <input type="number" step="any" value={draft.value} onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Paid / put in" hint="Used to work out gain or loss">
                <input type="number" step="any" min={0} value={draft.costBasis} onChange={(e) => setDraft({ ...draft, costBasis: Number(e.target.value) })} />
              </Field>
              <Field label="Adding each month">
                <input type="number" step="any" min={0} value={draft.monthlyAdd} onChange={(e) => setDraft({ ...draft, monthlyAdd: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Expected yearly growth (%)" hint="Only used for the net worth projection. Use 0 for things that do not grow, or a negative number for a car losing value.">
              <input type="number" step="any" value={draft.growth} onChange={(e) => setDraft({ ...draft, growth: Number(e.target.value) })} />
            </Field>
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
            <Field label="Notes">
              <textarea rows={2} value={draft.notes ?? ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </Field>
            {edit !== 'new' && edit.history.length > 1 && (
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>
                  Value over time
                </div>
                <LineChart points={edit.history.map((h) => ({ label: fmtShort(h.date), value: h.value }))} format={money} color={draft.color} />
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
