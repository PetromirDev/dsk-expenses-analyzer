import type { ReactNode } from 'react'
import type { CellTone, MonthInfo } from '../../analyzers/insights'

export const INCOMPLETE_LABEL = '(непълен)'

export const CELL_TONE_CLASS: Record<CellTone, string> = {
  above: 'bg-red-50 text-red-800',
  below: 'bg-green-50 text-green-800',
  normal: ''
}

/** Rounded amount without currency, for dense tables. */
export const formatWhole = (amount: number) => Math.round(amount).toLocaleString('bg-BG')

/** Short column label like "Ное 26", with a star for an incomplete month. */
export function shortMonthLabel(month: MonthInfo) {
  const [name, year = ''] = month.label.split(' ')
  return `${name.slice(0, 3)} ${year.slice(2)}${month.isComplete ? '' : '*'}`
}

interface SectionProps {
  title: string
  description?: ReactNode
  children: ReactNode
}

export function Section({ title, description, children }: SectionProps) {
  return (
    <section className="bg-white rounded-lg shadow p-3 sm:p-5">
      <h2 className="text-lg sm:text-xl font-bold text-gray-900">{title}</h2>
      {description && <p className="text-xs sm:text-sm text-gray-500 mt-1">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Horizontal scroll container for wide tables on small screens. */
export function TableScroll({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto -mx-3 sm:mx-0">
      <table className="min-w-full text-xs sm:text-sm tabular-nums">{children}</table>
    </div>
  )
}

/** Header cell and body cell classes for a sticky first column. */
export const STICKY_HEAD = 'sticky left-0 z-10 bg-gray-50 text-left px-3 py-2 font-semibold'
export const STICKY_CELL = 'sticky left-0 z-10 bg-white px-3 py-2 text-left max-w-[9rem] truncate'
