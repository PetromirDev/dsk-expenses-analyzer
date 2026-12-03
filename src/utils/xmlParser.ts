/**
 * XML Parser - Main orchestrator
 * This module coordinates bank adapters and analyzers for processing bank exports
 *
 * Architecture:
 * - Bank adapters: Parse bank-specific XML formats to StandardTransaction
 * - Analyzers: Detect patterns (subscriptions, aggregations)
 * - This module: Orchestrates the flow and maintains backward compatibility
 */

import type { BusinessGroupMappings, SettingsData, AnalysisResult, Transaction } from '../types'
import { bankRegistry } from '../adapters/bankRegistry'
import { detectSubscriptions } from '../analyzers/subscriptions'
import {
  getCategoryBudgets,
  getSavedAnalysisSettings,
  saveAnalysisSettings,
  saveCategoryBudgets
} from '../services/budgets'
import {
  aggregateByMonth,
  aggregateByBusiness,
  calculateTotals,
  aggregateIncomeAndExpensesByMonth,
  isInternalTransfer
} from '../analyzers/aggregations'
import {
  getCustomMappings as getMerchantCustomMappings,
  merchantDatabase
} from '../services/merchantMatcher'
import { StandardTransaction } from '@/types/banking'

// Re-export from services and utilities for backward compatibility
export { merchantDatabase } from '../services/merchantMatcher'
export {
  getBusinessInfo,
  getBusinessName,
  getCustomMappings,
  saveCustomMapping
} from '../services/merchantMatcher'
export { formatCurrency, parseAmount } from '../utils/currency'
export { getMonthYear, parseDate } from '../utils/dateUtils'

// Default groups
export const defaultGroups: string[] = [
  'Храна',
  'Техника',
  'Жилище',
  'Битови',
  'Транспорт',
  'Почивки',
  'Абонаменти',
  'Кафе',
  'Образование',
  'Спорт',
  'Кредити',
  'Развлечения',
  'Ресторанти',
  'Онлайн пазаруване',
  'Здраве',
  'Облекло',
  'Данъци и такси',
  'Реклама',
  'Други'
]

// Build businessGroupMapping from merchantDatabase
export const businessGroupMapping: Record<string, string> = Object.values(merchantDatabase).reduce(
  (acc, merchant) => {
    acc[merchant.name] = merchant.category
    if (defaultGroups.indexOf(merchant.category) === -1) {
      console.error(
        `Error: Merchant "${merchant.name}" has unknown category "${merchant.category}". Please use one of the default groups.`
      )
    }

    return acc
  },
  {} as Record<string, string>
)

// ==================== Group Management ====================

export function getCustomGroups(): string[] {
  const stored = localStorage.getItem('customGroups')
  return stored ? JSON.parse(stored) : []
}

export function saveCustomGroup(groupName: string): void {
  const customGroups = getCustomGroups()
  if (!customGroups.includes(groupName)) {
    customGroups.push(groupName)
    localStorage.setItem('customGroups', JSON.stringify(customGroups))
  }
}

export function deleteCustomGroup(groupName: string): void {
  const customGroups = getCustomGroups().filter((g) => g !== groupName)
  localStorage.setItem('customGroups', JSON.stringify(customGroups))

  // Also remove any business-group mappings using this group
  const businessGroupMappings = getBusinessGroupMappings()
  Object.keys(businessGroupMappings).forEach((business) => {
    if (businessGroupMappings[business] === groupName) {
      delete businessGroupMappings[business]
    }
  })
  localStorage.setItem('businessGroupMappings', JSON.stringify(businessGroupMappings))
}

export function getAllGroups(): string[] {
  return [...defaultGroups, ...getCustomGroups()]
}

// ==================== Business-Group Mapping ====================

export function getBusinessGroupMappings(): BusinessGroupMappings {
  const stored = localStorage.getItem('businessGroupMappings')
  return stored ? JSON.parse(stored) : {}
}

export function saveBusinessGroupMapping(businessName: string, groupName: string): void {
  const mappings = getBusinessGroupMappings()
  mappings[businessName] = groupName
  localStorage.setItem('businessGroupMappings', JSON.stringify(mappings))
}

export function getBusinessGroup(businessName: string) {
  const customMappings = getBusinessGroupMappings()
  if (customMappings[businessName]) {
    return customMappings[businessName]
  }

  const lowercaseName = businessName.toLowerCase()

  if (businessGroupMapping[businessName]) {
    return businessGroupMapping[businessName]
  }

  if (
    lowercaseName.includes('sladkarnitsa') ||
    lowercaseName.includes('сладкарница') ||
    lowercaseName.includes('magazin') ||
    lowercaseName.includes('hranitelni') ||
    lowercaseName.includes('хранителни') ||
    lowercaseName.includes('supermarket') ||
    lowercaseName.includes('супермаркет')
  ) {
    return 'Храна'
  }

  if (
    lowercaseName.includes('pizza') ||
    lowercaseName.includes('burger') ||
    lowercaseName.includes('restorant') ||
    lowercaseName.includes('restaurant') ||
    lowercaseName.includes('ресторант') ||
    lowercaseName.includes('kafe') ||
    lowercaseName.includes('cafe') ||
    lowercaseName.includes('bar') ||
    lowercaseName.includes('coffee') ||
    lowercaseName.includes('bistro') ||
    lowercaseName.includes('pizzeria') ||
    lowercaseName.includes('kebab') ||
    lowercaseName.includes('fast food') ||
    lowercaseName.includes('food')
  ) {
    return 'Ресторанти'
  }

  if (
    lowercaseName.includes('hotel') ||
    lowercaseName.includes('хотел') ||
    lowercaseName.includes('booking') ||
    lowercaseName.includes('airport')
  ) {
    return 'Почивки'
  }

  return 'Други'
}

// ==================== Settings Import/Export ====================

export function exportSettings(): SettingsData {
  return {
    version: '1.0',
    exportDate: new Date().toISOString(),
    customBusinessMappings: getMerchantCustomMappings(),
    businessGroupMappings: getBusinessGroupMappings(),
    customGroups: getCustomGroups(),
    categoryBudgets: getCategoryBudgets(),
    analysisSettings: getSavedAnalysisSettings()
  }
}

export function importSettings(settingsData: SettingsData): boolean {
  try {
    if (!settingsData.version) {
      throw new Error('Invalid settings file format')
    }

    // Import custom business mappings
    if (settingsData.customBusinessMappings) {
      localStorage.setItem(
        'customBusinessMappings',
        JSON.stringify(settingsData.customBusinessMappings)
      )
    }

    // Import custom groups
    if (settingsData.customGroups) {
      localStorage.setItem('customGroups', JSON.stringify(settingsData.customGroups))
    }

    // Import business-group mappings
    if (settingsData.businessGroupMappings) {
      localStorage.setItem(
        'businessGroupMappings',
        JSON.stringify(settingsData.businessGroupMappings)
      )
    }

    if (settingsData.categoryBudgets) {
      saveCategoryBudgets(settingsData.categoryBudgets)
    }

    if (settingsData.analysisSettings) {
      saveAnalysisSettings(settingsData.analysisSettings)
    }

    return true
  } catch (error) {
    console.error('Error importing settings:', error)
    return false
  }
}

// ==================== Euro Currency Detection ====================

const EURO_TRANSITION_DATE = new Date(2026, 0, 1) // Jan 1, 2026, local midnight — matches parseDate()

/**
 * Determines the file's currency from transaction dates.
 * Throws if transactions span both pre- and post-euro periods.
 */
function detectCurrency(transactions: StandardTransaction[]): 'BGN' | 'EUR' {
  if (transactions.length === 0) return 'BGN'

  const hasPreEuro = transactions.some((t) => t.dateObj < EURO_TRANSITION_DATE)
  const hasPostEuro = transactions.some((t) => t.dateObj >= EURO_TRANSITION_DATE)

  if (hasPreEuro && hasPostEuro) {
    throw new Error(
      'Файлът съдържа транзакции от двата периода — преди и след приемането на еврото (01.01.2026). Моля, изтеглете отделни файлове за всеки период.'
    )
  }

  return hasPostEuro ? 'EUR' : 'BGN'
}

// ==================== Main Analysis Function ====================

/**
 * Main function to parse and analyze bank XML exports
 * This is the orchestrator that:
 * 1. Detects which bank the XML is from
 * 2. Delegates parsing to the appropriate bank adapter
 * 3. Runs analyzers (subscriptions, aggregations)
 * 4. Enriches results with group mappings
 */
export async function analyzeXML(xmlContent: string): Promise<AnalysisResult> {
  // Find the appropriate bank adapter
  const adapter = bankRegistry.findAdapter(xmlContent)

  if (!adapter) {
    throw new Error('Unsupported bank format. Currently supported: DSK Bank')
  }

  // Parse XML using bank-specific adapter
  const standardTransactions = (await adapter.parseXML(xmlContent)).filter(
    (t) => !isInternalTransfer(t)
  )

  // Detect currency — throws if the file spans both pre- and post-euro periods
  const currency = detectCurrency(standardTransactions)

  // Calculate totals
  const { totalSpent, totalIncome, netBalance } = calculateTotals(standardTransactions)

  // Aggregate by month
  const monthlySpending = aggregateByMonth(standardTransactions)

  // Aggregate income and expenses by month for chart
  const monthlyChartData = aggregateIncomeAndExpensesByMonth(standardTransactions)

  // Aggregate by business and enrich with group mappings
  const businessSpending = aggregateByBusiness(standardTransactions).map((business) => ({
    ...business,
    group: getBusinessGroup(business.name)
  }))

  // Detect subscriptions
  const subscriptions = detectSubscriptions(standardTransactions)

  // Sort transactions by date (most recent first)
  const transactions = [...standardTransactions].sort(
    (a, b) => b.dateObj.getTime() - a.dateObj.getTime()
  ) as Transaction[]

  return {
    totalSpent,
    totalIncome,
    netBalance,
    monthlySpending,
    businessSpending,
    subscriptions,
    transactions,
    monthlyChartData,
    currency
  }
}
