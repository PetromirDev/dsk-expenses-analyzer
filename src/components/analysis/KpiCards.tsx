import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'
import type { Currency, MonthInfo } from '../../analyzers/insights'
import { formatCurrency } from '../../utils/xmlParser'
import { Section, shortMonthLabel } from './Section'

interface KpiCardsProps {
  months: MonthInfo[]
  totals: Record<string, number>
  allTotals: Record<string, number>
  normalTotals: Record<string, number>
  selectedMonth: string
  average: number
  median: number
  normalAverage: number
  smallCount: number
  smallSum: number
  budgetRemaining: number | undefined
  currency: Currency
}

const chartConfig = {
  normal: { label: 'Нормални', color: '#6366f1' },
  oneOff: { label: 'Еднократни', color: '#f59e0b' }
} satisfies ChartConfig

function Kpi({
  label,
  value,
  hint,
  tone
}: {
  label: string
  value: string
  hint?: string
  tone?: string
}) {
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${tone || 'text-gray-900'}`}>{value}</div>
      {hint && <div className="text-xs text-gray-500">{hint}</div>}
    </div>
  )
}

const deltaTone = (delta: number) => (delta > 0 ? 'text-red-600' : 'text-green-600')

export function KpiCards({
  months,
  totals,
  allTotals,
  normalTotals,
  selectedMonth,
  average,
  median,
  normalAverage,
  smallCount,
  smallSum,
  budgetRemaining,
  currency
}: KpiCardsProps) {
  const total = totals[selectedMonth] || 0
  const format = (n: number) => formatCurrency(n, currency)
  const signed = (n: number) => `${n > 0 ? '+' : ''}${format(n)}`
  const chartData = months.map((m) => ({
    month: shortMonthLabel(m),
    normal: Math.round(normalTotals[m.key] || 0),
    oneOff: Math.round((allTotals[m.key] || 0) - (normalTotals[m.key] || 0))
  }))

  return (
    <Section title="Обобщение за месеца">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
        <Kpi label="Общо" value={format(total)} />
        <Kpi
          label="Спрямо средното"
          value={signed(total - average)}
          hint={`средно ${format(average)}`}
          tone={deltaTone(total - average)}
        />
        <Kpi
          label="Спрямо медианата"
          value={signed(total - median)}
          hint={`медиана ${format(median)}`}
          tone={deltaTone(total - median)}
        />
        <Kpi
          label="Нормален месец"
          value={format(normalTotals[selectedMonth] || 0)}
          hint={`средно ${format(normalAverage)} без еднократни`}
        />
        <Kpi label="Малки покупки" value={format(smallSum)} hint={`${smallCount} бр.`} />
        {budgetRemaining !== undefined && (
          <Kpi
            label="Остатък от бюджета"
            value={format(budgetRemaining)}
            tone={budgetRemaining < 0 ? 'text-red-600' : 'text-green-600'}
          />
        )}
      </div>
      <ChartContainer
        config={chartConfig}
        className="mt-4 h-[180px] sm:h-[220px] w-full aspect-auto"
      >
        <BarChart data={chartData} margin={{ left: 5, right: 5, top: 5, bottom: 5 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="normal" stackId="total" fill="var(--color-normal)" />
          <Bar dataKey="oneOff" stackId="total" fill="var(--color-oneOff)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartContainer>
    </Section>
  )
}
