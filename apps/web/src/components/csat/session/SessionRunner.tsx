// apps/web/src/components/csat/session/SessionRunner.tsx
'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics/client'
import { composeDissection, recordDecision, type DissectionCatalog, type DissectionItem, type DissectionRecord, type Prediction } from '@/lib/csat/dissect'
import { cropOf } from '@/lib/csat/reflow/read-paper'
import { REFLOW_VERSION } from '@/lib/csat/reflow/reflow'
import type { CachedPaper } from '@/lib/csat/reflow/types'
import { resumeDecision } from '@/lib/csat/session/resume-decision'
import { cachedExamIds, loadSyncedDissectionRecord, saveDissectionRecord, loadPaper } from '@/lib/csat/session/store'
import { PaperDrop } from './PaperDrop'
import { ItemScreen } from './ItemScreen'
import { AnalysisReading } from './AnalysisReading'
import { toItemSlug } from '@/lib/csat/item-slug'
import styles from './session.module.css'

/**
 * 진행 뒤 초점 자리(T-0481) — 새로 보인 화면(다음 문항 · 두 문항 비교 · 끝)의 제목. 누른 단추가 사라지면 초점이 문서 처음으로
 * 떨어져 키보드 · 화면 판독기 사용자가 위치를 잃었다. 문항 제목(ItemScreen)은 이미 tabIndex -1 이다.
 */
export const ADVANCE_HEADING_SELECTOR = '[data-testid="item-screen"] h1, [data-testid="pair-comparison"] h1, [data-testid="finish"] h1'
export function advanceFocusTarget(root: ParentNode | null): HTMLElement | null {
  return root?.querySelector<HTMLElement>(ADVANCE_HEADING_SELECTOR) ?? null
}

export function SessionRunner({ catalog, initial, formulaTag, explore, resume }: { catalog: DissectionCatalog; initial: string[]; formulaTag?: string; explore?: string; resume?: boolean }) {
  const [reading, setReading] = useState(Boolean(explore))
  const [record, setRecord] = useState<DissectionRecord | null>(null)
  const recordRef = useRef<DissectionRecord | null>(null)
  const [slots, setSlots] = useState<DissectionItem[]>([])
  const [index, setIndex] = useState(0)
  const [pairSeen, setPairSeen] = useState(false)
  const [loci, setLoci] = useState<Record<string, string>>({})
  const [paper, setPaper] = useState<CachedPaper | null | 'missing'>(null)
  const [memoryOnly, setMemoryOnly] = useState(false)
  // 세트를 열지 못한 까닭 — server: 이어서인데 서버 사본을 못 읽고 기기 세트도 없음 · failed: 기록 읽기 예외
  const [blocked, setBlocked] = useState<'server' | 'failed' | null>(null)
  const startCounts = useRef({ predictions: 0, formulas: 0, families: new Set<string>() })
  const saves = useRef(Promise.resolve())
  // 이 세트의 세 번째 문항이 **복습**(같은 공식의 다른 문항)인가 — 시작 · 끝을 한 번씩 센다(ia-design §5)
  const review = useRef<{ started: boolean; done: boolean } | null>(null)
  // 세트 시작은 한 번 — deps 변화 · StrictMode 재실행으로 다시 나가지 않게(G0 계약 §8)
  const startSent = useRef(false)
  // 학습자가 진행했을 때만(문항 마침 · 비교에서 넘어가기) 켠다 — 처음 열기 · 이어서 · 탐색 · 문제지 로드는 초점을 가져가지 않는다
  const focusOnAdvance = useRef(false)
  // 지금 문항의 문제지를 다시 여는 중인가 — 진행 직후 렌더는 아직 앞 문항의 문제지 상태로 그려졌다가 곧 내려가므로 그 제목에 초점을 두지 않는다
  const paperLoading = useRef(false)
  useEffect(() => {
    let alive = true
    void Promise.all([loadSyncedDissectionRecord(), cachedExamIds(REFLOW_VERSION)]).then(([synced, cached]) => {
      if (!alive) return
      const rec = synced.record
      // 「이어서」 인데 서버 사본을 못 읽었고 기기에 이어 갈 세트도 없다 — 새 세트를 짜서 active 를 덮지 않는다(resume-decision)
      const activeItems = resume && rec.active ? rec.active.items : null
      const fromUrl = (activeItems ?? initial).map(id => catalog.items.find(i => i.id === id)).filter((i): i is DissectionItem => Boolean(i))
      const valid = fromUrl.length === 3 && new Set(fromUrl.map(i => i.id)).size === 3 && new Set(fromUrl.map(i => i.type_id)).size === 1 && fromUrl[0].topic !== fromUrl[1].topic
      if (!explore && resumeDecision({ resume: Boolean(resume), reason: synced.reason, activeValid: activeItems !== null && valid }) === 'unavailable') { setBlocked('server'); return }
      recordRef.current = rec; setRecord(rec)
      startCounts.current = { predictions: rec.predictions.length, formulas: rec.formulas.length, families: new Set(rec.predictions.flatMap(p => p.family ? [p.family] : [])) }
      if (explore) { const siblings = catalog.items.filter(i => i.type_id === catalog.items.find(i => i.id === explore)?.type_id); setSlots(siblings); setIndex(Math.max(0, siblings.findIndex(i => i.id === explore))); const inspected = { ...rec, inspected: [...new Set([...(rec.inspected ?? []), explore])] }; recordRef.current = inspected; setRecord(inspected); saves.current = saves.current.then(async () => { if (!await saveDissectionRecord(inspected)) setMemoryOnly(true) }); return }
      const now = Date.now()
      const chosen = valid ? fromUrl : composeDissection(catalog, rec, now, cached, formulaTag)
      const last = chosen[2]
      const isReview = Boolean(last && rec.queue.some(q => q.due <= now && q.tag === last.formulaTag && q.source !== last.id))
      // 세트 시작은 **세션이** 센다 — 시작 버튼이 홈 · Today · 내 기록 · 이어서 판으로 흩어졌다(ia-design §2).
      // 이어서(resume)로 연 세트는 새 시작이 아니다.
      if (chosen.length && !(resume && rec.active && valid) && !review.current && !startSent.current) {
        startSent.current = true
        const exams = new Set(chosen.map(i => i.exam_id))
        track({ name: 'csat_session_started', props: { size: chosen.length, review: isReview, needed: [...exams].filter(e => !cached.includes(e)).length, cached: [...exams].filter(e => cached.includes(e)).length } })
      }
      if (isReview && !review.current) {
        review.current = { started: true, done: false }
        track({ name: 'csat_review_started', props: { size: 1, substituted: true } })
      }
      setSlots(chosen)
      if (resume && rec.active && valid) { setIndex(rec.active.index); setPairSeen(rec.active.pairSeen); setLoci(rec.active.loci) }
    }).catch(() => {
      // 기록 읽기가 던졌다 — 「여는 중…」 에 머물지 않고 다시 열기를 보인다(세트를 짜거나 저장하지 않는다)
      if (alive) setBlocked('failed')
    })
    return () => { alive = false }
  }, [catalog, initial, formulaTag, explore, resume])
  const current = slots[index]
  useEffect(() => {
    if (!current) return
    let alive = true; setPaper(null); paperLoading.current = true
    void loadPaper(current.exam_id, REFLOW_VERSION).then(p => { if (alive) { paperLoading.current = false; setPaper(p ?? 'missing') } })
    return () => { alive = false }
  }, [current])
  const persist = (next: DissectionRecord) => {
    recordRef.current = next; setRecord(next)
    saves.current = saves.current.then(async () => { if (!await saveDissectionRecord(next)) setMemoryOnly(true) })
  }
  const predict = (p: Prediction) => {
    if (!recordRef.current || recordRef.current.inspected?.includes(p.item)) return
    persist({ ...recordRef.current, predictions: [...recordRef.current.predictions, p] })
    track({ name: 'csat_session_explained', props: { kind: p.step === 1 ? 'evidence' : p.step === 2 ? 'reject' : 'more' } })
  }
  useEffect(() => {
    if (!recordRef.current || !slots.length || explore) return
    const next = { ...recordRef.current, active: index < slots.length ? { items: slots.map(i => i.id), index, pairSeen, loci } : undefined }
    recordRef.current = next
    saves.current = saves.current.then(async () => { if (!await saveDissectionRecord(next)) setMemoryOnly(true) })
  }, [index, slots, pairSeen, loci, explore])
  // 새 화면의 제목이 그려진 뒤 한 번만(문제지를 여는 동안은 제목이 없으니 기다렸다가 그때) — 스크롤 없이
  useEffect(() => {
    if (!focusOnAdvance.current || paperLoading.current) return
    const target = advanceFocusTarget(typeof document === 'undefined' ? null : document)
    if (!target) return
    focusOnAdvance.current = false
    target.focus({ preventScroll: true })
  }, [index, pairSeen, paper, record])
  if (blocked) {
    // 다시 열기는 문서 이동(<a>) — 같은 주소 Link 는 새 읽기를 하지 않을 수 있다. 「새로 시작」 만 학습자의 선택으로 새 세트를 짠다
    const self = resume ? '/csat/dissect?resume=1' : '/csat/dissect'
    return (
      <section className={styles.empty} role={blocked === 'failed' ? 'alert' : 'status'} data-testid="session-blocked" data-reason={blocked}>
        <p className="break-keep">{blocked === 'server' ? '진행 중이던 세트를 지금 불러오지 못했어요 — 세트가 사라진 게 아니에요. 다른 기기의 진행을 덮지 않으려고 새 세트를 만들지 않았어요.' : '학습 기록을 지금 읽지 못했어요. 잠시 뒤 다시 열어 주세요.'}</p>
        <a className={styles.primary} href={self} data-testid="session-reload">다시 열기</a>
        {blocked === 'server' ? <Link className={styles.textButton} href="/csat/dissect" data-testid="session-start-new">새로 시작</Link> : null}
      </section>
    )
  }
  if (!record) return <p aria-busy="true" className={styles.quiet}>해부할 문항을 여는 중…</p>
  if (!slots.length) return <section className={styles.empty}><p>이 공식으로 대조할 문항을 준비하고 있어요.</p><Link className={styles.primary} href="/csat">홈으로</Link></section>
  if (!explore && !reading && index === 2 && !pairSeen) return <section className={styles.pair} data-testid="pair-comparison"><p className={styles.eyebrow}>두 문항을 나란히 기억해 봅니다</p><h1 tabIndex={-1}>같은 유형,<br />어디가 달랐나요?</h1><dl><dt>같았던 것</dt><dd>{slots[0].formula === slots[1].formula ? slots[0].formula : '같은 유형에서도 근거를 연결하는 방식은 달랐어요.'}</dd><dt>달랐던 것</dt><dd>{slots[0].topic} / {slots[1].topic}<br />{slots[0].format} / {slots[1].format}<br />근거 자리 · {loci[slots[0].id]} / {loci[slots[1].id]}</dd></dl><p className={styles.quiet}>마지막 한 문항에서 직접 확인해 보세요.</p><button className={styles.primary} onClick={() => { focusOnAdvance.current = true; setPairSeen(true); window.scrollTo(0, 0) }}>다른 지문에서 확인하기</button></section>
  if (!current) {
    const predictions = record.predictions.slice(startCounts.current.predictions)
    const families = [...new Set(predictions.flatMap(p => p.family ? [p.family] : []))].filter(f => !startCounts.current.families.has(f))
    if (review.current && !review.current.done) { review.current.done = true; track({ name: 'csat_review_done', props: { size: 1, substituted: true } }) }
    const nextDue = record.queue.map(q => q.due).filter(d => d > Date.now()).sort((a, b) => a - b)[0]
    return <section className={styles.finish} data-testid="finish"><p className={styles.eyebrow}>오늘의 해부</p><h1 tabIndex={-1}>출제자의 수를<br />한 번 더 읽었어요.</h1><p>예측 {predictions.filter(p => p.hit).length}/{predictions.length} 적중 · 공식 +{record.formulas.length - startCounts.current.formulas} · 새 계열 {families.length}</p>
      {/* 다음 할 일 — 끝 화면이 막다른 곳이 되지 않게(ia-design §2-4 · 중단 이유 S5 · S11) */}
      <div data-testid="finish-next">
        {families.length ? <p>새로 만난 함정 계열: {families.slice(0, 4).join(' · ')}</p> : null}
        <p>{nextDue ? `다음 복습: ${Math.max(1, Math.round((nextDue - Date.now()) / 86400000))}일 뒤 — 같은 설계를 가진 다른 문항으로 물어요.` : '잡힌 복습이 없어요. 헷갈린 문항은 「헷갈려요」로 남기면 3일 뒤 다른 문항으로 다시 물어요.'}</p>
      </div>{memoryOnly && <p role="status">기기 저장이 막혀 이번 창을 닫으면 기록이 사라져요.</p>}<Link href="/csat" className={styles.primary}>홈으로</Link><Link href="/csat/dissect" className={styles.textButton} onClick={() => window.location.assign('/csat/dissect')}>한 유형 더</Link></section>
  }
  const reflow = paper && paper !== 'missing' ? paper.items.find(i => i.no === current.no) : null
  const transferSource = record.queue.find(q => q.due <= Date.now() && q.tag === current.formulaTag && q.source !== current.id)
  const transferFormula = transferSource ? catalog.items.find(i => i.id === transferSource.source)?.formula : slots[0].formula
  return <>
    <div className={styles.sessionTop} data-testid="dissection-progress"><div><span className={styles.eyebrow}>{explore ? '문항 살펴보기' : `기출 해부 · ${index+1}/${slots.length}문항`}</span><h2>{reading ? '분석 읽고 듣기' : '예측에서 기준으로'}</h2><p className={styles.quiet}>문장을 고르고 풀이와 대조한 뒤, 다른 지문에 남길 기준을 찾아요.</p></div><Link className={styles.textButton} href={`/csat/item/${toItemSlug(current.id)}`}>이 문항 먼저 풀기</Link></div>
    <nav className={styles.contextNav} aria-label="기출 학습 위치">
      <Link className={styles.textButton} href="/csat">학습 허브</Link>
      <span>{catalog.types.find(t => t.id === current.type_id)?.name} · {current.exam_id} {current.no}번</span>
      <details className={styles.typeGroup}><summary>다른 문항 보기</summary>{catalog.items.map(other => <Link key={other.id} className={styles.exploreRow} aria-current={other.id === current.id ? 'page' : undefined} href={`/csat/dissect?item=${toItemSlug(other.id)}`}>{other.exam_id} · {other.no}번 · {other.topic}</Link>)}</details>
      {index > 0 && <Link className={styles.textButton} href={`/csat/dissect?item=${toItemSlug(slots[index - 1].id)}`}>이전 문항</Link>}
      {index + 1 < slots.length && <Link className={styles.textButton} href={`/csat/dissect?item=${toItemSlug(slots[index + 1].id)}`}>다음 문항</Link>}
      {!reading && <button className={styles.textButton} onClick={() => { if (recordRef.current) persist({ ...recordRef.current, inspected: [...new Set([...(recordRef.current.inspected ?? []), current.id])] }); setReading(true) }}>분석 바로 읽고 듣기</button>}
      {reading && !explore && <button className={styles.textButton} onClick={() => setReading(false)}>예측 학습으로 돌아가기</button>}
    </nav>
    {!reading && record.inspected?.includes(current.id) && <p className={styles.quiet}>분석을 먼저 읽은 문항이에요. 다시 예측할 수 있지만 적중 통계에는 넣지 않아요.</p>}
    {memoryOnly && <p className={styles.quiet} role="status">기기 저장이 막혀 이번 창에서만 기록을 보관해요.</p>}
    {paper === null ? <p aria-busy="true" className={styles.quiet}>문제지를 여는 중…</p> : !reflow ? <section className={styles.empty}><h1>{catalog.exams[current.exam_id]?.label} · {current.no}번</h1><PaperDrop catalog={catalog} needed={[current.exam_id]} compact onLoaded={p => { if (p.exam_id === current.exam_id) setPaper(p) }} />{/* 막다른 화면 금지(2026-10-10 1440 통합) — 예측 · 분석 읽기는 문제지가 있어야 하지만, 해설 극장은 문제지 없이도 지문 지도와 분석을 준다 */}<p className={styles.quiet}>문제지가 아직 없어도 이 문항의 출제 설계는 볼 수 있어요.</p><Link className={`${styles.primary} self-start`} href={`/csat/item/${toItemSlug(current.id)}`} data-testid="dissect-to-theater">해설 극장에서 이 문항 보기</Link></section> : reading ? <AnalysisReading key={current.id} item={current} paper={reflow} onReadAgain={() => setPaper('missing')} /> : <ItemScreen key={current.id} draft={recordRef.current?.drafts?.[current.id]} onDraft={draft => { if (recordRef.current) persist({ ...recordRef.current, drafts: { ...recordRef.current.drafts, [current.id]: draft } }) }} item={current} seq={index + 1} paper={reflow} crop={cropOf(current.exam_id, current.no)} seed={record.seed} typeName={catalog.types.find(t => t.id === current.type_id)?.name ?? '기출'} transferFormula={transferFormula} onReadAgain={() => setPaper('missing')} onPrediction={predict} onDone={async (decision, evidenceLocus) => {
      if (!recordRef.current) return
      const next = recordDecision(recordRef.current, current, decision, Date.now(), catalog.items)
      if (next.drafts) { next.drafts = { ...next.drafts }; delete next.drafts[current.id] }
      setLoci(previous => ({ ...previous, [current.id]: evidenceLocus })); persist(next); await saves.current
      focusOnAdvance.current = true
      setIndex(i => i + 1); window.scrollTo(0, 0)
    }} />}
  </>
}
