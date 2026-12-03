import { useCallback, useEffect, useState } from 'react'
import {
  deleteVault,
  getVaultSummary,
  openVault,
  saveVault,
  type VaultContents,
  type VaultMeta,
  type VaultSummary
} from '../services/vault'

/** Holds the saved-file state. Errors from save, unlock and forget propagate to the caller. */
export function useVault() {
  const [summary, setSummary] = useState<VaultSummary | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const refresh = useCallback(async () => {
    setSummary(await getVaultSummary())
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const runBusy = async <T>(task: () => Promise<T>): Promise<T> => {
    setIsBusy(true)
    try {
      return await task()
    } finally {
      setIsBusy(false)
    }
  }

  const save = (xml: string, meta: VaultMeta, pin: string) =>
    runBusy(async () => {
      await saveVault(xml, meta, pin)
      await refresh()
    })

  const unlock = (pin: string): Promise<VaultContents> => runBusy(() => openVault(pin))

  const forget = () =>
    runBusy(async () => {
      await deleteVault()
      setSummary(null)
    })

  return { summary, isBusy, save, unlock, forget, refresh }
}
