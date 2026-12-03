import { useState, type FormEvent } from 'react'
import { Lock, Trash2 } from 'lucide-react'
import { PIN_MAX_LENGTH, WrongPinError } from '../services/vault'

export interface VaultUnlockCardProps {
  savedAt: string
  onUnlock: (pin: string) => Promise<void>
  onForget: () => Promise<void>
  isBusy: boolean
}

export function VaultUnlockCard({ savedAt, onUnlock, onForget, isBusy }: VaultUnlockCardProps) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isConfirmingForget, setIsConfirmingForget] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await onUnlock(pin)
    } catch (err) {
      if (!(err instanceof WrongPinError)) throw err
      setError('Грешен PIN')
      setPin('')
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
      <form onSubmit={handleSubmit} className="max-w-md mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-indigo-100 w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0">
            <Lock className="text-indigo-600" size={20} />
          </div>
          <p className="text-sm sm:text-base text-gray-900">
            Имате запазен файл от {new Date(savedAt).toLocaleString('bg-BG')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            pattern="\d*"
            maxLength={PIN_MAX_LENGTH}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="PIN"
            aria-label="PIN"
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base"
          />
          <button
            type="submit"
            disabled={isBusy || pin.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-3 px-6 rounded-lg transition-colors text-sm sm:text-base"
          >
            {isBusy ? 'Отключване...' : 'Отключи'}
          </button>
        </div>

        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        <p className="text-xs text-gray-500 mt-2">Файлът е криптиран само на това устройство.</p>

        <div className="mt-4 text-sm">
          {isConfirmingForget ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-gray-700">Да изтрия ли запазения файл?</span>
              <button
                type="button"
                onClick={onForget}
                disabled={isBusy}
                className="text-red-600 hover:text-red-700 font-medium"
              >
                Да, изтрий
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingForget(false)}
                className="text-gray-600 hover:text-gray-800"
              >
                Отказ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingForget(true)}
              className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600"
            >
              <Trash2 size={14} />
              Забрави файла
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
