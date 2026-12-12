// apps/web/src/app/admin/play/story-preview/PlayStoryPublication.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import type { PlayStoryAssetLocator } from '@/lib/play-factory/story-assets'
import { track } from '@/lib/analytics/client'

type Publication = { publicationHash: string }
type Bundle = { receiptHash: string; reviewSetHash: string; previews: { previewHash: string; orientation: 'landscape' | 'portrait' }[]; orientations: { landscape: boolean; portrait: boolean }; publication: Publication | null; withdrawal: { reason: string } | null; gateError?: string | null }
const control = 'min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
export function PlayStoryPublication({ locator }: { locator: PlayStoryAssetLocator }) {
  const [bundle, setBundle] = useState<Bundle | null>(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState('')
  const [confirmed, setConfirmed] = useState(false), [reason, setReason] = useState('')
  const pending = useRef(false), alive = useRef(true), request = useRef<AbortController | null>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.abort() } }, [])
  const previewHash = (orientation: 'landscape' | 'portrait') => bundle?.previews.filter(item => item.orientation === orientation).map(item => item.previewHash).sort()[0]
  const ready = !!bundle?.orientations.landscape && !!bundle?.orientations.portrait && !!previewHash('landscape') && !!previewHash('portrait') && !bundle.withdrawal && !bundle.gateError
  async function run(action: 'read' | 'publish' | 'withdraw') {
    if (pending.current || action === 'publish' && (!ready || !confirmed) || action === 'withdraw' && (!bundle?.publication || reason.trim().length < 20)) return
    pending.current = true; setBusy(true); setNotice(''); request.current = new AbortController()
    const query = new URLSearchParams({ id: locator.id, revision: String(locator.revision), briefHash: locator.briefHash })
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: action === 'read' ? 'preview' : action } })
    try {
      const body = action === 'publish' ? { ...locator, action, receiptHash: bundle!.receiptHash, reviewSetHash: bundle!.reviewSetHash, previewHashes: { landscape: previewHash('landscape'), portrait: previewHash('portrait') } } : { ...locator, action, publicationHash: bundle?.publication?.publicationHash, reason: reason.trim() }
      const response = await fetch(`/api/admin/play/story-publication${action === 'read' ? `?${query}` : ''}`, action === 'read' ? { cache: 'no-store', signal: request.current.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: request.current.signal, body: JSON.stringify(body) }), data = await response.json()
      if (!response.ok) throw new Error(data.error || '발행 관문을 처리하지 못했습니다.')
      if (!alive.current) return
      if (action === 'withdraw') {
        if (!data.withdrawal || typeof data.withdrawal.reason !== 'string') throw new Error('철회 기록을 확인하지 못했습니다.')
        setBundle(previous => previous ? { ...previous, withdrawal: data.withdrawal } : null); setNotice('제공 중지 기록을 보존했습니다. 이전 파일·발행 이력·학습 기록은 삭제하지 않습니다.')
      } else if (action === 'read' && typeof data.gateError === 'string' && data.gateError) {
        if (data.publication && !/^[a-f0-9]{64}$/.test(data.publication.publicationHash)) throw new Error('기존 발행 기록을 확인하지 못했습니다.')
        setBundle({ receiptHash: '', reviewSetHash: '', previews: [], orientations: { landscape: false, portrait: false }, publication: data.publication ?? null, withdrawal: data.withdrawal ?? null, gateError: data.gateError }); setNotice(data.gateError)
      } else {
        if (data.gateError) throw new Error(String(data.gateError))
        if (!/^[a-f0-9]{64}$/.test(data.receiptHash) || !/^[a-f0-9]{64}$/.test(data.reviewSetHash) || !Array.isArray(data.previews) || !data.orientations) throw new Error('현재 발행 관문 응답을 확인하지 못했습니다.')
        if (action === 'publish' && !/^[a-f0-9]{64}$/.test(data.publication?.publicationHash)) throw new Error('발행 기록을 확인하지 못했습니다.')
        setBundle(data)
        setNotice(action === 'read' ? '현재 파일·검수·방향별 확인과 발행 이력을 읽었습니다.' : data.replayed ? '같은 개정의 기존 발행을 확인했습니다.' : '현재 서버의 로컬 발행 목록에 등록했습니다. 학습자 재진입 시 같은 식별자로 읽습니다.')
      }
    } catch (error) { if (alive.current) { if (action === 'read') setBundle(null); setNotice(error instanceof Error ? error.message : '처리 실패') } }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <section className="space-y-3 rounded-xl border border-[var(--bd)] p-4 break-keep" aria-label="이야기 개정 발행">
    <h2 className="text-lg font-semibold">이야기 개정 발행·제공 중지</h2>
    <p className="text-sm">현재 파일·낱말 적합성·독립 검수·가로/세로 확인을 다시 검사합니다. 이 서버의 로컬 목록과 식별자로 연결하며 DB 꾸러미나 운영 배포를 자동으로 변경하지 않습니다.</p>
    <button type="button" className={control} disabled={busy} onClick={() => void run('read')}>발행 관문과 현재 개정 읽기</button>
    <p role="status" aria-live="polite">{busy ? '현재 자료와 발행 상태를 검사하고 있습니다.' : notice}</p>
    {bundle && <fieldset disabled={busy} className="space-y-3"><legend className="font-semibold">제작 개정 {locator.revision}</legend>
      <p>가로 확인: {bundle.orientations.landscape ? '있음' : '대기'} · 세로 확인: {bundle.orientations.portrait ? '있음' : '대기'}</p>
      {bundle.gateError ? <p role="alert">현재 제공 관문 미통과 · 새 발행은 할 수 없으며, 기존 발행은 아래에서 제공 중지할 수 있습니다.</p> : <p className="break-all font-mono text-xs">영수증 SHA-256 {bundle.receiptHash}<br />검수 묶음 SHA-256 {bundle.reviewSetHash}</p>}
      {bundle.publication && <p className="break-all text-xs">발행 식별자 SHA-256 {bundle.publication.publicationHash}</p>}
      {bundle.withdrawal ? <p>제공 중지됨 · {bundle.withdrawal.reason} · 다시 제공하려면 새 제작 개정이 필요합니다.</p> : <>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />이 서버의 학습자 극장·매거진에 현재 개정을 연결합니다.</label>
        <button type="button" className={control} disabled={!ready || !confirmed} onClick={() => void run('publish')}>현재 개정 로컬 발행</button>
        {bundle.publication && <><label className="grid gap-1">제공 중지 사유<textarea minLength={20} maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} className={`${control} min-h-24 w-full`} /></label><button type="button" className={control} disabled={reason.trim().length < 20} onClick={() => void run('withdraw')}>이 발행의 학습자 제공 중지</button></>}
      </>}
    </fieldset>}
  </section>
}
