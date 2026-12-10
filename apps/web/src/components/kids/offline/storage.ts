// apps/web/src/components/kids/offline/storage.ts
import { playFetch } from '@/lib/play-port/endpoint'
import type { KidsAttempt } from '../contracts'
import type { PlayOfflinePreparation, PlayOfflineSyncResult } from '@/app/kids/_data/offline-types'

interface OfflineAttempt { index: number; attempt: KidsAttempt }
interface OfflinePayload { preparation: PlayOfflinePreparation; attempts: OfflineAttempt[]; acknowledged: number[] }
export interface OfflineSession extends OfflinePayload { revision: string; salt: string; key: CryptoKey }
export interface OfflineEnvelope { version: 1; revision: string; salt: string; iv: string; ciphertext: string }
/** Injection seam permits deterministic transaction tests without changing the browser store. */
export interface OfflineSlotStore { read(): Promise<OfflineEnvelope | null>; compareAndSet(expected: string | null, value: OfflineEnvelope | null, active?: () => boolean): Promise<void>; archiveAndClear?(expected: string): Promise<void>; archives?(): Promise<OfflineEnvelope[]> }
const DATABASE = 'everyen-play-offline-encrypted-v1'
const STORE = 'encrypted-slot'
const SLOT = 'one'
const MAX_AGE = 72 * 60 * 60 * 1000
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const decode = (value: string) => Uint8Array.from(atob(value), character => character.charCodeAt(0))

async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE) }
    request.onerror = () => reject(new Error('보관함을 열지 못했어요.'))
    request.onsuccess = () => resolve(request.result)
  })
}
export const indexedDbOfflineStore: OfflineSlotStore = {
  async read() {
    const db = await database()
    try {
      return await new Promise<OfflineEnvelope | null>((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readonly')
        const request = transaction.objectStore(STORE).get(SLOT)
        transaction.oncomplete = () => resolve(request.result ?? null)
        transaction.onerror = () => reject(new Error('보관함을 읽지 못했어요.'))
        transaction.onabort = () => reject(new Error('보관함 읽기가 중단됐어요.'))
      })
    } finally { db.close() }
  },
  async compareAndSet(expected, value, active = () => true) {
    const db = await database()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite')
        const store = transaction.objectStore(STORE)
        const request = store.get(SLOT)
        request.onsuccess = () => {
          if (!active() || (request.result?.revision ?? null) !== expected) { transaction.abort(); return }
          if (value === null) store.delete(SLOT)
          else store.put(value, SLOT)
        }
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(new Error('보관함에 저장하지 못했어요.'))
        transaction.onabort = () => reject(new Error('다른 창에서 보관함이 바뀌었어요. 다시 열어 주세요.'))
      })
    } finally { db.close() }
  },
  async archiveAndClear(expected) {
    const db = await database()
    try { await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE), request = store.get(SLOT)
      request.onsuccess = () => { if (request.result?.revision !== expected) { tx.abort(); return }; store.add(request.result, `archive:${expected}`); store.delete(SLOT) }
      tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(new Error('보관함이 바뀌었어요. 다시 열어 주세요.'))
    }) } finally { db.close() }
  },
  async archives() {
    const db = await database()
    try { return await new Promise<OfflineEnvelope[]>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly'), request = tx.objectStore(STORE).getAll(IDBKeyRange.bound('archive:', 'archive;'))
      tx.oncomplete = () => resolve(request.result); tx.onerror = tx.onabort = () => reject(new Error('보관 기록을 읽지 못했어요.'))
    }) } finally { db.close() }
  },
}

/** The owner is checked inside the IDB transaction, after asynchronous encryption. */
export function guardedOfflineStore(active: () => boolean): OfflineSlotStore {
  return { read: () => indexedDbOfflineStore.read(), compareAndSet: (expected, value) => indexedDbOfflineStore.compareAndSet(expected, value, active) }
}
export class OfflineSyncConflict extends Error {}
/** Keeps the original ciphertext under a distinct key before releasing the active slot. */
export async function archiveOfflineConflict(session: OfflineSession, store: OfflineSlotStore = indexedDbOfflineStore): Promise<void> {
  if (!pendingOfflineAttempts(session).length || !store.archiveAndClear) throw new Error('보관할 충돌 응답이 없어요.')
  await store.archiveAndClear(session.revision)
}
/** Encrypted archive export: neither password nor decrypted identity is in this file. */
export async function offlineArchives(store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineEnvelope[]> { return store.archives ? store.archives() : [] }

function clock(preparation: PlayOfflinePreparation, now: Date): number {
  const stamp = Date.parse(preparation.preparedAt), current = now.getTime()
  if (!Number.isFinite(stamp) || !Number.isFinite(current) || current < stamp) throw new Error('기기의 날짜와 시간을 확인해 주세요.')
  return current - stamp
}
export function assertOfflineFresh(preparation: PlayOfflinePreparation, now: Date): void {
  if (clock(preparation, now) > MAX_AGE) throw new Error('연결해서 놀이 자료를 다시 받아 주세요.')
}
async function derive(password: string, salt: Uint8Array): Promise<CryptoKey> {
  if (typeof password !== 'string' || password.length < 8 || password.length > 1024) throw new Error('보관 비밀번호를 8자 이상 입력해 주세요.')
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: Uint8Array.from(salt).buffer, iterations: 200000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
function validatePreparation(preparation: PlayOfflinePreparation): void {
  if (!preparation || preparation.version !== 1 || typeof preparation.guardianId !== 'string' || !preparation.guardianId || typeof preparation.childId !== 'string' || !preparation.childId || !preparation.current || !Number.isInteger(preparation.current.initialIndex) || preparation.current.initialIndex < 0 || preparation.current.initialIndex >= preparation.current.course.activities.length) throw new Error('오늘 코스를 연결해서 확인해 주세요.')
}
function validatePayload(payload: OfflinePayload): void {
  validatePreparation(payload.preparation)
  const { current } = payload.preparation
  if (!Array.isArray(payload.attempts) || payload.attempts.length > 7 || !Array.isArray(payload.acknowledged) || new Set(payload.acknowledged).size !== payload.acknowledged.length) throw new Error('보관한 기록을 확인하지 못했어요.')
  payload.attempts.forEach((entry, index) => {
    if (entry.index !== current!.initialIndex + index + 1 || entry.attempt.activityId !== current!.course.activities[entry.index - 1]?.id || entry.attempt.kind !== current!.course.activities[entry.index - 1]?.kind || typeof entry.attempt.assisted !== 'boolean') throw new Error('보관한 기록 순서를 확인하지 못했어요.')
  })
  if (payload.acknowledged.some(index => !payload.attempts.some(entry => entry.index === index))) throw new Error('저장 확인 기록을 확인하지 못했어요.')
}
async function persist(payload: OfflinePayload, key: CryptoKey, salt: string, previous: string | null, store: OfflineSlotStore): Promise<OfflineSession> {
  validatePayload(payload)
  const revision = crypto.randomUUID(), iv = crypto.getRandomValues(new Uint8Array(12))
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  if (bytes.length > 2 * 1024 * 1024) throw new Error('보관할 놀이 기록 크기를 확인해 주세요.')
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`everyen-play:1:${revision}:${salt}`) }, key, bytes))
  // Chunked conversion avoids spreading a full media/course manifest on the call stack.
  let encoded = ''
  for (let index = 0; index < ciphertext.length; index += 8192) encoded += String.fromCharCode(...ciphertext.subarray(index, index + 8192))
  await store.compareAndSet(previous, { version: 1, revision, salt, iv: encode(iv), ciphertext: btoa(encoded) })
  return { ...payload, key, salt, revision }
}
export async function hasOfflineSession(store: OfflineSlotStore = indexedDbOfflineStore): Promise<boolean> { return (await store.read()) !== null }
export async function createOfflineSession(preparation: PlayOfflinePreparation, password: string, now: Date, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  validatePreparation(preparation); assertOfflineFresh(preparation, now)
  if (await store.read()) throw new Error('기존 보관함을 먼저 열어 주세요.')
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(password, salt)
  return persist({ preparation, attempts: [], acknowledged: [] }, key, encode(salt), null, store)
}
export async function unlockOfflineSession(password: string, now: Date, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  const envelope = await store.read()
  if (!envelope || envelope.version !== 1) throw new Error('보관한 놀이가 없어요.')
  if (typeof envelope.ciphertext !== 'string' || envelope.ciphertext.length > 3 * 1024 * 1024 || typeof envelope.salt !== 'string' || envelope.salt.length > 64 || typeof envelope.iv !== 'string' || envelope.iv.length > 32) throw new Error('보관함 크기를 확인하지 못했어요. 기존 기록은 그대로 있어요.')
  try {
    const key = await derive(password, decode(envelope.salt))
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(envelope.iv), additionalData: new TextEncoder().encode(`everyen-play:1:${envelope.revision}:${envelope.salt}`) }, key, decode(envelope.ciphertext))
    const payload = JSON.parse(new TextDecoder().decode(plaintext)) as OfflinePayload
    validatePayload(payload); clock(payload.preparation, now)
    return { ...payload, key, salt: envelope.salt, revision: envelope.revision }
  } catch { throw new Error('비밀번호와 기기의 날짜를 확인해 주세요. 보관한 기록은 그대로 있어요.') }
}
export function pendingOfflineAttempts(session: OfflineSession): OfflineAttempt[] { return session.attempts.filter(entry => !session.acknowledged.includes(entry.index)) }
/** Explicit parent-confirmed removal only after every first response is acknowledged. */
export async function clearOfflineSession(session: OfflineSession, store: OfflineSlotStore = indexedDbOfflineStore): Promise<void> {
  if (pendingOfflineAttempts(session).length) throw new Error('아직 연결하지 않은 기록이 있어요. 먼저 저장을 확인해 주세요.')
  await store.compareAndSet(session.revision, null)
}
export async function replaceOfflineSession(session: OfflineSession, preparation: PlayOfflinePreparation, now: Date, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  validatePreparation(preparation); assertOfflineFresh(preparation, now)
  if (pendingOfflineAttempts(session).length || preparation.guardianId !== session.preparation.guardianId || preparation.childId !== session.preparation.childId) throw new Error('기존 아이의 기록을 먼저 연결해서 확인해 주세요.')
  return persist({ preparation, attempts: [], acknowledged: [] }, session.key, session.salt, session.revision, store)
}
function sameAttempt(left: KidsAttempt, right: KidsAttempt): boolean {
  return left.activityId === right.activityId && left.kind === right.kind && left.assisted === right.assisted && JSON.stringify(left.firstResponse ?? null) === JSON.stringify(right.firstResponse ?? null)
}
export async function appendOfflineAttempt(session: OfflineSession, index: number, attempt: KidsAttempt, now: Date, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  assertOfflineFresh(session.preparation, now)
  const prior = session.attempts.find(entry => entry.index === index)
  if (prior) {
    if (!sameAttempt(prior.attempt, attempt)) throw new Error('처음 응답은 바꿀 수 없어요.')
    // Even exact retry checks CAS so a stale tab cannot continue as the active owner.
    return persist({ preparation: session.preparation, attempts: session.attempts, acknowledged: session.acknowledged }, session.key, session.salt, session.revision, store)
  }
  const activity = session.preparation.current!.course.activities[index - 1]
  if (index !== session.preparation.current!.initialIndex + session.attempts.length + 1 || !activity || attempt.activityId !== activity.id || attempt.kind !== activity.kind || typeof attempt.assisted !== 'boolean' || (attempt.firstResponse !== undefined && (!Array.isArray(attempt.firstResponse) || attempt.firstResponse.length > 7 || attempt.firstResponse.some(value => typeof value !== 'string' || value.length > 100)))) throw new Error('활동과 기록 순서를 다시 확인해 주세요.')
  const immutableAttempt = JSON.parse(JSON.stringify(attempt)) as KidsAttempt
  return persist({ preparation: session.preparation, attempts: [...session.attempts, { index, attempt: immutableAttempt }], acknowledged: session.acknowledged }, session.key, session.salt, session.revision, store)
}
export async function acknowledgeOfflineAttempts(session: OfflineSession, indexes: number[], now: Date, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  clock(session.preparation, now)
  if (!Array.isArray(indexes) || new Set(indexes).size !== indexes.length || indexes.some(index => !Number.isInteger(index) || !session.attempts.some(entry => entry.index === index))) throw new Error('서버의 기록 확인 응답을 확인하지 못했어요.')
  return persist({ preparation: session.preparation, attempts: session.attempts, acknowledged: [...new Set([...session.acknowledged, ...indexes])].sort((a, b) => a - b) }, session.key, session.salt, session.revision, store)
}
export async function syncOfflineSession(session: OfflineSession, now: Date, fetcher: typeof fetch = playFetch as typeof fetch, store: OfflineSlotStore = indexedDbOfflineStore): Promise<OfflineSession> {
  clock(session.preparation, now)
  const attempts = pendingOfflineAttempts(session)
  if (!attempts.length) return session
  const { preparation } = session, course = preparation.current!.course
  const response = await fetcher('/everyen/play/offline-sync', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guardianId: preparation.guardianId, childId: preparation.childId, courseId: course.id, revision: course.revision, attempts }) })
  if (response.status === 409) throw new OfflineSyncConflict('다른 진행 기록과 충돌했어요. 처음 응답을 덮어쓰지 않고 기기에 보관해요.')
  if (!response.ok || response.redirected) throw new Error('연결과 보호자 로그인을 확인해 주세요. 기록은 보관 중이에요.')
  const result = await response.json() as PlayOfflineSyncResult
  if (!result || !Array.isArray(result.acknowledged) || result.acknowledged.length !== attempts.length || result.acknowledged.some((index, position) => index !== attempts[position].index) || typeof result.serverDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(result.serverDate)) throw new Error('저장 확인을 받지 못했어요. 기록은 보관 중이에요.')
  return acknowledgeOfflineAttempts(session, result.acknowledged, now, store)
}
