// apps/web/src/app/admin/quality/PlayStoryReviewWorkbench.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Review must show the exact privately ingested atlas. */
import { useEffect, useRef, useState } from 'react'
import type { PlayStoryAssetLocator, PlayStoryAssetReceipt } from '@/lib/play-factory/story-assets'
import { track } from '@/lib/analytics/client'

const CHECKS = [
  ['word_picture', '네 장면의 낱말·그림·대본 일치'],
  ['character_style', '자체 캐릭터·그림체 일관성'],
  ['child_safety', '아이에게 적합한 내용'],
  ['provenance', '그림·음원 제작 근거와 사용 권리'],
  ['pronunciation', '네 음원을 직접 듣고 발음·누락 확인'],
] as const
type Check = typeof CHECKS[number][0]
type Verdict = 'pass' | 'fail' | 'unknown'
type Checks = Record<Check, Verdict>
type Review = { reviewHash: string; actorId: string; model: string; state: string; notes: string; checks: Checks }
type Bundle = { receipt: PlayStoryAssetReceipt; receiptHash: string; producer: { actorId: string; attestation: string } | null; reviews: Review[]; gateState?: string }
const control = 'min-h-11 min-w-0 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const emptyChecks = (): Checks => Object.fromEntries(CHECKS.map(([key]) => [key, 'unknown'])) as Checks
const states: Record<string, string> = { approved_for_preview: '미리보기 검수 통과', pending: '미확인 항목 있음', changes_requested: '수정 필요', awaiting_producer: '제작자 계정 미확인' }

export function PlayStoryReviewWorkbench({ initialLocator }: { initialLocator?: Partial<PlayStoryAssetLocator> }) {
  const [id, setId] = useState(initialLocator?.id ?? ''), [revision, setRevision] = useState(String(initialLocator?.revision ?? 1)), [briefHash, setBriefHash] = useState(initialLocator?.briefHash ?? '')
  const [bundle, setBundle] = useState<Bundle | null>(null), [loadedQuery, setLoadedQuery] = useState('')
  const [checks, setChecks] = useState<Checks>(emptyChecks), [notes, setNotes] = useState(''), [model, setModel] = useState<'codex' | 'claude'>('codex')
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState('')
  const pending = useRef(false), alive = useRef(true), controller = useRef<AbortController | null>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
  function changed() { setBundle(null); setLoadedQuery(''); setChecks(emptyChecks()); setNotes(''); setNotice('') }
  async function run(save: boolean) {
    if (pending.current) return
    if (!/^[a-z][a-z0-9-]{1,79}$/.test(id) || !/^\d{1,4}$/.test(revision) || Number(revision) < 1 || !/^[a-f0-9]{64}$/.test(briefHash)) { setNotice('입고 ID·개정·SHA-256을 확인하세요.'); return }
    if (save && (!bundle?.producer || notes.trim().length < 20)) return
    pending.current = true; setBusy(true); setNotice(''); controller.current = new AbortController()
    const query = new URLSearchParams({ id, revision, briefHash }).toString()
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'review' } })
    try {
      const response = await fetch(`/api/admin/play/story-review${save ? '' : `?${query}`}`, save ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, revision: Number(revision), briefHash, receiptHash: bundle!.receiptHash, model, checks, notes: notes.trim() }), signal: controller.current.signal } : { cache: 'no-store', signal: controller.current.signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || '이야기 검수를 처리하지 못했습니다.')
      if (!alive.current) return
      if (save) {
        if (!data.review || !states[data.review.state] || !states[data.gateState] || !/^[a-f0-9]{64}$/.test(data.review.reviewHash)) throw new Error('검수 저장 결과가 올바르지 않습니다.')
        setBundle(previous => previous ? { ...previous, gateState: data.gateState, reviews: [...previous.reviews.filter(review => review.reviewHash !== data.review.reviewHash), data.review] } : null)
        setNotice(`${states[data.gateState]} · ${data.replayed ? '같은 판정을 확인했습니다.' : '현재 파일 해시에 판정을 보존했습니다.'} 발행 완료가 아닙니다.`)
      } else {
        if (!data.receipt?.request?.brief || !/^[a-f0-9]{64}$/.test(data.receiptHash) || !Array.isArray(data.reviews) || data.receipt.audio?.length !== 4) throw new Error('현재 입고 자료를 확인하지 못했습니다.')
        setBundle(data); setLoadedQuery(query); setChecks(emptyChecks()); setNotes('')
        setNotice(data.producer ? '실제 그림·네 음원·제작 근거를 확인하고 독립 판정을 기록하세요.' : '제작자 계정 기록이 없어 판정을 저장할 수 없습니다. 제작자가 원본 파일로 정상 어드민 입고를 먼저 진행하세요.')
      }
    } catch (error) { if (alive.current) { if (!save) setBundle(null); setNotice(error instanceof Error ? error.message : '검수 실패') } }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <section aria-label="그림 이야기 독립 검수" className="space-y-4 rounded-xl border border-[var(--bd)] p-4 break-keep">
    <header><h2 className="text-lg font-semibold">everyEn Play · 그림 이야기 독립 검수</h2><p className="text-sm text-[var(--t2)]">입고된 실제 파일을 검수합니다. 제작자와 다른 계정으로 기록하며, 확인하지 못한 항목은 미확인으로 남깁니다.</p></header>
    <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2"><legend className="sr-only">검수할 입고 자료</legend>
      <label className="grid gap-1">이야기 입고 ID<input className={control} value={id} maxLength={80} onChange={event => { changed(); setId(event.target.value) }} /></label>
      <label className="grid gap-1">제작 개정<input className={control} type="number" min={1} max={9999} value={revision} onChange={event => { changed(); setRevision(event.target.value) }} /></label>
      <label className="grid gap-1 md:col-span-2">입고 명세 SHA-256<input className={`${control} font-mono`} value={briefHash} maxLength={64} onChange={event => { changed(); setBriefHash(event.target.value) }} /></label>
      <button className={control} type="button" onClick={() => void run(false)}>현재 입고 자료 불러오기</button>
    </fieldset>
    <p role="status" aria-live="polite" className="min-h-6 text-sm">{busy ? '현재 파일 해시와 판정을 확인하고 있습니다.' : notice}</p>
    {bundle && <div className="space-y-4">
      <h3 className="font-semibold">{bundle.receipt.request.brief.title} · 개정 {bundle.receipt.request.brief.revision}</h3>
      {bundle.gateState && <p className="text-sm">현재 개정의 관문: <strong>{states[bundle.gateState] ?? bundle.gateState}</strong>{bundle.gateState === 'changes_requested' && ' · 수정 필요 판정은 보존됩니다. 수정한 자산은 새 제작 개정으로 입고하세요.'}</p>}
      {bundle.gateState === 'approved_for_preview' && <a className={`${control} inline-flex items-center`} href={`/admin/play/story-preview?${new URLSearchParams({ id, revision, briefHash })}`}>검수한 개정의 패드 미리보기</a>}
      <p className="break-all text-xs font-mono">현재 영수증 SHA-256 {bundle.receiptHash}</p>
      <img className="h-auto w-full rounded-lg border border-[var(--bd)]" src={`/api/admin/play/story-review?${loadedQuery}&file=image`} alt="실제 입고된 네 장면 원화" />
      <div className="grid gap-3 md:grid-cols-2">{bundle.receipt.request.scenes.map((scene, index) => <section key={scene.id} className="min-w-0 space-y-2 rounded-lg border border-[var(--bd)] p-3"><h4 className="font-semibold">장면 {index + 1} · {scene.caption}</h4><p className="text-sm">{scene.description}</p><p className="text-xs">영어 대본: {scene.audioTranscript}</p><audio aria-label={`${index + 1}장면 실제 음원`} controls preload="none" className="w-full" src={`/api/admin/play/story-review?${loadedQuery}&file=scene-${index + 1}`} /></section>)}</div>
      <details><summary className="min-h-11 cursor-pointer py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">제작 근거·현재 바이트 해시</summary><p className="break-all text-sm">그림 원천: {bundle.receipt.image.source} · {bundle.receipt.image.provenance}</p><p className="break-all font-mono text-xs">그림 SHA-256 {bundle.receipt.image.sha256}</p>{bundle.receipt.audio.map(audio => <p className="break-all text-xs" key={audio.sceneId}>{audio.sceneId} · {audio.voice} · SHA-256 {audio.sha256}</p>)}<p className="text-sm">제작자 기록: {bundle.producer ? `${bundle.producer.actorId} · 작업자 신고, 도구 원천의 자동 검증 아님` : '없음'}</p></details>
      <fieldset disabled={busy || !bundle.producer} className="space-y-3"><legend className="font-semibold">독립 AI 판정</legend>
        <label className="grid gap-1">검수 에이전트<select className={control} value={model} onChange={event => setModel(event.target.value as 'codex' | 'claude')}><option value="codex">Codex</option><option value="claude">Claude</option></select></label>
        {CHECKS.map(([key, label]) => <label key={key} className="grid items-center gap-2 md:grid-cols-2">{label}<select aria-label={label} className={control} value={checks[key]} onChange={event => setChecks(previous => ({ ...previous, [key]: event.target.value as Verdict }))}><option value="unknown">미확인</option><option value="pass">통과</option><option value="fail">수정 필요</option></select></label>)}
        <label className="grid gap-1">직접 확인한 근거·미확인 사유<textarea className={`${control} min-h-28 w-full`} minLength={20} maxLength={5000} value={notes} onChange={event => setNotes(event.target.value)} /></label>
        <p className="text-sm">제작 참여자는 제출하지 않습니다. 음원을 듣지 못했거나 권리 근거가 부족하면 해당 항목을 통과로 표시하지 않습니다. 전 항목 통과 후에도 패드 미리보기와 별도 발행이 필요합니다.</p>
        <button type="button" className={control} disabled={notes.trim().length < 20} onClick={() => void run(true)}>현재 파일의 독립 판정 저장</button>
      </fieldset>
      <ul aria-label="보존한 이야기 판정" className="space-y-2">{bundle.reviews.map(review => <li className="rounded-lg border border-[var(--bd)] p-3" key={review.reviewHash}><strong>{states[review.state] ?? review.state}</strong> · {review.model}<p className="whitespace-pre-wrap text-sm">{review.notes}</p><p className="break-all font-mono text-xs">SHA-256 {review.reviewHash}</p></li>)}</ul>
    </div>}
  </section>
}
