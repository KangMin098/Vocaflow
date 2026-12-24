'use client'

// apps/web/src/components/csat/bundle/BundleSteps.tsx
//
// 묶음의 장면들 — 공부 문항(먼저 판단 → 갈래 길) · 대조 장 · 전이 문항.
// 정답 자료는 판단(또는 해설 보기) 뒤 서버에서 받는다(`bundle-api.ts`). 갈래 판정은 순수 함수(`pathOf`).

import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

import { JudgeFirst, type JudgeCommit, type JudgeConfidence } from '@/components/csat/theater/JudgeFirst'
import { LedgerProcess } from '@/components/csat/theater/LedgerProcess'
import { FitOutBand, LureAsks, PickVsEvidence } from '@/components/csat/theater/ProcessReveal'
import { track } from '@/lib/analytics/client'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import type { Criterion } from '@/lib/csat/attempts/criterion'
import { criterionTagSeed } from '@/lib/csat/attempts/criterion'
import { keepCriterion } from '@/lib/csat/criteria/my-criteria'
import { hashTag } from '@/lib/csat/dissect'
import { persistPrinciple } from '@/lib/csat/principle-save'
import { updateDissectionRecord } from '@/lib/csat/session/store'
import { rootOf } from '@/lib/csat/imprint/roots'
import type { CriteriaSlice } from '@/lib/csat/method/ledger-core'
import { typeLabelOf } from '@/lib/csat/teaching-contract-core'
import { fitOutOf } from '@/lib/csat/method/fit-out'
import { lureAsksOf, pickedSpots, type ScaffoldMode } from '@/lib/csat/method/process'
import type { Takeaway } from '@/lib/csat/takeaway-core'
import { CIRCLED_N, TYPE_SCENE_BEATS, lureTapHit, pathOf, stampedTraps, transferOutcome, type BundlePath, type ContrastReveal, type ItemReveal, type PublicBundleItem } from '@/lib/csat/bundles/model'

import { fetchContrast, fetchItemReveal, fragmentUrl, newId, skipToReveal, solidEvidence, submitJudge, type JudgedOutcome } from './bundle-api'
import { FragmentPlayer, type AdapterFactory } from './FragmentPlayer'
import { AnswerScene, beatOfCue, GATE_BEATS, ContrastOverlay, LureSet, SceneRootContext, useSteppedBeat, circledWith } from './Scenes'
import { BundlePaper } from './BundlePaper'
import { SentenceMap } from './SentenceMap'
import { sceneRenderable } from './TypeScenes'
import { TakeawayScene } from './Takeaway'
import styles from './bundle.module.css'

export type BundleStepName = 'start' | 'task' | 'judge' | 'skip' | 'path' | 'lure_tap' | 'pause' | 'take' | 'recall' | 'overlay' | 'criterion_saved' | 'transfer' | 'finish'
export type BundleTrackPath = BundlePath | 'none'

export function trackStep(step: BundleStepName, o: { path?: BundleTrackPath; item?: number; hit?: boolean | null } = {}) {
  track({ name: 'csat_bundle_step', props: { step, path: o.path ?? 'none', item: o.item ?? -1, hit: o.hit ?? null } })
}

const circled = (n: number | null | undefined) => (n != null ? CIRCLED_N[n] ?? String(n) : '')

// ── 근거 → 정답(핵심 장면 ①) ─────────────────────────────────────────

/**
 * 강의 조각 큐 → 장면 박자 — 근거→정답 · 내 오답 장면 둘 다.
 * `driven`(지시문 7 §2): 강의가 장면과 함께 시작하므로 첫 큐 전까지 박자 0에서 기다린다. 조각을 못 받으면 `fail` 로 장면이 스스로 간다.
 * 장면 띠의 자막(`caption`)도 여기서 받는다 — 강의 문장만, 없으면 빈 띠.
 */
function useTransformBeat(reveal: ItemReveal, wrong: number | null = null, driven = false) {
  const [beat, setBeat] = useState<number | null>(driven ? 0 : null)
  const [lureBeat, setLureBeat] = useState<number | null>(driven ? 0 : null)
  const [caption, setCaption] = useState<ReactNode | null>(null)
  // 빈칸 틀 통과 장면은 박자 셋(틀 → 통과 → 결과) — 큐를 그 셋에 나눈다
  const gate = reveal.gate
  const n = gate ? GATE_BEATS : reveal.typeScene && sceneRenderable(reveal.typeScene) ? TYPE_SCENE_BEATS : reveal.pairs?.answer.length ?? 0
  const lp = wrong != null ? reveal.pairs?.lures?.[String(wrong)] ?? [] : []
  const gateLure = gate != null && wrong != null && gate.lures?.[String(wrong)] != null
  const ln = gateLure ? GATE_BEATS : lp.reduce((s, p) => s + (p.keep ? 2 : 1), 0) + 1
  const onCue = (kind: string, index: number, total: number) => {
    if (kind === 'transform') setBeat(beatOfCue(index, total, n))
    if (kind === 'lure' && (lp.length || gateLure)) setLureBeat(beatOfCue(index, total, ln))
  }
  const fail = () => {
    setBeat(null)
    setLureBeat(null)
  }
  // 강의가 끝나면 장면도 끝 박자에 선다(되묻기 · 쉼으로 마지막 큐가 박자를 다 채우지 못해도)
  const finish = () => {
    setBeat((b) => (b == null ? b : n))
    setLureBeat((b) => (b == null ? b : ln))
  }
  return { beat: useSteppedBeat(beat), lureBeat: useSteppedBeat(lureBeat), onCue, caption, setCaption, fail, finish }
}

function CaseLine({ reveal }: { reveal: ItemReveal }) {
  if (!reveal.cue.trim()) return null
  return (
    <p className={`${styles.hint} break-keep`} data-testid="bundle-case">
      <b>이번 사례</b> — {reveal.cue}
    </p>
  )
}

// ── 원문 곁판 ────────────────────────────────────────────────────────

export interface PaperCfg {
  onPick?: (sentence: number) => void
  onStatus?: (status: PaperStatus) => void
  evidence?: readonly number[]
  lure?: readonly number[]
  mine?: number | null
  /** 문장 번호별 기기 문제지 원문(seq 12 A3) */
  onLines?: (lines: (string | null)[] | null) => void
}

export type PaperStatus = 'loading' | 'missing' | 'unreadable' | 'ready'

/**
 * 묶음 시작에서 준비된 회차(null = 준비 단계 없음 · 곁판을 늘 띄운다). 준비 안 된 회차는 「시험지 없이」 진행 —
 * 곁판을 띄우지 않고, 막대에 번호를 크게 두어 종이 시험지와 번호로 맞춘다(원문 조각은 막대에 싣지 않는다).
 */
export const PaperReadyContext = createContext<ReadonlySet<string> | null>(null)
export const NO_PAPER_HINT = '시험지 없이 진행 중이에요. 종이 시험지를 옆에 두고, 그 답을 정한 문장의 번호를 고르세요. 번호는 지문의 문장 순서예요.'

/** 곁판이 없을 때 짚기 단추 위 한 줄 — 원문 조각은 막대에 싣지 않으므로 종이 시험지 번호로 맞춘다 */
export const NO_PAPER_POINTER = '문장 원문은 종이 시험지에서 보세요. 번호는 지문의 문장 순서예요.'

export function usePaperOpen(catalog: LearnerCatalog | null | undefined, item: PublicBundleItem): boolean {
  const ready = useContext(PaperReadyContext)
  return Boolean(catalog) && (ready == null || ready.has(item.id.split('#')[0]))
}

/**
 * 주 판 + (카탈로그가 있고 그 회차 시험지가 준비됐으면) 원문 곁판.
 * 판단 단계(`paperMain`)에서는 원문이 주 영역(넓은 쪽 · 먼저)이고 답 · 확신 입력이 곁이다(4차 §5 — 배치만, 꾸밈은 시안 뒤).
 */
function WithPaper({ catalog, item, cfg, paperMain = false, children }: { catalog?: LearnerCatalog | null; item: PublicBundleItem; cfg: PaperCfg; paperMain?: boolean; children: ReactNode }) {
  const open = usePaperOpen(catalog, item)
  if (!catalog || !open) return <>{children}</>
  // 두 칸에 고정 key — 순서만 바꿀 때 다시 마운트하지 않는다. key 가 없으면 시험지가 다시 떠
  // 'loading' 을 알리고 배치가 되돌아가 무한히 오가며, 판단 단추가 계속 갈려 초점을 잃었다(5차 실서버)
  const paper = <BundlePaper key="paper" catalog={catalog} itemId={item.id} label={item.label} sentences={item.sentences} onPick={cfg.onPick} onStatus={cfg.onStatus} onLines={cfg.onLines} evidence={cfg.evidence} lure={cfg.lure} mine={cfg.mine} />
  return (
    <div className={styles.withPaper} data-layout={paperMain ? 'paper-main' : 'side'} data-testid="bundle-with-paper">
      {paperMain ? [paper, <Fragment key="body">{children}</Fragment>] : [<Fragment key="body">{children}</Fragment>, paper]}
    </div>
  )
}

// ── 공부 문항 ────────────────────────────────────────────────────────

export interface StudyResult {
  path: BundlePath
  outcome: JudgedOutcome
  /** 공개 뒤 받은 한 줄 — 다음 문항 떠올리기(recall)에 쓴다 */
  takeaway?: Takeaway | null
}

/**
 * 공부 문항 — (떠올리기) → 먼저 판단 → 갈래 길 → 가져갈 한 줄(지시문 6 §5 · 문항의 마지막 장면).
 * `recall`: 같은 유형의 앞 문항에서 한 줄을 채웠으면, 판단 전에 한 곳만 비운 같은 채우기로 먼저 떠올린다.
 */
export function StudyItem({ bundleId, typeId, item, index, firstOfType, recall = false, recallTakeaway = null, criteria = null, recheck = null, scaffold, makeAdapter, paperCatalog, onPhase, onDone }: { bundleId: string; typeId: string; item: PublicBundleItem; index: number; firstOfType: boolean; recall?: boolean; /** 떠올리기 한 줄 — 앞 문항 공개 뒤 받은 것(#16) */ recallTakeaway?: Takeaway | null; /** 판단 전 걸음 조각(서버 criteriaSliceOf) */ criteria?: CriteriaSlice | null; /** 재확인(phase=delayed) — 원 문항 slug. 한 줄 · 강의 권유 없이 판단부터 받고 delayed 로 기록한다 */ recheck?: { src: string } | null; /** 판단 전 걸음(PROCESS_V2 §6) — 기본: 공부 문항 full · 재확인 folded. 원장에 유형이 없으면 걸음 없이 예전 판단 */ scaffold?: ScaffoldMode; makeAdapter?: AdapterFactory; paperCatalog?: LearnerCatalog | null; /** 단계가 바뀔 때 — 단독 문항이 「한 줄」 뒤에만 전이 연결을 여는 데 쓴다 */ onPhase?: (p: 'recall' | 'judge' | 'path' | 'take') => void; onDone: (r: StudyResult) => void }) {
  const [phase, setPhase] = useState<'recall' | 'judge' | 'path' | 'take'>(recall && recallTakeaway?.fill ? 'recall' : 'judge')
  useEffect(() => { onPhase?.(phase) }, [phase, onPhase])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<JudgedOutcome | null>(null)
  const [reveal, setReveal] = useState<ItemReveal | null>(null)
  const [path, setPath] = useState<BundlePath | null>(null)
  const session = useRef(newId())
  const mutation = useRef<{ key: string; id: string } | null>(null)
  // 판단 중 문제지에서 짚은 근거 문장 — JudgeFirst 의 selectedSentence 로 내려 제출에 실린다
  const [picked, setPicked] = useState<number | null>(null)
  const [pathPaper, setPathPaper] = useState<PaperCfg>({})
  const paperOn = usePaperOpen(paperCatalog, item)
  const [paperStatus, setPaperStatus] = useState<PaperStatus>('loading')
  // PROCESS_V2 — 판단 전 걸음(원장 v2.2). 걸음을 받은 시도는 숙달에 넣지 않는다(서버에 scaffold 로 알린다)
  const mode: ScaffoldMode = criteria ? (scaffold ?? (recheck ? 'folded' : 'full')) : 'none'
  const scaffolded = useRef(mode === 'full')
  const onScaffold = useCallback((r: boolean) => { scaffolded.current = r }, [])
  const [stepsActive, setStepsActive] = useState(false)
  const [tap, setTap] = useState<{ n: number; seq: number } | null>(null)
  // 걸음에서 짚은 문장 — 공개 뒤 「내가 짚은 곳 ↔ 근거 자리」(서버로 보내지 않는다 · 화면 대조만)
  const [stepPicks, setStepPicks] = useState<number[][]>([])
  // 기기 문제지 원문(문장 번호별) — 있으면 걸음 짚기 · 공개 뒤 대조가 막대 대신 원문을 그린다(seq 12 A3). 서버로 보내지 않는다
  const [paperLines, setPaperLines] = useState<(string | null)[] | null>(null)
  const lines = paperOn ? paperLines : null
  const sceneRoot = rootOf(typeId)

  const open = async (o: JudgedOutcome, confidence: JudgeConfidence | null, skipped: boolean) => {
    const r = await fetchItemReveal(bundleId, item.slug)
    const p = pathOf({ isCorrect: o.isCorrect, confidence, skipped, firstOfType }).path
    setOutcome(o)
    setReveal(r)
    setPath(p)
    setPhase('path')
    trackStep('path', { path: p, item: index })
  }
  const submit = async (c: JudgeCommit) => {
    if (pending) return
    setPending(true)
    setError(null)
    const key = `${c.choice}|${c.evidenceSentence}|${c.confidence ?? ''}`
    if (mutation.current?.key !== key) mutation.current = { key, id: newId() }
    try {
      const o = await submitJudge({ bundle: bundleId, slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current, mutationId: mutation.current.id, commit: c, phase: recheck ? 'delayed' : 'practice', src: recheck?.src ?? null, scaffold: scaffolded.current })
      trackStep('judge', { item: index, hit: o.isCorrect })
      if (mode !== 'none') track({ name: 'csat_process_step', props: { action: 'submit', step: -1, total: -1, answer: 'none', mode, counted: !scaffolded.current } })
      await open(o, c.confidence, false)
    } catch {
      setError('지금은 채점하지 못했어요. 다시 눌러 주세요')
    } finally {
      setPending(false)
    }
  }
  const skip = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const o = await skipToReveal({ slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current })
      trackStep('skip', { item: index })
      await open(o, null, true)
    } catch {
      setError('지금은 열지 못했어요. 다시 눌러 주세요')
    } finally {
      setPending(false)
    }
  }

  if (phase === 'recall') return <TakeawayScene typeId={typeId} takeaway={recallTakeaway} mode="recall" onDone={() => setPhase('judge')} onSkip={() => setPhase('judge')} />
  if (phase === 'judge') {
    const judge = <JudgeFirst steps sentences={item.sentences} phase="practice" underlines={item.underlines} pending={pending} error={error} selectedSentence={picked} onSentence={setPicked} onSubmit={(c) => void submit(c)} onSkip={() => void skip()} paperSide="right" paperPick={paperOn} paperStatus={paperOn ? paperStatus : null} barsHint={paperCatalog != null && !paperOn ? NO_PAPER_HINT : undefined} />
    return (
      <WithPaper catalog={paperCatalog} item={item} paperMain={paperStatus === 'ready'} cfg={{ onPick: pending ? undefined : (k) => (stepsActive ? setTap((t) => ({ n: k, seq: (t?.seq ?? 0) + 1 })) : setPicked((p) => (p === k ? null : k))), onStatus: setPaperStatus, onLines: setPaperLines, mine: stepsActive ? null : picked }}>
      <div className={styles.panel} data-testid={`bundle-item-${index}`} data-phase="judge">
        {firstOfType ? (
          <div className={styles.recommend} data-testid="bundle-recommend">
            <button type="button" className={styles.primaryBig} disabled={pending} onClick={() => void skip()} data-testid="bundle-recommend-guided">
              강의와 같이 풀기
              <span aria-hidden="true">→</span>
            </button>
            <span className={`${styles.hint} break-keep`}>처음 만나는 유형이라 권해요. 혼자 해 보려면 아래에서 {mode === 'full' ? '걸음부터 따라가세요' : '답부터 고르세요'}.</span>
          </div>
        ) : (
          <p className={`${styles.firstStep} break-keep`} data-testid="bundle-first-step">
            <span aria-hidden="true">1</span> {mode === 'full' ? '걸음부터 따라가세요' : '답 번호부터 고르세요'}
          </p>
        )}
        <div className={styles.judgeWrap} data-first={!firstOfType} data-nopaper={paperCatalog != null && !paperOn}>
          {criteria && mode !== 'none' ? (
            <LedgerProcess criteria={criteria} sentences={item.sentences} lines={paperStatus === 'ready' ? lines : null} mode={mode} pickPointer={paperOn ? undefined : NO_PAPER_POINTER} tap={tap} onActive={setStepsActive} onPicks={setStepPicks} onScaffold={onScaffold} disabled={pending}>
              {judge}
            </LedgerProcess>
          ) : judge}
        </div>
      </div>
      </WithPaper>
    )
  }
  if (!outcome || !reveal || !path) return null
  const finish = () => onDone({ path, outcome, takeaway: reveal.ledger?.takeaway ?? null })
  if (phase === 'take') {
    const wrong = outcome.choice != null && outcome.answer != null && outcome.choice !== outcome.answer ? outcome.choice : null
    const itemCase = {
      itemId: item.id,
      cue: reveal.cue,
      trap: wrong != null ? { how: reveal.lureHow[String(wrong)] ?? null, name: stampedTraps(reveal, outcome.traps)[String(wrong)] ?? null } : null,
    }
    return <TakeawayScene typeId={typeId} takeaway={reveal.ledger?.takeaway} mode="full" itemCase={itemCase} onDone={finish} />
  }
  // 유형 한 줄이 있으면 공개 장면 바로 다음이 「가져갈 한 줄」 — 없으면 바로 다음 문항
  const done = () => (reveal.ledger?.takeaway ? setPhase('take') : finish())
  return (
    <SceneRootContext.Provider value={sceneRoot}>
    <WithPaper catalog={paperCatalog} item={item} cfg={pathPaper}>
    <div className={styles.panel} data-testid={`bundle-item-${index}`} data-phase="path" data-path={path}>
      <FitOutBand fit={fitOutOf(item.id)} />
      {/* 공개 → 오답 거르는 물음 → 짚은 곳 ↔ 근거(INBOX 19:00 #5 순서 — 물음은 공개 뒤에만) */}
      {mode !== 'none' && outcome.choice != null && lureAsksOf(reveal.ledger ? { lure_questions: reveal.ledger.lureQuestions } : null).length ? <LureAsks asks={lureAsksOf({ lure_questions: reveal.ledger?.lureQuestions ?? [] })} choiceLabel={`${circled(outcome.choice)} 선지`} /> : null}
      {mode !== 'none' ? <PickVsEvidence mine={pickedSpots(stepPicks, outcome.evidenceSentence)} evidence={solidEvidence(outcome, reveal.evidence)} sentences={item.sentences} lines={lines} /> : null}
      {path === 'fast' ? <FastPath bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
      {path === 'contrast' ? <ContrastPath typeId={typeId} firstSay={criteria?.method[0]?.say ?? null} bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} index={index} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
      {path === 'guided' ? <GuidedPath bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} index={index} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
    </div>
    </WithPaper>
    </SceneRootContext.Provider>
  )
}

type PathProps = { bundleId: string; item: PublicBundleItem; reveal: ItemReveal; outcome: JudgedOutcome; makeAdapter?: AdapterFactory; paper: (cfg: PaperCfg) => void; onNext: () => void }

/** 빠른 길 — 근거 → 정답 변환을 한 번 확인하고 다음으로 */
function FastPath({ bundleId, item, reveal, outcome, makeAdapter, paper, onNext }: PathProps) {
  const [active, setActive] = useState<number | null>(null)
  const { beat, onCue, caption, setCaption, fail, finish } = useTransformBeat(reveal, null, true)
  useEffect(() => paper({ evidence: reveal.evidence, mine: outcome.evidenceSentence }), [paper, reveal, outcome])
  return (
    <>
      <h3 className={`${styles.panelTitle} break-keep`} data-testid="bundle-fast">맞혔고 확실했어요. 근거가 정답으로 옮겨진 자리만 확인해요.</h3>
      <SentenceMap sentences={item.sentences} label="근거 자리" evidence={reveal.evidence} support={reveal.support} roles={reveal.roles} roleLabels={reveal.roleLabels} active={active} />
      <AnswerScene reveal={reveal} answer={outcome.answer} beat={beat} sentences={item.sentences} caption={caption} />
      <FragmentPlayer auto urls={[fragmentUrl(bundleId, { kind: 'transform', slug: item.slug })]} title="근거 → 정답 설명" sentences={item.sentences} makeAdapter={makeAdapter} onTarget={(s) => setActive(s)} onCue={onCue} onCaption={setCaption} onFail={fail} onDone={finish} quiet />
      <LureSet reveal={reveal} chosen={null} traps={stampedTraps(reveal, outcome.traps)} sentences={item.sentences} />
      <CaseLine reveal={reveal} />
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-next">
          다음
        </button>
      </div>
    </>
  )
}

/** 대조 길 — 내가 고른 오답이 비튼 자리를 먼저 짚고, 그 뒤에 비튼 방식 · 함정 이름 · 역할 이름표가 열린다 */
function ContrastPath({ bundleId, item, reveal, outcome, index, typeId, firstSay = null, makeAdapter, paper, onNext }: PathProps & { index: number; typeId?: string; firstSay?: string | null }) {
  // 대조 지도 머리 — 유형 이름 + 그 유형 첫 걸음 say(PROCESS_PILOT §10-3 · 번호 · 막대만으로 전하지 않는다). 유형 공통 말이라 정답과 무관
  const typeName = typeLabelOf(typeId)
  const mapHead = typeName ? { type: typeName, say: firstSay } : null
  const wrong = outcome.choice != null && outcome.answer != null && outcome.choice !== outcome.answer ? outcome.choice : null
  const spots = wrong != null ? reveal.lureSpots[String(wrong)] : undefined
  // 짚을 것: 고른 오답의 비튼 자리 · 맞혔지만 헷갈렸으면 정답 근거 · 비튼 자리 자료가 없으면 짚기 없이 공개
  const target: 'lure' | 'evidence' | 'none' = wrong != null ? (spots?.length ? 'lure' : 'none') : 'evidence'
  const [tapped, setTapped] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const { beat, lureBeat, onCue, caption, setCaption, fail, finish } = useTransformBeat(reveal, wrong, true)
  const opened = target === 'none' || tapped != null
  // 공개 뒤에는 한 번에 한 장면(3차 §4): 내 오답 어긋남 → 근거 → 정답 → (요청 시) 나머지 오답
  const [scene, setScene] = useState<'mine' | 'answer' | 'others'>(wrong != null ? 'mine' : 'answer')
  const lurePairs = wrong != null ? reveal.pairs?.lures?.[String(wrong)] : undefined
  const hit = tapped == null ? null : target === 'lure' ? lureTapHit(spots, tapped) : reveal.evidence.includes(tapped)
  const tap = (i: number) => {
    if (tapped != null) return
    setTapped(i)
    trackStep('lure_tap', { path: 'contrast', item: index, hit: target === 'lure' ? lureTapHit(spots, i) : reveal.evidence.includes(i) })
  }
  // 곁판: 짚기 전에는 문제지 위에서도 짚을 수 있고, 공개 뒤에는 근거(실선) · 비튼 자리(점선)를 그린다
  useEffect(() => {
    paper(!opened ? { onPick: tap } : scene === 'mine' ? { lure: spots ?? [], mine: tapped } : { evidence: reveal.evidence, mine: tapped })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, tapped, scene])
  // 장면마다 그 장면의 강의 조각 하나 — 내 오답 장면은 고른 오답 긴 판, 근거 → 정답 장면은 변환 조각
  const sceneUrls = scene === 'mine' && wrong != null ? [fragmentUrl(bundleId, { kind: 'lure', slug: item.slug, choice: wrong, size: 'long' })] : [fragmentUrl(bundleId, { kind: 'transform', slug: item.slug })]
  const toScene = (s: 'mine' | 'answer' | 'others') => {
    if (s !== 'others') setCaption(null)
    setScene(s)
  }
  return (
    <>
      <h3 className={`${styles.panelTitle} break-keep`} data-testid="bundle-contrast-ask">
        {target === 'lure'
          ? `내가 고른 ${circledWith(wrong, '은', '는')} 지문의 어느 문장을 비틀었을까요? 그 문장을 짚어 보세요.`
          : target === 'evidence'
            ? '답은 맞았어요. 헷갈렸다면 그 답을 정한 문장을 다시 짚어 보세요.'
            : `내가 고른 ${circledWith(wrong, '이', '가')} 어디서 어긋났는지 봐요.`}
      </h3>
      {scene !== 'others' || !opened ? (
      <SentenceMap
        sentences={item.sentences}
        label={!opened ? '짚을 문장' : scene === 'mine' ? '비튼 자리' : '근거 자리'}
        picked={tapped}
        evidence={opened && scene === 'answer' ? reveal.evidence : []}
        support={opened && scene === 'answer' ? reveal.support : []}
        lure={opened && scene === 'mine' && spots ? spots : []}
        roles={opened ? reveal.roles : null}
        roleLabels={opened ? reveal.roleLabels : null}
        active={active}
        onTap={opened ? undefined : tap}
        head={mapHead}
        testId="bundle-contrast-map"
      />
      ) : null}
      {opened && scene === 'mine' ? (
        <div className={styles.reveal} data-testid="bundle-contrast-reveal" data-scene="mine" data-hit={hit == null ? 'na' : String(hit)}>
          {hit != null ? (
            <small className="break-keep" role="status">
              {hit ? '그 자리예요.' : target === 'lure' ? '비튼 자리는 점선으로 비켜난 막대예요.' : '정답 근거는 실선 막대예요.'}
            </small>
          ) : null}
          {lurePairs?.length ? (
            <LureSet reveal={reveal} chosen={wrong} traps={stampedTraps(reveal, outcome.traps)} withOthers={false} beat={lureBeat} sentences={item.sentences} caption={caption} />
          ) : (
            <>
              {wrong != null && reveal.lureHow[String(wrong)] ? (
                <span className="break-keep" data-testid="bundle-lure-how">
                  {circledWith(wrong, '은', '는')} {reveal.lureHow[String(wrong)]}.
                </span>
              ) : null}
              {wrong != null && stampedTraps(reveal, outcome.traps)[String(wrong)] ? <span className={styles.trapName} data-testid="bundle-trap-name">{stampedTraps(reveal, outcome.traps)[String(wrong)]}</span> : null}
            </>
          )}
        </div>
      ) : null}
      {opened && scene === 'answer' ? (
        <div className={styles.reveal} data-testid="bundle-contrast-answer" data-scene="answer" data-hit={wrong == null && hit != null ? String(hit) : 'na'}>
          {wrong == null && hit != null ? (
            <small className="break-keep" role="status">{hit ? '그 자리예요.' : '정답 근거는 실선 막대예요.'}</small>
          ) : null}
          <AnswerScene reveal={reveal} answer={outcome.answer} beat={beat} sentences={item.sentences} caption={caption} />
          <CaseLine reveal={reveal} />
        </div>
      ) : null}
      {opened && scene === 'others' ? (
        <div className={styles.reveal} data-testid="bundle-contrast-others" data-scene="others">
          <LureSet reveal={reveal} chosen={null} traps={stampedTraps(reveal, outcome.traps)} sentences={item.sentences} />
        </div>
      ) : null}
      {opened ? (
        <>
          {scene !== 'others' ? (
            <FragmentPlayer
              key={scene}
              auto
              urls={sceneUrls}
              title="공개 순간 강의"
              sentences={item.sentences}
              makeAdapter={makeAdapter}
              onTarget={(s) => setActive(s)}
              onCue={onCue}
              onCaption={scene === 'answer' || lurePairs?.length ? setCaption : undefined}
              onFail={fail}
              onDone={finish}
              quiet
            />
          ) : null}
          <div className={styles.actions}>
            {scene === 'mine' ? (
              <button type="button" className={styles.primary} onClick={() => toScene('answer')} data-testid="bundle-scene-answer">
                근거 → 정답 보기
              </button>
            ) : (
              <>
                <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-next">
                  다음
                </button>
                {Object.keys(reveal.pairs?.lures ?? {}).some((n) => Number(n) !== wrong) ? (
                  <button type="button" className={styles.quiet} aria-pressed={scene === 'others'} onClick={() => toScene(scene === 'others' ? 'answer' : 'others')} data-testid="bundle-scene-others">
                    {scene === 'others' ? '근거 → 정답으로' : '다른 오답도 보기'}
                  </button>
                ) : null}
              </>
            )}
          </div>
        </>
      ) : null}
    </>
  )
}

/** 같이 가는 길 — 강의가 앞에서 끌고(여는 말 → 근거 변환 → 오답 짧은 판), 중간 멈춤에서 묻는다. 숙달로 세지 않는다 */
function GuidedPath({ bundleId, item, reveal, outcome, index, makeAdapter, paper, onNext }: PathProps & { index: number }) {
  const [active, setActive] = useState<number | null>(null)
  const [heard, setHeard] = useState(false)
  const [asking, setAsking] = useState(false)
  const [ext, setExt] = useState<{ n: number; seq: number } | null>(null)
  const { beat, onCue } = useTransformBeat(reveal)
  // 곁판: 문장 짚기 멈춤 동안에는 문제지 위에서 짚고, 강의를 다 들은 뒤에는 근거를 그린다
  useEffect(() => {
    paper(heard ? { evidence: reveal.evidence } : asking ? { onPick: (n) => setExt((e) => ({ n, seq: (e?.seq ?? 0) + 1 })) } : {})
  }, [paper, heard, asking, reveal])
  const urls = [
    fragmentUrl(bundleId, { kind: 'open', slug: item.slug }),
    fragmentUrl(bundleId, { kind: 'transform', slug: item.slug }),
    fragmentUrl(bundleId, { kind: 'lure', slug: item.slug, size: 'short' }),
  ]
  return (
    <>
      <h3 className={`${styles.panelTitle} break-keep`} data-testid="bundle-guided">강의와 같이 가요. 중간에 멈추면 고르거나 짚어 보세요.</h3>
      <SentenceMap
        sentences={item.sentences}
        label="강의가 가리키는 문장"
        evidence={heard ? reveal.evidence : []}
        roles={heard ? reveal.roles : null}
        roleLabels={heard ? reveal.roleLabels : null}
        active={active}
        testId="bundle-guided-map"
      />
      <FragmentPlayer
        urls={urls}
        title="같이 가는 강의"
        startLabel="강의와 같이 가기"
        sentences={item.sentences}
        makeAdapter={makeAdapter}
        onTarget={(s) => setActive(s)}
        onPause={(hit) => trackStep('pause', { path: 'guided', item: index, hit })}
        onDone={() => setHeard(true)}
        onAsk={setAsking}
        externalPick={ext}
        onCue={onCue}
      />
      {heard ? (
        <>
          <AnswerScene reveal={reveal} answer={outcome.answer} beat={beat} sentences={item.sentences} />
          <LureSet reveal={reveal} chosen={null} traps={stampedTraps(reveal, outcome.traps)} sentences={item.sentences} />
          <CaseLine reveal={reveal} />
        </>
      ) : null}
      <div className={styles.actions}>
        {heard ? (
          <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-next">
            다음
          </button>
        ) : (
          <button type="button" className={styles.link} onClick={() => setHeard(true)} data-testid="bundle-guided-summary">
            강의 없이 정리만 보기
          </button>
        )}
      </div>
    </>
  )
}

// ── 대조 장 ──────────────────────────────────────────────────────────

/** 깨지는 경우 목록(「~때, ~때」)의 첫 경우 — 「단,」 한 줄 */
export function firstBreak(breaks: string): string {
  const m = /^(.*?때)(?:,|$)/.exec(breaks.trim())
  return (m ? m[1] : breaks).trim()
}

/** 묶음 기준 → 「내 기준」 저장 모양(조건 · 깨지는 경우 → 돌아갈 원리) */
export function bundleCriterion(c: ContrastReveal['criterion']): Criterion {
  return { source: 'item', label: '이 문항의 기준', statement: c.rule, when: [c.condition], whenNot: [`${c.breaks} → ${c.fallback}`] }
}

export function ContrastStage({ bundleId, labels, typeId, studyIds, makeAdapter, onLoaded, onNext }: { bundleId: string; labels: Record<string, string>; typeId: string; studyIds: string[]; makeAdapter?: AdapterFactory; onLoaded?: (c: ContrastReveal['criterion']) => void; onNext: () => void }) {
  const [data, setData] = useState<ContrastReveal | null>(null)
  const [error, setError] = useState(false)
  const [overlaid, setOverlaid] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [moreBreaks, setMoreBreaks] = useState(false)
  const [words, setWords] = useState(false)
  const saving = useRef(false)
  // 겹치기 장면은 대조 강의의 큐로 움직이고, 띠에는 그 강의 문장만(지시문 7 §2)
  const [overTarget, setOverBeat] = useState<number | null>(0)
  const overBeat = useSteppedBeat(overTarget)
  const [overCap, setOverCap] = useState<ReactNode | null>(null)
  useEffect(() => {
    let alive = true
    fetchContrast(bundleId).then(
      (d) => {
        if (!alive) return
        setData(d)
        onLoaded?.(d.criterion)
      },
      () => alive && setError(true),
    )
    return () => {
      alive = false
    }
    // 묶음이 바뀔 때만 다시 받는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundleId])
  if (error) return <p className={`${styles.hint} break-keep`} role="alert">대조 장을 불러오지 못했어요. 화면을 새로 열어 주세요.</p>
  if (!data) return <p className={styles.hint} role="status">두 문항을 겹치는 중이에요…</p>
  const save = () => {
    if (saved) return
    const crit = bundleCriterion(data.criterion)
    const tag = hashTag(criterionTagSeed(crit, typeId))
    void persistPrinciple({
      pending: saving,
      save: () =>
        updateDissectionRecord((r) => {
          const prev = r.formulas.find((f) => f.tag === tag)
          // 출처는 두 공부 문항 — 같은 태그의 기존 줄이 있으면 출처만 늘어난다
          const first = keepCriterion(crit, { tag, typeId, itemId: studyIds[0], prev })
          const both = studyIds.slice(1).reduce((f, id) => keepCriterion(crit, { tag, typeId, itemId: id, prev: f }), first)
          return { ...r, formulas: [...r.formulas.filter((x) => x.tag !== tag), both], updatedAt: Date.now() }
        }),
      onSaved: () => {
        setSaved(true)
        setSaveFailed(false)
        track({ name: 'csat_principle_saved', props: { from: 'theater' } })
        trackStep('criterion_saved', { item: -1 })
      },
      onFailed: () => setSaveFailed(true),
    })
  }
  const c = data.criterion
  return (
    <div className={styles.panel} data-testid="bundle-contrast-stage">
      <h3 className={`${styles.panelTitle} break-keep`}>{overlaid ? '겹치니 같은 역할은 한 줄로 합쳐지고, 다른 것만 갈라져 남았어요.' : '두 문항의 문장 역할을 나란히 놓았어요. 겹쳐 보세요.'}</h3>
      <ContrastOverlay data={data} labels={labels} overlaid={overlaid} beat={overBeat} caption={overCap} />
      {!overlaid ? (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              setOverlaid(true)
              trackStep('overlay', { item: -1 })
            }}
            data-testid="bundle-overlay-go"
          >
            겹쳐 보기
          </button>
        </div>
      ) : (
        <>
          <div className={styles.criterion} data-testid="bundle-criterion" data-lecture-target="procedure">
            {/* 후렴이 크게 — 「단,」 은 바로 아래 한 줄(지시문 6 §1-7) */}
            <p className={`${styles.rule} break-keep`} data-testid="bundle-refrain">{data.refrain ?? c.rule}</p>
            <p className={`${styles.but} break-keep`} data-testid="bundle-but">
              <b>단,</b>
              <span>{firstBreak(c.breaks)} — {c.fallback}</span>
            </p>
            {data.refrain ? <p className={`${styles.hint} break-keep`}>{c.rule}</p> : null}
            <ol className={styles.chain}>
              <li data-k="condition"><b>통하는 조건</b><span className="break-keep">{c.condition}</span></li>
              <li data-k="shortcut"><b>빨리 보는 법</b><span className="break-keep">{c.shortcut}</span></li>
              <li data-k="breaks">
                <b>깨지는 경우</b>
                <span className="break-keep">
                  {data.contrast.marks?.length ? '지도 위 ↯ 자리가 이번 두 문항에서 본 경우예요. ' : null}
                  <button type="button" className={styles.inlineLink} aria-expanded={moreBreaks} onClick={() => setMoreBreaks((v) => !v)} data-testid="bundle-breaks-more">
                    {moreBreaks ? '접기' : '다른 경우도 보기'}
                  </button>
                  {moreBreaks ? <span className={styles.breaksAll} data-testid="bundle-breaks-all">{c.breaks}</span> : null}
                </span>
              </li>
              <li data-k="fallback"><b>깨지면 돌아갈 원리</b><span className="break-keep">{c.fallback}</span></li>
            </ol>
          </div>
          <button type="button" className={styles.inlineLink} aria-expanded={words} onClick={() => setWords((v) => !v)} data-testid="bundle-same-different-toggle">
            {words ? '글로 보기 접기' : '같았던 것 · 달랐던 것 글로 보기'}
          </button>
          {words ? (
            <div className={styles.twoCols} data-testid="bundle-same-different">
              <section>
                <h3>같았던 것 — 가져갈 기준</h3>
                <ul className="break-keep">{data.contrast.same.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </section>
              <section>
                <h3>달랐던 것 — 문항마다의 단서</h3>
                <ul className="break-keep">{data.contrast.different.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </section>
            </div>
          ) : null}
          <FragmentPlayer
            auto
            urls={[fragmentUrl(bundleId, { kind: 'contrast' })]}
            title="묶음 대조 강의"
            sentences={[]}
            makeAdapter={makeAdapter}
            onCue={(kind, index, total) => kind === 'contrast' && setOverBeat(beatOfCue(index, total, 4))}
            onCaption={setOverCap}
            onFail={() => setOverBeat(null)}
            quiet
          />
          {saveFailed ? <p className={`${styles.hint} break-keep`} role="alert">이 기기에 저장하지 못했어요. 다시 눌러 주세요.</p> : null}
          <div className={styles.actions}>
            {saved ? (
              <>
                <span className={`${styles.hint} break-keep`} role="status" data-testid="bundle-criterion-saved">내 기준에 넣었어요.</span>
                <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-to-transfer">
                  새 문항에 써 보기
                </button>
              </>
            ) : (
              <>
                <button type="button" className={styles.primary} onClick={save} data-testid="bundle-criterion-save">
                  내 기준에 넣기
                </button>
                <button type="button" className={styles.link} onClick={onNext} data-testid="bundle-to-transfer-unsaved">
                  넣지 않고 새 문항으로
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── 전이 문항 ────────────────────────────────────────────────────────

export function TransferItem({ bundleId, item, paperCatalog, onDone }: { bundleId: string; item: PublicBundleItem; paperCatalog?: LearnerCatalog | null; onDone: () => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ outcome: JudgedOutcome; reveal: ItemReveal; skipped: boolean } | null>(null)
  const session = useRef(newId())
  const mutation = useRef<{ key: string; id: string } | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const paperOn = usePaperOpen(paperCatalog, item)
  const [paperStatus, setPaperStatus] = useState<PaperStatus>('loading')
  const run = async (fn: () => Promise<JudgedOutcome>, skipped: boolean) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const outcome = await fn()
      const reveal = await fetchItemReveal(bundleId, item.slug)
      setResult({ outcome, reveal, skipped })
      trackStep('transfer', { item: 2, hit: skipped ? null : outcome.isCorrect })
    } catch {
      setError('지금은 채점하지 못했어요. 다시 눌러 주세요')
    } finally {
      setPending(false)
    }
  }
  const submit = (c: JudgeCommit) => {
    const key = `${c.choice}|${c.evidenceSentence}`
    if (mutation.current?.key !== key) mutation.current = { key, id: newId() }
    const id = mutation.current.id
    void run(() => submitJudge({ bundle: bundleId, slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current, mutationId: id, commit: c, phase: 'transfer', src: item.srcSlug }), false)
  }
  const skip = () => void run(() => skipToReveal({ slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current }), true)

  if (!result) {
    return (
      <WithPaper catalog={paperCatalog} item={item} paperMain={paperStatus === 'ready'} cfg={{ onPick: pending ? undefined : (k) => setPicked((p) => (p === k ? null : k)), onStatus: setPaperStatus, mine: picked }}>
      <div className={styles.panel} data-testid="bundle-transfer" data-phase="judge">
        <p className={`${styles.firstStep} break-keep`}>
          <span aria-hidden="true">1</span> 설명 없이 혼자 — 답 번호부터 고르세요
        </p>
        <div className={styles.judgeWrap} data-first="true" data-nopaper={paperCatalog != null && !paperOn}>
          <JudgeFirst steps sentences={item.sentences} phase="transfer" underlines={item.underlines} pending={pending} error={error} selectedSentence={picked} onSentence={setPicked} onSubmit={submit} onSkip={skip} paperSide="right" paperPick={paperOn} paperStatus={paperOn ? paperStatus : null} barsHint={paperCatalog != null && !paperOn ? NO_PAPER_HINT : undefined} />
        </div>
      </div>
      </WithPaper>
    )
  }
  const { outcome, reveal, skipped } = result
  const solid = solidEvidence(outcome, reveal.evidence)
  const kind = skipped || outcome.isCorrect == null ? 'skipped' : transferOutcome(outcome.isCorrect, outcome.evidenceMatch)
  const text = {
    held: '기준이 이 문항에서도 통했어요. 짚은 근거와 고른 답이 같은 자리에서 이어졌어요.',
    answer_only: '답은 이어졌어요. 근거로 짚은 문장은 실선 막대와 달랐어요 — 실선이 근거 문장이에요.',
    no_evidence: '답은 이어졌어요. 이번에는 근거 문장을 짚지 않았어요 — 실선이 근거 문장이에요.',
    missed: '이 문항에서는 판단이 다른 자리로 갔어요. 실선 막대가 답을 정하는 문장이에요. 아래에서 그 문장이 정답으로 이어지는 자리를 보세요.',
    skipped: '판단 없이 열었어요. 이번 문항은 혼자 한 기록으로 세지 않아요.',
  }[kind]
  return (
    <WithPaper catalog={paperCatalog} item={item} cfg={{ evidence: solid, mine: outcome.evidenceSentence }}>
    <div className={styles.panel} data-testid="bundle-transfer" data-phase="result" data-outcome={kind}>
      <div className={styles.result}>
        <p className={`${styles.panelTitle} break-keep`} role="status" data-testid="bundle-transfer-result">{text}</p>
        <FitOutBand fit={fitOutOf(item.id)} />
        <SentenceMap sentences={item.sentences} label="근거 자리" evidence={solid} picked={outcome.evidenceSentence} roles={reveal.roles} roleLabels={reveal.roleLabels} testId="bundle-transfer-map" />
        <AnswerScene reveal={reveal} answer={outcome.answer} sentences={item.sentences} />
        <LureSet reveal={reveal} chosen={outcome.choice != null && outcome.answer != null && outcome.choice !== outcome.answer ? outcome.choice : null} traps={stampedTraps(reveal, outcome.traps)} sentences={item.sentences} />
        <CaseLine reveal={reveal} />
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onDone} data-testid="bundle-finish-go">
          마치기
        </button>
      </div>
    </div>
    </WithPaper>
  )
}
