import type { Currency, MerchantRow, MonthInfo } from '../../analyzers/insights'
import { formatCurrency } from '../../utils/xmlParser'
import {
  formatWhole,
  Section,
  shortMonthLabel,
  STICKY_CELL,
  STICKY_HEAD,
  TableScroll
} from './Section'

const PERCENT = 100

interface MerchantDrilldownProps {
  group: string
  rows: MerchantRow[]
  months: MonthInfo[]
  currency: Currency
  onClose: () => void
}

export function MerchantDrilldown({
  group,
  rows,
  months,
  currency,
  onClose
}: MerchantDrilldownProps) {
  return (
    <Section
      title={`${group} по търговци`}
      description={
        <span className="flex justify-between gap-2">
          <span>Сума и брой посещения за месец.</span>
          <button onClick={onClose} className="text-indigo-600 hover:underline whitespace-nowrap">
            Затвори
          </button>
        </span>
      }
    >
      <TableScroll>
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className={STICKY_HEAD}>Търговец</th>
            {months.map((m) => (
              <th key={m.key} className="px-2 py-2 text-right whitespace-nowrap font-medium">
                {shortMonthLabel(m)}
              </th>
            ))}
            <th className="px-2 py-2 text-right font-semibold">Общо</th>
            <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">Ср. покупка</th>
            <th className="px-2 py-2 text-right font-semibold">Дял</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r) => (
            <tr key={r.merchant}>
              <td className={STICKY_CELL} title={r.merchant}>
                {r.merchant}
              </td>
              {months.map((m) => {
                const cell = r.byMonth[m.key]
                return (
                  <td key={m.key} className="px-2 py-2 text-right whitespace-nowrap">
                    {cell ? (
                      <>
                        {formatWhole(cell.amount)}
                        <span className="block text-[10px] text-gray-500">{cell.visits}×</span>
                      </>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                )
              })}
              <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">
                {formatWhole(r.total)}
                <span className="block text-[10px] text-gray-500">{r.visits}×</span>
              </td>
              <td className="px-2 py-2 text-right whitespace-nowrap">
                {formatCurrency(r.averageTicket, currency)}
              </td>
              <td className="px-2 py-2 text-right">{Math.round(r.share * PERCENT)}%</td>
            </tr>
          ))}
        </tbody>
      </TableScroll>
    </Section>
  )
}
