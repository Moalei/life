import { useState } from 'react'
import { useStore } from '../../store'
import { Card, Empty, Segmented, cx } from '../../components/ui'
import { Donut, LineChart } from '../../components/charts'
import { accountBalance, useMoney } from '../../lib/hooks'
import { fmtShort, todayStr } from '../../lib/date'
import { position, projectNetWorth } from '../../lib/finance'
import { usePlan } from './Plan'
import { KINDS } from './Assets'

export default function NetWorth() {
  const data = useStore()
  const add = useStore((s) => s.add)
  const update = useStore((s) => s.update)
  const money = useMoney()
  const [years, setYears] = useState<'1' | '5' | '10'>('5')
  const pos = position(data)
  const { plan } = usePlan()
  const hasAnything = data.accounts.some((a) => accountBalance(a, data.transactions) !== 0) || data.assets.length > 0 || data.loans.length > 0

  const snaps = [...data.netWorth].sort((a, b) => a.date.localeCompare(b.date))
  const today = snaps.find((s) => s.date === todayStr())
  const saveSnapshot = () => {
    const entry = { date: todayStr(), assets: pos.cash + pos.assets, debts: pos.debts }
    if (today) update('netWorth', today.id, entry)
    else add('netWorth', entry)
  }

  const slices = [
    { label: 'Cash & accounts', value: pos.cash, color: '#3f7cac' },
    ...Object.entries(
      data.assets.reduce<Record<string, number>>((m, a) => {
        const g = KINDS.find((k) => k.id === a.kind)?.group ?? 'Other'
        m[g] = (m[g] ?? 0) + a.value
        return m
      }, {}),
    ).map(([label, value], i) => ({ label, value, color: ['#4b8f4e', '#d98a1f', '#8c5ba6', '#c24d6b'][i % 4] })),
  ].filter((s) => s.value > 0)

  const months = Number(years) * 12
  const projection = projectNetWorth(data, months, plan.left)
  const step = Math.max(1, Math.round(months / 24))
  const points = projection.filter((_, i) => i % step === 0 || i === months)
  const end = projection[projection.length - 1].value

  return (
    <div className="stack">
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="stat-label">Net worth</span>
            <span className={cx('stat-value', pos.net < 0 && 'neg')}>{money(pos.net)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Cash in accounts</span>
            <span className="stat-value">{money(pos.cash)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Assets & investments</span>
            <span className="stat-value">{money(pos.assets)}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="stat-label">Debts</span>
            <span className={cx('stat-value', pos.debts > 0 && 'neg')}>{money(pos.debts)}</span>
            <span className="muted small">{money(pos.loanDebt)} loans · {money(pos.accountDebt)} cards</span>
          </div>
        </Card>
      </div>

      {!hasAnything ? (
        <Card>
          <Empty art="jar" title="Nothing to add up yet" text="Add accounts, assets and loans and your net worth appears here." />
        </Card>
      ) : (
        <>
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <Card
              title="Net worth over time"
              actions={
                <button className="btn btn-sm" onClick={saveSnapshot}>
                  {today ? 'Update today' : 'Save snapshot'}
                </button>
              }
            >
              {snaps.length < 2 ? (
                <p className="muted small">
                  Life saves a snapshot about once a week while you use it, so the trend builds on its own. You have {snaps.length}. You can also save one now.
                </p>
              ) : (
                <LineChart points={snaps.map((s) => ({ label: fmtShort(s.date), value: s.assets - s.debts }))} format={money} />
              )}
            </Card>
            <Card title="What it is made of">
              <div className="row gap" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <Donut slices={slices} center={<span className="small" style={{ textAlign: 'center', lineHeight: 1.25 }}>{money(pos.cash + pos.assets)}<br /><span className="muted" style={{ fontSize: '0.72rem' }}>owned</span></span>} />
                <div className="stack-s grow" style={{ minWidth: 150 }}>
                  {slices.map((s) => (
                    <div key={s.label} className="row gap-s small">
                      <span className="dot" style={{ background: s.color }} />
                      <span className="grow">{s.label}</span>
                      <span>{money(s.value)}</span>
                    </div>
                  ))}
                  {pos.debts > 0 && (
                    <div className="row gap-s small neg">
                      <span className="dot" style={{ background: 'var(--danger)' }} />
                      <span className="grow">Debts</span>
                      <span>−{money(pos.debts)}</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>
          <Card
            title="Where you are heading"
            actions={
              <Segmented
                options={[
                  { id: '1', label: '1 yr' },
                  { id: '5', label: '5 yrs' },
                  { id: '10', label: '10 yrs' },
                ]}
                value={years}
                onChange={setYears}
              />
            }
          >
            <p className="muted small" style={{ marginBottom: 10 }}>
              In {years} {years === '1' ? 'year' : 'years'} you would be at <strong>{money(end)}</strong>, if the monthly plan holds ({plan.left >= 0 ? `${money(plan.left)} left over` : `${money(-plan.left)} short`} each month), your assets grow at the rates you set, and your loans are paid as scheduled. An estimate, not a promise.
            </p>
            <LineChart points={points} format={money} color="var(--ok)" />
          </Card>
        </>
      )}
    </div>
  )
}
