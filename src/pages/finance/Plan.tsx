import { useStore } from '../../store'
import type { Recurring } from '../../types'
import { Card, Empty, Progress, cx } from '../../components/ui'
import { BarChart, LineChart } from '../../components/charts'
import { useMoney } from '../../lib/hooks'
import { addDays, addMonths, fmtDow, fmtShort, todayStr } from '../../lib/date'
import { averageSpend, buildPlan, position } from '../../lib/finance'

/** The month plan, with unbudgeted categories filled in from what you usually spend. */
export function usePlan() {
  const d = useStore()
  const avg = averageSpend(d.transactions, 3)
  return { plan: buildPlan(d, d.settings.planExtraIncome, avg.perCategory), avg }
}

/** Zero-based monthly plan: income in, everything spoken for, what is left to give a job. */
export function MonthPlan() {
  const d = useStore()
  const patchSettings = useStore((s) => s.patchSettings)
  const money = useMoney()
  const { plan, avg } = usePlan()
  const nothing = plan.income.length === 0 && plan.spending.length === 0

  return (
    <div className="stack">
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">Expected income</span>
            <span className="stat-value pos">{money(plan.incomeTotal)}</span>
            <span className="muted small">per month</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Spoken for</span>
            <span className="stat-value">{money(plan.spendingTotal)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">{plan.left >= 0 ? 'Left to assign' : 'Over plan by'}</span>
            <span className={cx('stat-value', plan.left >= 0 ? 'pos' : 'neg')}>{money(Math.abs(plan.left))}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Savings rate</span>
            <span className={cx('stat-value', plan.savingsRate < 0 && 'neg')}>{plan.incomeTotal > 0 ? `${Math.round(plan.savingsRate)}%` : '—'}</span>
            <span className="muted small">of income not spent</span>
          </div>
        </Card>
      </div>

      {nothing ? (
        <Card>
          <Empty
            art="jar"
            title="Nothing to plan with yet"
            text="Your plan is built from your recurring income and bills, your category budgets, loan payments and savings goals. Add some of those and it fills in."
          />
        </Card>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <Card title="Money coming in">
            <div className="stack-s">
              {plan.income.map((l) => (
                <div key={l.label} className="row gap-s">
                  <span className="grow">
                    {l.label} {l.hint && <span className="muted small">· {l.hint}</span>}
                  </span>
                  <strong className="pos">{money(l.amount)}</strong>
                </div>
              ))}
              {plan.income.length === 0 && <p className="muted small">No recurring income yet. Add your paycheck under Recurring.</p>}
            </div>
            <div className="row gap-s" style={{ marginTop: 14 }}>
              <label className="small grow" htmlFor="plan-extra">
                Other expected income per month
              </label>
              <input id="plan-extra" type="number" min={0} step="any" style={{ width: 110 }} value={d.settings.planExtraIncome || ''} placeholder="0" onChange={(e) => patchSettings({ planExtraIncome: Math.max(0, Number(e.target.value) || 0) })} />
            </div>
            {avg.months > 0 && (
              <p className="muted small" style={{ marginTop: 10 }}>
                Over the last {avg.months} full {avg.months === 1 ? 'month' : 'months'} you actually brought in about {money(avg.income)} a month.
              </p>
            )}
          </Card>
          <Card title="Where it goes">
            <div className="stack">
              {plan.spending.map((l) => {
                const real = avg.perCategory[l.label]
                return (
                  <div key={l.label}>
                    <div className="row gap-s">
                      <span className="grow">
                        {l.label} {l.hint && <span className="muted small">· {l.hint}</span>}
                      </span>
                      <strong>{money(l.amount)}</strong>
                    </div>
                    <Progress value={plan.incomeTotal > 0 ? (l.amount / plan.incomeTotal) * 100 : 0} height={5} />
                    {real !== undefined && l.hint !== 'what you usually spend' && <div className="muted small">You usually spend about {money(real)} here</div>}
                  </div>
                )
              })}
              {plan.spending.length === 0 && <p className="muted small">Nothing planned yet. Set category budgets in Limits.</p>}
            </div>
            <div className={cx('row between', plan.left >= 0 ? 'pos' : 'neg')} style={{ marginTop: 14, paddingTop: 10, borderTop: '1px dashed var(--border-strong)' }}>
              <strong>{plan.left >= 0 ? 'Left to assign' : 'Over plan'}</strong>
              <strong>{money(Math.abs(plan.left))}</strong>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

const step = (r: Recurring, from: string) => (r.frequency === 'weekly' ? addDays(from, 7) : r.frequency === 'biweekly' ? addDays(from, 14) : r.frequency === 'monthly' ? addMonths(from, 1) : addMonths(from, 12))

/** Next weeks of bills and paydays plus where the cash is heading. */
export function Forecast() {
  const d = useStore()
  const money = useMoney()
  const { plan } = usePlan()
  const pos = position(d)
  const today = todayStr()
  const horizon = addDays(today, 45)

  const upcoming: { date: string; r: Recurring }[] = []
  for (const r of d.recurring) {
    let when = r.nextDate
    let guard = 0
    while (when <= horizon && guard++ < 60) {
      if (when >= today) upcoming.push({ date: when, r })
      when = step(r, when)
    }
  }
  for (const l of d.loans) {
    if (l.balance <= 0.005) continue
    let when = `${today.slice(0, 7)}-${String(l.dueDay).padStart(2, '0')}`
    if (when < today) when = addMonths(when, 1)
    while (when <= horizon) {
      upcoming.push({ date: when, r: { id: l.id, title: `${l.name} payment`, type: 'expense', amount: l.payment + l.extra, accountId: '', category: 'Loan', frequency: 'monthly', nextDate: when } })
      when = addMonths(when, 1)
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date))

  const cash = pos.cash - pos.accountDebt
  const months = Array.from({ length: 12 }, (_, i) => i + 1)
  const cashLine = [{ label: 'Now', value: cash }, ...months.map((m) => ({ label: addMonths(today, m).slice(0, 7), value: cash + plan.left * m }))]
  const bills = upcoming.filter((u) => u.r.type === 'expense').reduce((s, u) => s + u.r.amount, 0)
  const pay = upcoming.filter((u) => u.r.type === 'income').reduce((s, u) => s + u.r.amount, 0)

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <Card title="Next 45 days" actions={<span className="muted small">{money(pay)} in · {money(bills)} out</span>}>
        {upcoming.length === 0 ? (
          <Empty art="jar" title="Nothing scheduled" text="Recurring items and loan due dates show up here." />
        ) : (
          <div className="stack-s">
            {upcoming.slice(0, 40).map((u, i) => (
              <div key={i} className="row gap-s">
                <span className="muted small" style={{ width: 74 }}>
                  {fmtDow(u.date)} {fmtShort(u.date)}
                </span>
                <span className="grow">{u.r.title}</span>
                <strong className={u.r.type === 'income' ? 'pos' : ''}>
                  {u.r.type === 'income' ? '+' : '−'}
                  {money(u.r.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </Card>
      <div className="stack">
        <Card title="Cash over the next year" actions={<span className="muted small">{plan.left >= 0 ? '+' : '−'}{money(Math.abs(plan.left))}/mo</span>}>
          <p className="muted small" style={{ marginBottom: 8 }}>
            Cash across your accounts if every month ends as planned.
          </p>
          <LineChart points={cashLine} format={money} color={plan.left >= 0 ? 'var(--ok)' : 'var(--danger)'} />
        </Card>
        <Card title="Plan against reality">
          <PlanVsReality />
        </Card>
      </div>
    </div>
  )
}

function PlanVsReality() {
  const money = useMoney()
  const { plan, avg } = usePlan()
  if (avg.months === 0) return <p className="muted small">Once you have a full month of transactions this compares what you planned with what you spend.</p>
  const spent = Object.values(avg.perCategory).reduce((s, v) => s + v, 0)
  return (
    <BarChart
      data={[
        { label: 'Plan income', value: plan.incomeTotal, color: 'var(--ok)' },
        { label: 'Usual income', value: avg.income, color: 'var(--ok)' },
        { label: 'Planned out', value: plan.spendingTotal, color: 'var(--warn)' },
        { label: 'Usual spend', value: spent, color: 'var(--warn)' },
      ]}
      format={money}
    />
  )
}
