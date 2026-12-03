import { argon2id } from 'hash-wasm'

const DB_NAME = 'dsk-analyzer'
const DB_VERSION = 1
const STORE_NAME = 'vault'
const RECORD_KEY = 'last-file'
const VAULT_VERSION = 1

const PIN_PATTERN = /^\d+$/
export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 8

const SALT_BYTES = 16
const IV_BYTES = 12
const AES_ALGORITHM = 'AES-GCM'
const DECRYPT_FAILED_ERROR = 'OperationError'

const DEFAULT_KDF: KdfParams = {
  algorithm: 'argon2id',
  memorySize: 65536,
  iterations: 3,
  parallelism: 1,
  hashLength: 32
}

export interface VaultMeta {
  fileName: string
  importedAt: string
  firstDate: string
  lastDate: string
  transactionCount: number
}

export interface VaultContents {
  xml: string
  meta: VaultMeta
}

export interface VaultSummary {
  savedAt: string
}

interface KdfParams {
  algorithm: 'argon2id'
  memorySize: number
  iterations: number
  parallelism: number
  hashLength: number
}

interface VaultRecord {
  version: number
  savedAt: string
  kdf: KdfParams
  salt: Uint8Array<ArrayBuffer>
  iv: Uint8Array<ArrayBuffer>
  ciphertext: ArrayBuffer
}

/** Thrown when a PIN does not decrypt the saved file. */
export class WrongPinError extends Error {
  constructor() {
    super('Wrong PIN')
    this.name = 'WrongPinError'
  }
}

/** Thrown when a PIN is not 4 to 8 digits. */
export class InvalidPinError extends Error {
  constructor() {
    super('PIN must be 4 to 8 digits')
    this.name = 'InvalidPinError'
  }
}

/** Thrown when there is no saved file to open. */
export class VaultEmptyError extends Error {
  constructor() {
    super('No saved file')
    this.name = 'VaultEmptyError'
  }
}

/** Checks that the PIN has only digits and a length from 4 to 8. */
export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin) && pin.length >= PIN_MIN_LENGTH && pin.length <= PIN_MAX_LENGTH
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(DB_NAME, DB_VERSION)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
  return requestToPromise(request)
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase()
  try {
    return await requestToPromise(run(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME)))
  } finally {
    db.close()
  }
}

async function readRecord(): Promise<VaultRecord | null> {
  const record = await withStore<VaultRecord | undefined>('readonly', (store) =>
    store.get(RECORD_KEY)
  )
  return record ?? null
}

async function deriveKey(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  kdf: KdfParams
): Promise<CryptoKey> {
  const keyBytes = await argon2id({
    password: pin,
    salt,
    memorySize: kdf.memorySize,
    iterations: kdf.iterations,
    parallelism: kdf.parallelism,
    hashLength: kdf.hashLength,
    outputType: 'binary'
  })
  return crypto.subtle.importKey('raw', new Uint8Array(keyBytes), AES_ALGORITHM, false, [
    'encrypt',
    'decrypt'
  ])
}

/** Encrypts the XML and its info with the PIN and replaces any saved file. Throws InvalidPinError. */
export async function saveVault(xml: string, meta: VaultMeta, pin: string): Promise<void> {
  if (!isValidPin(pin)) throw new InvalidPinError()

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const key = await deriveKey(pin, salt, DEFAULT_KDF)
  const payload = new TextEncoder().encode(JSON.stringify({ xml, meta } satisfies VaultContents))
  const ciphertext = await crypto.subtle.encrypt({ name: AES_ALGORITHM, iv }, key, payload)

  const record: VaultRecord = {
    version: VAULT_VERSION,
    savedAt: new Date().toISOString(),
    kdf: DEFAULT_KDF,
    salt,
    iv,
    ciphertext
  }
  await withStore('readwrite', (store) => store.put(record, RECORD_KEY))
  // Best effort, so the browser does not evict the saved file under storage pressure.
  await navigator.storage?.persist?.()
}

/** Returns when the file was saved, or null when nothing is saved. */
export async function getVaultSummary(): Promise<VaultSummary | null> {
  const record = await readRecord()
  return record ? { savedAt: record.savedAt } : null
}

/** Decrypts the saved file. Throws WrongPinError for a wrong PIN and VaultEmptyError when nothing is saved. */
export async function openVault(pin: string): Promise<VaultContents> {
  const record = await readRecord()
  if (!record) throw new VaultEmptyError()

  const key = await deriveKey(pin, record.salt, record.kdf)
  try {
    const plain = await crypto.subtle.decrypt(
      { name: AES_ALGORITHM, iv: record.iv },
      key,
      record.ciphertext
    )
    return JSON.parse(new TextDecoder().decode(plain)) as VaultContents
  } catch (error) {
    if (error instanceof DOMException && error.name === DECRYPT_FAILED_ERROR) {
      throw new WrongPinError()
    }
    throw error
  }
}

/** Removes the saved file. */
export async function deleteVault(): Promise<void> {
  await withStore('readwrite', (store) => store.delete(RECORD_KEY))
}
