/**
 * Business Filters Component
 * Displays search and group filter for the business tab
 */

import { Search, Filter, Plus, Calendar } from 'lucide-react'
import { CountryDropdown } from './CountryDropdown'
import type { CountryBreakdown } from '../helpers/countryHelpers'
import type { MonthlySpending } from '../types'
import { formatCurrency } from '../utils/xmlParser'

interface BusinessFiltersProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  selectedGroup: string
  onGroupChange: (value: string) => void
  allGroups: string[]
  onAddGroup: () => void
  filteredTotal: number
  currency?: 'BGN' | 'EUR'
  countryOptions: CountryBreakdown[]
  selectedCountry: string
  onCountryChange: (code: string) => void
  monthOptions: MonthlySpending[]
  selectedMonth: string
  onMonthChange: (monthYear: string) => void
}

export function BusinessFilters({
  searchTerm,
  onSearchChange,
  selectedGroup,
  onGroupChange,
  allGroups,
  onAddGroup,
  filteredTotal,
  currency = 'BGN',
  countryOptions,
  selectedCountry,
  onCountryChange,
  monthOptions,
  selectedMonth,
  onMonthChange
}: BusinessFiltersProps) {
  return (
    <div className="flex flex-col gap-4 bg-white rounded-lg shadow p-3 sm:p-4 mb-6">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        {/* Search */}
        <div className="relative flex-1 min-w-0">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
            size={18}
          />
          <input
            type="text"
            placeholder="Търсене по търговец..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
          />
        </div>

        {/* Month Filter */}
        <div className="relative min-w-0 sm:min-w-[200px]">
          <Calendar
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none"
            size={18}
          />
          <select
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none appearance-none bg-white cursor-pointer"
          >
            <option value="">Всички месеци</option>
            {monthOptions.map((option) => (
              <option key={option.month} value={option.month}>
                {option.month} · {formatCurrency(option.amount, currency)}
              </option>
            ))}
          </select>
        </div>

        {/* Country Filter */}
        <CountryDropdown
          options={countryOptions}
          value={selectedCountry}
          onChange={onCountryChange}
          currency={currency}
        />

        {/* Group Filter and Add Button Container */}
        <div className="flex gap-3 flex-col sm:flex-row">
          {/* Group Filter */}
          <div className="relative min-w-0 sm:min-w-[180px]">
            <Filter
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none"
              size={18}
            />
            <select
              value={selectedGroup}
              onChange={(e) => onGroupChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none appearance-none bg-white cursor-pointer"
            >
              <option value="">Всички групи</option>
              {allGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>

          {/* Add Group Button */}
          <button
            onClick={onAddGroup}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap"
          >
            <Plus size={18} />
            <span className="hidden sm:inline">Нова група</span>
            <span className="sm:hidden">Нова</span>
          </button>
        </div>
      </div>
      {/* Display total for the selected filters */}
      <div className="text-right md:text-left text-gray-700 text-sm">
        <span className="font-medium">Общо:</span>{' '}
        <span className="font-semibold">
          {filteredTotal.toFixed(2)} {currency === 'EUR' ? '€' : 'лв.'}
        </span>
      </div>
    </div>
  )
}
