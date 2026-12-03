/**
 * Merchant matching and business name resolution service
 */

import merchantsConfig from '../data/merchants.json'
import type { Merchant, MerchantDatabase, CustomMappings } from '../types'
import { cleanBusinessName } from '../utils/textNormalization'

// Build merchant database from JSON config
export const merchantDatabase: MerchantDatabase = Object.values(merchantsConfig)
  .flat()
  .reduce((acc, merchant) => {
    acc[merchant.id] = merchant
    return acc
  }, {} as MerchantDatabase)

const NON_ALPHANUMERIC_RUN = /[^\p{L}\p{N}]+/gu
const LETTER_DIGIT_BOUNDARY = /(?<=\p{L})(?=\p{N})|(?<=\p{N})(?=\p{L})/gu

/**
 * Turns a merchant name or pattern into uppercase words separated by single spaces.
 * Punctuation becomes a space and letters are split from digits, so `SPEEDY9581` and
 * `SPEEDY-9581` give the same result. Works for Latin and Cyrillic.
 */
export function normalizeMerchantText(text: string): string {
  return text
    .toUpperCase()
    .replace(NON_ALPHANUMERIC_RUN, ' ')
    .replace(LETTER_DIGIT_BOUNDARY, ' ')
    .trim()
}

interface CompiledPattern {
  paddedPattern: string
  merchant: Merchant
}

// Longest pattern first, so `AMREST KOFI` wins over `AMREST` whatever the JSON order is.
const compiledPatterns: CompiledPattern[] = Object.values(merchantDatabase)
  .flatMap((merchant) =>
    merchant.patterns.map((pattern) => ({
      normalizedPattern: normalizeMerchantText(pattern),
      merchant
    }))
  )
  .filter(({ normalizedPattern }) => normalizedPattern !== '')
  .sort((a, b) => b.normalizedPattern.length - a.normalizedPattern.length)
  .map(({ normalizedPattern, merchant }) => ({
    paddedPattern: ` ${normalizedPattern} `,
    merchant
  }))

/**
 * Get custom mappings from localStorage
 */
export function getCustomMappings(): CustomMappings {
  const stored = localStorage.getItem('customBusinessMappings')
  return stored ? JSON.parse(stored) : {}
}

/**
 * Save custom mapping to localStorage
 */
export function saveCustomMapping(originalName: string, newName: string): void {
  const customMappings = getCustomMappings()
  customMappings[originalName] = newName
  localStorage.setItem('customBusinessMappings', JSON.stringify(customMappings))
}

/**
 * Get business name and subscription eligibility from merchant name
 * This is the core merchant matching logic
 */
export function getBusinessInfo(
  oppositeSideName: string,
  reason: string
): {
  name: string
  canBeSubscription: boolean
} {
  const lowercaseReason = reason.toLowerCase()

  if (lowercaseReason.includes('такса') || lowercaseReason.includes('вн.на пари')) {
    return { name: 'Банкови такси', canBeSubscription: false }
  }

  if (!oppositeSideName || oppositeSideName.trim() === '') {
    return { name: 'Без име', canBeSubscription: true }
  }

  // First priority: Check exact custom mappings
  const customMappings = getCustomMappings()
  if (customMappings[oppositeSideName]) {
    // Custom mappings are always eligible for subscriptions
    return { name: customMappings[oppositeSideName], canBeSubscription: true }
  }

  // Second priority: whole-word pattern match, longest pattern first
  const paddedInput = ` ${normalizeMerchantText(oppositeSideName)} `
  const match = compiledPatterns.find(({ paddedPattern }) => paddedInput.includes(paddedPattern))
  if (match) {
    return { name: match.merchant.name, canBeSubscription: !!match.merchant.canBeSubscription }
  }

  // If no mapping found, clean up the name and allow as subscription (unknown merchant)
  return { name: cleanBusinessName(oppositeSideName), canBeSubscription: true }
}

/**
 * Legacy function for backward compatibility
 */
export function getBusinessName(oppositeSideName: string, reason: string): string {
  const result = getBusinessInfo(oppositeSideName, reason)
  return result.name
}
