// apps/web/src/app/admin/play/PlayStoryAssetIntake.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { parsePlayStoryBrief, storyProductionPlan, type PlayStoryBrief } from '@/lib/play-factory/story-model'
import { track } from '@/lib/analytics/client'

const control = 'min-h-11 min-w-0 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
type ImportedRequest = { value: Record<string, unknown>; brief: PlayStoryBrief }
type IntakeResult = { receipt: { state: 'awaiting_review'; brief_sha256: string; image: object; audio: unknown[] }; replayed: boolean }
export function PlayStoryAssetIntake() {
  const [request, setRequest] = useState<ImportedRequest | null>(null), [image, setImage] = useState<File | null>(null)
  const [audio, setAudio] = useState<(File | null)[]>([null, null, null, null]), [voices, setVoices] = useState(['', '', '', ''])
  const [provenance, setProvenance] = useState('codex_image_generation'), [source, setSource] = useState('')
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [result, setResult] = useState<IntakeResult | null>(null)
  const pending = useRef(false), alive = useRef(true), generation = useRef(0), controller = useRef<AbortController | null>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
  function changed() { generation.current++; setResult(null); setNotice('') }
  async function importRequest(file: File | undefined) {
    if (!file || pending.current) return
    changed(); setRequest(null)
    const current = generation.current
    try {
      if (file.size > 100_000) throw new Error('제작 요청 파일은 100KB 이하여야 합니다.')
      const input: unknown = JSON.parse(await file.text())
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('제작 요청 JSON이 필요합니다.')
      const value = input as Record<string, unknown>
      if (value.schemaVersion !== 1 || value.kind !== 'play_picture_story_request' || value.state !== 'requested' || typeof value.brief_sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.brief_sha256)) throw new Error('관문 검사를 거친 제작 요청 파일이 필요합니다.')
      const brief = parsePlayStoryBrief(value.brief)
      if (alive.current && !pending.current && current === generation.current) { setRequest({ value, brief }); setNotice('제작 요청을 불러왔습니다. 서버가 명세와 현재 낱말 관문을 다시 확인합니다.') }
    } catch (error) { if (alive.current && current === generation.current) setNotice(error instanceof Error ? error.message : '파일을 읽지 못했습니다.') }
  }
  async function submit() {
    if (pending.current) return
    try {
      if (!request) throw new Error('제작 요청 파일을 먼저 불러오세요.')
      if (!image || !/\.(png|webp)$/i.test(image.name) || !image.size || image.size > 12 * 1024 * 1024) throw new Error('12MiB 이하의 PNG 또는 WebP 그림 한 개가 필요합니다.')
      if (!source.trim() || source.trim().length > 500) throw new Error('그림 제작 또는 보유 원천을 1~500자로 기록하세요.')
      if (audio.some(file => !file || !/\.wav$/i.test(file.name) || !file.size || file.size > 4 * 1024 * 1024)) throw new Error('장면마다 4MiB 이하의 WAV 음원 한 개가 필요합니다.')
      if (voices.some(voice => !voice.trim() || voice.trim().length > 200)) throw new Error('각 음원에 사용한 설치된 영어 음성을 1~200자로 기록하세요.')
      const form = new FormData()
      form.append('request', JSON.stringify(request.value))
      form.append('metadata', JSON.stringify({ image: { provenance, source: source.trim() }, audio: storyProductionPlan(request.brief).scenes.map((scene, index) => ({ sceneId: scene.id, transcript: scene.caption, voice: voices[index].trim() })) }))
      form.append('image', image)
      audio.forEach((file, index) => form.append(`audio-${index + 1}`, file!))
      pending.current = true; generation.current++; setBusy(true); setNotice(''); setResult(null); controller.current = new AbortController()
      track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'story_intake' } })
      try {
        const response = await fetch('/api/admin/play/story-assets', { method: 'POST', body: form, signal: controller.current.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || '미디어를 입고하지 못했습니다.')
        if (data.receipt?.state !== 'awaiting_review' || !/^[a-f0-9]{64}$/.test(data.receipt.brief_sha256) || !data.receipt.image || !Array.isArray(data.receipt.audio) || data.receipt.audio.length !== 4 || typeof data.replayed !== 'boolean') throw new Error('입고 영수증을 확인하지 못했습니다.')
        if (alive.current) { setResult(data); setNotice(data.replayed ? '같은 입고 기록을 확인했습니다. 검수·발행 완료가 아닙니다.' : '입고·검수대기입니다. 독립 검수와 미리보기·발행은 아직입니다.') }
      } catch (error) { if (alive.current) setNotice(error instanceof Error ? error.message : '입고 실패') }
      finally { pending.current = false; if (alive.current) setBusy(false) }
    } catch (error) { setNotice(error instanceof Error ? error.message : '입고 파일을 확인하세요.') }
  }
  function downloadReceipt() {
    if (!result || !request) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${request.brief.id}-r${request.brief.revision}-intake.json`
    document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <details className="rounded-xl border border-[var(--bd)] p-4 break-keep">
    <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">그림 이야기 미디어 입고</summary>
    <section aria-label="그림 이야기 미디어 입고" className="mt-3 space-y-4">
      <p className="text-sm text-[var(--t2)]">제작 요청과 실제 그림·음원 파일을 비공개로 입고합니다. 실제 제작자가 로그인해 입고하며 첫 입고 계정이 제작자로 기록됩니다. 입고는 검수·발행이 아니며 학습자 화면에 공개되지 않습니다.</p>
      <fieldset disabled={busy} className="space-y-4"><legend className="sr-only">미디어 입고 자료</legend>
        <label className="grid gap-1">제작 요청 JSON<input aria-label="입고 제작 요청 JSON" className={`${control} w-full`} type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void importRequest(file) }} /></label>
        {request && <p className="text-sm">{request.brief.title} · 개정 {request.brief.revision} · V0 · 네 장면</p>}
        <label className="grid gap-1">그림 PNG·WebP · 최대 12MiB<input aria-label="입고 그림" className={`${control} w-full`} type="file" accept="image/png,image/webp,.png,.webp" onChange={event => { changed(); setImage(event.target.files?.[0] ?? null) }} /></label>
        <label className="grid gap-1">그림 제작 방식<select aria-label="그림 제작 방식" className={control} value={provenance} onChange={event => { changed(); setProvenance(event.target.value) }}><option value="codex_image_generation">Codex 이미지 생성</option><option value="reused_owned_asset">보유 권리가 있는 기존 그림</option></select></label>
        <label className="grid gap-1">그림 원천<input aria-label="그림 원천" className={control} maxLength={500} value={source} onChange={event => { changed(); setSource(event.target.value) }} /></label>
        <div className="grid gap-4 lg:grid-cols-2">{audio.map((_, index) => <fieldset key={index} className="min-w-0 space-y-2 rounded-lg border border-[var(--bd)] p-3"><legend className="px-2">장면 {index + 1}</legend>
          {request && <p className="text-sm">들려줄 말: {storyProductionPlan(request.brief).scenes[index].caption}</p>}
          <label className="grid gap-1">WAV 음원 · 최대 4MiB<input aria-label={`${index + 1}장면 입고 음원`} className={`${control} w-full`} type="file" accept="audio/wav,.wav" onChange={event => { changed(); setAudio(audio.map((file, i) => i === index ? event.target.files?.[0] ?? null : file)) }} /></label>
          <label className="grid gap-1">설치된 영어 음성 이름<input aria-label={`${index + 1}장면 영어 음성`} className={`${control} w-full`} maxLength={200} value={voices[index]} onChange={event => { changed(); setVoices(voices.map((voice, i) => i === index ? event.target.value : voice)) }} /></label>
        </fieldset>)}</div>
        <button type="button" className={control} onClick={() => void submit()}>미디어 입고·검수 대기</button>
      </fieldset>
      <p role="status" aria-live="polite" className="min-h-6 text-sm">{busy ? '실제 파일과 명세를 확인하고 입고하고 있습니다.' : notice}</p>
      {result && request && <div className="space-y-2"><p aria-label="입고 명세 SHA-256" className="break-all font-mono text-xs">SHA-256 {result.receipt.brief_sha256}</p><div className="flex flex-wrap gap-2"><button type="button" className={control} onClick={downloadReceipt}>입고 영수증 내려받기</button><a className={control} href={`/admin/quality/judge?${new URLSearchParams({ story: request.brief.id, storyRevision: String(request.brief.revision), storyHash: result.receipt.brief_sha256 })}`}>독립 내용 검수로 이동</a></div></div>}
    </section>
  </details>
}
