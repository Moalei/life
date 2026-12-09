import type { Asset, Budget, Data, Loan, Recurring, SavingsGoal, Transaction } from '../types'
import { accountBalance } from './hooks'
import { addMonths, todayStr } from './date'

/** What a recurring item comes to in a typical month. */
export const monthlyEquiv = (r: Pick<Recurring, 'amount' | 'frequency'>) =>
  r.frequency === 'weekly' ? (r.amount * 52) / 12 : r.frequency === 'biweekly' ? (r.amount * 26) / 12 : r.frequency === 'yearly' ? r.amount / 12 : r.amount

export const monthlyInterest = (balance: number, apr: number) => (balance * apr) / 100 / 12

export interface Payoff {
  months: number
  totalInterest: number
  totalPaid: number
  /** balance at the end of each month, starting with now */
  curve: number[]
  /** true when the payment does not even cover the interest */
  never: boolean
}

/** Walk a loan forward month by month until it is paid off. */
export function amortize(balance: number, apr: number, payment: number, extra = 0, cap = 1200): Payoff {
  const pay = Math.max(0, payment) + Math.max(0, extra)
  const curve = [Math.max(0, balance)]
  let b = Math.max(0, balance)
  let interest = 0
  let paid = 0
  let months = 0
  if (b <= 0.005) return { months: 0, totalInterest: 0, totalPaid: 0, curve, never: false }
  if (pay <= monthlyInterest(b, apr) + 0.005) return { months: 0, totalInterest: 0, totalPaid: 0, curve, never: true }
  while (b > 0.005 && months < cap) {
    const i = monthlyInterest(b, apr)
    const p = Math.min(pay, b + i)
    interest += i
    paid += p
    b = b + i - p
    months++
    curve.push(Math.max(0, b))
  }
  return { months, totalInterest: interest, totalPaid: paid, curve, never: b > 0.005 }
}

export const payoffDate = (months: number) => addMonths(todayStr(), months)

export const loanPayment = (l: Loan) => l.payment + l.extra

/** Split one payment into interest and principal. */
export function splitPayment(l: Loan, amount: number) {
  const interest = Math.min(monthlyInterest(l.balance, l.apr), amount)
  const principal = Math.min(l.balance, Math.max(0, amount - interest))
  return { interest, principal }
}

export const assetGain = (a: Asset) => a.value - a.costBasis
export const isInvestment = (a: Asset) => a.kind === 'stock' || a.kind === 'fund' || a.kind === 'crypto' || a.kind === 'retirement'

export interface Position {
  cash: number
  assets: number
  debts: number
  net: number
  /** account balances that are below zero count as debt */
  accountDebt: number
  loanDebt: number
}

export function position(d: Pick<Data, 'accounts' | 'transactions' | 'assets' | 'loans'>): Position {
  let cash = 0
  let accountDebt = 0
  for (const a of d.accounts) {
    const b = accountBalance(a, d.transactions)
    if (b >= 0) cash += b
    else accountDebt += -b
  }
  const assets = d.assets.reduce((s, a) => s + a.value, 0)
  const loanDebt = d.loans.reduce((s, l) => s + l.balance, 0)
  const debts = accountDebt + loanDebt
  return { cash, assets, debts, net: cash + assets - debts, accountDebt, loanDebt }
}

/** Roll the whole picture forward: assets grow, loans shrink, spare money builds up as cash. */
export function projectNetWorth(d: Pick<Data, 'accounts' | 'transactions' | 'assets' | 'loans'>, months: number, monthlySurplus: number) {
  const start = position(d)
  let cash = start.cash - start.accountDebt
  const assets = d.assets.map((a) => ({ v: a.value, g: a.growth / 100 / 12, add: a.monthlyAdd }))
  const loans = d.loans.map((l) => ({ b: l.balance, apr: l.apr, pay: loanPayment(l) }))
  const today = todayStr()
  const out = [{ label: 'Now', value: start.net }]
  for (let m = 1; m <= months; m++) {
    for (const a of assets) a.v = a.v * (1 + a.g) + a.add
    // the surplus already has loan payments and contributions taken out, so a payment
    // that is no longer needed (loan paid off) goes back into cash
    cash += monthlySurplus
    for (const l of loans) {
      const i = l.b > 0.005 ? monthlyInterest(l.b, l.apr) : 0
      const p = l.b > 0.005 ? Math.min(l.pay, l.b + i) : 0
      l.b = l.b > 0.005 ? l.b + i - p : 0
      cash += l.pay - p
    }
    const net = cash + assets.reduce((s, a) => s + a.v, 0) - loans.reduce((s, l) => s + l.b, 0)
    out.push({ label: addMonths(today, m).slice(0, 7), value: net })
  }
  return out
}

export interface PlanLine {
  label: string
  amount: number
  hint?: string
}

export interface Plan {
  income: PlanLine[]
  spending: PlanLine[]
  incomeTotal: number
  spendingTotal: number
  /** left over after everything planned (negative = overspending) */
  left: number
  savingsRate: number
}

/**
 * Build a month plan: expected income, then what is already spoken for.
 * A budgeted category counts at its limit, or at its recurring bills if those are higher,
 * so a bill is never counted twice.
 */
export function buildPlan(
  d: { recurring: Recurring[]; budgets: Budget[]; loans: Loan[]; savings: SavingsGoal[]; assets: Asset[] },
  extraIncome: number,
  /** what you usually spend per category; categories with no budget or bill are planned at this */
  usual: Record<string, number> = {},
): Plan {
  const income: PlanLine[] = d.recurring.filter((r) => r.type === 'income').map((r) => ({ label: r.title, amount: monthlyEquiv(r), hint: r.frequency }))
  if (extraIncome > 0) income.push({ label: 'Other expected income', amount: extraIncome })

  const bills = d.recurring.filter((r) => r.type === 'expense')
  const spending: PlanLine[] = []
  const covered = new Set<string>()
  for (const b of d.budgets) {
    const fixed = bills.filter((r) => r.category === b.category).reduce((s, r) => s + monthlyEquiv(r), 0)
    covered.add(b.category)
    spending.push({ label: b.category, amount: Math.max(b.monthly, fixed), hint: fixed > 0 ? `includes ${Math.round(fixed)} of fixed bills` : 'budget limit' })
  }
  for (const r of bills) if (!covered.has(r.category)) spending.push({ label: r.title, amount: monthlyEquiv(r), hint: 'recurring bill' })
  const billCats = new Set(bills.map((r) => r.category))
  for (const [cat, amt] of Object.entries(usual)) {
    if (covered.has(cat) || billCats.has(cat) || cat === 'Loan payment' || amt < 1) continue
    spending.push({ label: cat, amount: amt, hint: 'what you usually spend' })
  }
  for (const l of d.loans) if (l.balance > 0.005) spending.push({ label: `${l.name} payment`, amount: loanPayment(l), hint: 'loan' })
  for (const a of d.assets) if (a.monthlyAdd > 0) spending.push({ label: `Invest: ${a.name}`, amount: a.monthlyAdd, hint: 'monthly contribution' })
  for (const g of d.savings) {
    if (!g.deadline || g.saved >= g.target) continue
    const left = Math.max(0, g.target - g.saved)
    const months = Math.max(1, monthsBetween(todayStr(), g.deadline))
    spending.push({ label: `Save: ${g.name}`, amount: left / months, hint: `to reach it by ${g.deadline}` })
  }
  const incomeTotal = income.reduce((s, l) => s + l.amount, 0)
  const spendingTotal = spending.reduce((s, l) => s + l.amount, 0)
  const left = incomeTotal - spendingTotal
  return { income, spending, incomeTotal, spendingTotal, left, savingsRate: incomeTotal > 0 ? (left / incomeTotal) * 100 : 0 }
}

export function monthsBetween(from: string, to: string) {
  const a = new Date(from + 'T12:00:00')
  const b = new Date(to + 'T12:00:00')
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
}

/** Average real spending per category over the last few full months, for "plan vs reality". */
export function averageSpend(txs: Transaction[], months: number) {
  const now = new Date()
  const keys: string[] = []
  for (let i = 1; i <= months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12)
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const out: Record<string, number> = {}
  let income = 0
  let used = 0
  for (const k of keys) {
    const inMonth = txs.filter((t) => t.date.startsWith(k))
    if (!inMonth.length) continue
    used++
    for (const t of inMonth) {
      if (t.type === 'expense') out[t.category] = (out[t.category] ?? 0) + t.amount
      else income += t.amount
    }
  }
  if (!used) return { perCategory: {} as Record<string, number>, income: 0, months: 0 }
  for (const c of Object.keys(out)) out[c] /= used
  return { perCategory: out, income: income / used, months: used }
}

export interface StrategyResult {
  months: number
  totalInterest: number
  /** total owed at the end of each month */
  curve: number[]
  /** loan id -> month it is paid off */
  done: Record<string, number>
  never: boolean
}

/**
 * Pay every loan its minimum, then throw the extra money (plus any freed-up payments)
 * at one loan at a time in the given order.
 */
export function simulateStrategy(loans: Loan[], extra: number, order: 'avalanche' | 'snowball' | 'none', cap = 1200): StrategyResult {
  const live = loans.filter((l) => l.balance > 0.005).map((l) => ({ id: l.id, b: l.balance, apr: l.apr, min: l.payment + (order === 'none' ? l.extra : 0) }))
  const sum = () => live.reduce((s, l) => s + l.b, 0)
  const curve = [sum()]
  const done: Record<string, number> = {}
  let interest = 0
  let months = 0
  const pool = live.reduce((s, l) => s + l.min, 0) + extra
  if (!live.length) return { months: 0, totalInterest: 0, curve, done, never: false }
  if (pool <= live.reduce((s, l) => s + monthlyInterest(l.b, l.apr), 0) + 0.005) return { months: 0, totalInterest: 0, curve, done, never: true }
  while (live.some((l) => l.b > 0.005) && months < cap) {
    months++
    for (const l of live) if (l.b > 0.005) {
      const i = monthlyInterest(l.b, l.apr)
      l.b += i
      interest += i
    }
    let budget = pool
    // minimums first
    for (const l of live) if (l.b > 0.005) {
      const p = Math.min(l.min, l.b)
      l.b -= p
      budget -= p
    }
    // the rest goes by strategy (with "none", unused money simply is not spent)
    if (order !== 'none') {
      const target = live.filter((l) => l.b > 0.005).sort((a, b) => (order === 'avalanche' ? b.apr - a.apr : a.b - b.b))
      for (const l of target) {
        if (budget <= 0.005) break
        const p = Math.min(budget, l.b)
        l.b -= p
        budget -= p
      }
    }
    for (const l of live) if (l.b <= 0.005 && done[l.id] === undefined) done[l.id] = months
    curve.push(sum())
  }
  return { months, totalInterest: interest, curve, done, never: live.some((l) => l.b > 0.005) }
}
