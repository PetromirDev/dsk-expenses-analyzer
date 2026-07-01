/**
 * Spending-by-group pie chart for the "По търговци" tab.
 * Each slice is a group; clicking a slice filters the table to that group
 * (clicking the active slice clears the filter). The "Останали" bucket,
 * which aggregates several small groups, is not clickable.
 */

import { Pie, PieChart, Cell } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { aggregateByGroup, type GroupSlice } from '../helpers/groupHelpers'
import type { BusinessSpending } from '../types'

interface GroupPieChartProps {
  data: BusinessSpending[]
  currency?: 'BGN' | 'EUR'
  selectedGroup: string
  onSelectGroup: (group: string) => void
}

// Fixed categorical palette, cycled by slice index.
const PALETTE = [
  '#6366f1', // indigo
  '#22c55e', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#06b6d4', // cyan
  '#a855f7', // purple
  '#ec4899', // pink
  '#84cc16' // lime
]
const OTHER_COLOR = '#9ca3af' // gray for the "Останали" bucket

function sliceColor(slice: GroupSlice, index: number): string {
  return slice.isOther ? OTHER_COLOR : PALETTE[index % PALETTE.length]
}

export function GroupPieChart({
  data,
  currency = 'BGN',
  selectedGroup,
  onSelectGroup
}: GroupPieChartProps) {
  const currencySymbol = currency === 'EUR' ? '€' : 'лв'

  const slices = aggregateByGroup(data)
  const total = slices.reduce((sum, s) => sum + s.amount, 0)

  if (slices.length === 0 || total === 0) return null

  const handleSelect = (slice: GroupSlice) => {
    if (slice.isOther) return
    onSelectGroup(slice.group === selectedGroup ? '' : slice.group)
  }

  const hasSelection = selectedGroup !== ''

  return (
    <Card className="mb-3 overflow-hidden">
      <CardHeader className="pb-2 px-4 sm:px-6">
        <CardTitle className="text-xl">Разходи по групи</CardTitle>
      </CardHeader>
      <CardContent className="px-2 sm:px-4 pb-4 sm:pb-6">
        <ChartContainer
          config={{}}
          className="h-[240px] sm:h-[280px] md:h-[320px] w-full aspect-auto"
        >
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(_value, _name, item) => {
                    const slice = item.payload as GroupSlice
                    const pct = total > 0 ? ((slice.amount / total) * 100).toFixed(1) : '0'
                    return (
                      <>
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: item.payload.fill }}
                        />
                        {slice.group}
                        <div className="ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums text-foreground">
                          {slice.amount.toFixed(2)}
                          <span className="font-normal text-muted-foreground">
                            {currencySymbol}
                          </span>
                          <span className="ml-1 font-normal text-muted-foreground">
                            ({pct}%)
                          </span>
                        </div>
                      </>
                    )
                  }}
                />
              }
            />
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="group"
              innerRadius="45%"
              outerRadius="80%"
              paddingAngle={1}
              labelLine={false}
              label={({ percent }) =>
                percent && percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ''
              }
            >
              {slices.map((slice, index) => {
                const isActive = slice.group === selectedGroup
                const dimmed = hasSelection && !isActive
                return (
                  <Cell
                    key={slice.group}
                    fill={sliceColor(slice, index)}
                    stroke={isActive ? '#1e293b' : '#fff'}
                    strokeWidth={isActive ? 2 : 1}
                    fillOpacity={dimmed ? 0.35 : 1}
                    className={slice.isOther ? '' : 'cursor-pointer'}
                    onClick={() => handleSelect(slice)}
                  />
                )
              })}
            </Pie>
          </PieChart>
        </ChartContainer>

        {/* Interactive legend */}
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 px-2 text-sm">
          {slices.map((slice, index) => {
            const isActive = slice.group === selectedGroup
            const pct = total > 0 ? ((slice.amount / total) * 100).toFixed(1) : '0'
            return (
              <button
                key={slice.group}
                type="button"
                onClick={() => handleSelect(slice)}
                disabled={slice.isOther}
                className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                  slice.isOther ? 'cursor-default' : 'cursor-pointer hover:bg-gray-100'
                } ${isActive ? 'bg-gray-100 font-medium' : ''}`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: sliceColor(slice, index) }}
                />
                <span className="text-foreground">{slice.group}</span>
                <span className="text-muted-foreground">
                  {slice.amount.toFixed(2)} {currencySymbol} ({pct}%)
                </span>
              </button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
