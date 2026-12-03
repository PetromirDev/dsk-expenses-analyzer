import type { BusinessSpending } from '../types'

/** Anything with a group and an amount, such as a business or a single purchase. */
export type GroupAmount = Pick<BusinessSpending, 'group' | 'amount'>

export interface GroupSlice {
  group: string
  amount: number
  isOther?: boolean
}

// Label used for the bucket that combines the small trailing groups.
// Deliberately different from the real "Други" group so it can't be
// confused with (or filtered as) an actual group.
export const OTHER_SLICE_LABEL = 'Останали'

/**
 * Aggregate business spending into per-group totals for the pie chart.
 * Groups are sorted by amount (desc). When there are more than `maxSlices`
 * groups, the trailing (smallest) ones are bundled into a single
 * "Останали" slice so the chart stays readable.
 */
export function aggregateByGroup(data: GroupAmount[], maxSlices = 8): GroupSlice[] {
  const totals = new Map<string, number>()

  for (const item of data) {
    const group = item.group || 'Други'
    totals.set(group, (totals.get(group) || 0) + item.amount)
  }

  const slices: GroupSlice[] = Array.from(totals, ([group, amount]) => ({
    group,
    amount
  })).sort((a, b) => b.amount - a.amount)

  if (slices.length <= maxSlices) return slices

  const visible = slices.slice(0, maxSlices - 1)
  const rest = slices.slice(maxSlices - 1)
  const otherAmount = rest.reduce((sum, s) => sum + s.amount, 0)

  return [
    ...visible,
    { group: `${OTHER_SLICE_LABEL} (${rest.length})`, amount: otherAmount, isOther: true }
  ]
}
