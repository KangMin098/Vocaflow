// apps/web/src/lib/play-guardian/voice-lock.ts
// 기기 목소리 보관함 잠금(R64 검수 02). 로그아웃하면 이 기기의 아이 녹음·보호자 칭찬 음성을 잠근다 —
// 잠긴 동안 저장소 읽기는 비어 있고 쓰기는 거절된다(아이 화면 재생·엽서 덮어쓰기 모두 멈춤).
// 잠금은 보호자 재확인 권한을 서버가 확인해 준 뒤에만 푼다(unlockDeviceVoices 호출부 = GuardianReauth).
// 보호자가 「모두 지우기」를 고르면 두 IndexedDB 를 통째로 지운다(이 기기 안의 자료 · 서버 기록과 별개).
export const VOICE_LOCK_KEY = 'everyen-play-voice-lock'
export const DEVICE_VOICE_DATABASES = ['everyen-play-local-voice', 'everyen-play-praise'] as const

export interface VoiceLockStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
function storage(): VoiceLockStorage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

/** 잠겼는가. 저장소를 읽을 수 없으면(사생활 모드 등) 잠그지 않은 것으로 본다 — 그때는 로그아웃 시 지우기를 권한다. */
export function deviceVoicesLocked(store: VoiceLockStorage | null = storage()): boolean {
  try { return store?.getItem(VOICE_LOCK_KEY) === '1' } catch { return false }
}
export function lockDeviceVoices(store: VoiceLockStorage | null = storage()): boolean {
  try { store?.setItem(VOICE_LOCK_KEY, '1'); return store !== null } catch { return false }
}
/** 잠금이 풀리면 열린 보관함이 다시 읽도록 알린다. */
export const VOICE_UNLOCK_EVENT = 'everyen-play-voice-unlock'
export function unlockDeviceVoices(store: VoiceLockStorage | null = storage()): void {
  try { store?.removeItem(VOICE_LOCK_KEY) } catch { /* 읽을 수 없는 저장소 — 잠금도 없다 */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(VOICE_UNLOCK_EVENT))
}

export class DeviceVoicesLocked extends Error { constructor() { super('device_voices_locked') } }

/** 이 기기의 목소리 보관함 두 개를 지운다. 지운 뒤에는 잠글 것이 없으니 잠금도 푼다. */
export async function deleteAllDeviceVoices(factory: Pick<IDBFactory, 'deleteDatabase'> | null = typeof indexedDB === 'undefined' ? null : indexedDB, store: VoiceLockStorage | null = storage()): Promise<void> {
  if (!factory) return
  for (const name of DEVICE_VOICE_DATABASES) {
    await new Promise<void>((resolve, reject) => {
      const request = factory.deleteDatabase(name)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
      // 다른 탭이 열고 있으면 그 탭이 닫힐 때 지워진다 — 기다리지 않고 진행.
      request.onblocked = () => resolve()
    })
  }
  unlockDeviceVoices(store)
}
