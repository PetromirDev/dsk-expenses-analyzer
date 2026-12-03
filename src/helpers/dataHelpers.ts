import type { MonthlySpending, BusinessSpending, Transaction } from '../types'

export function isBusinessSpending(
  item: MonthlySpending | BusinessSpending
): item is BusinessSpending {
  return 'name' in item && 'group' in item
}

export function getItemName(item: MonthlySpending | BusinessSpending): string {
  return isBusinessSpending(item) ? item.name : item.month
}

export function getItemGroup(item: MonthlySpending | BusinessSpending): string | undefined {
  return isBusinessSpending(item) ? item.group : undefined
}

export function filterData(
  data: (MonthlySpending | BusinessSpending)[],
  searchTerm: string,
  view: 'overview' | 'business'
): (MonthlySpending | BusinessSpending)[] {
  if (!searchTerm.trim()) return data

  return data.filter((item) => {
    const searchIn =
      view === 'overview'
        ? isBusinessSpending(item)
          ? ''
          : item.month
        : isBusinessSpending(item)
          ? item.name
          : ''
    return searchIn.toLowerCase().includes(searchTerm.toLowerCase())
  })
}

/**
 * Keep only the transactions that match, recomputing each business's amount from them.
 * Businesses left without transactions are dropped, and the result is sorted by amount.
 */
export function filterBusinessTransactions(
  businesses: BusinessSpending[],
  matches: (t: Transaction) => boolean
): BusinessSpending[] {
  const result: BusinessSpending[] = []

  for (const business of businesses) {
    const matching = business.transactions.filter(matches)
    if (matching.length === 0) continue

    result.push({
      ...business,
      amount: matching.reduce((sum, t) => sum + t.amount, 0),
      transactions: matching
    })
  }

  return result.sort((a, b) => b.amount - a.amount)
}

/** Narrow businesses to one month label such as "Ноември 2026". An empty label keeps all months. */
export function applyMonthFilter(businesses: BusinessSpending[], monthYear: string) {
  if (!monthYear) return businesses
  return filterBusinessTransactions(businesses, (t) => t.monthYear === monthYear)
}
