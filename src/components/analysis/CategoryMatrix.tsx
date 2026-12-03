import type { CategoryRow, MonthInfo } from '../../analyzers/insights'
import { cellTone } from '../../analyzers/insights'
import {
  CELL_TONE_CLASS,
  formatWhole,
  Section,
  shortMonthLabel,
  STICKY_CELL,
  STICKY_HEAD,
  TableScroll
} from './Section'

interface CategoryMatrixProps {
  rows: CategoryRow[]
  months: MonthInfo[]
  selectedGroup: string | undefined
  onSelectGroup: (group: string) => void
}

export function CategoryMatrix({
  rows,
  months,
  selectedGroup,
  onSelectGroup
}: CategoryMatrixProps) {
  return (
    <Section
      title="Категории по месеци"
      description="Натисни категория за разбивка по търговци. Червено е над средното, зелено е под него. * непълен месец."
    >
      <TableScroll>
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className={STICKY_HEAD}>Категория</th>
            {months.map((m) => (
              <th key={m.key} className="px-2 py-2 text-right whitespace-nowrap font-medium">
                {shortMonthLabel(m)}
              </th>
            ))}
            <th className="px-2 py-2 text-right font-semibold">Средно</th>
            <th className="px-2 py-2 text-right font-semibold">Медиана</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r) => {
            const isSelected = r.group === selectedGroup
            return (
              <tr
                key={r.group}
                onClick={() => onSelectGroup(r.group)}
                className={`cursor-pointer hover:bg-indigo-50 ${isSelected ? 'bg-indigo-50' : ''}`}
              >
                <td
                  className={`${STICKY_CELL} ${isSelected ? 'text-indigo-700 font-semibold' : ''}`}
                >
                  {r.group}
                </td>
                {months.map((m) => (
                  <td
                    key={m.key}
                    className={`px-2 py-2 text-right ${m.isComplete ? CELL_TONE_CLASS[cellTone(r.byMonth[m.key], r.average)] : 'text-gray-400'}`}
                  >
                    {formatWhole(r.byMonth[m.key])}
                  </td>
                ))}
                <td className="px-2 py-2 text-right font-semibold">{formatWhole(r.average)}</td>
                <td className="px-2 py-2 text-right font-semibold">{formatWhole(r.median)}</td>
              </tr>
            )
          })}
        </tbody>
      </TableScroll>
    </Section>
  )
}
