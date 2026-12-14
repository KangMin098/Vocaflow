// apps/web/src/app/admin/play/PlayFactory.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { track } from '@/lib/analytics/client'
import { PLAY_ART_STYLE } from '@/lib/play-factory/model'
import type { PlaySourceRef } from '@/lib/play-factory/platform-sources'
import type { FactoryDraft } from '@/lib/play-factory/server'
import { PlayStoryRequests } from './PlayStoryRequests'
import { PlayStoryAssetIntake } from './PlayStoryAssetIntake'
import { PlayBookShelf } from './PlayBookShelf'
import { PlayBookBundleEditor } from './PlayBookBundleEditor'
import { PlayMaterialInventory } from './PlayMaterialInventory'
const example = { id: 'sky-review-01', title: '하늘 소리 다시 만나기', islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: 1, vLevel: 0, sourceUnitId: 'sky-things', words: ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'red', 'blue'] }
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
export function PlayFactory({ initialDraftId = null }: { initialDraftId?: string | null } = {}) {
  const [drafts, setDrafts] = useState<FactoryDraft[]>([])
  const [draft, setDraft] = useState<FactoryDraft | null>(null)
  const [spec, setSpec] = useState(JSON.stringify(example, null, 2))
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  async function load(selectId?: string | null) {
    try { const r = await fetch('/api/admin/play', { cache: 'no-store' }); const data = await r.json(); if (!r.ok) throw new Error(data.error); setDrafts(data.drafts); if (selectId) { const found = (data.drafts as FactoryDraft[]).find(d => d.id === selectId); if (found) { setDraft(found); setSpec(JSON.stringify(found.spec, null, 2)) } } } catch (e) { setNotice(e instanceof Error ? e.message : '조회 실패') }
  }
  useEffect(() => { track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false } }); void load(initialDraftId) }, [initialDraftId])
  let refs: PlaySourceRef[] = []
  try { refs = JSON.parse(spec).sourceRefs ?? [] } catch { /* The editor reports invalid JSON when saving. */ }
  function updateRefs(next: PlaySourceRef[]) { try { setSpec(JSON.stringify({ ...JSON.parse(spec), sourceRefs: next }, null, 2)) } catch { setNotice('명세 JSON을 먼저 확인하세요.') } }
  async function run(action: 'save' | 'assemble' | 'media_requests' | 'publish') {
    if (sending.current) return
    sending.current = true; setBusy(true); setNotice('')
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: action } })
    try {
      const r = await fetch('/api/admin/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id: draft?.id, revision: draft?.revision ?? 0, spec: JSON.parse(spec) }) })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      if (action === 'media_requests') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'play-media-requests.json'; a.click(); URL.revokeObjectURL(url); setNotice('미디어 생성 요청을 내렸습니다. 생성된 파일과 검수 근거를 별도로 준비하세요.')
      } else if (action === 'publish') { setNotice('개정 꾸러미 발행을 DB에서 확인했습니다.'); setDraft(null); await load() }
      else { setDraft(data.draft); setSpec(JSON.stringify(data.draft.spec, null, 2)); setNotice('현재 개정을 저장했습니다.'); await load() }
    } catch (e) { setNotice(e instanceof Error ? e.message : '처리 실패') } finally { sending.current = false; setBusy(false) }
  }
  return <main className="mx-auto max-w-6xl space-y-6 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-[var(--t2)]">everyEn Play · 콘텐츠 공장</p><h1 className="text-2xl font-semibold">5일을 만드는 작업대</h1></div><div className="flex flex-wrap gap-2"><Link className={button} href="/admin/play/curation">Play 큐레이션 보드</Link><AdminScreenHelp screen="play" /></div></header>
    <ol className="flex flex-wrap gap-3 text-sm" aria-label="발행 순서">{['명세·낱말 관문', '미디어', '5일·퀴즈 조립', 'AI 검수', '패드 미리보기', '개정 발행'].map((step, i) => <li key={step} className="rounded-full bg-[var(--bg2)] px-3 py-2">{i + 1}. {step}</li>)}</ol>
    <p role="status" className="min-h-6 text-sm text-[var(--t2)]">{notice}</p>
    <PlayMaterialInventory />
    <PlayBookShelf />
    <PlayBookBundleEditor />
    <PlayStoryRequests />
    <PlayStoryAssetIntake />
    <nav aria-label="플랫폼 공정" className="flex flex-wrap gap-2">{[['/admin/curriculum?band=preschool','V0 공급'],['/admin/curriculum/age-band?asset=play','아이 적합성'],['/admin/vocabulary','사전'],['/admin/pending-words','사전 누락'],['/admin/vocab/studio','낱말 묶음'],['/admin/curation','그림책'],['/admin/compose','이야기 대본'],['/admin/comic','장면'],['/admin/video','영상'],['/admin/csat/press','워크시트'],['/admin/quality/gates','품질 관문'],['/admin/quality/judge','AI 판정']].map(([href,label])=><Link className={button} key={href} href={`${href}${draft ? `${href.includes('?')?'&':'?'}draft=${draft.id}` : ''}`}>{label}</Link>)}</nav>
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]"><aside className="space-y-2"><button className={button} disabled={busy} onClick={() => { setDraft(null); setSpec(JSON.stringify(example, null, 2)) }}>새 초안</button>{drafts.map(d => <button key={d.id} className={`${button} w-full text-left`} disabled={busy} onClick={() => { setDraft(d); setSpec(JSON.stringify(d.spec, null, 2)) }}><strong className="block">{d.spec.title}</strong><span className="text-xs">{d.state} · r{d.revision}</span></button>)}</aside>
      <section className="min-w-0 space-y-4"><label className="block space-y-2"><span className="font-semibold">유닛 명세 JSON</span><textarea aria-label="유닛 명세 JSON" className="min-h-80 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] p-4 font-mono text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" value={spec} disabled={busy} onChange={e => setSpec(e.target.value)} /></label>
        <p className="text-sm text-[var(--t2)]">새 수업은 dayPlans 5개와 quizQuestions 5개로 저작합니다. 생략하면 원천 수업을 명시적으로 재사용합니다. 새 미디어 파일이 없으면 조립을 중단합니다.</p>
        <fieldset className="space-y-3 rounded-lg border border-[var(--bd)] p-4"><legend className="px-2 font-semibold">기존 공정 결과 연결</legend><p className="text-sm">원천의 실제 발행·V0·kids·권리·품질 판정을 조립 때 다시 확인합니다. 본문을 복사하지 않고 자산 ID만 연결합니다. 워크시트는 시리즈:V-Level 주소(예: everyen-play:0)를 쓰며, 브랜드 지문은 자산 ID가 아닙니다. 외부 영상 원천은 영상 원천 큐레이션에서 현재 내용으로 승인된 후보 ID(uuid)를 씁니다.</p>{refs.map((ref,index)=><div key={index} className="flex flex-wrap gap-2"><label>공정<select aria-label={`${index+1}번째 원천 공정`} className={button} value={ref.kind} disabled={busy} onChange={e=>updateRefs(refs.map((r,i)=>i===index?{...r,kind:e.target.value as PlaySourceRef['kind']}:r))}>{[['book','도서'],['word_set','단어장'],['compose','재저작'],['comic','만화 장면'],['video','영상'],['worksheet','워크시트'],['open_video','외부 영상 원천(승인)']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>자산 ID<input aria-label={`${index+1}번째 원천 자산 ID`} className={button} value={ref.id} disabled={busy} onChange={e=>updateRefs(refs.map((r,i)=>i===index?{...r,id:e.target.value}:r))}/></label><button className={button} disabled={busy} onClick={()=>updateRefs(refs.filter((_,i)=>i!==index))}>연결 제거</button></div>)}<button className={button} disabled={busy||refs.length>=24} onClick={()=>updateRefs([...refs,{kind:'book',id:''}])}>공정 결과 연결 추가</button></fieldset>
        <div className="flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={() => void run('save')}>관문 검사·초안 저장</button><button className={button} disabled={busy} onClick={() => void run('media_requests')}>미디어 생성 요청 받기</button><button className={button} disabled={busy} onClick={() => void run('assemble')}>5일·퀴즈 조립</button></div>
        <details className="rounded-lg bg-[var(--bg2)] p-4"><summary className="cursor-pointer py-2">그림체 기준·원천 기록</summary><p className="text-sm">{PLAY_ART_STYLE}</p><p className="mt-2 text-sm">원화·프롬프트: scripts/kids/sun-moon · scripts/kids/curriculum. 각 실제 파일 바이트의 SHA-256을 검수에 결속합니다. 요청은 생성 완료가 아닙니다.</p></details>
        {draft?.manifest && <><div className="rounded-lg border border-[var(--bd)] p-4"><h2 className="font-semibold">조립 결과 · r{draft.revision}</h2><p>{draft.manifest.courses.length}일 · {draft.manifest.courses.reduce((n, c) => n + c.activities.length, 0)}활동 · {draft.manifest.quizzes.length}퀴즈</p><p className="break-all font-mono text-xs">SHA-256 {draft.manifest_sha256}</p></div><p className="text-sm">AI 검수는 플랫폼 품질 판정에서 수행합니다. 저장된 현재 해시의 판정과 실제 미디어를 다시 검사한 뒤 발행합니다.</p><div className="flex flex-wrap gap-2"><Link className={button} href={`/admin/quality/judge?draft=${draft.id}`}>플랫폼 AI 판정으로</Link><Link className={button} onClick={() => track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'preview' } })} href={`/admin/play/preview/${draft.id}`}>실제 활동 미리보기</Link><button className={button} disabled={busy || draft.state !== 'previewed'} onClick={() => void run('publish')}>현재 개정 발행</button><button className={button} disabled={busy} onClick={() => void load(draft.id)}>플랫폼 처리 결과 새로 읽기</button></div></>}
      </section></div>
  </main>
}
