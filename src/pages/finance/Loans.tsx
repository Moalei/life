import { useMemo, useState } from 'react'
import { useStore } from '../../store'
import type { Loan, LoanKind } from '../../types'
import { Card, Empty, Field, Modal, Progress, Swatches, cx } from '../../components/ui'
import { LineChart } from '../../components/charts'
import { COLORS, useMoney } from '../../lib/hooks'
import { fmtMonth, fmtShort, todayStr } from '../../lib/date'
import { amortize, loanPayment, payoffDate, simulateStrategy, splitPayment } from '../../lib/finance'
import { ask } from '../../lib/dialog'

const KINDS: { id: LoanKind; label: string }[] = [
  { id: 'mortgage', label: 'Mortgage' },
  { id: 'auto', label: 'Car loan' },
  { id: 'student', label: 'Student loan' },
  { id: 'personal', label: 'Personal loan' },
  { id: 'credit', label: 'Credit card' },
  { id: 'other', label: 'Other' },
]
const kindLabel = (k: LoanKind) => KINDS.find((x) => x.id === k)?.label ?? k

const blank = (): Omit<Loan, 'id'> => ({ name: '', kind: 'personal', principal: 0, balance: 0, apr: 5, payment: 0, extra: 0, dueDay: 1, color: COLORS[0], notes: '', payments: [] })

const span = (months: number) => {
  const y = Math.floor(months / 12)
  const m = months % 12
  return [y ? `${y} yr` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ') || '0 mo'
}

export default function Loans() {
  const loans = useStore((s) => s.loans)
  const accounts = useStore((s) => s.accounts)
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const money = useMoney()
  const [edit, setEdit] = useState<Loan | 'new' | null>(null)
  const [draft, setDraft] = useState<Omit<Loan, 'id'>>(blank())
  const [paying, setPaying] = useState<Loan | null>(null)
  const [payAmt, setPayAmt] = useState('')
  const [payAcct, setPayAcct] = useState('')
  const [extra, setExtra] = useState('100')

  const open = (l: Loan | 'new') => {
    setDraft(l === 'new' ? blank() : { ...l })
    setEdit(l)
  }
  const live = useMemo(() => loans.filter((l) => l.balance > 0.005), [loans])
  const owed = loans.reduce((s, l) => s + l.balance, 0)
  const monthly = live.reduce((s, l) => s + loanPayment(l), 0)
  const interestNow = live.reduce((s, l) => s + (l.balance * l.apr) / 1200, 0)

  const plan = useMemo(() => {
    const e = Math.max(0, Number(extra) || 0)
    return { none: simulateStrategy(live, 0, 'none'), avalanche: simulateStrategy(live, e, 'avalanche'), snowball: simulateStrategy(live, e, 'snowball'), extra: e }
  }, [live, extra])
  const lastDone = plan.none.never ? null : payoffDate(plan.none.months)

  const record = () => {
    if (!paying) return
    const amount = Number(payAmt)
    if (!(amount > 0)) return
    const { interest, principal } = splitPayment(paying, amount)
    update('loans', paying.id, {
      balance: Math.max(0, paying.balance - principal),
      payments: [...paying.payments, { date: todayStr(), amount, interest, principal }],
    })
    if (payAcct) add('transactions', { date: todayStr(), type: 'expense', amount, accountId: payAcct, category: 'Loan payment', payee: paying.name, notes: 'Recorded from Loans' })
    setPaying(null)
  }

  const draftPayoff = amortize(draft.balance, draft.apr, draft.payment, draft.extra)
  const draftBase = amortize(draft.balance, draft.apr, draft.payment, 0)

  return (
    <div className="stack">
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">Total owed</span>
            <span className={cx('stat-value', owed > 0 && 'neg')}>{money(owed)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Paid each month</span>
            <span className="stat-value">{money(monthly)}</span>
            <span className="muted small">{money(interestNow)} of it is interest right now</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Interest still to pay</span>
            <span className="stat-value">{money(plan.none.never ? 0 : plan.none.totalInterest)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Debt-free</span>
            <span className="stat-value" style={{ fontSize: '1.3rem' }}>
              {live.length === 0 ? (loans.length ? 'Done' : '-') : lastDone ? fmtMonth(lastDone) : 'Never'}
            </span>
            {plan.none.never && <span className="neg small">A payment is below the interest</span>}
          </div>
        </Card>
      </div>

      <div className="row between">
        <span className="muted small">Click a loan to edit it.</span>
        <button className="btn btn-primary" onClick={() => open('new')}>
          + Loan
        </button>
      </div>

      {loans.length === 0 ? (
        <Card>
          <Empty
            art="jar"
            title="No loans"
            text="Add a mortgage, car loan, student loan or card balance to see when you will be debt-free and how extra payments change that."
            action={
              <button className="btn btn-primary" onClick={() => open('new')}>
                Add a loan
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {loans.map((l) => {
            const p = amortize(l.balance, l.apr, l.payment, l.extra)
            const paidPct = l.principal > 0 ? ((l.principal - l.balance) / l.principal) * 100 : 0
            const finished = l.balance <= 0.005
            return (
              <div key={l.id} className="card acct" style={{ borderTop: `4px solid ${l.color}`, cursor: 'pointer' }} onClick={() => open(l)}>
                <div className="card-body">
                  <div className="row between gap-s">
                    <strong>{l.name}</strong>
                    <span className="chip">{finished ? 'Paid off 🎉' : kindLabel(l.kind)}</span>
                  </div>
                  <div className="row between" style={{ marginTop: 6, alignItems: 'flex-end' }}>
                    <span className={cx('stat-value', !finished && 'neg')}>{money(l.balance)}</span>
                    <span className="muted small">{l.apr}% APR</span>
                  </div>
                  {l.principal > 0 && (
                    <div style={{ margin: '8px 0 4px' }}>
                      <Progress value={Math.max(0, Math.min(100, paidPct))} color={l.color} />
                      <div className="muted small">{Math.max(0, Math.round(paidPct))}% paid off of {money(l.principal)}</div>
                    </div>
                  )}
                  {!finished && (
                    <div className="small muted">
                      {money(loanPayment(l))}/mo, due on the {l.dueDay}
                      {nth(l.dueDay)} ·{' '}
                      {p.never ? <span className="neg">payment does not cover interest</span> : `done ${fmtMonth(payoffDate(p.months))} (${span(p.months)})`}
                    </div>
                  )}
                  {!finished && (
                    <div className="row gap-s" style={{ marginTop: 10 }}>
                      <button
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPaying(l)
                          setPayAmt(String(Math.min(loanPayment(l), l.balance + (l.balance * l.apr) / 1200).toFixed(2)))
                          setPayAcct('')
                        }}
                      >
                        Record payment
                      </button>
                      {l.payments.length > 0 && <span className="muted small">last: {fmtShort(l.payments[l.payments.length - 1].date)}</span>}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {live.length > 0 && (
        <Card title="Payoff planner" actions={<span className="muted small">What if you paid a little more?</span>}>
          <div className="row gap-s wrap" style={{ marginBottom: 12 }}>
            <label className="small" htmlFor="loan-extra">
              Extra each month across all loans
            </label>
            <input id="loan-extra" type="number" min={0} step="any" style={{ width: 110 }} value={extra} onChange={(e) => setExtra(e.target.value)} />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Debt-free</th>
                  <th>Time</th>
                  <th>Total interest</th>
                  <th>You save</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Minimums only', plan.none, 'As things stand'],
                    ['Avalanche', plan.avalanche, 'Highest interest rate first (cheapest)'],
                    ['Snowball', plan.snowball, 'Smallest balance first (quick wins)'],
                  ] as const
                ).map(([label, r, hint]) => (
                  <tr key={label}>
                    <td>
                      <strong>{label}</strong>
                      <div className="muted small">{hint}</div>
                    </td>
                    <td>{r.never ? '-' : fmtMonth(payoffDate(r.months))}</td>
                    <td>{r.never ? '-' : span(r.months)}</td>
                    <td>{r.never ? '-' : money(r.totalInterest)}</td>
                    <td className="pos">{label === 'Minimums only' || r.never || plan.none.never ? '-' : money(Math.max(0, plan.none.totalInterest - r.totalInterest))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!plan.none.never && plan.avalanche.curve.length > 2 && (
            <div style={{ marginTop: 16 }}>
              <div className="field-label" style={{ marginBottom: 6 }}>
                Total owed over time ({plan.extra > 0 ? 'with the extra' : 'minimums only'})
              </div>
              <LineChart
                points={(plan.extra > 0 ? plan.avalanche : plan.none).curve.map((v, i) => ({ label: i === 0 ? 'Now' : fmtShort(payoffDate(i)), value: v }))}
                format={money}
                color="var(--danger)"
              />
            </div>
          )}
        </Card>
      )}

      {paying && (
        <Modal
          title={`Record payment: ${paying.name}`}
          onClose={() => setPaying(null)}
          footer={
            <button className="btn btn-primary" disabled={!(Number(payAmt) > 0)} onClick={record}>
              Record
            </button>
          }
        >
          <div className="form">
            <Field label="Amount paid">
              <input autoFocus type="number" step="any" min={0} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
            </Field>
            {Number(payAmt) > 0 && (
              <p className="muted small">
                {(() => {
                  const s = splitPayment(paying, Number(payAmt))
                  return `${money(s.interest)} goes to interest and ${money(s.principal)} lowers what you owe.`
                })()}
              </p>
            )}
            <Field label="Also add to the ledger?" hint="Takes the money out of one of your accounts">
              <select value={payAcct} onChange={(e) => setPayAcct(e.target.value)}>
                <option value="">No, just update the loan</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Modal>
      )}

      {edit && (
        <Modal
          title={edit === 'new' ? 'New loan' : 'Edit loan'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={async () => {
                    if (await ask({ title: 'Delete this loan?', message: `“${edit.name}” and its payment history will be deleted.`, confirm: 'Delete loan', danger: true })) {
                      remove('loans', edit.id)
                      setEdit(null)
                    }
                  }}
                >
                  Delete
                </button>
              )}
              <button
                className="btn btn-primary"
                disabled={!draft.name.trim()}
                onClick={() => {
                  const out = { ...draft, name: draft.name.trim(), dueDay: Math.min(28, Math.max(1, Math.round(draft.dueDay) || 1)) }
                  if (edit === 'new') add('loans', { ...out, principal: out.principal || out.balance })
                  else update('loans', edit.id, out)
                  setEdit(null)
                }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Field label="Name">
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Mortgage, Car loan" />
            </Field>
            <div className="form-row">
              <Field label="Type">
                <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as LoanKind })}>
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Interest rate (APR %)">
                <input type="number" step="any" min={0} value={draft.apr} onChange={(e) => setDraft({ ...draft, apr: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Owed now">
                <input type="number" step="any" min={0} value={draft.balance} onChange={(e) => setDraft({ ...draft, balance: Number(e.target.value) })} />
              </Field>
              <Field label="Originally borrowed" hint="For the progress bar">
                <input type="number" step="any" min={0} value={draft.principal} onChange={(e) => setDraft({ ...draft, principal: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Monthly payment">
                <input type="number" step="any" min={0} value={draft.payment} onChange={(e) => setDraft({ ...draft, payment: Number(e.target.value) })} />
              </Field>
              <Field label="Extra each month">
                <input type="number" step="any" min={0} value={draft.extra} onChange={(e) => setDraft({ ...draft, extra: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Due on day of month" hint="1 to 28">
              <input type="number" min={1} max={28} value={draft.dueDay} onChange={(e) => setDraft({ ...draft, dueDay: Number(e.target.value) })} />
            </Field>
            {draft.balance > 0 && draft.payment > 0 && (
              <div className="card" style={{ background: 'var(--surface-2)' }}>
                <div className="card-body small">
                  {draftBase.never ? (
                    <span className="neg">This payment does not even cover the monthly interest of {money((draft.balance * draft.apr) / 1200)}.</span>
                  ) : (
                    <>
                      Paid off <strong>{fmtMonth(payoffDate(draftPayoff.months))}</strong> ({span(draftPayoff.months)}), with <strong>{money(draftPayoff.totalInterest)}</strong> interest.
                      {draft.extra > 0 && !draftBase.never && (
                        <>
                          {' '}
                          The extra saves <strong>{money(draftBase.totalInterest - draftPayoff.totalInterest)}</strong> and {span(draftBase.months - draftPayoff.months)}.
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
            <Field label="Notes">
              <textarea rows={2} value={draft.notes ?? ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

const nth = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10])
