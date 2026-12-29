// apps/web/src/components/kids/PlayLocalRecordings.tsx
'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Mic, Play, Trash2 } from 'lucide-react'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { thenAndNow } from '@/lib/play-content/growth'
import { postcardVoiceKey } from '@/lib/play-content/expedition'
import { validCoursePair, type OutputConfirmations } from '@/lib/play-content/output-confirmations'
import { confirmPlayOutput, playOutputConfirmed } from '@/app/kids/_data/output-confirmation-actions'
import { DeviceVoicesLocked, deviceVoicesLocked, VOICE_UNLOCK_EVENT } from '@/lib/play-guardian/voice-lock'

/** 기본 「들었어요」 포트 — 서버 동작(보호자 소유 확인)으로 확인 표시만 보낸다. 소리·blob 은 보내지 않는다. 목록은 보호자 화면에서 쓰지 않는다. */
export const serverOutputConfirmations: OutputConfirmations = {
  async confirm(entry) { await confirmPlayOutput(entry.childId, entry.clipId, entry.activityId, entry.word, entry.courseId && entry.revision ? { courseId: entry.courseId, revision: entry.revision } : undefined); return entry },
  isConfirmed: (childId, clipId) => playOutputConfirmed(childId, clipId),
  async list() { return [] },
}

/** activityId·word 는 2026-12-14 추가(선택) — 옛 클립은 없다. 보호자 「들었어요」는 이 둘이 있는 클립에만 붙는다. */
/** courseId·revision 은 2026-12-14 승인 ③ 뒤 추가(선택) — 보호자 「들었어요」를 그 코스·개정의 영수증에만 맞춘다. */
export interface PlayLocalClip { id: string; createdAt: number; blob: Blob; activityId?: string; word?: string; courseId?: string; revision?: string }
export interface PlayClipMeta { activityId: string; word?: string; courseId?: string; revision?: string }
const safeMeta = (meta?: PlayClipMeta): Partial<PlayClipMeta> => meta && /^[a-zA-Z0-9:_-]{1,120}$/.test(meta.activityId) ? { activityId: meta.activityId, ...(meta.word && /^[a-zA-Z' -]{1,40}$/.test(meta.word) ? { word: meta.word } : {}), ...(meta.courseId && meta.revision && validCoursePair({ courseId: meta.courseId, revision: meta.revision }) ? { courseId: meta.courseId, revision: meta.revision } : {}) } : {}

/** 지금 코스(코스 재생기가 준다). 코스 밖(자유 활동·사전 등)에서는 null — 클립에 코스를 붙이지 않는다. */
const ClipCourse = createContext<{ courseId: string; revision: string } | null>(null)
export function PlayClipCourseProvider({ courseId, revision, children }: { courseId: string; revision: string; children: ReactNode }) {
  const value = useMemo(() => ({ courseId, revision }), [courseId, revision])
  return <ClipCourse.Provider value={value}>{children}</ClipCourse.Provider>
}
export function usePlayClipCourse() { return useContext(ClipCourse) }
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
/** 로그아웃 뒤 잠긴 보관함(R64 검수 02): 읽기는 비어 있고 쓰기는 거절 — 보호자 재확인 뒤 잠금이 풀린다. */
export const playLocalRecordingStore: PlayLocalRecordingStore = {
  async read(childId) {
    if (deviceVoicesLocked()) return null
    const db = await database()
    try { return await new Promise<PlayLocalRecordingRecord | null>((resolve, reject) => { const tx = db.transaction('children', 'readonly'), request = tx.objectStore('children').get(childId); request.onsuccess = () => resolve(request.result ?? null); request.onerror = () => reject(request.error) }) }
    finally { db.close() }
  },
  async write(record) {
    if (deviceVoicesLocked()) throw new DeviceVoicesLocked()
    const db = await database()
    try { await new Promise<void>((resolve, reject) => { const tx = db.transaction('children', 'readwrite'); tx.objectStore('children').put(record); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) }) }
    finally { db.close() }
  },
}
type Context = { childId: string; enabled: boolean; ready: boolean; failed: boolean; clips: PlayLocalClip[]; saveRecording: (url: string, meta?: PlayClipMeta) => Promise<boolean>; setEnabled: (enabled: boolean) => Promise<void>; clear: () => Promise<void> }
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
  // 보호자 재확인으로 잠금이 풀리면 다시 읽는다(R64 검수 02).
  const [reread, setReread] = useState(0)
  useEffect(() => { const again = () => setReread(value => value + 1); window.addEventListener(VOICE_UNLOCK_EVENT, again); return () => window.removeEventListener(VOICE_UNLOCK_EVENT, again) }, [])
  useEffect(() => {
    alive.current = true
    let cancelled = false
    void callbacks.current.store.read(childId).then(value => {
      if (cancelled) return
      if (value && value.childId === childId && typeof value.enabled === 'boolean' && Array.isArray(value.clips)) { const safe = { ...value, clips: value.clips.filter(clip => typeof clip.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(clip.id) && Number.isFinite(clip.createdAt) && clip.blob instanceof Blob && clip.blob.type.startsWith('audio/') && clip.blob.size > 0 && clip.blob.size <= 5_000_000).map(clip => ({ ...clip, activityId: typeof clip.activityId === 'string' ? clip.activityId : undefined, word: typeof clip.word === 'string' ? clip.word : undefined, ...(typeof clip.courseId === 'string' && typeof clip.revision === 'string' && validCoursePair({ courseId: clip.courseId, revision: clip.revision }) ? { courseId: clip.courseId, revision: clip.revision } : { courseId: undefined, revision: undefined }) })).slice(0, 10) }; current.current = safe; setRecord(safe) }
      setReady(true)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; alive.current = false }
  }, [childId, reread])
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
  const saveRecording = useCallback(async (url: string, meta?: PlayClipMeta) => {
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
        return { ...previous, clips: [...previous.clips, { id: crypto.randomUUID(), createdAt: callbacks.current.now(), blob, ...safeMeta(meta) }] }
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

/** 보호자 「들었어요」 — 소리는 기기에 남고 확인 표시(자녀·활동·낱말·시각)만 포트로 간다. 비교·점수 없음. */
export function PlayHeardButton({ childId, clip, confirmations }: { childId: string; clip: PlayLocalClip; confirmations: OutputConfirmations }) {
  const [done, setDone] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => { let live = true; void confirmations.isConfirmed(childId, clip.id).then(value => { if (live) setDone(value) }).catch(() => {}); return () => { live = false } }, [childId, clip.id, confirmations])
  if (!clip.activityId) return null
  return <button type="button" className="kids-button" aria-pressed={done} disabled={done || busy} aria-label={done ? '들었다고 표시했어요' : '아이가 한 말을 들었어요'} onClick={async () => {
    setBusy(true)
    try { await confirmations.confirm({ childId, clipId: clip.id, activityId: clip.activityId!, ...(clip.courseId && clip.revision ? { courseId: clip.courseId, revision: clip.revision } : {}), word: clip.word, at: new Date().toISOString() }); setDone(true) } catch { /* 확인은 선택 — 실패해도 불이익 없음 */ } finally { setBusy(false) }
  }}><Check size={24} />{done ? '들었어요 ✓' : '들었어요'}</button>
}

function LocalClip({ clip, play, stop }: { clip: PlayLocalClip; play: (src: string) => void; stop: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => { const next = URL.createObjectURL(clip.blob); setUrl(next); return () => { stop(); URL.revokeObjectURL(next) } }, [clip.blob, stop])
  return <button className="kids-button" disabled={!url} lang="en" aria-label="Hear my saved voice" onClick={() => { if (url) { stop(); play(url) } }}><Play size={26} />{new Date(clip.createdAt).toLocaleDateString('ko-KR')}</button>
}
/** Only render inside the guardian surface. Opt-in is per child and device, off by default. */
export function PlayLocalRecordingPanel({ play, stop, confirmations = serverOutputConfirmations }: { play?: (src: string) => void; stop?: () => void; confirmations?: OutputConfirmations } = {}) {
  const state = usePlayLocalRecordings()
  const device = useKidsAudio()
  const playClip = play ?? device.play, stopClip = stop ?? device.stop
  const [busy, setBusy] = useState(false), [error, setError] = useState(false)
  const sending = useRef(false)
  if (!state) return null
  async function run(action: () => Promise<void>) { if (sending.current) return; sending.current = true; setBusy(true); setError(false); try { await action() } catch { setError(true) } finally { sending.current = false; setBusy(false) } }
  return <section className="kids-guardian-local-voice" aria-label="이 기기의 목소리 보관"><h3><Mic size={24} /> 이 기기의 목소리</h3><p>선택하면 이 자녀의 목소리를 이 브라우저에 최대 10개 보관합니다. 서버로 보내지 않습니다. 브라우저 데이터를 지우면 사라지며 다른 기기와 공유되지 않습니다.</p><label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}><input style={{ width: 44, height: 44, minHeight: 44, flexShrink: 0 }} type="checkbox" checked={state.enabled} disabled={!state.ready || busy} onChange={event => void run(() => state.setEnabled(event.target.checked))} /> 이 자녀의 목소리를 이 기기에 보관</label><p>10개가 차면 추가 보관을 멈춥니다. 탐험 엽서를 읽은 목소리는 곳마다 처음과 최근 두 개만 따로 보관합니다. 보관을 꺼도 기존 목소리는 남고, 아래 지우기는 엽서 목소리까지 모두 지웁니다.</p><PlayThenAndNow clips={state.clips} play={playClip} stop={stopClip} />{state.clips.map(clip => <div key={clip.id} className="play-local-clip-row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><LocalClip clip={clip} play={playClip} stop={stopClip} />{clip.word && <span lang="en">{clip.word}</span>}<PlayHeardButton childId={state.childId} clip={clip} confirmations={confirmations} /></div>)}<button className="kids-button" disabled={!state.ready || busy} aria-label="이 자녀의 기기 목소리 모두 지우기" onClick={() => void run(async () => { stopClip(); await state.clear() })}><Trash2 size={24} /> 이 자녀의 기기 목소리 지우기</button>{device.failed && <AudioRecovery onRetry={device.retry} />}{(error || state.failed) && <p role="alert">이 기기의 보관 공간을 사용할 수 없어요. 소리 내어 말하기는 계속할 수 있습니다.</p>}</section>
}

/** 「그때 vs 지금」: 가장 오래된 목소리와 가장 최근 목소리를 나란히 — 아이가 자기 변화를 귀로 듣는다(기기 안에서만). 아이 화면(탐험 엽서)에도 나오므로 영어(R9). */
export function PlayThenAndNow({ clips, play, stop }: { clips: readonly PlayLocalClip[]; play: (src: string) => void; stop: () => void }) {
  const pair = thenAndNow(clips)
  if (!pair) return null
  return <div className="play-then-now" role="group" lang="en" aria-label={`My voice then and now, ${pair.days} ${pair.days === 1 ? 'day' : 'days'} apart`}>
    <h4>Then vs now — my voice grew in {pair.days} {pair.days === 1 ? 'day' : 'days'}</h4>
    <div className="play-then-now-pair"><span>Then</span><LocalClip clip={pair.then} play={play} stop={stop} /><span>Now</span><LocalClip clip={pair.now} play={play} stop={stop} /></div>
  </div>
}
