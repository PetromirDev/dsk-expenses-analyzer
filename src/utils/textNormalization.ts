import { CITY_FIELD_LENGTH, KNOWN_CITIES } from '../data/cities'

const COUNTRY_CODE_PATTERN = /^[A-Z]{3}$/
const POSTAL_CODE_PATTERN = /^\d{4,5}$/
const DEPARTMENT_CODE_CITY_PATTERN = /^\d{2}(\p{L}+)$/u
const NUMBER_PATTERN = /^\d+$/
const LETTER_DIGIT_CODE_PATTERN = /^(?=.*\p{L})(?=.*\d)\S+$/u
const PUNCTUATION_PATTERN = /[.,;:*/\\|()#_]+/g
const VOWEL_PATTERN = /[AEIOUYАЕИОУЪЮЯ]/
const LETTER_PATTERN = /\p{L}/gu

const MIN_NAME_LETTERS = 3
const MIN_TRUNCATED_WORD_LENGTH = 3
const MAX_KEPT_NUMBER_LENGTH = 2
const MIN_CODE_LENGTH = 5

const NO_DATA_WORDS = ['NO', 'DATA']
const SETTLEMENT_PREFIXES = new Set(['GR', 'GRAD', 'KK', 'ZHK', 'ГР', 'ГРАД', 'КК', 'ЖК'])
const VILLAGE_PREFIXES = new Set(['S', 'SELO', 'VILLAGE', 'С', 'СЕЛО'])
const ADDRESS_MARKERS = new Set(['UL', 'BUL', 'BLVD', 'KV', 'PL', 'STR', 'ULITSA', 'УЛ', 'БУЛ'])
const ADDRESS_MARKER_PAIRS = [['ZH', 'K']]
const WEB_PREFIXES = new Set(['HTTPS', 'HTTP', 'WWW'])
const DOMAIN_ENDINGS = new Set(['COM', 'BG', 'NET', 'IO', 'EU', 'ORG', 'CO'])
const PAYMENT_PROCESSOR_PREFIXES = new Set(['SUMUP', 'SQ', 'ZETTLE', 'IZ', 'PAYPAL', 'PP', 'SP'])
const SOLE_TRADER_PREFIXES = new Set(['ET', 'ЕТ'])

// Longest first, so `I KO` is tried before a shorter form could match its last word
const TRAILING_SUFFIXES = [
  'EOOD',
  'OOD',
  'EAD',
  'AD',
  'ET',
  'LTD',
  'LIMITED',
  'PLC',
  'SAS',
  'SARL',
  'SA',
  'SRL',
  'GMBH',
  'BV',
  'INC',
  'LLC',
  'CORP',
  'CORPORATION',
  'ЕООД',
  'ООД',
  'ЕАД',
  'АД',
  'ЕТ',
  'I KO',
  'I SIE',
  'И КО',
  'И СИЕ',
  'BULGARIA',
  'BALGARIYA',
  'БЪЛГАРИЯ'
]
  .map((suffix) => suffix.split(' '))
  .sort((a, b) => b.length - a.length)

const CITIES = new Set(KNOWN_CITIES)
const MAX_CITY_WORDS = Math.max(...KNOWN_CITIES.map((city) => city.split(' ').length))

// A city longer than the field shows up cut, e.g. `SAPAREVA BANY` for Sapareva Banya.
const TRUNCATED_CITIES = new Set(
  KNOWN_CITIES.filter((city) => city.length > CITY_FIELD_LENGTH)
    .map((city) => city.slice(0, CITY_FIELD_LENGTH))
    .filter((prefix) => (prefix.split(' ').pop()?.length ?? 0) >= MIN_TRUNCATED_WORD_LENGTH)
)

function startsWithWords(tokens: string[], words: string[]): boolean {
  return words.every((word, index) => tokens[index] === word)
}

function endsWithWords(tokens: string[], words: string[]): boolean {
  return startsWithWords(tokens.slice(tokens.length - words.length), words)
}

function tokenize(name: string): string[] {
  return name.toUpperCase().replace(PUNCTUATION_PATTERN, ' ').split(/\s+/).filter(Boolean)
}

function stripCountryCode(tokens: string[]): string[] {
  return tokens.length > 1 && COUNTRY_CODE_PATTERN.test(tokens[0]) ? tokens.slice(1) : tokens
}

function stripLeadingPrefix(tokens: string[]): string[] {
  const [first] = tokens
  if (tokens.length > 1 && (POSTAL_CODE_PATTERN.test(first) || SETTLEMENT_PREFIXES.has(first))) {
    return tokens.slice(1)
  }
  if (tokens.length > NO_DATA_WORDS.length && startsWithWords(tokens, NO_DATA_WORDS)) {
    return tokens.slice(NO_DATA_WORDS.length)
  }
  // The village name follows its prefix
  if (tokens.length > 2 && VILLAGE_PREFIXES.has(first)) {
    return tokens.slice(2)
  }
  return tokens
}

function stripLeadingPrefixes(tokens: string[]): string[] {
  const stripped = stripLeadingPrefix(tokens)
  return stripped === tokens ? tokens : stripLeadingPrefixes(stripped)
}

function stripLeadingCity(tokens: string[]): string[] {
  const glued = DEPARTMENT_CODE_CITY_PATTERN.exec(tokens[0] ?? '')
  if (tokens.length > 1 && glued && CITIES.has(glued[1])) {
    return tokens.slice(1)
  }

  for (let wordCount = Math.min(MAX_CITY_WORDS, tokens.length - 1); wordCount >= 1; wordCount--) {
    const candidate = tokens.slice(0, wordCount).join(' ')
    const isCut = candidate.length === CITY_FIELD_LENGTH && TRUNCATED_CITIES.has(candidate)
    if (CITIES.has(candidate) || isCut) {
      return tokens.slice(wordCount)
    }
  }
  return tokens
}

function stripTrailingCity(tokens: string[]): string[] {
  for (let wordCount = Math.min(MAX_CITY_WORDS, tokens.length - 1); wordCount >= 1; wordCount--) {
    if (CITIES.has(tokens.slice(tokens.length - wordCount).join(' '))) {
      return tokens.slice(0, tokens.length - wordCount)
    }
  }
  return tokens
}

function stripPaymentProcessor(tokens: string[]): string[] {
  return tokens.length > 1 && PAYMENT_PROCESSOR_PREFIXES.has(tokens[0]) ? tokens.slice(1) : tokens
}

function stripAddress(tokens: string[]): string[] {
  const addressStart = tokens.findIndex(
    (token, index) =>
      index > 0 &&
      (ADDRESS_MARKERS.has(token) ||
        ADDRESS_MARKER_PAIRS.some((pair) => startsWithWords(tokens.slice(index), pair)))
  )
  return addressStart === -1 ? tokens : tokens.slice(0, addressStart)
}

function stripWebParts(tokens: string[]): string[] {
  return tokens
    .filter((token) => !WEB_PREFIXES.has(token))
    .filter((token, index) => index === 0 || !DOMAIN_ENDINGS.has(token))
}

function isReferenceCode(token: string): boolean {
  if (NUMBER_PATTERN.test(token)) {
    return token.length > MAX_KEPT_NUMBER_LENGTH || token.startsWith('0')
  }
  return token.length >= MIN_CODE_LENGTH && LETTER_DIGIT_CODE_PATTERN.test(token)
}

// Legal forms, country names and cities can follow each other, e.g. `RAFI VARNA I KO EOOD`
function stripTrailingSuffixes(tokens: string[]): string[] {
  const suffix = TRAILING_SUFFIXES.find(
    (words) => tokens.length > words.length && endsWithWords(tokens, words)
  )
  const stripped = suffix
    ? tokens.slice(0, tokens.length - suffix.length)
    : stripTrailingCity(tokens)
  return stripped === tokens ? tokens : stripTrailingSuffixes(stripped)
}

function stripSoleTraderPrefix(tokens: string[]): string[] {
  return tokens.length > 1 && SOLE_TRADER_PREFIXES.has(tokens[0]) ? tokens.slice(1) : tokens
}

function removeRepeatedWords(tokens: string[]): string[] {
  return tokens.filter((token, index) => tokens.indexOf(token) === index)
}

// Words without a vowel are abbreviations, so they stay uppercase
function toDisplayName(tokens: string[]): string {
  return tokens
    .map((token) =>
      VOWEL_PATTERN.test(token) ? token.charAt(0) + token.slice(1).toLowerCase() : token
    )
    .join(' ')
}

function countLetters(tokens: string[]): number {
  return tokens.join('').match(LETTER_PATTERN)?.length ?? 0
}

/**
 * Turns a raw DSK merchant name into a short readable name. Removes the country code, city,
 * address, legal form and reference codes, so branches of one shop give the same name.
 * Falls back to the name with only the location removed when too little is left, and to the
 * trimmed original when nothing is left.
 */
export function cleanBusinessName(name: string): string {
  const located = stripLeadingCity(stripLeadingPrefixes(stripCountryCode(tokenize(name))))

  const tokens = removeRepeatedWords(
    stripSoleTraderPrefix(
      stripTrailingSuffixes(
        stripWebParts(stripAddress(stripPaymentProcessor(located))).filter(
          (token) => !isReferenceCode(token)
        )
      )
    )
  )
  if (countLetters(tokens) >= MIN_NAME_LETTERS) {
    return toDisplayName(tokens)
  }

  return toDisplayName(stripTrailingCity(located)) || name.trim()
}
