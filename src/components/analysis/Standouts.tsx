import type {
  Currency,
  Deviation,
  SpendingItem,
  Standouts as StandoutsData
} from '../../analyzers/insights'
import { formatCurrency } from '../../utils/xmlParser'
import { Section } from './Section'

interface StandoutsProps {
  standouts: StandoutsData
  oneOffs: SpendingItem[]
  currency: Currency
}

function DeviationList({
  title,
  items,
  currency,
  showUsual = true
}: {
  title: string
  items: Deviation[]
  currency: Currency
  showUsual?: boolean
}) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 mb-1">{title}</h3>
      <ul className="divide-y divide-gray-100 text-sm">
        {items.map((d) => (
          <li key={d.name} className="flex justify-between gap-2 py-1.5">
            <span className="truncate">{d.name}</span>
            <span className="tabular-nums whitespace-nowrap">
              <span className="font-semibold text-red-700">
                {formatCurrency(d.amount, currency)}
              </span>
              {showUsual && (
                <span className="text-gray-500">
                  {' '}
                  / обичайно {formatCurrency(d.usual, currency)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Standouts({ standouts, oneOffs, currency }: StandoutsProps) {
  const isEmpty =
    !oneOffs.length &&
    !standouts.categories.length &&
    !standouts.merchants.length &&
    !standouts.newMerchants.length

  return (
    <Section
      title="Какво се откроява"
      description="Сравнение със средното за останалите пълни месеци."
    >
      {isEmpty ? (
        <p className="text-sm text-gray-500">Няма нищо необичайно за този месец.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <DeviationList
            title="Категории над обичайното"
            items={standouts.categories}
            currency={currency}
          />
          <DeviationList
            title="Търговци над обичайното"
            items={standouts.merchants}
            currency={currency}
          />
          <DeviationList
            title="Нови търговци"
            items={standouts.newMerchants}
            currency={currency}
            showUsual={false}
          />
          <DeviationList
            title="Еднократни покупки"
            items={oneOffs.map((i) => ({
              name: `${i.date.toLocaleDateString('bg-BG')} ${i.merchant}`,
              amount: i.amount,
              usual: 0
            }))}
            currency={currency}
            showUsual={false}
          />
        </div>
      )}
    </Section>
  )
}
