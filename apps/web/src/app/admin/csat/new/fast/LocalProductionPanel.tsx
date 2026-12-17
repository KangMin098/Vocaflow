// apps/web/src/app/admin/csat/new/fast/LocalProductionPanel.tsx
'use client'
import { useEffect, useState } from 'react'
import { LocalSamplePreview, type Preview } from './LocalSamplePreview'

const button = 'min-h-[44px] rounded border border-[var(--bd)] p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
type Ref = { packet_id: string; packet_digest: string; import_id?: string; review_id?: string }
export function LocalProductionPanel() {
  const [ready, setReady] = useState(false)
  const [ref, setRef] = useState<Ref | null>(null)
  const [preview, setPreview] = useState<Preview>()
  const [status, setStatus] = useState('주문·원문 JSON으로 시작하세요. 공유 DB에는 쓰지 않습니다.')
  const [busy, setBusy] = useState(false)
  useEffect(() => { try { const saved = sessionStorage.getItem('everyen-local-production'); if (saved) setRef(JSON.parse(saved)) } catch { /* malformed local reference is ignored */ } }, [])
  useEffect(() => { setReady(true) }, [])
  function remember(next: Ref) { setRef(next); sessionStorage.setItem('everyen-local-production', JSON.stringify(next)) }
  async function request(body: Record<string, unknown>) {
    const response = await fetch('/api/admin/csat/local-production', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await response.json()
    if (!response.ok) throw new Error(String(data.error ?? 'request_failed'))
    return data
  }
  function download(value: unknown, name: string) { const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url) }
  async function work(action: () => Promise<void>) { setBusy(true); setPreview(undefined); try { await action() } catch (e) { setStatus((e as Error).message) } finally { setBusy(false) } }
  async function file(action: 'packet' | 'import' | 'review' | 'retry', file?: File) {
    if (!file) return
    await work(async () => {
      if (file.size > 550000) throw new Error('파일은 550KB 이하여야 합니다.')
      const value = JSON.parse(await file.text())
      if (action === 'packet') {
        const result = await request({ action, order: value.order, sources: value.sources })
        const next = { packet_id: result.packet_id, packet_digest: result.packet_digest }; remember(next)
        download({ ...next, packet: result.packet }, 'local-production-packet.json'); setStatus('주문 패킷을 저장했습니다. 이 원문과 주문에 맞는 새 교재 JSON을 가져오세요.')
      } else {
        if (!ref) throw new Error('패킷 참조를 먼저 여세요.')
        const body = action === 'import' ? { action, packet_id: ref.packet_id, packet_digest: ref.packet_digest, volume: value } : action === 'review' ? { action, packet_id: ref.packet_id, import_id: ref.import_id, review: value } : { action, packet_id: ref.packet_id, import_id: ref.import_id, review_id: ref.review_id, volume_digest: value.volume_digest, failed_ids: value.failed_ids, replacements: value.replacements }
        const result = await request(body)
        const next = action === 'review' ? { ...ref, review_id: result.review_id } : { ...ref, import_id: result.import_id, review_id: undefined }
        remember(next); download(next, 'local-production-reference.json'); setStatus(action === 'review' ? `별도 인증 계정 검수 제출: ${result.conclusion}. AI 신원은 별도 확인 대상입니다.` : '가져오기 완료. 재개·검수 요청을 내려받고 제작자와 다른 검수 계정에서 제출하세요.')
      }
    })
  }
  return <section aria-label="새 원문 교재 제작" className="flex flex-col gap-3 rounded border border-[var(--bd)] p-4 break-keep">
    <h2 className="font-display text-xl">새 원문 주문 → 독립 검수 → 연습</h2>
    <p>원저작 합성 원문을 이용하는 로컬 비공개 제작입니다. 제작자와 별도 인증 계정이 Claude 검수 결과를 제출합니다. 권리·발행·학습자 공급 승인은 포함하지 않습니다.</p>
    <details><summary className={button}>입력 형식·사용 순서</summary><p>주문 JSON은 order(series, step, quantity, goal)와 sources(id, title, content) 배열입니다. 지원 시리즈는 reading·vocab·syntax의 활성 단계입니다. 패킷 생성 후 해당 원문으로 만든 교재 JSON을 가져오세요. 재개 버튼은 원문·문항과 해시를 포함한 검수 요청을 내려받습니다. Claude 검수자는 정답을 가린 풀이 후 전체 해설을 검수하고, 별도 계정으로 결과를 제출하세요. 실패분 재제작 파일은 volume_digest·failed_ids·replacements를 포함하며 성공 문항을 보존합니다.</p></details>
    <div className="flex flex-wrap gap-3">{(['packet', 'import', 'review', 'retry'] as const).map((action, i) => <label key={action} className={`${button} cursor-pointer focus-within:outline focus-within:outline-2`}>{['1. 주문·원문 열기', '2. 새 교재 가져오기', '4. Claude 검수 제출', '실패분만 재제작'][i]}<input type="file" accept="application/json" className="sr-only" disabled={busy || !ready} onChange={(e) => void file(action, e.target.files?.[0])} /></label>)}
      <label className={`${button} cursor-pointer focus-within:outline focus-within:outline-2`}>패킷 참조 열기<input type="file" accept="application/json" className="sr-only" disabled={busy || !ready} onChange={(e) => { const f = e.target.files?.[0]; if (f) void work(async () => { const value = JSON.parse(await f.text()); if (typeof value.packet_id !== 'string' || typeof value.packet_digest !== 'string') throw new Error('참조 형식 오류'); remember(value); setStatus('참조 복원 완료. 서버가 권한과 해시를 다시 검사합니다.') }) }} /></label>
      <button className={button} disabled={busy || !ref?.import_id} onClick={() => void work(async () => { const result = await request({ action: 'resume', packet_id: ref!.packet_id, import_id: ref!.import_id }); download(result, 'local-production-review-request.json'); setStatus('원본·문항 해시를 재검사하고 검수 요청을 내려받았습니다.') })}>3. 재개·검수 요청</button>
      <button className={button} disabled={busy || !ref?.review_id} onClick={() => void work(async () => { setPreview(await request({ action: 'preview', packet_id: ref!.packet_id, import_id: ref!.import_id, review_id: ref!.review_id })); setStatus('현재 해시에 결속된 별도 계정의 통과 검수로 연습을 열었습니다.') })}>5. 검수된 연습 열기</button>
    </div><p role="status">{busy ? '검사 중…' : status}</p>
    {preview ? <LocalSamplePreview approved={preview} productionRequest={(body) => request({ action: 'feedback', packet_id: ref!.packet_id, import_id: ref!.import_id, review_id: ref!.review_id, ...body })} /> : null}
  </section>
}
