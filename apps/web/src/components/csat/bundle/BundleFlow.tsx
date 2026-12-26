'use client'

// apps/web/src/components/csat/bundle/BundleFlow.tsx
//
// **기출 묶음 흐름** — 묶음 시작(① 과제 특정) → 문항 1 → 문항 2 → 대조 장(기준 · 저장) → 전이 문항(혼자) → 마침.
// 받는 것은 `PublicBundle`(정답 없음)뿐이다. 한 화면에 주 행동 하나 · 장면이 바뀌면 그 장면 제목으로 초점을 옮긴다(키보드 흐름).
// 숙달은 전이 문항의 독립 첫 시도만 — 기존 판단 기록(/answer · phase transfer)이 그대로 그 일을 한다. 여기서 따로 세지 않는다.

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { BundleCriterion, PublicBundle } from '@/lib/csat/bundles/model'
import { markBundleProgress, nextBundleAfter, readBundleProgress, type BundleEntry } from '@/lib/csat/bundles/progress'
import type { GateLecture } from '@/lib/csat/method/gate-lectures'
import { bundleStudyIndex, scaffoldModeOf } from '@/lib/csat/method/process'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'

import { focusFirst, TypeGate } from '@/components/csat/imprint/TypeGate'

import { gradeTaskPick } from './bundle-api'
import { ContrastStage, PaperReadyContext, StudyItem, TransferItem, trackStep, type StudyResult } from './BundleSteps'
import { PaperPrep, type PaperPrepState } from './PaperPrep'
import type { AdapterFactory } from './FragmentPlayer'
import styles from './bundle.module.css'

type Stage = 'start' | 'item0' | 'item1' | 'contrast' | 'transfer' | 'finish'
const ORDER: Stage[] = ['start', 'item0', 'item1', 'contrast', 'transfer', 'finish']
const STAGE_NAME: Record<Stage, string> = {
  start: '묶음 시작',
  item0: '첫 문항',
  item1: '두 번째 문항',
  contrast: '두 문항 겹쳐 보기',
  transfer: '새 문항에 써 보기',
  finish: '마침',
}

export function BundleFlow({ bundle, signedIn, makeAdapter, paperCatalog = null, entries = [], gateLecture = null }: { bundle: PublicBundle; signedIn: boolean; makeAdapter?: AdapterFactory; paperCatalog?: LearnerCatalog | null; entries?: BundleEntry[]; /** 유형 관문 강의(26유형 대본) — 서버가 이 유형 것 하나만 넘긴다 */ gateLecture?: GateLecture | null }) {
  const [stage, setStage] = useState<Stage>('start')
  const [results, setResults] = useState<StudyResult[]>([])
  const [criterion, setCriterion] = useState<BundleCriterion | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const startRef = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const study = bundle.items.filter((x) => x.role === 'study')
  const transfer = bundle.items.find((x) => x.role === 'transfer') ?? null
  const labels = Object.fromEntries(bundle.items.map((x) => [x.id, x.label]))
  const blocked = bundle.items.filter((x) => !x.judgeable)
  const [prep, setPrep] = useState<Record<string, PaperPrepState>>({})
  const [noPaper, setNoPaper] = useState(false)
  const onPrep = useCallback((s: Record<string, PaperPrepState>) => setPrep(s), [])
  // 준비된 회차만 곁판을 띄운다 — 카탈로그가 없으면 준비 단계도 없다(null = 기존 동작)
  // 걸음 접힘(PROCESS_V2 §6) — 같은 유형 공부 문항 순번: 이 브라우저에서 끝낸 같은 유형 묶음 × 2 + 묶음 안 순번.
  // 첫 두 문항 full → 셋째부터 folded → 전이는 걸음 없음(TransferItem). 첫 렌더에서 한 번만 센다(이 묶음을 끝내도 바뀌지 않게)
  const [doneSameType] = useState(() => {
    const p = readBundleProgress()
    return entries.filter((e) => e.typeId === bundle.typeId && e.id !== bundle.id && p[e.id]?.s === 'done').length
  })
  const scaffoldAt = (i: number) => scaffoldModeOf({ role: 'study', studyIndex: bundleStudyIndex(doneSameType, i) })
  const ready = useMemo(() => (paperCatalog ? new Set(Object.keys(prep).filter((k) => prep[k] === 'ready')) : null), [paperCatalog, prep])

  useEffect(() => {
    trackStep('start')
    markBundleProgress(bundle.id, 'started', Date.now())
  }, [bundle.id])
  useEffect(() => {
    // 첫 진입은 초점을 빼앗지 않는다 — 장면이 바뀔 때만 제목으로 옮긴다
    if (first.current) {
      first.current = false
      return
    }
    heading.current?.focus()
    heading.current?.scrollIntoView?.({ block: 'start' })
  }, [stage])

  const at = ORDER.indexOf(stage)
  const go = (s: Stage) => setStage(s)

  return (
    <div className={styles.flow} data-testid="bundle-flow" data-stage={stage} data-paper={paperCatalog != null && (stage === 'item0' || stage === 'item1' || stage === 'transfer')}>
      <ol className={styles.steps} aria-label={`묶음 진행 — ${STAGE_NAME[stage]}`}>
        {ORDER.map((s, i) => (
          <li key={s} data-state={i < at ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined} />
        ))}
      </ol>
      <header>
        <p className={`${styles.eyebrow} break-keep`}>
          {bundle.relationLabel} · 같은 설계 문항 둘 + 새 문항 하나
        </p>
        <h2 ref={heading} tabIndex={-1} className={`${styles.title} break-keep`} data-testid="bundle-stage-title">
          {stage === 'start' ? bundle.title : STAGE_NAME[stage]}
        </h2>
      </header>

      {!signedIn ? (
        <div className={styles.panel} data-testid="bundle-signin">
          <p className={`${styles.hint} break-keep`}>판단은 내 기록으로 채점돼요. 로그인한 뒤 이어서 할 수 있어요.</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href={`/login?next=${encodeURIComponent(`/csat/bundle/${bundle.id}`)}`}>
              로그인
            </Link>
          </div>
        </div>
      ) : blocked.length ? (
        <div className={styles.panel} data-testid="bundle-blocked">
          <p className={`${styles.hint} break-keep`}>이 묶음의 문항 중 지금 판단을 받을 수 없는 문항이 있어요({blocked.map((x) => x.label).join(' · ')}). 자료가 맞춰지면 다시 열려요.</p>
          <div className={styles.actions}>
            <Link className={styles.quiet} href="/csat">기출 홈으로</Link>
          </div>
        </div>
      ) : (
        <PaperReadyContext.Provider value={ready}>
          {stage === 'start' ? (
            <div ref={startRef}>
            {/* 유형 관문(seq 12 A2) — 이 유형을 이 기기에서 처음 만났으면 펼치고, 다음부터는 한 줄 띠 */}
            <TypeGate typeId={bundle.typeId} criteria={bundle.criteria} lecture={gateLecture} onAct={() => focusFirst(startRef.current)} />
            <StartStage
              bundle={bundle}
              prep={paperCatalog ? <PaperPrep catalog={paperCatalog} items={bundle.items} onChange={onPrep} /> : null}
              paperGate={paperCatalog ? gateOf(prep, noPaper) : 'open'}
              noPaper={noPaper}
              onNoPaper={() => setNoPaper(true)}
              onStart={() => go('item0')}
            />
            </div>
          ) : null}
          {stage === 'item0' && study[0] ? (
            <StudyItem
              key="i0"
              bundleId={bundle.id}
              typeId={bundle.typeId}
              item={study[0]}
              index={0}
              criteria={bundle.criteria}
              scaffold={scaffoldAt(0)}
              firstOfType
              makeAdapter={makeAdapter}
              paperCatalog={paperCatalog}
              onDone={(r) => {
                setResults([r])
                go('item1')
              }}
            />
          ) : null}
          {stage === 'item1' && study[1] ? (
            <StudyItem
              key="i1"
              bundleId={bundle.id}
              typeId={bundle.typeId}
              item={study[1]}
              index={1}
              criteria={bundle.criteria}
              scaffold={scaffoldAt(1)}
              firstOfType={false}
              recall
              recallTakeaway={results[0]?.takeaway ?? null}
              makeAdapter={makeAdapter}
              paperCatalog={paperCatalog}
              onDone={(r) => {
                setResults((xs) => [...xs, r])
                go('contrast')
              }}
            />
          ) : null}
          {stage === 'contrast' ? (
            <ContrastStage bundleId={bundle.id} labels={labels} typeId={bundle.typeId} studyIds={study.map((x) => x.id)} makeAdapter={makeAdapter} onLoaded={setCriterion} onNext={() => go('transfer')} />
          ) : null}
          {stage === 'transfer' && transfer ? (
            <TransferItem
              bundleId={bundle.id}
              item={transfer}
              paperCatalog={paperCatalog}
              onDone={() => {
                trackStep('finish', { item: results.length })
                markBundleProgress(bundle.id, 'done', Date.now())
                go('finish')
              }}
            />
          ) : null}
          {stage === 'finish' ? <FinishStage criterion={criterion} next={nextBundleAfter(entries, readBundleProgress(), bundle.id)} more={bundle.more ?? null} /> : null}
        </PaperReadyContext.Provider>
      )}
    </div>
  )
}

type PaperGate = 'open' | 'checking' | 'need'
/** 시작 단추 — 모두 준비됐거나 「시험지 없이」를 골랐으면 열림 · 확인 중이면 기다림 · 아니면 고르게 한다 */
export function gateOf(prep: Record<string, PaperPrepState>, noPaper: boolean): PaperGate {
  const v = Object.values(prep)
  if (v.includes('checking') || v.length === 0) return noPaper ? 'open' : 'checking'
  if (v.includes('need') && !noPaper) return 'need'
  return 'open'
}

/** 묶음 시작 — 시험지 준비 + 세 걸음 그림 + ① 과제 특정(보기 하나 고르기 → 서버 판정) */
function StartStage({ bundle, prep, paperGate, noPaper, onNoPaper, onStart }: { bundle: PublicBundle; prep: React.ReactNode; paperGate: PaperGate; noPaper: boolean; onNoPaper: () => void; onStart: () => void }) {
  const [pick, setPick] = useState<number | null>(null)
  const [graded, setGraded] = useState<{ accept: number; why: string; correct: boolean } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const choose = async (i: number) => {
    if (graded || pending) return
    setPick(i)
    setPending(true)
    setError(false)
    try {
      const g = await gradeTaskPick(bundle.id, i)
      setGraded(g)
      trackStep('task', { hit: g.correct })
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      {prep}
      <ol className={styles.route} aria-label="이 묶음에서 할 일" data-testid="bundle-route">
        <li>
          <span className={styles.routeGlyph} aria-hidden="true"><span style={{ height: 14 }} data-on="true" /><span style={{ height: 22 }} /><span style={{ height: 10 }} /></span>
          <b>두 문항 판단</b>
          <span className="break-keep">먼저 혼자 고르고, 결과에 따라 길이 갈려요</span>
        </li>
        <li>
          <span className={styles.routeGlyph} aria-hidden="true"><span style={{ height: 14 }} data-on="true" /><span style={{ height: 14 }} data-on="true" /><span style={{ height: 10 }} /></span>
          <b>겹쳐 보기</b>
          <span className="break-keep">같았던 것이 기준, 달랐던 것이 문항 단서</span>
        </li>
        <li>
          <span className={styles.routeGlyph} aria-hidden="true"><span style={{ height: 10 }} /><span style={{ height: 18 }} /><span style={{ height: 22 }} data-on="true" /></span>
          <b>새 문항에 써 보기</b>
          <span className="break-keep">설명 없이 혼자 — 이것만 기록에 남아요</span>
        </li>
      </ol>
      <div className={styles.panel} data-testid="bundle-task">
        <fieldset className={styles.options}>
          <legend className={`${styles.panelTitle} break-keep`}>{bundle.task.prompt}</legend>
          {bundle.task.options.map((o, i) => (
            <button
              key={i}
              type="button"
              className={`${styles.option} break-keep`}
              aria-pressed={pick === i}
              data-accept={graded ? graded.accept === i : undefined}
              disabled={graded != null || pending}
              onClick={() => void choose(i)}
              data-testid={`bundle-task-${i}`}
            >
              <span className={styles.optionMark} aria-hidden="true">{graded && graded.accept === i ? '●' : '○'}</span>
              {o}
            </button>
          ))}
        </fieldset>
        {error ? <p className={`${styles.hint} break-keep`} role="alert">지금은 확인하지 못했어요. 다시 골라 주세요.</p> : null}
        {graded ? (
          <p className={`${styles.hint} break-keep`} role="status" data-testid="bundle-task-feedback">
            {graded.correct ? '그 관계예요. ' : '채운 점이 이 유형이 재는 관계예요. '}
            {graded.why}
          </p>
        ) : null}
        {noPaper ? (
          <p className={`${styles.hint} break-keep`} role="status" data-testid="bundle-no-paper">
            시험지 없이 진행해요. 준비 안 된 회차 문항은 종이 시험지를 옆에 두고 문장 번호로 짚어요.
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} disabled={!graded || paperGate !== 'open'} onClick={onStart} data-testid="bundle-start" aria-busy={paperGate === 'checking'}>
            {paperGate === 'checking' ? '시험지 확인 중…' : '첫 문항 열기'}
          </button>
          {paperGate === 'need' ? (
            <button type="button" className={styles.quiet} onClick={onNoPaper} data-testid="bundle-no-paper-go">
              시험지 없이 진행
            </button>
          ) : null}
        </div>
      </div>
    </>
  )
}

function FinishStage({ criterion, next, more }: { criterion: BundleCriterion | null; next: BundleEntry | null; more: { href: string; label: string } | null }) {
  return (
    <div className={styles.panel} data-testid="bundle-finish">
      <p className={`${styles.hint} break-keep`}>가져가는 것은 답이 아니라 기준 한 줄과, 그 기준이 깨지는 경우예요.</p>
      {criterion ? (
        <div className={styles.criterion} data-testid="bundle-finish-criterion">
          <p className={`${styles.rule} break-keep`}>{criterion.rule}</p>
          <ol className={styles.chain}>
            <li data-k="condition"><b>통하는 조건</b><span className="break-keep">{criterion.condition}</span></li>
            <li data-k="breaks"><b>깨지는 경우</b><span className="break-keep">{criterion.breaks}</span></li>
            <li data-k="fallback"><b>깨지면 돌아갈 원리</b><span className="break-keep">{criterion.fallback}</span></li>
          </ol>
        </div>
      ) : null}
      {next ? (
        <p className={`${styles.hint} break-keep`} data-testid="bundle-finish-next">
          다음은 <b>{next.typeLabel}</b> 묶음 —{' '}
          <Link href={`/csat/bundle/${next.id}`} data-testid="bundle-finish-next-link">
            이어서 배우기
          </Link>
        </p>
      ) : null}
      {more ? (
        <div className={styles.actions}>
          <Link className={styles.quiet} href={more.href} data-testid="bundle-finish-more">
            {more.label}
          </Link>
        </div>
      ) : null}
      <div className={styles.actions}>
        <Link className={styles.primary} href="/csat/criteria" data-testid="bundle-finish-criteria">
          내 기준 보기
        </Link>
        <Link className={styles.quiet} href="/csat" data-testid="bundle-finish-home">
          기출 홈으로
        </Link>
      </div>
    </div>
  )
}
