// apps/web/src/components/kids/PlayPraiseVoice.tsx
'use client'
// 보호자 목소리 칭찬(설계 A5): 보호자가 10초 칭찬을 녹음해 두면, 아이가 코스를 마친 화면에서 그 목소리를 듣는다.
// 녹음은 이 기기(IndexedDB)에만 두고 서버·분석으로 보내지 않는다. 근거: 부모 참여가 학습 지속에 효과(PLAY_GROWTH_DESIGN §4·§6).
import { useEffect, useRef, useState } from 'react'
import { Heart, Mic, Square, Trash2 } from 'lucide-react'
import { useVoiceRecorder } from './useVoiceRecorder'
import { DeviceVoicesLocked, deviceVoicesLocked } from '@/lib/play-guardian/voice-lock'

export const PRAISE_MAX_MS = 10_000
export interface PraiseClip { childId: string; createdAt: number; blob: Blob }
export interface PraiseStore { read: (childId: string) => Promise<PraiseClip | null>; write: (clip: PraiseClip) => Promise<void>; remove: (childId: string) => Promise<void> }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('everyen-play-praise', 1)
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('praise')) request.result.createObjectStore('praise', { keyPath: 'childId' }) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try { return await new Promise<T>((resolve, reject) => { const request = act(db.transaction('praise', mode).objectStore('praise')); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) }) }
  finally { db.close() }
}
/** 로그아웃 뒤 잠긴 보관함(R64 검수 02)에서는 읽기 비어 있음 · 쓰기/지우기 거절. */
export const praiseStore: PraiseStore = {
  read: async childId => { if (deviceVoicesLocked()) return null; const clip = await run<PraiseClip | undefined>('readonly', store => store.get(childId)); return clip && clip.blob instanceof Blob && clip.blob.type.startsWith('audio/') ? clip : null },
  write: async clip => { if (deviceVoicesLocked()) throw new DeviceVoicesLocked(); await run('readwrite', store => store.put(clip)) },
  remove: async childId => { if (deviceVoicesLocked()) throw new DeviceVoicesLocked(); await run('readwrite', store => store.delete(childId)) },
}

/** 보호자 화면: 녹음(최대 10초 — 저절로 멈춤) · 들어 보기 · 지우기. */
export function PlayPraiseRecorder({ childId, store = praiseStore, now = Date.now }: { childId: string; store?: PraiseStore; now?: () => number }) {
  const voice = useVoiceRecorder()
  const [clip, setClip] = useState<PraiseClip | null>(null), [failed, setFailed] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const saved = useRef<string | null>(null)
  useEffect(() => { let alive = true; void store.read(childId).then(value => { if (alive) setClip(value) }).catch(() => { if (alive) setFailed(true) }); return () => { alive = false } }, [childId, store])
  useEffect(() => { if (!clip) { setUrl(null); return } const next = URL.createObjectURL(clip.blob); setUrl(next); return () => URL.revokeObjectURL(next) }, [clip])
  const { status, recording, stopRecording } = voice
  useEffect(() => { if (status !== 'recording') return; const timer = setTimeout(stopRecording, PRAISE_MAX_MS); return () => clearTimeout(timer) }, [status, stopRecording])
  useEffect(() => {
    if (status !== 'ready' || !recording || saved.current === recording) return
    saved.current = recording
    void fetch(recording).then(response => response.blob()).then(async blob => {
      if (!blob.type.startsWith('audio/') || !blob.size) return
      const next = { childId, createdAt: now(), blob }
      await store.write(next); setClip(next); setFailed(false)
    }).catch(() => setFailed(true))
  }, [status, recording, childId, store, now])
  const busy = status === 'requesting' || status === 'finalizing'
  return <section id="play-praise-voice" className="play-praise-recorder" aria-label="보호자 목소리 칭찬">
    <h3><Heart aria-hidden size={24} /> 보호자 목소리 칭찬</h3>
    <p>아이가 코스를 마치면 들려줄 칭찬을 10초 안으로 녹음해 주세요. 결과보다 노력을 칭찬해 주세요(예: 「끝까지 들었구나, 멋지다!」). 이 기기에만 저장합니다.</p>
    <div className="play-praise-tools">
      <button type="button" className="kids-button" disabled={busy} aria-busy={busy} onClick={() => status === 'recording' ? stopRecording() : void voice.start()}>
        {status === 'recording' ? <><Square aria-hidden /> 녹음 끝내기</> : <><Mic aria-hidden /> {clip ? '다시 녹음' : '칭찬 녹음'}</>}
      </button>
      {url && <audio controls src={url} aria-label="녹음한 칭찬 듣기" />}
      {clip && <button type="button" className="kids-button" onClick={() => void store.remove(childId).then(() => setClip(null)).catch(() => setFailed(true))}><Trash2 aria-hidden /> 지우기</button>}
    </div>
    {status === 'unavailable' && <p role="status">마이크를 쓸 수 없어요. 기기 설정에서 마이크를 허용해 주세요.</p>}
    {failed && <p role="alert">이 기기에 저장하지 못했어요. 다시 시도해 주세요.</p>}
  </section>
}

/** 완료 화면: 보호자 칭찬이 있으면 하트 단추로 듣는다(아이가 직접 눌러 듣는다 — 자동 재생하지 않음). */
export function PlayPraiseButton({ childId, play, store = praiseStore }: { childId: string; play: (src: string) => void; store?: PraiseStore }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true, made: string | null = null
    void store.read(childId).then(clip => { if (alive && clip) { made = URL.createObjectURL(clip.blob); setUrl(made) } }).catch(() => {})
    return () => { alive = false; if (made) URL.revokeObjectURL(made) }
  }, [childId, store])
  if (!url) return null
  return <button type="button" className="kids-button kids-complete-choice play-praise-button" data-destination="praise" aria-label="보호자 칭찬 듣기" onClick={() => play(url)}><Heart size={40} fill="currentColor" aria-hidden /></button>
}
