import { useEffect, useMemo, useRef, useState } from 'react'
import {
  budgetRows,
  budgetTotals,
  categoryMatrix,
  findStandouts,
  getMonths,
  getOneOffs,
  getSpendingItems,
  merchantMatrix,
  monthlyStats,
  monthlyTotals,
  smallPurchases,
  withoutOneOffs
} from '../../analyzers/insights'
import {
  getAnalysisSettings,
  getCategoryBudgets,
  saveAnalysisSettings,
  saveCategoryBudgets
} from '../../services/budgets'
import type { AnalysisResult, AnalysisSettings, CategoryBudgets } from '../../types'
import { GroupPieChart } from '../GroupPieChart'
import { AnalysisControls } from './AnalysisControls'
import { BudgetTable } from './BudgetTable'
import { CategoryMatrix } from './CategoryMatrix'
import { KpiCards } from './KpiCards'
import { MerchantDrilldown } from './MerchantDrilldown'
import { SmallPurchases } from './SmallPurchases'
import { Standouts } from './Standouts'

export interface AnalysisTabProps {
  data: AnalysisResult
  allGroups: string[]
}

export function AnalysisTab({ data, allGroups }: AnalysisTabProps) {
  const { currency } = data
  const months = useMemo(() => getMonths(data, new Date()), [data])
  const allItems = useMemo(() => getSpendingItems(data), [data])

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const complete = months.filter((m) => m.isComplete)
    return (complete[complete.length - 1] ?? months[months.length - 1])?.key ?? ''
  })
  const [excludeOneOffs, setExcludeOneOffs] = useState(false)
  const [settings, setSettings] = useState<AnalysisSettings>(() => getAnalysisSettings(currency))
  const [budgets, setBudgets] = useState<CategoryBudgets>(getCategoryBudgets)
  const [selectedGroup, setSelectedGroup] = useState<string>()
  const drilldownRef = useRef<HTMLDivElement>(null)

  // The breakdown renders far below the chart, so bring it into view on phones.
  useEffect(() => {
    if (selectedGroup) drilldownRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selectedGroup])

  const { oneOffThreshold, smallPurchaseLimit } = settings
  const normalItems = useMemo(
    () => withoutOneOffs(allItems, oneOffThreshold),
    [allItems, oneOffThreshold]
  )
  const items = excludeOneOffs ? normalItems : allItems

  const allTotals = useMemo(() => monthlyTotals(allItems, months), [allItems, months])
  const normalTotals = useMemo(() => monthlyTotals(normalItems, months), [normalItems, months])
  const totals = excludeOneOffs ? normalTotals : allTotals
  const stats = useMemo(() => monthlyStats(totals, months), [totals, months])
  const normalStats = useMemo(() => monthlyStats(normalTotals, months), [normalTotals, months])

  const categories = useMemo(() => categoryMatrix(items, months), [items, months])
  const merchants = useMemo(
    () => (selectedGroup ? merchantMatrix(items, selectedGroup) : []),
    [items, selectedGroup]
  )
  const monthItems = useMemo(
    () => items.filter((i) => i.monthKey === selectedMonth),
    [items, selectedMonth]
  )
  const small = useMemo(
    () => smallPurchases(items, months, smallPurchaseLimit),
    [items, months, smallPurchaseLimit]
  )
  const standouts = useMemo(
    () => findStandouts(items, months, selectedMonth, currency),
    [items, months, selectedMonth, currency]
  )
  const monthOneOffs = useMemo(
    () => getOneOffs(allItems, oneOffThreshold).filter((i) => i.monthKey === selectedMonth),
    [allItems, oneOffThreshold, selectedMonth]
  )
  const budgetList = useMemo(
    () => budgetRows(categories, budgets, selectedMonth),
    [categories, budgets, selectedMonth]
  )
  const unusedGroups = allGroups.filter((g) => !budgetList.some((r) => r.group === g))
  const hasBudgets = Object.keys(budgets).length > 0

  const updateSettings = (next: AnalysisSettings) => {
    setSettings(next)
    saveAnalysisSettings(next)
  }

  const updateBudget = (group: string, budget: number | undefined) => {
    const next = { ...budgets }
    if (budget === undefined) delete next[group]
    else next[group] = budget
    setBudgets(next)
    saveCategoryBudgets(next)
  }

  if (!months.length) {
    return (
      <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">
        Няма разходи за анализ.
      </div>
    )
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <AnalysisControls
        months={months}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        excludeOneOffs={excludeOneOffs}
        onExcludeOneOffsChange={setExcludeOneOffs}
        settings={settings}
        onSettingsChange={updateSettings}
        currencySymbol={currency === 'EUR' ? '€' : 'лв.'}
      />
      <KpiCards
        months={months}
        totals={totals}
        allTotals={allTotals}
        normalTotals={normalTotals}
        selectedMonth={selectedMonth}
        average={stats.average}
        median={stats.median}
        normalAverage={normalStats.average}
        smallCount={small.byMonth[selectedMonth].visits}
        smallSum={small.byMonth[selectedMonth].amount}
        budgetRemaining={hasBudgets ? budgetTotals(budgetList).remaining : undefined}
        currency={currency}
      />
      <GroupPieChart
        data={monthItems}
        currency={currency}
        selectedGroup={selectedGroup ?? ''}
        onSelectGroup={(group) => setSelectedGroup(group || undefined)}
      />
      <Standouts standouts={standouts} oneOffs={monthOneOffs} currency={currency} />
      <BudgetTable
        rows={budgetList}
        unusedGroups={unusedGroups}
        onBudgetChange={updateBudget}
        currency={currency}
      />
      <CategoryMatrix
        rows={categories}
        months={months}
        selectedGroup={selectedGroup}
        onSelectGroup={(group) => setSelectedGroup(group === selectedGroup ? undefined : group)}
      />
      {selectedGroup && (
        <div ref={drilldownRef} className="scroll-mt-4">
          <MerchantDrilldown
            group={selectedGroup}
            rows={merchants}
            months={months}
            currency={currency}
            onClose={() => setSelectedGroup(undefined)}
          />
        </div>
      )}
      <SmallPurchases
        summary={small}
        months={months}
        limit={smallPurchaseLimit}
        currency={currency}
      />
    </div>
  )
}
