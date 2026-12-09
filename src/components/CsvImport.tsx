import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { Field, Modal } from './ui'
import { detectColumns, fillFromData, findHeader, guessDateOrder, parseCsv, readRows, type Columns, type DateOrder, type Field as CsvField } from '../lib/csv'
import { parse } from '../lib/date'
import { useMoney } from '../lib/hooks'
import type { DateStr, Transaction } from '../types'

/** The order this device writes dates in: what to assume when the file itself doesn't settle it */
const deviceOrder = (): DateOrder => {
  const parts = new Intl.DateTimeFormat(undefined).formatToParts(new Date(2026, 10, 25)).map((p) => p.type)
  return parts.indexOf('day') < parts.indexOf('month') ? 'dmy' : 'mdy'
}

/**
 * Bring a bank's CSV file into the ledger. The columns are worked out from the file; the person checks them against a
 * preview, picks an account, and adds. Rows already in the ledger (same day, amount and payee) are skipped.
 */
export default function CsvImport({ file, onClose, onDone }: { file: { name: string; text: string }; onClose: () => void; /** called with the first and last date that were added, so the ledger can show them */ onDone: (first: DateStr, last: DateStr) => void }) {
  const accounts = useStore((s) => s.accounts)
  const existing = useStore((s) => s.transactions)
  const settings = useStore((s) => s.settings)
  const addTransactions = useStore((s) => s.addTransactions)
  const money = useMoney()

  const table = useMemo(() => parseCsv(file.text), [file])
  const headerRow = useMemo(() => findHeader(table), [table])
  const body = useMemo(() => table.slice(headerRow + 1), [table, headerRow])
  const width = Math.max(0, ...table.slice(0, 40).map((r) => r.length))
  const names = Array.from({ length: width }, (_, i) => {
    const n = headerRow >= 0 ? (table[headerRow][i] ?? '').trim() : ''
    return n || `Column ${i + 1}${body[0]?.[i] ? `, e.g. ${body[0][i].trim().slice(0, 18)}` : ''}`
  })

  const [cols, setCols] = useState<Columns>(() => fillFromData(detectColumns(headerRow >= 0 ? table[headerRow] : []), body))
  const [split, setSplit] = useState(() => cols.amount < 0 && (cols.debit >= 0 || cols.credit >= 0))
  const [order, setOrder] = useState<DateOrder>(() => guessDateOrder(body.slice(0, 300).map((r) => r[cols.date] ?? ''), deviceOrder()))
  const [flip, setFlip] = useState(false)
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')

  const pick = (f: CsvField) => (
    <select value={cols[f]} onChange={(e) => setCols((c) => ({ ...c, [f]: Number(e.target.value) }))}>
      <option value={-1}>(none)</option>
      {names.map((n, i) => (
        <option key={i} value={i}>
          {n}
        </option>
      ))}
    </select>
  )

  const plan = useMemo(() => {
    const { rows, unreadable } = readRows(body, { cols: split ? { ...cols, amount: -1 } : { ...cols, debit: -1, credit: -1 }, order, positiveIsSpending: flip })
    // what you called things before: the category you gave each payee last time
    const learned = new Map<string, string>()
    for (const t of [...existing].sort((a, b) => a.date.localeCompare(b.date))) learned.set(`${t.type}|${t.payee.toLowerCase()}`, t.category)
    // rows already in the ledger, counted so two real purchases on one day aren't mistaken for one
    const have = new Map<string, number>()
    const keyOf = (t: { date: string; type: string; amount: number; payee: string; accountId: string }) => `${t.date}|${t.type}|${t.amount.toFixed(2)}|${t.payee.trim().toLowerCase()}|${t.accountId}`
    for (const t of existing) have.set(keyOf(t), (have.get(keyOf(t)) ?? 0) + 1)

    const fresh: Omit<Transaction, 'id'>[] = []
    const newCats = { expense: new Set<string>(), income: new Set<string>() }
    let same = 0
    for (const r of rows) {
      const account = (r.account && accounts.find((a) => a.name.toLowerCase() === r.account!.toLowerCase())?.id) || accountId
      const list = r.type === 'expense' ? settings.expenseCats : settings.incomeCats
      const payee = r.payee || r.category || 'No description'
      // the file's own category if you have one by that name, else what you called this payee before, else the file's name for it
      let category = (r.category && list.find((c) => c.toLowerCase() === r.category!.toLowerCase())) || learned.get(`${r.type}|${payee.toLowerCase()}`)
      if (!category && r.category) {
        category = r.category
        newCats[r.type].add(r.category)
      }
      category ||= list.includes('Other') ? 'Other' : (list[0] ?? 'Other')
      const t = { date: r.date, type: r.type, amount: r.amount, accountId: account, category, payee, notes: r.notes }
      const k = keyOf(t)
      if ((have.get(k) ?? 0) > 0) {
        have.set(k, have.get(k)! - 1)
        same++
      } else fresh.push(t)
    }
    return { fresh, same, unreadable, newCats }
  }, [body, cols, split, order, flip, existing, accounts, accountId, settings.expenseCats, settings.incomeCats])

  const newCatCount = plan.newCats.expense.size + plan.newCats.income.size
  const ready = plan.fresh.length > 0 && !!accountId
  const apply = () => {
    if (!ready) return
    const n = plan.fresh.length
    addTransactions(plan.fresh, {
      label: `Added ${n} ${n === 1 ? 'transaction' : 'transactions'}${plan.same ? ` (${plan.same} already here)` : ''}`,
      newCategories: { expense: [...plan.newCats.expense], income: [...plan.newCats.income] },
    })
    const dates = plan.fresh.map((t) => t.date).sort()
    onDone(dates[0], dates[dates.length - 1])
    onClose()
  }

  const noColumns = body.length === 0 || width === 0

  return (
    <Modal
      title="Import from a bank file"
      wide
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={apply} disabled={!ready}>
            {plan.fresh.length ? `Add ${plan.fresh.length} ${plan.fresh.length === 1 ? 'transaction' : 'transactions'}` : 'Nothing to add'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 14 }}>
        <div>
          <div className="truncate">
            <strong>{file.name}</strong>
          </div>
          <div className="muted small">{noColumns ? 'This file is empty.' : `${body.length} ${body.length === 1 ? 'row' : 'rows'} found. Check that the columns line up, then add them.`}</div>
        </div>

        {!noColumns && (
          <>
            <div className="form">
              <div className="form-row">
                <Field label="Date">{pick('date')}</Field>
                <Field label="Description">{pick('payee')}</Field>
              </div>
              <div className="form-row">
                {split ? (
                  <>
                    <Field label="Money out">{pick('debit')}</Field>
                    <Field label="Money in">{pick('credit')}</Field>
                  </>
                ) : (
                  <Field label="Amount" hint="Negative numbers are spending, positive are income.">
                    {pick('amount')}
                  </Field>
                )}
                <Field label="Category (optional)">{pick('category')}</Field>
              </div>
              <div className="form-row">
                <Field label="Dates are written">
                  <select value={order} onChange={(e) => setOrder(e.target.value as DateOrder)}>
                    <option value="mdy">Month first (12/31/2026)</option>
                    <option value="dmy">Day first (31/12/2026)</option>
                  </select>
                </Field>
                <Field label={accounts.length > 1 ? 'Add to account' : 'Account'}>
                  <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="row gap wrap small">
                <label className="row gap-s">
                  <input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} /> Positive amounts are spending (credit card files)
                </label>
                <button className="btn btn-ghost btn-sm" onClick={() => setSplit((s) => !s)}>
                  {split ? 'One amount column' : 'Separate in and out columns'}
                </button>
              </div>
            </div>

            <div>
              <div className="small" style={{ marginBottom: 6 }}>
                <strong>{plan.fresh.length}</strong> to add
                {plan.same > 0 && <span className="muted">, {plan.same} already in your ledger</span>}
                {plan.unreadable > 0 && <span className="muted">, {plan.unreadable} without a readable date or amount</span>}
              </div>
              {plan.fresh.length > 0 && (
                <div className="table-wrap card" style={{ padding: 0 }}>
                  <table className="table">
                    <tbody>
                      {plan.fresh.slice(0, 5).map((t, i) => (
                        <tr key={i}>
                          <td className="muted">{parse(t.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</td>
                          <td>{t.payee}</td>
                          <td className="muted">{t.category}</td>
                          <td className={t.type === 'income' ? 'right strong pos' : 'right strong'}>{money(t.type === 'income' ? t.amount : -t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {plan.fresh.length > 5 && <div className="muted small" style={{ marginTop: 6 }}>and {plan.fresh.length - 5} more.</div>}
              {newCatCount > 0 && <div className="muted small" style={{ marginTop: 6 }}>Adds {newCatCount === 1 ? 'a category' : `${newCatCount} categories`} from the file: {[...plan.newCats.expense, ...plan.newCats.income].slice(0, 6).join(', ')}{newCatCount > 6 ? '…' : ''}. Set Category to (none) to skip that.</div>}
              <div className="muted small" style={{ marginTop: 6 }}>Categories you used before for the same payee are reused. The rest go to Other.</div>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
