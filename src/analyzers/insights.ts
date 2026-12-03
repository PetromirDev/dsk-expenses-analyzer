/**
 * Spending insights for the analysis tab: monthly statistics, category and merchant
 * matrices, small purchases, standouts and budgets. All functions are pure.
 */

import type { AnalysisResult } from '../types'

export type Currency = AnalysisResult['currency']

/** Purchases below this amount count as small everyday purchases. */
export const SMALL_PURCHASE_LIMIT: Record<Currency, number> = { EUR: 15, BGN: 30 }

/** Purchases at or above this amount count as one-off purchases by default. */
export const DEFAULT_ONE_OFF_THRESHOLD: Record<Currency, number> = { EUR: 300, BGN: 600 }

/** A month value must differ from the usual level by at least this ratio to stand out. */
const STANDOUT_RATIO = 1.3

/** Minimum absolute increase over the usual level for a standout. */
const STANDOUT_MIN_INCREASE: Record<Currency, number> = { EUR: 20, BGN: 40 }

/** Matrix cells further than this ratio from the row average get a tint. */
const CELL_TINT_RATIO = 0.25

/** Share of a budget from which spending shows a warning. */
const BUDGET_WARNING_RATIO = 0.8

const UNKNOWN_GROUP = 'Други'

export interface MonthInfo {
  key: string
  label: string
  isComplete: boolean
}

export interface SpendingItem {
  date: Date
  amount: number
  merchant: string
  group: string
  monthKey: string
}

export interface CategoryRow {
  group: string
  byMonth: Record<string, number>
  total: number
  average: number
  median: number
}

export interface MerchantCell {
  amount: number
  visits: number
}

export interface MerchantRow {
  merchant: string
  byMonth: Record<string, MerchantCell>
  total: number
  visits: number
  averageTicket: number
  share: number
}

export interface SmallPurchaseSummary {
  byMonth: Record<string, MerchantCell>
  monthlyAverage: number
  topMerchants: MerchantRow[]
}

export interface Deviation {
  name: string
  amount: number
  usual: number
}

export interface Standouts {
  categories: Deviation[]
  merchants: Deviation[]
  newMerchants: Deviation[]
}

export type CellTone = 'above' | 'below' | 'normal'
export type BudgetStatus = 'ok' | 'warning' | 'over'

export interface BudgetRow {
  group: string
  spent: number
  budget: number | undefined
  status: BudgetStatus | undefined
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Sortable key like "2026-11" for the month of a date. */
export const toMonthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`

const sum = (values: number[]) => values.reduce((acc, v) => acc + v, 0)

/** Arithmetic mean, or 0 for an empty list. */
export const average = (values: number[]) => (values.length ? sum(values) / values.length : 0)

/** Median, or 0 for an empty list. */
export function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Months that have transactions, oldest first. The month of `now` is marked incomplete
 * so callers can leave it out of averages.
 */
export function getMonths(data: AnalysisResult, now: Date): MonthInfo[] {
  const currentKey = toMonthKey(now)
  const months = new Map<string, MonthInfo>()
  for (const t of data.transactions) {
    const key = toMonthKey(t.dateObj)
    if (!months.has(key)) months.set(key, { key, label: t.monthYear, isComplete: key < currentKey })
  }
  return [...months.values()].sort((a, b) => a.key.localeCompare(b.key))
}

/** Debit transactions with the category of their business, as used by all other insights. */
export function getSpendingItems(data: AnalysisResult): SpendingItem[] {
  const groupByMerchant = new Map(data.businessSpending.map((b) => [b.name, b.group]))
  return data.transactions
    .filter((t) => t.movementType === 'Debit')
    .map((t) => ({
      date: t.dateObj,
      amount: t.amount,
      merchant: t.businessName,
      group: groupByMerchant.get(t.businessName) || UNKNOWN_GROUP,
      monthKey: toMonthKey(t.dateObj)
    }))
}

/** True for a purchase large enough to distort the monthly picture. */
export const isOneOff = (item: SpendingItem, threshold: number) => item.amount >= threshold

/** One-off purchases, largest first. */
export const getOneOffs = (items: SpendingItem[], threshold: number) =>
  items.filter((i) => isOneOff(i, threshold)).sort((a, b) => b.amount - a.amount)

/** Items without the one-off purchases. */
export const withoutOneOffs = (items: SpendingItem[], threshold: number) =>
  items.filter((i) => !isOneOff(i, threshold))

const completeKeys = (months: MonthInfo[]) => months.filter((m) => m.isComplete).map((m) => m.key)

/** Total spending per month key. Months without spending are 0. */
export function monthlyTotals(items: SpendingItem[], months: MonthInfo[]): Record<string, number> {
  const totals: Record<string, number> = Object.fromEntries(months.map((m) => [m.key, 0]))
  for (const i of items) totals[i.monthKey] = (totals[i.monthKey] || 0) + i.amount
  return totals
}

/** Average and median of the monthly totals over complete months only. */
export function monthlyStats(totals: Record<string, number>, months: MonthInfo[]) {
  const values = completeKeys(months).map((k) => totals[k] || 0)
  return { average: average(values), median: median(values) }
}

/** Spending per category and month, with average and median over complete months, largest first. */
export function categoryMatrix(items: SpendingItem[], months: MonthInfo[]): CategoryRow[] {
  const byGroup = new Map<string, SpendingItem[]>()
  for (const i of items) byGroup.set(i.group, [...(byGroup.get(i.group) || []), i])

  return [...byGroup]
    .map(([group, groupItems]) => {
      const byMonth = monthlyTotals(groupItems, months)
      const stats = monthlyStats(byMonth, months)
      return { group, byMonth, total: sum(groupItems.map((i) => i.amount)), ...stats }
    })
    .sort((a, b) => b.total - a.total)
}

function merchantRows(items: SpendingItem[]): MerchantRow[] {
  const total = sum(items.map((i) => i.amount))
  const rows = new Map<string, MerchantRow>()
  for (const i of items) {
    const row = rows.get(i.merchant) || {
      merchant: i.merchant,
      byMonth: {},
      total: 0,
      visits: 0,
      averageTicket: 0,
      share: 0
    }
    const cell = row.byMonth[i.monthKey] || { amount: 0, visits: 0 }
    row.byMonth[i.monthKey] = { amount: cell.amount + i.amount, visits: cell.visits + 1 }
    row.total += i.amount
    row.visits += 1
    rows.set(i.merchant, row)
  }
  return [...rows.values()].map((r) => ({
    ...r,
    averageTicket: r.total / r.visits,
    share: total ? r.total / total : 0
  }))
}

/** Merchants of one category by month with visits, average ticket and share, largest first. */
export const merchantMatrix = (items: SpendingItem[], group: string) =>
  merchantRows(items.filter((i) => i.group === group)).sort((a, b) => b.total - a.total)

/**
 * Purchases below `limit`: count and sum per month, the average monthly sum over complete
 * months, and merchants ordered by number of purchases.
 */
export function smallPurchases(
  items: SpendingItem[],
  months: MonthInfo[],
  limit: number
): SmallPurchaseSummary {
  const small = items.filter((i) => i.amount < limit)
  const byMonth: Record<string, MerchantCell> = Object.fromEntries(
    months.map((m) => [m.key, { amount: 0, visits: 0 }])
  )
  for (const i of small) {
    byMonth[i.monthKey].amount += i.amount
    byMonth[i.monthKey].visits += 1
  }
  const monthlyAverage = average(completeKeys(months).map((k) => byMonth[k].amount))
  const topMerchants = merchantRows(small).sort((a, b) => b.visits - a.visits)
  return { byMonth, monthlyAverage, topMerchants }
}

function totalsBy(items: SpendingItem[], field: 'group' | 'merchant', months: MonthInfo[]) {
  const totals = new Map<string, Record<string, number>>()
  for (const i of items) {
    const byMonth = totals.get(i[field]) || Object.fromEntries(months.map((m) => [m.key, 0]))
    byMonth[i.monthKey] += i.amount
    totals.set(i[field], byMonth)
  }
  return totals
}

function deviations(
  totals: Map<string, Record<string, number>>,
  monthKey: string,
  baseKeys: string[],
  minIncrease: number
): Deviation[] {
  return [...totals]
    .map(([name, byMonth]) => ({
      name,
      amount: byMonth[monthKey],
      usual: average(baseKeys.map((k) => byMonth[k]))
    }))
    .filter((d) => d.amount - d.usual >= minIncrease && d.amount >= d.usual * STANDOUT_RATIO)
    .sort((a, b) => b.amount - b.usual - (a.amount - a.usual))
}

/**
 * What stands out in a month compared with the average of the other complete months:
 * categories and merchants clearly above their usual level, and merchants never seen in
 * earlier months with a meaningful amount. All lists are empty when there is no other complete month to compare with,
 * and new merchants are empty for the first month.
 */
export function findStandouts(
  items: SpendingItem[],
  months: MonthInfo[],
  monthKey: string,
  currency: Currency
): Standouts {
  const baseKeys = completeKeys(months).filter((k) => k !== monthKey)
  if (!baseKeys.length) return { categories: [], merchants: [], newMerchants: [] }

  const minIncrease = STANDOUT_MIN_INCREASE[currency]
  const merchantTotals = totalsBy(items, 'merchant', months)
  const earlierKeys = months.filter((m) => m.key < monthKey).map((m) => m.key)
  const isNew = (byMonth: Record<string, number>) =>
    earlierKeys.length > 0 &&
    byMonth[monthKey] >= minIncrease &&
    earlierKeys.every((k) => byMonth[k] === 0)

  const newMerchants = [...merchantTotals]
    .filter(([, byMonth]) => isNew(byMonth))
    .map(([name, byMonth]) => ({ name, amount: byMonth[monthKey], usual: 0 }))
    .sort((a, b) => b.amount - a.amount)
  const newNames = new Set(newMerchants.map((m) => m.name))

  return {
    categories: deviations(totalsBy(items, 'group', months), monthKey, baseKeys, minIncrease),
    merchants: deviations(merchantTotals, monthKey, baseKeys, minIncrease).filter(
      (d) => !newNames.has(d.name)
    ),
    newMerchants
  }
}

/** Whether a matrix cell is clearly above or below its row average. */
export function cellTone(value: number, rowAverage: number): CellTone {
  if (!rowAverage) return 'normal'
  if (value > rowAverage * (1 + CELL_TINT_RATIO)) return 'above'
  if (value < rowAverage * (1 - CELL_TINT_RATIO)) return 'below'
  return 'normal'
}

/** Budget usage level, used for the progress bar colour. */
export function budgetStatus(spent: number, budget: number): BudgetStatus {
  if (spent > budget) return 'over'
  if (spent >= budget * BUDGET_WARNING_RATIO) return 'warning'
  return 'ok'
}

/**
 * Spent vs budget per category for one month. Includes every category with spending in the
 * month or a budget; categories with a budget come first.
 */
export function budgetRows(
  rows: CategoryRow[],
  budgets: Record<string, number>,
  monthKey: string
): BudgetRow[] {
  const spentByGroup = new Map(rows.map((r) => [r.group, r.byMonth[monthKey] || 0]))
  const groups = new Set([...Object.keys(budgets), ...rows.map((r) => r.group)])
  return [...groups]
    .map((group) => {
      const spent = spentByGroup.get(group) || 0
      const budget = budgets[group]
      return {
        group,
        spent,
        budget,
        status: budget === undefined ? undefined : budgetStatus(spent, budget)
      }
    })
    .filter((r) => r.budget !== undefined || r.spent > 0)
    .sort(
      (a, b) => Number(b.budget !== undefined) - Number(a.budget !== undefined) || b.spent - a.spent
    )
}

/** Total budget, spending in budgeted categories and what remains, for one month. */
export function budgetTotals(rows: BudgetRow[]) {
  const budgeted = rows.filter((r) => r.budget !== undefined)
  const budget = sum(budgeted.map((r) => r.budget as number))
  const spent = sum(budgeted.map((r) => r.spent))
  return { budget, spent, remaining: budget - spent }
}
