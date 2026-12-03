import type { BudgetRow, BudgetStatus, Currency } from '../../analyzers/insights'
import { budgetTotals } from '../../analyzers/insights'
import { formatCurrency } from '../../utils/xmlParser'
import { Section } from './Section'

interface BudgetTableProps {
  rows: BudgetRow[]
  unusedGroups: string[]
  onBudgetChange: (group: string, budget: number | undefined) => void
  currency: Currency
}

const BAR_CLASS: Record<BudgetStatus, string> = {
  ok: 'bg-green-500',
  warning: 'bg-amber-500',
  over: 'bg-red-500'
}

const FULL_PERCENT = 100

export function BudgetTable({ rows, unusedGroups, onBudgetChange, currency }: BudgetTableProps) {
  const totals = budgetTotals(rows)
  const commit = (group: string, value: string) => {
    const n = Number(value)
    onBudgetChange(group, value.trim() && n >= 0 ? n : undefined)
  }

  return (
    <Section
      title="Бюджет за месеца"
      description="Въведи месечен бюджет за категория. Празно поле означава без бюджет."
    >
      <ul className="divide-y divide-gray-100">
        {rows.map((r) => {
          const percent = r.budget ? Math.min((r.spent / r.budget) * FULL_PERCENT, FULL_PERCENT) : 0
          return (
            <li key={r.group} className="py-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium truncate">{r.group}</span>
                <span className="flex items-center gap-1 tabular-nums whitespace-nowrap">
                  {formatCurrency(r.spent, currency)} /
                  <input
                    key={r.budget}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    defaultValue={r.budget}
                    placeholder="—"
                    onBlur={(e) => commit(r.group, e.target.value)}
                    className="w-20 border border-gray-300 rounded px-1.5 py-1 text-right focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </span>
              </div>
              {r.status && (
                <div className="mt-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${BAR_CLASS[r.status]}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {unusedGroups.length > 0 && (
        <select
          value=""
          onChange={(e) => onBudgetChange(e.target.value, 0)}
          className="mt-2 w-full sm:w-auto border border-gray-300 rounded-md px-2 py-2 text-sm"
        >
          <option value="">Добави бюджет за категория…</option>
          {unusedGroups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      )}
      {totals.budget > 0 && (
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm border-t pt-3">
          <span>
            Похарчено {formatCurrency(totals.spent, currency)} от{' '}
            {formatCurrency(totals.budget, currency)}
          </span>
          <span
            className={`font-semibold ${totals.remaining < 0 ? 'text-red-600' : 'text-green-600'}`}
          >
            Остават {formatCurrency(totals.remaining, currency)}
          </span>
        </div>
      )}
    </Section>
  )
}
