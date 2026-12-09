import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import type { Account, Budget, Recurring, SavingsGoal, Transaction } from '../types'
import { Card, Empty, Field, Modal, PageHeader, Progress, Segmented, Swatches, Tabs, cx } from '../components/ui'
import { BarChart, Donut, LineChart } from '../components/charts'
import { COLORS, accountBalance, monthTotals, useMoney } from '../lib/hooks'
import { addMonths, fmtShort, monthKey, parse, todayStr } from '../lib/date'
import { download, pickFile, toCSV } from '../lib/files'
import CsvImport from '../components/CsvImport'
import { Icon } from '../components/Icon'
import { ask } from '../lib/dialog'
import { position } from '../lib/finance'
import Assets from './finance/Assets'
import Loans from './finance/Loans'
import NetWorth from './finance/NetWorth'
import { Forecast, MonthPlan } from './finance/Plan'

type Tab = 'overview' | 'ledger' | 'budgets' | 'accounts' | 'assets' | 'loans' | 'networth' | 'goals' | 'recurring'

const monthLabel = (m: string) => new Date(m + '-01T12:00:00').toLocaleDateString(undefined, { month: 'short' })
const monthLong = (m: string) => new Date(m + '-01T12:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export default function FinancePage() {
  const [tab, setTab] = useState<Tab>('overview')
  const transactions = useStore((s) => s.transactions)
  const money = useMoney()
  const net = monthTotals(transactions, monthKey(todayStr())).net
  useWeeklySnapshot()
  return (
    <div>
      <PageHeader title="Money" icon="wallet" subtitle={`${monthLong(monthKey(todayStr()))} · ${net >= 0 ? 'ahead by' : 'behind by'} ${money(Math.abs(net))} so far`} />
      <Tabs<Tab>
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'ledger', label: 'Ledger' },
          { id: 'budgets', label: 'Budget' },
          { id: 'accounts', label: 'Accounts' },
          { id: 'assets', label: 'Assets' },
          { id: 'loans', label: 'Loans' },
          { id: 'networth', label: 'Net worth' },
          { id: 'goals', label: 'Savings goals' },
          { id: 'recurring', label: 'Recurring' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'overview' && <Overview />}
      {tab === 'ledger' && <Ledger />}
      {tab === 'budgets' && <BudgetTab />}
      {tab === 'accounts' && <Accounts />}
      {tab === 'assets' && <Assets />}
      {tab === 'loans' && <Loans />}
      {tab === 'networth' && <NetWorth />}
      {tab === 'goals' && <Goals />}
      {tab === 'recurring' && <RecurringTab />}
    </div>
  )
}

/** Keep a weekly net worth snapshot so the trend builds up on its own. */
function useWeeklySnapshot() {
  const state = useStore()
  const add = useStore((s) => s.add)
  const last = state.netWorth.reduce((m, n) => (n.date > m ? n.date : m), '')
  const p = position(state)
  const tracked = state.assets.length > 0 || state.loans.length > 0 || p.cash !== 0
  useEffect(() => {
    if (!tracked) return
    const cutoff = new Date(Date.now() - 6 * 86400000)
    const cut = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`
    if (last && last >= cut) return
    add('netWorth', { date: todayStr(), assets: p.cash + p.assets, debts: p.debts })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracked, last])
}

/* ------------------------------------------------------------------ Budget */
type BudgetView = 'plan' | 'limits' | 'forecast'
function BudgetTab() {
  const [view, setView] = useState<BudgetView>('plan')
  return (
    <div className="stack">
      <div>
        <Segmented<BudgetView>
          options={[
            { id: 'plan', label: 'Monthly plan' },
            { id: 'limits', label: 'Limits & categories' },
            { id: 'forecast', label: 'Forecast' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {view === 'plan' && <MonthPlan />}
      {view === 'limits' && <Budgets />}
      {view === 'forecast' && <Forecast />}
    </div>
  )
}

/* ---------------------------------------------------------------- Overview */
const catColor = (name: string) => {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % COLORS.length
  return COLORS[h]
}

function Overview() {
  const { transactions, accounts, budgets } = useStore()
  const money = useMoney()
  const [month, setMonth] = useState(monthKey(todayStr()))
  const totals = monthTotals(transactions, month)
  const netWorth = position(useStore()).net

  const byCat = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of transactions) if (t.type === 'expense' && t.date.startsWith(month)) m.set(t.category, (m.get(t.category) ?? 0) + t.amount)
    return [...m.entries()].map(([label, value]) => ({ label, value, color: catColor(label) })).sort((a, b) => b.value - a.value)
  }, [transactions, month])

  const months = Array.from({ length: 6 }, (_, i) => monthKey(addMonths(month + '-01', i - 5)))
  const spendSeries = months.map((m) => ({ label: monthLabel(m), value: monthTotals(transactions, m).expense }))
  const incomeSeries = months.map((m) => ({ label: monthLabel(m), value: monthTotals(transactions, m).income }))
  const netWorthSeries = months.map((m) => {
    const end = addMonths(m + '-01', 1)
    const total = accounts.reduce((s, a) => s + a.startBalance, 0) + transactions.filter((t) => t.date < end).reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
    return { label: monthLabel(m), value: total }
  })
  const budgetTotal = budgets.reduce((s, b) => s + b.monthly, 0)
  const budgetSpent = budgets.reduce((s, b) => s + (byCat.find((c) => c.label === b.category)?.value ?? 0), 0)

  return (
    <div className="stack">
      <div className="row gap">
        <button className="btn btn-sm" onClick={() => setMonth(monthKey(addMonths(month + '-01', -1)))}>
          <Icon name="chevL" size={16} />
        </button>
        <strong style={{ minWidth: 140, textAlign: 'center' }}>{monthLong(month)}</strong>
        <button className="btn btn-sm" onClick={() => setMonth(monthKey(addMonths(month + '-01', 1)))}>
          <Icon name="chevR" size={16} />
        </button>
      </div>
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">Income</span>
            <span className="stat-value pos">{money(totals.income)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Spent</span>
            <span className="stat-value">{money(totals.expense)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Net</span>
            <span className={cx('stat-value', totals.net >= 0 ? 'pos' : 'neg')}>{money(totals.net)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Net worth</span>
            <span className="stat-value">{money(netWorth)}</span>
          </div>
        </Card>
      </div>
      <div className="grid-2">
        <Card title="Spending by category">
          {byCat.length === 0 ? (
            <Empty art="jar" title="No spending this month" />
          ) : (
            <div className="row gap" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Donut slices={byCat} center={<span className="small">{money(totals.expense)}</span>} />
              <div className="stack-s grow" style={{ minWidth: 160 }}>
                {byCat.slice(0, 8).map((c) => (
                  <div key={c.label} className="row gap-s small">
                    <span className="dot" style={{ background: c.color }} />
                    <span className="grow truncate">{c.label}</span>
                    <span>{money(c.value)}</span>
                    <span className="muted" style={{ width: 36, textAlign: 'right' }}>
                      {Math.round((c.value / totals.expense) * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card title="Budget health">
          {budgets.length === 0 ? (
            <Empty art="jar" title="No budgets yet" text="Set monthly limits in the Budgets tab." />
          ) : (
            <div className="stack">
              <div>
                <div className="row between small">
                  <span>{money(budgetSpent)} of {money(budgetTotal)}</span>
                  <span className="muted">{budgetTotal ? Math.round((budgetSpent / budgetTotal) * 100) : 0}%</span>
                </div>
                <Progress value={budgetTotal ? (budgetSpent / budgetTotal) * 100 : 0} color={budgetSpent > budgetTotal ? 'var(--danger)' : undefined} />
              </div>
              {budgets.map((b) => {
                const spent = byCat.find((c) => c.label === b.category)?.value ?? 0
                return (
                  <div key={b.id}>
                    <div className="row between small">
                      <span>{b.category}</span>
                      <span className={spent > b.monthly ? 'neg' : 'muted'}>
                        {money(spent)} / {money(b.monthly)}
                      </span>
                    </div>
                    <Progress value={(spent / b.monthly) * 100} height={6} color={spent > b.monthly ? 'var(--danger)' : spent > b.monthly * 0.8 ? 'var(--warn)' : 'var(--ok)'} />
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
      <div className="grid-3">
        <Card title="Spending, 6 months">
          <BarChart data={spendSeries} format={money} />
        </Card>
        <Card title="Income, 6 months">
          <BarChart data={incomeSeries} format={money} color="var(--ok)" />
        </Card>
        <Card title="Cash balance">
          <LineChart points={netWorthSeries} format={money} />
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Ledger */
export function TxModal({ tx, onClose }: { tx?: Transaction; onClose: () => void }) {
  const { accounts, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const payees = useStore((s) => s.transactions)
  const [t, setT] = useState<Omit<Transaction, 'id'> & { amountText: string }>(() => ({
    date: tx?.date ?? todayStr(),
    type: tx?.type ?? 'expense',
    amount: tx?.amount ?? 0,
    amountText: tx ? String(tx.amount) : '',
    accountId: tx?.accountId ?? accounts[0]?.id ?? '',
    category: tx?.category ?? settings.expenseCats[0],
    payee: tx?.payee ?? '',
    notes: tx?.notes,
  }))
  const cats = t.type === 'expense' ? settings.expenseCats : settings.incomeCats
  const amount = Math.abs(parseFloat(t.amountText))
  const valid = amount > 0 && !!t.accountId

  const save = (another = false) => {
    if (!valid) return
    const { amountText: _a, ...rest } = t
    const data = { ...rest, amount: Math.round(amount * 100) / 100, payee: t.payee.trim() || t.category }
    if (tx) update('transactions', tx.id, data)
    else add('transactions', data)
    if (another) setT((p) => ({ ...p, amountText: '', payee: '', notes: undefined }))
    else onClose()
  }

  return (
    <Modal
      title={tx ? 'Edit transaction' : 'New transaction'}
      onClose={onClose}
      footer={
        <>
          {tx && (
            <button
              className="btn btn-danger spacer"
              onClick={() => {
                remove('transactions', tx.id)
                onClose()
              }}
            >
              Delete
            </button>
          )}
          {!tx && (
            <button className="btn" disabled={!valid} onClick={() => save(true)}>
              Save & add another
            </button>
          )}
          <button className="btn btn-primary" disabled={!valid} onClick={() => save()}>
            Save
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Segmented
          options={[
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
          ]}
          value={t.type}
          onChange={(v) => setT((p) => ({ ...p, type: v, category: (v === 'expense' ? settings.expenseCats : settings.incomeCats)[0] }))}
        />
        <div className="form-row">
          <Field label="Amount">
            <input autoFocus inputMode="decimal" value={t.amountText} onChange={(e) => setT({ ...t, amountText: e.target.value })} placeholder="0.00" />
          </Field>
          <Field label="Date">
            <input type="date" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} />
          </Field>
        </div>
        <Field label="Payee / description">
          <input list="payees" value={t.payee} onChange={(e) => setT({ ...t, payee: e.target.value })} />
          <datalist id="payees">
            {[...new Set(payees.map((p) => p.payee))].slice(0, 60).map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Field>
        <div className="form-row">
          <Field label="Category">
            <select value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })}>
              {[...new Set([...cats, t.category])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Account">
            <select value={t.accountId} onChange={(e) => setT({ ...t, accountId: e.target.value })}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Notes">
          <input value={t.notes ?? ''} onChange={(e) => setT({ ...t, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  )
}

function Ledger() {
  const { transactions, accounts, settings } = useStore()
  const money = useMoney()
  const [modal, setModal] = useState<{ tx?: Transaction } | null>(null)
  const [q, setQ] = useState('')
  const [month, setMonth] = useState<string>(monthKey(todayStr()))
  const [account, setAccount] = useState('')
  const [category, setCategory] = useState('')
  const [type, setType] = useState<'all' | 'income' | 'expense'>('all')
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null)

  const rows = useMemo(() => {
    const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    // running balance per account, computed over the full history
    const running = new Map<string, number>()
    const bal = new Map(accounts.map((a) => [a.id, a.startBalance]))
    for (const t of [...sorted].reverse()) {
      const nb = (bal.get(t.accountId) ?? 0) + (t.type === 'income' ? t.amount : -t.amount)
      bal.set(t.accountId, nb)
      running.set(t.id, nb)
    }
    return sorted
      .filter((t) => (month ? t.date.startsWith(month) : true) && (!account || t.accountId === account) && (!category || t.category === category) && (type === 'all' || t.type === type) && (!q || (t.payee + t.category + (t.notes ?? '')).toLowerCase().includes(q.toLowerCase())))
      .map((t) => ({ t, balance: running.get(t.id) ?? 0 }))
  }, [transactions, accounts, month, account, category, type, q])

  const sum = rows.reduce((s, r) => s + (r.t.type === 'income' ? r.t.amount : -r.t.amount), 0)
  const allCats = [...new Set([...settings.expenseCats, ...settings.incomeCats])]

  const exportCsv = () =>
    download(
      `life-ledger-${month || 'all'}.csv`,
      toCSV([['Date', 'Type', 'Payee', 'Category', 'Account', 'Amount', 'Notes'], ...rows.map(({ t }) => [t.date, t.type, t.payee, t.category, accounts.find((a) => a.id === t.accountId)?.name, t.type === 'income' ? t.amount : -t.amount, t.notes])]),
      'text/csv',
    )

  return (
    <div className="stack">
      <div className="row gap wrap">
        <input type="month" style={{ width: 160 }} value={month} onChange={(e) => setMonth(e.target.value)} />
        {month && (
          <button className="btn btn-ghost btn-sm" onClick={() => setMonth('')}>
            All time
          </button>
        )}
        <input style={{ width: 180 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ width: 150 }} value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select style={{ width: 150 }} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {allCats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select style={{ width: 120 }} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expenses</option>
        </select>
        <div className="grow" />
        <button className="btn" onClick={async () => setCsv(await pickFile('.csv,.tsv,.txt,text/csv'))} disabled={!accounts.length} title="Add transactions from a file your bank gave you">
          Import CSV
        </button>
        <button className="btn" onClick={exportCsv} disabled={!rows.length}>
          Export CSV
        </button>
        <button className="btn btn-primary" onClick={() => setModal({})} disabled={!accounts.length}>
          + Transaction
        </button>
      </div>
      <Card pad={false}>
        {rows.length === 0 ? (
          <Empty art="box" title="No transactions" text="Add one, or adjust the filters." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Payee</th>
                  <th>Category</th>
                  <th>Account</th>
                  <th className="right">Amount</th>
                  {account && <th className="right">Balance</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ t, balance }) => (
                  <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => setModal({ tx: t })}>
                    <td className="muted">{fmtShort(t.date)}</td>
                    <td>
                      {t.payee}
                      {t.notes && <span className="muted small"> · {t.notes}</span>}
                    </td>
                    <td>
                      <span className="chip" style={{ background: catColor(t.category) + '22', color: catColor(t.category) }}>
                        {t.category}
                      </span>
                    </td>
                    <td className="muted">{accounts.find((a) => a.id === t.accountId)?.name}</td>
                    <td className={cx('right strong', t.type === 'income' && 'pos')}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</td>
                    {account && <td className="right muted">{money(balance)}</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="muted small">
                    {rows.length} transactions
                  </td>
                  <td className={cx('right strong', sum >= 0 ? 'pos' : 'neg')}>{money(sum)}</td>
                  {account && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
      {modal && <TxModal tx={modal.tx} onClose={() => setModal(null)} />}
      {csv && <CsvImport file={csv} onClose={() => setCsv(null)} onDone={(first, last) => setMonth(monthKey(first) === monthKey(last) ? monthKey(last) : '')} />}
    </div>
  )
}

/* ----------------------------------------------------------------- Budgets */
function Budgets() {
  const { budgets, transactions, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const patchSettings = useStore((s) => s.patchSettings)
  const money = useMoney()
  const month = monthKey(todayStr())
  const [cat, setCat] = useState('')
  const [amt, setAmt] = useState('')
  const [newCat, setNewCat] = useState('')
  const [editCats, setEditCats] = useState(false)
  const spentIn = (c: string) => transactions.filter((t) => t.type === 'expense' && t.category === c && t.date.startsWith(month)).reduce((s, t) => s + t.amount, 0)
  const available = settings.expenseCats.filter((c) => !budgets.some((b) => b.category === c))

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <Card title={`Budgets for ${monthLong(month)}`}>
        {budgets.length === 0 && <Empty art="jar" title="No budgets" text="Pick a category and a monthly limit." />}
        <div className="stack">
          {budgets.map((b: Budget) => {
            const spent = spentIn(b.category)
            const pct = (spent / b.monthly) * 100
            return (
              <div key={b.id}>
                <div className="row gap-s">
                  <strong className="grow">{b.category}</strong>
                  <input style={{ width: 100 }} type="number" min={0} value={b.monthly} onChange={(e) => update('budgets', b.id, { monthly: Number(e.target.value) })} aria-label="Monthly limit" />
                  <button className="icon-btn" onClick={() => remove('budgets', b.id)} aria-label="Remove budget">
                    <Icon name="x" size={14} />
                  </button>
                </div>
                <Progress value={pct} color={pct > 100 ? 'var(--danger)' : pct > 80 ? 'var(--warn)' : 'var(--ok)'} />
                <div className="small muted">
                  {money(spent)} spent · {spent <= b.monthly ? `${money(b.monthly - spent)} left` : <span className="neg">{money(spent - b.monthly)} over</span>}
                </div>
              </div>
            )
          })}
        </div>
        {available.length > 0 && (
          <form
            className="quickadd"
            style={{ marginTop: 16 }}
            onSubmit={(e) => {
              e.preventDefault()
              const c = cat || available[0]
              if (!Number(amt)) return
              add('budgets', { category: c, monthly: Number(amt) })
              setAmt('')
              setCat('')
            }}
          >
            <select value={cat || available[0]} onChange={(e) => setCat(e.target.value)}>
              {available.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input type="number" min={0} placeholder="Limit" value={amt} onChange={(e) => setAmt(e.target.value)} style={{ width: 110 }} />
            <button className="btn btn-primary">Add</button>
          </form>
        )}
      </Card>
      <Card
        title="Categories"
        actions={
          <button className="btn btn-sm" onClick={() => setEditCats(!editCats)}>
            {editCats ? 'Done' : 'Edit'}
          </button>
        }
      >
        <p className="muted small" style={{ marginBottom: 10 }}>
          Customize the categories used in your ledger.
        </p>
        {(['expenseCats', 'incomeCats'] as const).map((key) => (
          <div key={key} style={{ marginBottom: 14 }}>
            <div className="field-label" style={{ marginBottom: 6 }}>
              {key === 'expenseCats' ? 'Expense categories' : 'Income categories'}
            </div>
            <div className="row gap-s wrap">
              {settings[key].map((c) => (
                <span key={c} className="chip" style={{ background: catColor(c) + '22', color: catColor(c) }}>
                  {c}
                  {editCats && (
                    <button className="chip-x" onClick={() => patchSettings({ [key]: settings[key].filter((x) => x !== c) })} aria-label={`Remove ${c}`}>
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        ))}
        {editCats && (
          <form
            className="quickadd"
            onSubmit={(e) => {
              e.preventDefault()
              const [kind, name] = newCat.includes(':') ? newCat.split(':') : ['expense', newCat]
              const n = name.trim()
              if (!n) return
              const key = kind.trim().toLowerCase().startsWith('inc') ? 'incomeCats' : 'expenseCats'
              if (!settings[key].includes(n)) patchSettings({ [key]: [...settings[key], n] })
              setNewCat('')
            }}
          >
            <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category (prefix “income:” for income)" />
            <button className="btn">Add</button>
          </form>
        )}
      </Card>
    </div>
  )
}

/* ---------------------------------------------------------------- Accounts */
function Accounts() {
  const { accounts, transactions } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const money = useMoney()
  const [edit, setEdit] = useState<Account | 'new' | null>(null)
  const [draft, setDraft] = useState<Omit<Account, 'id'>>({ name: '', kind: 'checking', startBalance: 0, color: COLORS[1] })

  const open = (a: Account | 'new') => {
    setDraft(a === 'new' ? { name: '', kind: 'checking', startBalance: 0, color: COLORS[1] } : { ...a })
    setEdit(a)
  }
  const assets = accounts.filter((a) => accountBalance(a, transactions) >= 0).reduce((s, a) => s + accountBalance(a, transactions), 0)
  const debts = accounts.filter((a) => accountBalance(a, transactions) < 0).reduce((s, a) => s + accountBalance(a, transactions), 0)

  return (
    <div className="stack">
      <div className="row between wrap gap">
        <div className="row gap wrap">
          <div className="stat">
            <span className="stat-label">Assets</span>
            <span className="stat-value pos">{money(assets)}</span>
          </div>
          <div className="stat" style={{ marginLeft: 24 }}>
            <span className="stat-label">Debts</span>
            <span className="stat-value neg">{money(debts)}</span>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => open('new')}>
          + Account
        </button>
      </div>
      <div className="grid-3">
        {accounts.map((a) => {
          const bal = accountBalance(a, transactions)
          return (
            <div key={a.id} className="card acct" style={{ borderTop: `4px solid ${a.color}`, cursor: 'pointer' }} onClick={() => open(a)}>
              <div className="card-body">
                <div className="row between">
                  <strong>{a.name}</strong>
                  <span className="chip">{a.kind}</span>
                </div>
                <div className={cx('stat-value', bal < 0 && 'neg')} style={{ marginTop: 8 }}>
                  {money(bal)}
                </div>
                <div className="muted small">{transactions.filter((t) => t.accountId === a.id).length} transactions</div>
              </div>
            </div>
          )
        })}
      </div>
      {edit && (
        <Modal
          title={edit === 'new' ? 'New account' : 'Edit account'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={async () => {
                    if (await ask({ title: 'Delete this account?', message: `“${edit.name}” and all of its transactions will be deleted.`, confirm: 'Delete account', danger: true })) {
                      remove('accounts', edit.id)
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
                  if (edit === 'new') add('accounts', { ...draft, name: draft.name.trim() })
                  else update('accounts', edit.id, { ...draft, name: draft.name.trim() })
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
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="form-row">
              <Field label="Type">
                <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Account['kind'] })}>
                  {['checking', 'savings', 'credit', 'cash', 'investment'].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
              <Field label="Starting balance" hint="Negative for debt">
                <input type="number" value={draft.startBalance} onChange={(e) => setDraft({ ...draft, startBalance: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------- Goals */
function Goals() {
  const { savings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const money = useMoney()
  const [edit, setEdit] = useState<SavingsGoal | 'new' | null>(null)
  const [draft, setDraft] = useState<Omit<SavingsGoal, 'id'>>({ name: '', target: 0, saved: 0, color: COLORS[3] })
  const [contribute, setContribute] = useState<Record<string, string>>({})

  return (
    <div className="stack">
      <div className="row between">
        <p className="muted">Money you’re setting aside for something specific.</p>
        <button
          className="btn btn-primary"
          onClick={() => {
            setDraft({ name: '', target: 0, saved: 0, color: COLORS[3] })
            setEdit('new')
          }}
        >
          + Savings goal
        </button>
      </div>
      {savings.length === 0 && <Empty art="jar" title="No savings goals yet" text="A vacation, an emergency fund, a new laptop…" />}
      <div className="grid-3">
        {savings.map((g) => {
          const pct = g.target ? (g.saved / g.target) * 100 : 0
          return (
            <Card key={g.id} className="goal-card">
              <div className="row between">
                <strong>{g.name}</strong>
                <button
                  className="icon-btn"
                  onClick={() => {
                    setDraft({ ...g })
                    setEdit(g)
                  }}
                  aria-label="Edit goal"
                >
                  <Icon name="pencil" size={15} />
                </button>
              </div>
              <div className="stat-value" style={{ margin: '6px 0' }}>
                {money(g.saved)} <span className="muted small">/ {money(g.target)}</span>
              </div>
              <Progress value={pct} color={g.color} />
              <div className="muted small" style={{ margin: '6px 0 10px' }}>
                {Math.round(pct)}% · {money(Math.max(0, g.target - g.saved))} to go{g.deadline ? ` · by ${fmtShort(g.deadline)}` : ''}
              </div>
              <form
                className="quickadd"
                onSubmit={(e) => {
                  e.preventDefault()
                  const v = Number(contribute[g.id])
                  if (!v) return
                  update('savings', g.id, { saved: Math.max(0, g.saved + v) })
                  setContribute({ ...contribute, [g.id]: '' })
                }}
              >
                <input type="number" placeholder="Add (or −) amount" value={contribute[g.id] ?? ''} onChange={(e) => setContribute({ ...contribute, [g.id]: e.target.value })} />
                <button className="btn">Add</button>
              </form>
            </Card>
          )
        })}
      </div>
      {edit && (
        <Modal
          title={edit === 'new' ? 'New savings goal' : 'Edit savings goal'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={() => {
                    remove('savings', edit.id)
                    setEdit(null)
                  }}
                >
                  Delete
                </button>
              )}
              <button
                className="btn btn-primary"
                disabled={!draft.name.trim() || !draft.target}
                onClick={() => {
                  if (edit === 'new') add('savings', draft)
                  else update('savings', edit.id, draft)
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
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="form-row">
              <Field label="Target">
                <input type="number" min={0} value={draft.target || ''} onChange={(e) => setDraft({ ...draft, target: Number(e.target.value) })} />
              </Field>
              <Field label="Saved so far">
                <input type="number" min={0} value={draft.saved} onChange={(e) => setDraft({ ...draft, saved: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Deadline (optional)">
              <input type="date" value={draft.deadline ?? ''} onChange={(e) => setDraft({ ...draft, deadline: e.target.value || undefined })} />
            </Field>
            <Field label="Color">
              <Swatches value={draft.color} onChange={(c) => setDraft({ ...draft, color: c })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* --------------------------------------------------------------- Recurring */
function RecurringTab() {
  const { recurring, accounts, settings } = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const remove = useStore((s) => s.remove)
  const money = useMoney()
  const blank = (): Omit<Recurring, 'id'> => ({ title: '', type: 'expense', amount: 0, accountId: accounts[0]?.id ?? '', category: settings.expenseCats[0], frequency: 'monthly', nextDate: todayStr() })
  const [edit, setEdit] = useState<Recurring | 'new' | null>(null)
  const [draft, setDraft] = useState<Omit<Recurring, 'id'>>(blank())
  const monthlyEquiv = (r: Recurring) => (r.frequency === 'weekly' ? r.amount * 4.345 : r.frequency === 'biweekly' ? r.amount * 2.17 : r.frequency === 'yearly' ? r.amount / 12 : r.amount)
  const monthlyOut = recurring.filter((r) => r.type === 'expense').reduce((s, r) => s + monthlyEquiv(r), 0)
  const monthlyIn = recurring.filter((r) => r.type === 'income').reduce((s, r) => s + monthlyEquiv(r), 0)

  return (
    <div className="stack">
      <div className="row between wrap gap">
        <p className="muted">Bills, subscriptions and paychecks post to your ledger automatically on their due date.</p>
        <button
          className="btn btn-primary"
          onClick={() => {
            setDraft(blank())
            setEdit('new')
          }}
        >
          + Recurring
        </button>
      </div>
      {recurring.length > 0 && (
        <div className="row gap" style={{ gap: 28 }}>
          <div className="stat">
            <span className="stat-label">Monthly in</span>
            <span className="stat-value pos">{money(monthlyIn)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Monthly out</span>
            <span className="stat-value">{money(monthlyOut)}</span>
          </div>
        </div>
      )}
      <Card pad={false}>
        {recurring.length === 0 ? (
          <Empty art="box" title="Nothing recurring" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Frequency</th>
                  <th>Next</th>
                  <th className="right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {[...recurring].sort((a, b) => a.nextDate.localeCompare(b.nextDate)).map((r) => (
                  <tr
                    key={r.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setDraft({ ...r })
                      setEdit(r)
                    }}
                  >
                    <td>{r.title}</td>
                    <td className="muted">{r.frequency}</td>
                    <td className="muted">{fmtShort(r.nextDate)}</td>
                    <td className={cx('right strong', r.type === 'income' && 'pos')}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {edit && (
        <Modal
          title={edit === 'new' ? 'New recurring item' : 'Edit recurring item'}
          onClose={() => setEdit(null)}
          footer={
            <>
              {edit !== 'new' && (
                <button
                  className="btn btn-danger spacer"
                  onClick={() => {
                    remove('recurring', edit.id)
                    setEdit(null)
                  }}
                >
                  Delete
                </button>
              )}
              <button
                className="btn btn-primary"
                disabled={!draft.title.trim() || !draft.amount}
                onClick={() => {
                  const item = { ...draft, title: draft.title.trim(), anchorDay: parse(draft.nextDate).getDate() }
                  if (edit === 'new') add('recurring', item)
                  else update('recurring', edit.id, item)
                  setEdit(null)
                }}
              >
                Save
              </button>
            </>
          }
        >
          <div className="form">
            <Segmented
              options={[
                { id: 'expense', label: 'Expense' },
                { id: 'income', label: 'Income' },
              ]}
              value={draft.type}
              onChange={(v) => setDraft({ ...draft, type: v, category: (v === 'expense' ? settings.expenseCats : settings.incomeCats)[0] })}
            />
            <Field label="Name">
              <input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Rent, Netflix, Paycheck…" />
            </Field>
            <div className="form-row">
              <Field label="Amount">
                <input type="number" min={0} step="0.01" value={draft.amount || ''} onChange={(e) => setDraft({ ...draft, amount: Math.abs(Number(e.target.value)) })} />
              </Field>
              <Field label="Frequency">
                <select value={draft.frequency} onChange={(e) => setDraft({ ...draft, frequency: e.target.value as Recurring['frequency'] })}>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Every 2 weeks</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </Field>
            </div>
            <div className="form-row">
              <Field label="Category">
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  {[...new Set([...(draft.type === 'expense' ? settings.expenseCats : settings.incomeCats), draft.category])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Account">
                <select value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Next date" hint="Posts to the ledger on this date, then repeats.">
              <input type="date" value={draft.nextDate} onChange={(e) => setDraft({ ...draft, nextDate: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  )
}
