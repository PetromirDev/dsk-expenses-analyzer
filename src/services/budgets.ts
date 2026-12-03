/**
 * Persists category budgets and analysis settings in localStorage
 */

import type { AnalysisSettings, CategoryBudgets } from '../types'
import {
  DEFAULT_ONE_OFF_THRESHOLD,
  SMALL_PURCHASE_LIMIT,
  type Currency
} from '../analyzers/insights'

const BUDGETS_KEY = 'categoryBudgets'
const ANALYSIS_SETTINGS_KEY = 'analysisSettings'

/** Saved monthly budgets per category, or an empty object. */
export function getCategoryBudgets(): CategoryBudgets {
  const stored = localStorage.getItem(BUDGETS_KEY)
  return stored ? JSON.parse(stored) : {}
}

export function saveCategoryBudgets(budgets: CategoryBudgets): void {
  localStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets))
}

/** Analysis settings the user saved, or undefined when they never changed them. */
export function getSavedAnalysisSettings(): AnalysisSettings | undefined {
  const stored = localStorage.getItem(ANALYSIS_SETTINGS_KEY)
  return stored ? JSON.parse(stored) : undefined
}

/** Saved analysis settings, or the defaults for the currency. */
export function getAnalysisSettings(currency: Currency): AnalysisSettings {
  return (
    getSavedAnalysisSettings() || {
      oneOffThreshold: DEFAULT_ONE_OFF_THRESHOLD[currency],
      smallPurchaseLimit: SMALL_PURCHASE_LIMIT[currency]
    }
  )
}

export function saveAnalysisSettings(settings: AnalysisSettings): void {
  localStorage.setItem(ANALYSIS_SETTINGS_KEY, JSON.stringify(settings))
}
