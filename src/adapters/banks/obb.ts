/**
 * OBB Bank (Обединена Българска Банка) adapter
 * Parses OBB-specific XML format to StandardTransaction format
 */

import xml2js from 'xml2js'
import type { BankAdapter, StandardTransaction } from '../../types/banking'
import { parseAmount, extractForeignCurrency } from '../../utils/currency'
import { parseDate, getMonthYear } from '../../utils/dateUtils'
import { getBusinessInfo } from '../../services/merchantMatcher'

export class OBBBankAdapter implements BankAdapter {
  readonly bankId = 'obb'
  readonly bankName = 'Обединена Българска Банка'

  /**
   * Check if XML is from OBB Bank
   * OBB uses <STATEMENT> root with <TRANSACTION> children
   */
  canHandle(xmlContent: string): boolean {
    // Check for STATEMENT tag
    const hasStatement = xmlContent.includes('<STATEMENT>') || xmlContent.includes('<STATEMENT ')

    // Check for OBB-specific fields
    const hasOBBFields =
      xmlContent.includes('<IBAN_S>') || xmlContent.includes('<POST_DATE>') || xmlContent.includes('<AMOUNT_D>') || xmlContent.includes('<AMOUNT_C>')

    return hasStatement && hasOBBFields
  }

  /**
   * Extract foreign currency from OBB transaction fields
   */
  extractForeignCurrency(transaction: any) {
    const remI = transaction.REM_I?.[0] || ''
    const remII = transaction.REM_II?.[0] || ''
    const reason = [remI, remII].filter(Boolean).join(' - ')
    const transactionName = transaction.TR_NAME?.[0] || ''
    
    return extractForeignCurrency(reason || transactionName)
  }

  /**
   * Parse OBB date format (DD/MM/YYYY)
   */
  private parseOBBDate(dateStr: string): Date {
    // OBB format: DD/MM/YYYY or DD-MM-YYYY
    const parts = dateStr.split(/[\/\-]/)
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10)
      const month = parseInt(parts[1], 10) - 1 // Month is 0-indexed
      const year = parseInt(parts[2], 10)
      return new Date(year, month, day)
    }
    return parseDate(dateStr)
  }

  /**
   * Parse OBB XML to standard transactions
   */
  async parseXML(xmlContent: string): Promise<StandardTransaction[]> {
    const parser = new xml2js.Parser()
    const result = await parser.parseStringPromise(xmlContent)

    const statement = result.STATEMENT
    const transactionsData = statement.TRANSACTION || []
    const transactions: StandardTransaction[] = []

    transactionsData.forEach((transaction: any) => {
      // OBB has separate AMOUNT_D (debit) and AMOUNT_C (credit) fields
      const amountD = transaction.AMOUNT_D?.[0]
      const amountC = transaction.AMOUNT_C?.[0]
      
      // Determine amount and movement type
      let amount: number
      let movementType: 'Debit' | 'Credit'
      
      if (amountD) {
        amount = parseAmount(amountD)
        movementType = 'Debit'
      } else if (amountC) {
        amount = parseAmount(amountC)
        movementType = 'Credit'
      } else {
        // Skip transactions without amount
        return
      }

      const dateStr = transaction.POST_DATE[0]
      const date = this.parseOBBDate(dateStr)
      const oppositeSideName = transaction.NAME_R?.[0] || ''
      const oppositeSideAccount = transaction.IBAN_R?.[0] || ''
      const transactionName = transaction.TR_NAME?.[0] || ''
      
      // Combine REM_I and REM_II for reason
      const remI = transaction.REM_I?.[0] || ''
      const remII = transaction.REM_II?.[0] || ''
      const reason = [remI, remII].filter(Boolean).join(' - ')
      
      const businessInfo = getBusinessInfo(oppositeSideName, reason || transactionName)
      const monthYear = getMonthYear(date)

      // Extract foreign currency if available
      const foreignCurrency = extractForeignCurrency(reason || transactionName)

      const standardTransaction: StandardTransaction = {
        date: dateStr,
        dateObj: date,
        amount,
        movementType,
        oppositeSideName,
        oppositeSideAccount,
        businessName: businessInfo.name,
        // Exclude transfers from subscriptions
        canBeSubscription: businessInfo.canBeSubscription && !oppositeSideAccount,
        monthYear,
        reason: reason || transactionName,
        foreignCurrency
      }

      transactions.push(standardTransaction)
    })

    return transactions
  }
}

/**
 * Export singleton instance
 */
export const obbAdapter = new OBBBankAdapter()
