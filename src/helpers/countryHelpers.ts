/**
 * Country detection for the "По търговци" tab.
 *
 * DSK writes the card-acceptor country into OppositeSideName as its leading
 * token, using ISO 3166-1 alpha-3 codes (e.g. "BGR VARNA LIDL ...",
 * "GBR CONGLETON ...", "USA ANOMALY"). We validate that leading token against
 * the official ISO list (src/data/countryCodes.ts) so we never mistake a
 * merchant name that happens to start with three capitals for a country.
 * Names without a valid code (SEPA/domestic transfers, personal names) fall
 * into the "Unknown" bucket.
 */

import { ISO3166CountriesMap } from '../data/countryCodes'
import type { BusinessSpending } from '../types'

// DSK still emits some legacy/alternative ISO codes. Map them to the canonical
// code used in ISO3166CountriesMap so lookups and grouping stay consistent.
const LEGACY_ALIASES: Record<string, string> = {
  ROM: 'ROU' // Romania — old alpha-3 code
}

export const UNKNOWN_COUNTRY_CODE = '__unknown__'
export const UNKNOWN_COUNTRY_LABEL = 'Неизвестна'

/**
 * Return the canonical ISO alpha-3 code for a counterparty name, or null when
 * the leading token isn't a recognised country code.
 */
export function detectCountryCode(oppositeSideName: string): string | null {
  if (!oppositeSideName) return null

  const token = oppositeSideName.trim().split(/\s+/)[0]
  if (!/^[A-Z]{3}$/.test(token)) return null

  const canonical = LEGACY_ALIASES[token] || token
  return canonical in ISO3166CountriesMap ? canonical : null
}

export function countryLabel(code: string): string {
  if (code === UNKNOWN_COUNTRY_CODE) return UNKNOWN_COUNTRY_LABEL
  return ISO3166CountriesMap[code] || code
}

export interface CountryBreakdown {
  code: string
  label: string
  amount: number
}

/**
 * Total spend per country across the given businesses, attributing each
 * transaction to the country detected from its OppositeSideName.
 * Sorted by amount desc; the Unknown bucket is always placed last.
 */
export function countryBreakdown(businesses: BusinessSpending[]): CountryBreakdown[] {
  const totals = new Map<string, number>()

  for (const business of businesses) {
    for (const t of business.transactions) {
      const code = detectCountryCode(t.oppositeSideName) || UNKNOWN_COUNTRY_CODE
      totals.set(code, (totals.get(code) || 0) + t.amount)
    }
  }

  return Array.from(totals, ([code, amount]) => ({
    code,
    label: countryLabel(code),
    amount
  })).sort((a, b) => {
    if (a.code === UNKNOWN_COUNTRY_CODE) return 1
    if (b.code === UNKNOWN_COUNTRY_CODE) return -1
    return b.amount - a.amount
  })
}

/**
 * Filter businesses to a single country, recomputing each business's amount
 * (and transaction list) from only that country's transactions. Businesses
 * with no matching transactions are dropped. An empty `code` means "all
 * countries" and returns the input unchanged.
 */
export function applyCountryFilter(
  businesses: BusinessSpending[],
  code: string
): BusinessSpending[] {
  if (!code) return businesses

  const result: BusinessSpending[] = []

  for (const business of businesses) {
    const matching = business.transactions.filter((t) => {
      const detected = detectCountryCode(t.oppositeSideName) || UNKNOWN_COUNTRY_CODE
      return detected === code
    })

    if (matching.length === 0) continue

    result.push({
      ...business,
      amount: matching.reduce((sum, t) => sum + t.amount, 0),
      transactions: matching
    })
  }

  return result.sort((a, b) => b.amount - a.amount)
}
