import type { Currency, MonthInfo, SmallPurchaseSummary } from '../../analyzers/insights'
import { formatCurrency } from '../../utils/xmlParser'
import {
  formatWhole,
  Section,
  shortMonthLabel,
  STICKY_CELL,
  STICKY_HEAD,
  TableScroll
} from './Section'

const TOP_MERCHANTS_COUNT = 10

interface SmallPurchasesProps {
  summary: SmallPurchaseSummary
  months: MonthInfo[]
  limit: number
  currency: Currency
}

export function SmallPurchases({ summary, months, limit, currency }: SmallPurchasesProps) {
  return (
    <Section
      title={`Малки покупки под ${formatCurrency(limit, currency)}`}
      description={`Средно ${formatCurrency(summary.monthlyAverage, currency)} на месец.`}
    >
      <TableScroll>
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className={STICKY_HEAD}>Месец</th>
            {months.map((m) => (
              <th key={m.key} className="px-2 py-2 text-right whitespace-nowrap font-medium">
                {shortMonthLabel(m)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          <tr>
            <td className={STICKY_CELL}>Брой</td>
            {months.map((m) => (
              <td key={m.key} className="px-2 py-2 text-right">
                {summary.byMonth[m.key].visits}
              </td>
            ))}
          </tr>
          <tr>
            <td className={STICKY_CELL}>Сума</td>
            {months.map((m) => (
              <td key={m.key} className="px-2 py-2 text-right">
                {formatWhole(summary.byMonth[m.key].amount)}
              </td>
            ))}
          </tr>
        </tbody>
      </TableScroll>
      <h3 className="text-sm font-semibold text-gray-700 mt-4 mb-1">Най-чести търговци</h3>
      <TableScroll>
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className={STICKY_HEAD}>Търговец</th>
            <th className="px-2 py-2 text-right font-medium">Брой</th>
            <th className="px-2 py-2 text-right font-medium">Сума</th>
            <th className="px-2 py-2 text-right font-medium whitespace-nowrap">Ср. покупка</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {summary.topMerchants.slice(0, TOP_MERCHANTS_COUNT).map((r) => (
            <tr key={r.merchant}>
              <td className={STICKY_CELL} title={r.merchant}>
                {r.merchant}
              </td>
              <td className="px-2 py-2 text-right">{r.visits}</td>
              <td className="px-2 py-2 text-right whitespace-nowrap">
                {formatCurrency(r.total, currency)}
              </td>
              <td className="px-2 py-2 text-right whitespace-nowrap">
                {formatCurrency(r.averageTicket, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </TableScroll>
    </Section>
  )
}
