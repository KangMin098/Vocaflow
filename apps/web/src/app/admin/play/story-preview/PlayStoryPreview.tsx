// apps/web/src/app/admin/play/story-preview/PlayStoryPreview.tsx
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { PlayStoryTheater } from '@/components/kids/PlayStoryTheater'
import { AudioRecovery } from '@/components/kids/AudioRecovery'
import type { PlayStory } from '@/lib/play-content/stories'
import type { PlayStoryAssetLocator, PlayStoryAssetReceipt } from '@/lib/play-factory/story-assets'
import { track } from '@/lib/analytics/client'
import './story-preview.css'

type Orientation = 'landscape' | 'portrait'
type Bundle = { receipt: PlayStoryAssetReceipt; receiptHash: string; reviewSetHash: string; orientations: Record<Orientation, boolean>; previews: unknown[] }
const control = 'min-h-11 min-w-0 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
function viewport() { return { width: window.innerWidth, height: window.innerHeight } }
function direction(value: ReturnType<typeof viewport>): Orientation { return value.width > value.height ? 'landscape' : 'portrait' }
/** Exact private media and the existing learner theater. No learning writes or voice upload. */
export function PlayStoryPreview({ locator }: { locator: PlayStoryAssetLocator }) {
  const [bundle, setBundle] = useState<Bundle | null>(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState('')
  const [show, setShow] = useState(false), [played, setPlayed] = useState<string[]>([]), [repeated, setRepeated] = useState(false), [returned, setReturned] = useState(false)
  const [invalid, setInvalid] = useState(false), [captureBusy, setCaptureBusy] = useState(false), [failed, setFailed] = useState<string | null>(null)
  const [imageReady, setImageReady] = useState(false)
  const [notes, setNotes] = useState(''), [attest, setAttest] = useState(false)
  const pending = useRef(false), alive = useRef(true), captureLock = useRef(false), currentAudio = useRef<HTMLAudioElement | null>(null)
  const request = useRef<AbortController | null>(null), startButton = useRef<HTMLButtonElement | null>(null), returnFocus = useRef(false)
  const dialog = useRef<HTMLDivElement | null>(null)
  const startViewport = useRef<ReturnType<typeof viewport> | null>(null), invalidRef = useRef(false), shown = useRef(false)
  const imageReadyRef = useRef(false)
  const query = new URLSearchParams({ id: locator.id, revision: String(locator.revision), briefHash: locator.briefHash }).toString()
  const stop = useCallback(() => { const audio = currentAudio.current; currentAudio.current = null; if (audio) { audio.onended = null; audio.onerror = null; audio.pause() } }, [])
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.abort(); stop() } }, [stop])
  useEffect(() => {
    const resized = () => { if (shown.current && startViewport.current && direction(viewport()) !== direction(startViewport.current)) { invalidRef.current = true; setInvalid(true); stop() } }
    const hidden = () => { if (document.visibilityState === 'hidden') stop() }
    window.addEventListener('resize', resized); document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', stop)
    return () => { window.removeEventListener('resize', resized); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', stop) }
  }, [stop])
  useEffect(() => { if (!show && returnFocus.current) { returnFocus.current = false; startButton.current?.focus() } }, [show])
  const capture = useCallback((value: boolean) => { captureLock.current = value; setCaptureBusy(value) }, [])
  const exit = useCallback(() => {
    if (captureLock.current) return
    stop(); shown.current = false; returnFocus.current = true; setShow(false); setReturned(true); setFailed(null)
  }, [stop])
  useEffect(() => {
    if (!show) return
    const previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); exit() }
      if (event.key === 'Tab') {
        const controls = [...(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])].filter(button => button.getClientRects().length > 0)
        const first = controls[0], last = controls[controls.length - 1]
        if (first && (!dialog.current?.contains(document.activeElement) || event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
      }
    }
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('keydown', escape); document.body.style.overflow = previousOverflow }
  }, [show, exit])
  async function play(src: string) {
    if (!alive.current || !shown.current || invalidRef.current || document.visibilityState === 'hidden') return
    stop(); setFailed(null)
    let audio: HTMLAudioElement
    try { audio = new Audio(src) } catch { setFailed(src); return }
    currentAudio.current = audio
    audio.onended = () => {
      if (currentAudio.current !== audio || !alive.current || invalidRef.current || !imageReadyRef.current) return
      const index = Number(new URL(src, window.location.origin).searchParams.get('file')?.replace('scene-', '')) - 1
      const id = bundle?.receipt.request.scenes[index]?.id
      if (id) setPlayed(previous => previous.includes(id) ? previous : [...previous, id])
      stop()
    }
    const fail = () => { if (currentAudio.current === audio && alive.current) { stop(); setFailed(src) } }
    audio.onerror = fail
    try { await audio.play() } catch { fail() }
  }
  async function load() {
    if (pending.current) return
    pending.current = true; setBusy(true); setNotice(''); setBundle(null); setPlayed([]); setRepeated(false); setReturned(false); setAttest(false)
    request.current = new AbortController()
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'preview' } })
    try {
      const response = await fetch(`/api/admin/play/story-preview?${query}`, { cache: 'no-store', signal: request.current.signal }), data = await response.json()
      if (!response.ok) throw new Error(data.error || '검수된 개정을 읽지 못했습니다.')
      if (!/^[a-f0-9]{64}$/.test(data.receiptHash) || !/^[a-f0-9]{64}$/.test(data.reviewSetHash) || data.receipt?.request?.scenes?.length !== 4 || !data.orientations) throw new Error('현재 검수·파일 해시를 확인하지 못했습니다.')
      if (alive.current) { setBundle(data); setNotice('같은 방향을 유지해 네 음원 끝까지 듣기·따라 말하기·복귀를 확인하세요.') }
    } catch (error) { if (alive.current) setNotice(error instanceof Error ? error.message : '조회 실패') }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  function start() {
    if (!bundle || pending.current || captureLock.current) return
    stop(); startViewport.current = viewport(); invalidRef.current = false; imageReadyRef.current = false; shown.current = true
    setPlayed([]); setRepeated(false); setReturned(false); setInvalid(false); setFailed(null); setImageReady(false); setAttest(false); setShow(true)
  }
  const complete = !!bundle && imageReady && bundle.receipt.request.scenes.every(scene => played.includes(scene.id)) && repeated && returned && !invalid
  async function save() {
    if (pending.current || captureLock.current || !complete || !attest || !startViewport.current || notes.trim().length < 20) return
    if (direction(viewport()) !== direction(startViewport.current)) { invalidRef.current = true; setInvalid(true); setNotice('방향이 바뀌었습니다. 현재 방향으로 처음부터 다시 확인하세요.'); return }
    pending.current = true; setBusy(true); setNotice(''); request.current = new AbortController()
    try {
      const scenes = bundle!.receipt.request.scenes.map(scene => scene.id)
      const response = await fetch('/api/admin/play/story-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: request.current.signal, body: JSON.stringify({ ...locator, receiptHash: bundle!.receiptHash, reviewSetHash: bundle!.reviewSetHash, orientation: direction(startViewport.current), engine: 'webkit', viewport: startViewport.current, scenes, audio: scenes, repeat: true, returned: true, notes: notes.trim() }) }), data = await response.json()
      if (!response.ok) throw new Error(data.error || '미리보기 기록을 저장하지 못했습니다.')
      if (!data.orientations || typeof data.replayed !== 'boolean') throw new Error('미리보기 저장 결과를 확인하지 못했습니다.')
      if (alive.current) { setBundle(previous => previous ? { ...previous, orientations: data.orientations } : null); setNotice(`${data.replayed ? '같은 확인 기록입니다.' : '현재 해시의 방향별 확인 기록을 보존했습니다.'} 운영 발행·학습자 연결은 아직입니다.`) }
    } catch (error) { if (alive.current) setNotice(error instanceof Error ? error.message : '저장 실패') }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  const story: PlayStory | null = bundle ? { id: bundle.receipt.request.brief.id, title: bundle.receipt.request.brief.title, image: `/api/admin/play/story-review?${query}&file=image`, columns: 2, rows: 2, scenes: bundle.receipt.request.scenes.map((scene, index) => ({ ...scene, motion: 'none', words: [], audio: `/api/admin/play/story-review?${query}&file=scene-${index + 1}` })) } : null
  return <section className="space-y-4 break-keep" aria-label="이야기 패드 미리보기 작업대">
    <h1 className="text-xl font-semibold">everyEn Play · 이야기 패드 미리보기</h1>
    <p className="text-sm">내용 검수된 개정의 실제 극장을 확인합니다. 학습 기록·별·숙달과 녹음 파일을 서버에 저장하지 않습니다.</p>
    <button type="button" className={control} disabled={busy || show} onClick={() => void load()}>현재 검수와 미리보기 기록 불러오기</button>
    <p role="status" aria-live="polite">{busy ? '현재 해시와 확인 기록을 처리하고 있습니다.' : notice}</p>
    {bundle && <><p>{bundle.receipt.request.brief.title} · 제작 개정 {bundle.receipt.request.brief.revision}</p><p className="break-all text-xs font-mono">영수증 SHA-256 {bundle.receiptHash}<br />검수 묶음 SHA-256 {bundle.reviewSetHash}</p>
      <p aria-label="현재 방향별 확인">가로: {bundle.orientations.landscape ? '확인 기록 있음' : '대기'} · 세로: {bundle.orientations.portrait ? '확인 기록 있음' : '대기'}</p>
      <button ref={startButton} type="button" className={control} disabled={busy || show} onClick={start}>실제 이야기 미리보기 시작</button>
      <p aria-label="이번 미리보기 진행">음원 끝까지 {played.length}/4 · 따라 말하기 {repeated ? '확인' : '대기'} · 복귀 {returned ? '확인' : '대기'}</p>
      {invalid && <p role="alert">방향이 바뀌어 이 실행은 저장할 수 없습니다. 현재 방향으로 미리보기를 처음부터 다시 시작하세요.</p>}
      <fieldset disabled={busy || show} className="space-y-3"><legend className="font-semibold">방향별 확인 기록</legend>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={attest} onChange={event => setAttest(event.target.checked)} />iPad WebKit에서 직접 확인했습니다. 이 기록은 작업자 확인이며 브라우저 자동 증명은 아닙니다.</label>
        <label className="grid gap-1">관찰한 동작·확인 근거<textarea className={`${control} min-h-24 w-full`} minLength={20} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} /></label>
        <button type="button" className={control} disabled={!complete || !attest || notes.trim().length < 20} onClick={() => void save()}>현재 방향의 미리보기 확인 저장</button>
      </fieldset>
    </>}
    {show && story && <div ref={dialog} className="kids-root play-private-preview" role="dialog" aria-modal="true" aria-label="검수한 이야기 실제 극장">
      <header className="play-private-preview-header"><span className="kids-sr">관리자 미리보기 · 글자 없이 듣고 따라 말하기</span><button type="button" autoFocus className="kids-button" aria-label="이야기 미리보기에서 작업대로 복귀" disabled={captureBusy} onClick={exit}><X size={32} /></button></header>
      {invalid ? <p role="alert">방향이 바뀌었습니다. 작업대로 복귀해 현재 방향으로 다시 시작하세요.</p> : <PlayStoryTheater story={story} captionWordPlayback={false} play={src => { void play(src) }} stop={stop} onExit={exit} onCaptureChange={capture} onRepeatInteraction={() => setRepeated(true)} onImageReady={ready => { imageReadyRef.current = ready; setImageReady(ready); if (!ready) setPlayed([]) }} />}
      {failed && <AudioRecovery onRetry={() => play(failed)} />}
    </div>}
  </section>
}
