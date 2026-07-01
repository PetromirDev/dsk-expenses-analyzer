/**
 * Country filter dropdown for the "По търговци" tab.
 * A custom dropdown (not a native <select>) so each option can show the
 * country name with its total spend as secondary text underneath.
 */

import { useEffect, useRef, useState } from 'react'
import { Globe, ChevronDown, Check } from 'lucide-react'
import { countryLabel, type CountryBreakdown } from '../helpers/countryHelpers'
import { getCountryEmojiFromAlpha3 } from '../data/countryCodes'

// Prefix a country label with its flag emoji (empty for the Unknown bucket).
function withFlag(code: string, label: string): string {
  const emoji = getCountryEmojiFromAlpha3(code)
  return emoji ? `${emoji} ${label}` : label
}

interface CountryDropdownProps {
  options: CountryBreakdown[]
  value: string
  onChange: (code: string) => void
  currency?: 'BGN' | 'EUR'
}

const ALL_COUNTRIES_LABEL = 'Всички държави'

export function CountryDropdown({
  options,
  value,
  onChange,
  currency = 'BGN'
}: CountryDropdownProps) {
  const currencySymbol = currency === 'EUR' ? '€' : 'лв'
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const selectedEmoji = value === '' ? '' : getCountryEmojiFromAlpha3(value)
  const selectedLabel = value === '' ? ALL_COUNTRIES_LABEL : withFlag(value, countryLabel(value))

  const handleSelect = (code: string) => {
    onChange(code)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative min-w-0 sm:min-w-[200px]">
      {!selectedEmoji && (
        <Globe
          className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none z-10"
          size={18}
        />
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between ${
          selectedEmoji ? 'pl-3' : 'pl-9'
        } pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white cursor-pointer`}
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          size={18}
          className={`text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 w-full max-h-72 overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={value === ''}
              onClick={() => handleSelect('')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-gray-100 ${
                value === '' ? 'bg-indigo-50' : ''
              }`}
            >
              <span className="font-medium text-gray-900">{ALL_COUNTRIES_LABEL}</span>
              {value === '' && <Check size={16} className="text-indigo-600 shrink-0" />}
            </button>
          </li>
          {options.map((country) => {
            const isSelected = country.code === value
            return (
              <li key={country.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(country.code)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-gray-100 ${
                    isSelected ? 'bg-indigo-50' : ''
                  }`}
                >
                  <span className="flex flex-col min-w-0">
                    <span className="text-sm text-gray-900 truncate">
                      {withFlag(country.code, country.label)}
                    </span>
                    <span className="text-xs text-gray-500">
                      {country.amount.toFixed(2)} {currencySymbol}
                    </span>
                  </span>
                  {isSelected && <Check size={16} className="text-indigo-600 shrink-0" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
