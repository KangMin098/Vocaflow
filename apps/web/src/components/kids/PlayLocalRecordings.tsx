// apps/web/src/components/kids/PlayLocalRecordings.tsx
'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Mic, Play, Trash2 } from 'lucide-react'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { thenAndNow } from '@/lib/play-content/growth'
import { postcardVoiceKey } from '@/lib/play-content/expedition'

export interface PlayLocalClip { id: string; createdAt: number; blob: Blob }
export interface PlayLocalRecordingRecord { childId: string; enabled: boolean; clips: PlayLocalClip[] }
export interface PlayLocalRecordingStore { read: (childId: string) => Promise<PlayLocalRecordingRecord | null>; write: (record: PlayLocalRecordingRecord) => Promise<void> }
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('everyen-play-local-voice', 1)
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('children')) request.result.createObjectStore('children', { keyPath: 'childId' }) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Device storage unavailable'))
  })
}
export const playLocalRecordingStore: PlayLocalRecordingStore = {
  async read(childId) {
    const db = await database()
    try { return await new Promise<PlayLocalRecordingRecord | null>((resolve, reject) => { const tx = db.transaction('children', 'readonly'), request = tx.objectStore('children').get(childId); request.onsuccess = () => resolve(request.result ?? null); request.onerror = () => reject(request.error) }) }
    finally { db.close() }
  },
  async write(record) {
    const db = await database()
    try { await new Promise<void>((resolve, reject) => { const tx = db.transaction('children', 'readwrite'); tx.objectStore('children').put(record); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) }) }
    finally { db.close() }
  },
}
type Context = { childId: string; enabled: boolean; ready: boolean; failed: boolean; clips: PlayLocalClip[]; saveRecording: (url: string) => Promise<boolean>; setEnabled: (enabled: boolean) => Promise<void>; clear: () => Promise<void> }
const LocalRecordings = createContext<Context | null>(null)
export const usePlayLocalRecordings = () => useContext(LocalRecordings)

/** Child-keyed boundary remounts on profile changes; clips never enter a server action or analytics. */
export function PlayLocalRecordingsProvider({ childId, children, store = playLocalRecordingStore, now = Date.now }: { childId: string; children: ReactNode; store?: PlayLocalRecordingStore; now?: () => number }) {
  return <RecordingScope key={childId} childId={childId} store={store} now={now}>{children}</RecordingScope>
}
function RecordingScope({ childId, children, store, now }: { childId: string; children: ReactNode; store: PlayLocalRecordingStore; now: () => number }) {
  const [record, setRecord] = useState<PlayLocalRecordingRecord>({ childId, enabled: false, clips: [] })
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false)
  const current = useRef(record), alive = useRef(true), seen = useRef(new Set<string>())
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const consent = useRef(0)
  const callbacks = useRef({ store, now }); callbacks.current = { store, now }
  useEffect(() => {
    alive.current = true
    let cancelled = false
    void callbacks.current.store.read(childId).then(value => {
      if (cancelled) return
      if (value && value.childId === childId && typeof value.enabled === 'boolean' && Array.isArray(value.clips)) { const safe = { ...value, clips: value.clips.filter(clip => typeof clip.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(clip.id) && Number.isFinite(clip.createdAt) && clip.blob instanceof Blob && clip.blob.type.startsWith('audio/') && clip.blob.size > 0 && clip.blob.size <= 5_000_000).slice(0, 10) }; current.current = safe; setRecord(safe) }
      setReady(true)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; alive.current = false }
  }, [childId])
  const mutate = useCallback((update: (previous: PlayLocalRecordingRecord) => PlayLocalRecordingRecord) => {
    const task = queue.current.catch(() => {}).then(async () => {
      if (!alive.current) return
      const next = update(current.current)
      await callbacks.current.store.write(next)
      current.current = next
      if (alive.current) { setRecord(next); setFailed(false) }
    }).catch(error => { if (alive.current) setFailed(true); throw error })
    queue.current = task
    return task
  }, [])
  const saveRecording = useCallback(async (url: string) => {
    if (!ready || !current.current.enabled || current.current.clips.length >= 10 || seen.current.has(url)) return false
    const permission = consent.current
    try {
      if (!url.startsWith('blob:') || new URL(url.slice(5)).origin !== window.location.origin) return false
      seen.current.add(url)
      const response = await fetch(url)
      const blob = await response.blob()
      if (!alive.current || !blob.type.startsWith('audio/') || !blob.size || blob.size > 5_000_000) return false
      let saved = false
      await mutate(previous => {
        if (!previous.enabled || previous.clips.length >= 10 || permission !== consent.current) return previous
        saved = true
        return { ...previous, clips: [...previous.clips, { id: crypto.randomUUID(), createdAt: callbacks.current.now(), blob }] }
      })
      return saved
    } catch { seen.current.delete(url); if (alive.current) setFailed(true); return false }
  }, [ready, mutate])
  const value: Context = { childId, enabled: record.enabled, clips: record.clips, ready, failed, saveRecording, setEnabled: enabled => { consent.current += 1; return mutate(previous => ({ ...previous, enabled })) }, clear: async () => {
    consent.current += 1
    // 보호자 「지우기」는 이 아이의 기기 목소리 전부 — 탐험 엽서 읽기 녹음 칸도 함께 비운다.
    await mutate(previous => ({ ...previous, clips: [] }))
    await callbacks.current.store.write({ childId: postcardVoiceKey(childId), enabled: false, clips: [] })
  } }
  return <LocalRecordings.Provider value={value}>{children}</LocalRecordings.Provider>
}

function LocalClip({ clip, play, stop }: { clip: PlayLocalClip; play: (src: string) => void; stop: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => { const next = URL.createObjectURL(clip.blob); setUrl(next); return () => { stop(); URL.revokeObjectURL(next) } }, [clip.blob, stop])
  return <button className="kids-button" disabled={!url} aria-label="기기에 보관한 목소리 듣기" onClick={() => { if (url) { stop(); play(url) } }}><Play size={26} />{new Date(clip.createdAt).toLocaleDateString('ko-KR')}</button>
}
/** Only render inside the guardian surface. Opt-in is per child and device, off by default. */
export function PlayLocalRecordingPanel({ play, stop }: { play?: (src: string) => void; stop?: () => void } = {}) {
  const state = usePlayLocalRecordings()
  const device = useKidsAudio()
  const playClip = play ?? device.play, stopClip = stop ?? device.stop
  const [busy, setBusy] = useState(false), [error, setError] = useState(false)
  const sending = useRef(false)
  if (!state) return null
  async function run(action: () => Promise<void>) { if (sending.current) return; sending.current = true; setBusy(true); setError(false); try { await action() } catch { setError(true) } finally { sending.current = false; setBusy(false) } }
  return <section className="kids-guardian-local-voice" aria-label="이 기기의 목소리 보관"><h3><Mic size={24} /> 이 기기의 목소리</h3><p>선택하면 이 자녀의 목소리를 이 브라우저에 최대 10개 보관합니다. 서버로 보내지 않습니다. 브라우저 데이터를 지우면 사라지며 다른 기기와 공유되지 않습니다.</p><label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}><input style={{ width: 44, height: 44, minHeight: 44, flexShrink: 0 }} type="checkbox" checked={state.enabled} disabled={!state.ready || busy} onChange={event => void run(() => state.setEnabled(event.target.checked))} /> 이 자녀의 목소리를 이 기기에 보관</label><p>10개가 차면 추가 보관을 멈춥니다. 탐험 엽서를 읽은 목소리는 곳마다 처음과 최근 두 개만 따로 보관합니다. 보관을 꺼도 기존 목소리는 남고, 아래 지우기는 엽서 목소리까지 모두 지웁니다.</p><PlayThenAndNow clips={state.clips} play={playClip} stop={stopClip} />{state.clips.map(clip => <LocalClip key={clip.id} clip={clip} play={playClip} stop={stopClip} />)}<button className="kids-button" disabled={!state.ready || busy} aria-label="이 자녀의 기기 목소리 모두 지우기" onClick={() => void run(async () => { stopClip(); await state.clear() })}><Trash2 size={24} /> 이 자녀의 기기 목소리 지우기</button>{device.failed && <AudioRecovery onRetry={device.retry} />}{(error || state.failed) && <p role="alert">이 기기의 보관 공간을 사용할 수 없어요. 소리 내어 말하기는 계속할 수 있습니다.</p>}</section>
}

/** 「그때 vs 지금」: 가장 오래된 목소리와 가장 최근 목소리를 나란히 — 아이가 자기 변화를 귀로 듣는다(기기 안에서만). */
export function PlayThenAndNow({ clips, play, stop }: { clips: readonly PlayLocalClip[]; play: (src: string) => void; stop: () => void }) {
  const pair = thenAndNow(clips)
  if (!pair) return null
  return <div className="play-then-now" role="group" aria-label={`그때와 지금 목소리 비교, ${pair.days}일 사이`}>
    <h4>그때 vs 지금 — {pair.days}일 동안 자란 목소리</h4>
    <div className="play-then-now-pair"><span>그때</span><LocalClip clip={pair.then} play={play} stop={stop} /><span>지금</span><LocalClip clip={pair.now} play={play} stop={stop} /></div>
  </div>
}
