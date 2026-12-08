// apps/web/src/app/admin/play/PlayStoryRequests.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { PLAY_STORIES } from '@/lib/play-content/stories'
import { parsePlayStoryBrief, storyBriefFromExisting, type PlayStoryBrief } from '@/lib/play-factory/story-model'
import { track } from '@/lib/analytics/client'

const control = 'min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const emptyBrief = (): PlayStoryBrief => ({ id: '', revision: 1, title: '', vLevel: 0, scenes: Array.from({ length: 4 }, () => ({ description: '', words: [] })) })
function download(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename
  document.body.append(anchor); anchor.click(); anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function PlayStoryRequests() {
  const [brief, setBrief] = useState<PlayStoryBrief>(emptyBrief), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false)
  const [requestHash, setRequestHash] = useState<string | null>(null)
  const pending = useRef(false), controller = useRef<AbortController | null>(null), alive = useRef(true), fileRead = useRef(0)
  useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
  function change(next: PlayStoryBrief) { fileRead.current++; setBrief(next); setNotice(''); setRequestHash(null) }
  function editScene(index: number, next: Partial<PlayStoryBrief['scenes'][number]>) { change({ ...brief, scenes: brief.scenes.map((scene, i) => i === index ? { ...scene, ...next } : scene) }) }
  function saveBrief() {
    try { const parsed = parsePlayStoryBrief(brief); download({ schemaVersion: 1, kind: 'play_picture_story_brief', brief: parsed }, `${parsed.id}-r${parsed.revision}-brief.json`); setNotice('명세 파일을 내렸습니다. 서버 저장이나 낱말 관문 통과가 아닙니다.') }
    catch (error) { setNotice(error instanceof Error ? error.message : '명세를 확인하세요.') }
  }
  async function loadBrief(file: File | undefined) {
    if (!file || pending.current) return
    const generation = ++fileRead.current
    try {
      if (file.size > 100_000) throw new Error('명세 파일은 100KB 이하여야 합니다.')
      const input = JSON.parse(await file.text())
      if (input.schemaVersion !== 1 || !['play_picture_story_brief', 'play_picture_story_request'].includes(input.kind)) throw new Error('이야기 명세 또는 제작 요청 파일이 필요합니다.')
      const parsed = parsePlayStoryBrief(input.brief)
      if (alive.current && !pending.current && generation === fileRead.current) { change(parsed); setNotice('명세를 불러왔습니다. 현재 낱말 적합성은 제작 요청 때 다시 확인합니다.') }
    } catch (error) { if (alive.current && generation === fileRead.current) setNotice(error instanceof Error ? error.message : '파일을 읽지 못했습니다.') }
  }
  async function requestProduction() {
    if (pending.current) return
    let parsed: PlayStoryBrief
    try { parsed = parsePlayStoryBrief(brief) } catch (error) { setNotice(error instanceof Error ? error.message : '명세를 확인하세요.'); return }
    pending.current = true; fileRead.current++; setBusy(true); setNotice(''); setRequestHash(null)
    controller.current = new AbortController()
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'story_request' } })
    try {
      const response = await fetch('/api/admin/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'story_request', brief: parsed }), signal: controller.current.signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || '제작 요청을 만들지 못했습니다.')
      if (data.request?.kind !== 'play_picture_story_request' || data.request.state !== 'requested' || !/^[a-f0-9]{64}$/.test(data.request.brief_sha256)) throw new Error('제작 요청 응답을 확인하지 못했습니다.')
      if (alive.current) { download(data.request, `${parsed.id}-r${parsed.revision}-request.json`); setRequestHash(data.request.brief_sha256); setNotice('현재 V0·kid_safe 관문을 확인하고 제작 요청을 내렸습니다. 실제 그림·음원 생성과 검수·발행은 아직입니다.') }
    } catch (error) { if (alive.current) setNotice(error instanceof Error ? error.message : '요청 실패') }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <details className="rounded-xl border border-[var(--bd)] p-4 break-keep">
    <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">그림 이야기 제작 요청</summary>
    <section className="mt-3 space-y-4" aria-label="그림 이야기 제작 요청">
      <p className="text-sm text-[var(--t2)]">네 장면의 그림 설명과 들려줄 낱말을 정합니다. 제작 요청은 실제 파일 생성·서버 저장·검수·발행이 아닙니다.</p>
      <fieldset disabled={busy} className="space-y-4"><legend className="sr-only">이야기 명세</legend>
        <div className="flex flex-wrap items-end gap-3"><label className="grid gap-1">시범 명세 불러오기<select className={control} aria-label="시범 명세 불러오기" value="" onChange={event => { const story = PLAY_STORIES.find(item => item.id === event.target.value); change(story ? storyBriefFromExisting(story) : emptyBrief()) }}><option value="">선택하세요</option><option value="new">새 이야기</option>{PLAY_STORIES.map(story => <option key={story.id} value={story.id}>{story.title}</option>)}</select></label>
        <label className="grid min-w-0 gap-1">명세 파일 불러오기<input className={`${control} w-full max-w-full`} type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void loadBrief(file) }} /></label></div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="grid min-w-0 gap-1">이야기 ID<input className={`${control} w-full`} value={brief.id} maxLength={80} onChange={event => change({ ...brief, id: event.target.value })} /></label><label className="grid min-w-0 gap-1">제목<input className={`${control} w-full`} value={brief.title} maxLength={100} onChange={event => change({ ...brief, title: event.target.value })} /></label><label className="grid min-w-0 gap-1">제작 개정<input className={`${control} w-full`} type="number" min={1} max={9999} value={brief.revision} onChange={event => change({ ...brief, revision: Number(event.target.value) })} /></label></div>
        <p className="text-sm text-[var(--t2)]">V0 · 2×2 그림 · 왼쪽 위부터 오른쪽 아래 순서. 소리는 각 장면의 낱말 순서로 만들며 점수·숙달을 기록하지 않습니다.</p>
        <div className="grid gap-4 lg:grid-cols-2">{brief.scenes.map((scene, index) => <fieldset key={index} className="min-w-0 space-y-2 rounded-lg border border-[var(--bd)] p-3"><legend className="px-2 font-semibold">장면 {index + 1}</legend><label className="grid gap-1">그림 설명<textarea className={`${control} min-h-28 w-full`} aria-label={`${index + 1}장면 그림 설명`} maxLength={800} value={scene.description} onChange={event => editScene(index, { description: event.target.value })} /></label><label className="grid gap-1">낱말 1~4개 · 쉼표로 구분<input className={`${control} w-full`} aria-label={`${index + 1}장면 낱말`} value={scene.words.join(',')} onChange={event => editScene(index, { words: event.target.value.split(',').map(word => word.trim()) })} /></label></fieldset>)}</div>
        <div className="flex flex-wrap gap-3"><button type="button" className={control} onClick={saveBrief}>명세 내려받기</button><button type="button" className={control} onClick={() => void requestProduction()}>관문 검사·제작 요청 내려받기</button></div>
      </fieldset>
      <p role="status" aria-live="polite" className="min-h-6 text-sm">{busy ? '현재 안전 낱말을 확인하고 있어요.' : notice}</p>
      {requestHash && <p className="break-all font-mono text-xs" aria-label="제작 명세 SHA-256">SHA-256 {requestHash}</p>}
    </section>
  </details>
}
