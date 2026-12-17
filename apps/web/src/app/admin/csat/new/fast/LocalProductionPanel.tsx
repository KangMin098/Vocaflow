// apps/web/src/app/admin/csat/new/fast/LocalProductionPanel.tsx
'use client'
import { useEffect, useState } from 'react'
import type { QualityPack } from '@/lib/textbook/market-quality'
import { QualityPanel } from './QualityPanel'
import { LocalSamplePreview, type Preview } from './LocalSamplePreview'

const button = 'min-h-[44px] rounded border border-[var(--bd)] p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
type Ref = { packet_id: string; packet_digest: string; import_id?: string; review_id?: string }
export function LocalProductionPanel() {
  const [ready, setReady] = useState(false)
  const [ref, setRef] = useState<Ref | null>(null)
  const [quality,setQuality]=useState<QualityPack>()
  const [preview, setPreview] = useState<Preview & {quality:QualityPack}>()
  const [status, setStatus] = useState('주문·원문 JSON으로 시작하세요. 공유 DB에는 쓰지 않습니다.')
  const [busy, setBusy] = useState(false)
  useEffect(() => { try { const saved = sessionStorage.getItem('everyen-local-production'); if (saved) setRef(JSON.parse(saved)) } catch { /* malformed local reference is ignored */ } }, [])
  useEffect(() => { setReady(true) }, [])
  function remember(next: Ref) { setRef(next); sessionStorage.setItem('everyen-local-production', JSON.stringify(next)) }
  async function request(body: Record<string, unknown>) {
    const response = await fetch('/api/admin/csat/local-production', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await response.json()
    if (!response.ok) {
      const messages:Record<string,string> = {
        content_board_required:'현재 판본의 Claude 독립 풀이 2건과 정답·해설 대조 1건이 필요합니다. 검수 요청을 다시 내려받으세요.',
        unresolved_objection:'같은 판본에 반려·보류 기록이 남아 있습니다. 반려된 검수 참조에서 수정안을 받으세요.',
        retry_requires_failed_review:'현재 판본의 반려·보류 검수가 필요합니다.',
        placement_required:'상위 어휘 단계는 order.placement에 대상과 근거가 필요합니다. 입력 형식 안내를 열어 주세요.',
        reading_objective_missing:'독해권에는 요지·제목·주제 활동이 필요합니다.',
        syntax_objective_missing:'구문권에 구문 판단 활동을 포함하세요.',
        vocab_objective_missing:'어휘권에는 문맥 선택과 인출이 모두 필요합니다.',
        no_local_renderer:'처리할 수 있는 문항이 없습니다. 다른 단계 또는 정규 조판 경로를 확인하세요.',
        vocab_requires_choice_and_new_context:'어휘는 뜻 선택과 새 문장 인출을 위해 서로 다른 원문 두 개와 활동 두 개 이상이 필요합니다.',
        retry_scope_changed:'반려·보류된 문항의 ID와 유형을 유지하세요.',
        retry_unchanged_item:'수정하지 않은 반려·보류 문항이 있습니다.',
        revision_superseded:'이 판본은 교체됐습니다. 제작자 계정에서 재개하세요.',
        producer_required:'원래 제작자 계정에서 열어 주세요.',
      }
      throw new Error(messages[data.error] ?? String(data.error ?? 'request_failed'))
    }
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
        const next = { packet_id: result.packet_id, packet_digest: result.packet_digest }; remember(next); setQuality(undefined)
        download({ ...next, packet: result.packet, quality_brief: result.quality_brief }, 'local-production-packet.json'); setStatus('주문 패킷을 저장했습니다. 이 원문과 주문에 맞는 새 교재 JSON을 가져오세요.')
      } else {
        if (!ref) throw new Error('패킷 참조를 먼저 여세요.')
        const body = action === 'import' ? { action, packet_id: ref.packet_id, packet_digest: ref.packet_digest, volume: value } : action === 'review' ? { action, packet_id: ref.packet_id, import_id: ref.import_id, review: value } : { action, packet_id: ref.packet_id, import_id: ref.import_id, review_id: ref.review_id, volume_digest: value.volume_digest, failed_ids: value.failed_ids, replacements: value.replacements }
        const result = await request(body)
        if(result.quality) setQuality(result.quality)
        const next = action === 'review' ? { ...ref, review_id: result.review_id } : { ...ref, import_id: result.import_id, review_id: undefined }
        remember(next); download(next, 'local-production-reference.json'); setStatus(action === 'review' ? `별도 인증 계정 검수 제출: ${result.conclusion}. AI 신원은 별도 확인 대상입니다.` : '가져오기 완료. 재개·검수 요청을 내려받고 제작자와 다른 검수 계정에서 제출하세요.')
      }
    })
  }
  return <section aria-label="새 원문 교재 제작" className="flex flex-col gap-3 rounded border border-[var(--bd)] p-4 break-keep">
    <h2 className="font-display text-xl">새 원문 주문 → 독립 검수 → 연습</h2>
    <p>원저작 합성 원문을 이용하는 로컬 비공개 제작입니다. 제작자와 별도 인증 계정이 Claude 검수 결과를 제출합니다. 권리·발행·학습자 공급 승인은 포함하지 않습니다.</p>
    <details><summary className={button}>입력 형식·사용 순서</summary><p>어휘 4단계 이상은 order.placement에 age(연령대), band(자료 V 숫자), use(같은 단계 target 또는 낮은 단계 remedial), medium(print 또는 screen), minutes(1~180), evidence(수준 근거), reason(선정 이유), curriculum(교육과정 또는 자체)을 지정합니다. 주문 JSON은 order(series, step, quantity, goal)와 sources(id, title, content) 배열입니다. 지원 시리즈는 reading·vocab·syntax의 활성 단계입니다. 패킷 생성 후 해당 원문으로 만든 교재 JSON을 가져오세요. 재개 버튼은 원문·문항과 해시를 포함한 검수 요청을 내려받습니다. 허가받은 자체 제작 교재만 검수합니다. 검수 요청 파일을 scripts/textbook/claude-content-review.py에 전달해 독립 풀이 2건과 해설 검수 1건을 진행하고 별도 검수 계정으로 review.json을 제출하세요. 이전 단독 검수는 새 통과 근거로 쓰지 않습니다. 실패분 재제작 파일은 volume_digest·failed_ids·replacements를 포함하며 성공 문항을 보존합니다.</p></details>
    <div className="flex flex-wrap gap-3">{(['packet', 'import', 'review', 'retry'] as const).map((action, i) => <label key={action} className={`${button} cursor-pointer focus-within:outline focus-within:outline-2`}>{['1. 주문·원문 열기', '2. 새 교재 가져오기', '4. Claude 검수 제출', '실패분만 재제작'][i]}<input type="file" accept="application/json" className="sr-only" disabled={busy || !ready} onChange={(e) => { const f=e.target.files?.[0]; e.target.value=''; void file(action,f) }} /></label>)}
      <label className={`${button} cursor-pointer focus-within:outline focus-within:outline-2`}>패킷 참조 열기<input type="file" accept="application/json" className="sr-only" disabled={busy || !ready} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void work(async () => { const value = JSON.parse(await f.text()); if (typeof value.packet_id !== 'string' || typeof value.packet_digest !== 'string') throw new Error('참조 형식 오류'); setQuality(undefined); remember(value); setStatus('참조 복원 완료. 서버가 권한과 해시를 다시 검사합니다.') }) }} /></label>
      <button className={button} disabled={busy || !ref?.import_id} onClick={() => void work(async () => { const result = await request({ action: 'resume', packet_id: ref!.packet_id, import_id: ref!.import_id }); if(result.status==='superseded'){remember({...ref!, import_id:result.import_id, review_id:undefined});setQuality(undefined);setStatus('교체된 다음 판본으로 이동했습니다. 다시 재개해 현재 상태를 확인하세요.');return} setQuality(result.quality); download(result, 'local-production-review-request.json'); setStatus('원본·문항 해시를 재검사하고 검수 요청을 내려받았습니다.') })}>3. 재개·검수 요청</button>
      <button className={button} disabled={busy || !ref?.review_id} onClick={() => void work(async () => { setPreview(await request({ action: 'preview', packet_id: ref!.packet_id, import_id: ref!.import_id, review_id: ref!.review_id })); setStatus('현재 해시에 결속된 별도 계정의 통과 검수로 연습을 열었습니다.') })}>5. 검수된 연습 열기</button>
    </div><p role="status">{busy ? '검사 중…' : status}</p>
    {preview ? <QualityPanel key={preview.quality.digest} pack={{...preview.quality, reviewedDigest:preview.quality.digest}} download={download} />
      : quality ? <QualityPanel key={quality.digest} pack={quality} download={download} /> : null}
    {ref?.review_id ? <button type="button" disabled={busy} className={button} onClick={()=>void work(async()=>{
      const result=await request({action:'repair-plan',packet_id:ref.packet_id,import_id:ref.import_id,review_id:ref.review_id})
      download({...result.repair,reasons:result.reasons},'edit-failed-activities.json')
      setStatus('사유를 확인하고 replacements의 반려·보류 문항을 모두 수정한 뒤 실패분만 재제작에 올리세요. 새 판본은 재검수가 필요합니다.')
    })}>제작자용 반려·보류 수정안 받기</button> : null}
    {preview ? <LocalSamplePreview approved={preview} productionRequest={(body) => request({ action: 'feedback', packet_id: ref!.packet_id, import_id: ref!.import_id, review_id: ref!.review_id, ...body })} /> : null}
  </section>
}
