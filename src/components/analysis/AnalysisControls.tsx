import type { MonthInfo } from '../../analyzers/insights'
import type { AnalysisSettings } from '../../types'
import { INCOMPLETE_LABEL } from './Section'

interface AnalysisControlsProps {
  months: MonthInfo[]
  selectedMonth: string
  onMonthChange: (key: string) => void
  excludeOneOffs: boolean
  onExcludeOneOffsChange: (value: boolean) => void
  settings: AnalysisSettings
  onSettingsChange: (settings: AnalysisSettings) => void
  currencySymbol: string
}

/** Positive number from an input, or undefined so invalid input is ignored. */
const parsePositive = (value: string) => {
  const n = Number(value)
  return n > 0 ? n : undefined
}

export function AnalysisControls({
  months,
  selectedMonth,
  onMonthChange,
  excludeOneOffs,
  onExcludeOneOffsChange,
  settings,
  onSettingsChange,
  currencySymbol
}: AnalysisControlsProps) {
  const updateSetting = (field: keyof AnalysisSettings, value: string) => {
    const n = parsePositive(value)
    if (n !== undefined) onSettingsChange({ ...settings, [field]: n })
  }

  return (
    <div className="bg-white rounded-lg shadow p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-gray-600">Месец</span>
        <select
          value={selectedMonth}
          onChange={(e) => onMonthChange(e.target.value)}
          className="border border-gray-300 rounded-md px-2 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {[...months].reverse().map((m) => (
            <option key={m.key} value={m.key}>
              {m.label} {m.isComplete ? '' : INCOMPLETE_LABEL}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 sm:self-end py-2">
        <input
          type="checkbox"
          checked={excludeOneOffs}
          onChange={(e) => onExcludeOneOffsChange(e.target.checked)}
          className="h-4 w-4 accent-indigo-600"
        />
        <span>Без еднократни покупки</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-gray-600">Еднократна покупка от ({currencySymbol})</span>
        <input
          type="number"
          inputMode="decimal"
          min={1}
          defaultValue={settings.oneOffThreshold}
          onChange={(e) => updateSetting('oneOffThreshold', e.target.value)}
          className="border border-gray-300 rounded-md px-2 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-gray-600">Малка покупка под ({currencySymbol})</span>
        <input
          type="number"
          inputMode="decimal"
          min={1}
          defaultValue={settings.smallPurchaseLimit}
          onChange={(e) => updateSetting('smallPurchaseLimit', e.target.value)}
          className="border border-gray-300 rounded-md px-2 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </label>
    </div>
  )
}
