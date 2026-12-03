import { useState, type FormEvent } from 'react'
import { CheckCircle, FileText, Lock, ShieldCheck } from 'lucide-react'
import { isValidPin, PIN_MAX_LENGTH, PIN_MIN_LENGTH, type VaultMeta } from '../services/vault'

export interface VaultSaveCardProps {
  hasExistingVault: boolean
  onSave: (pin: string) => Promise<void>
  isBusy: boolean
  isSaved: boolean
  meta: VaultMeta
  onLock?: () => void
}

const pinInputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base'

const toDigits = (value: string) => value.replace(/\D/g, '')

export function VaultSaveCard({
  hasExistingVault,
  onSave,
  isBusy,
  isSaved,
  meta,
  onLock
}: VaultSaveCardProps) {
  const [pin, setPin] = useState('')
  const [repeatPin, setRepeatPin] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValidPin(pin)) {
      setError(`PIN трябва да е от ${PIN_MIN_LENGTH} до ${PIN_MAX_LENGTH} цифри.`)
      return
    }
    if (pin !== repeatPin) {
      setError('PIN кодовете не съвпадат.')
      return
    }
    setError(null)
    await onSave(pin)
    setPin('')
    setRepeatPin('')
  }

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-start gap-2 text-sm text-gray-700">
        <FileText size={18} className="text-indigo-600 flex-shrink-0 mt-0.5" />
        <p className="min-w-0 break-words">
          <span className="font-medium text-gray-900">{meta.fileName}</span>
          <span className="text-gray-500">
            {' · '}внесен {new Date(meta.importedAt).toLocaleString('bg-BG')} · {meta.firstDate} –{' '}
            {meta.lastDate} · {meta.transactionCount} движения
          </span>
        </p>
      </div>

      {isSaved ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-green-700">
            <CheckCircle size={16} />
            Запазено криптирано на това устройство
          </p>
          {onLock && (
            <button
              onClick={onLock}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Lock size={16} />
              Заключи
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              pattern="\d*"
              maxLength={PIN_MAX_LENGTH}
              value={pin}
              onChange={(e) => setPin(toDigits(e.target.value))}
              placeholder="PIN"
              aria-label="PIN"
              className={pinInputClass}
            />
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              pattern="\d*"
              maxLength={PIN_MAX_LENGTH}
              value={repeatPin}
              onChange={(e) => setRepeatPin(toDigits(e.target.value))}
              placeholder="Повторете PIN"
              aria-label="Повторете PIN"
              className={pinInputClass}
            />
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg transition-colors text-sm"
            >
              <ShieldCheck size={16} />
              {isBusy ? 'Запазване...' : 'Запази криптирано'}
            </button>
          </div>
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
          {hasExistingVault && (
            <p className="text-xs text-gray-500 mt-2">Това ще замени предишния запазен файл.</p>
          )}
        </form>
      )}
    </div>
  )
}
