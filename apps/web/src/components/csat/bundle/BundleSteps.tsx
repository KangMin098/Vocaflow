'use client'

// apps/web/src/components/csat/bundle/BundleSteps.tsx
//
// 묶음의 장면들 — 공부 문항(먼저 판단 → 갈래 길) · 대조 장 · 전이 문항.
// 정답 자료는 판단(또는 해설 보기) 뒤 서버에서 받는다(`bundle-api.ts`). 갈래 판정은 순수 함수(`pathOf`).

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { JudgeFirst, type JudgeCommit, type JudgeConfidence } from '@/components/csat/theater/JudgeFirst'
import { track } from '@/lib/analytics/client'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import type { Criterion } from '@/lib/csat/attempts/criterion'
import { criterionTagSeed } from '@/lib/csat/attempts/criterion'
import { keepCriterion } from '@/lib/csat/criteria/my-criteria'
import { hashTag } from '@/lib/csat/dissect'
import { persistPrinciple } from '@/lib/csat/principle-save'
import { updateDissectionRecord } from '@/lib/csat/session/store'
import { CIRCLED_N, lureTapHit, pathOf, transferOutcome, type BundlePath, type ContrastReveal, type ItemReveal, type PublicBundleItem } from '@/lib/csat/bundles/model'

import { fetchContrast, fetchItemReveal, fragmentUrl, newId, skipToReveal, submitJudge, type JudgedOutcome } from './bundle-api'
import { FragmentPlayer, type AdapterFactory } from './FragmentPlayer'
import { BundlePaper } from './BundlePaper'
import { SentenceMap } from './SentenceMap'
import styles from './bundle.module.css'

export type BundleStepName = 'start' | 'task' | 'judge' | 'skip' | 'path' | 'lure_tap' | 'pause' | 'overlay' | 'criterion_saved' | 'transfer' | 'finish'
export type BundleTrackPath = BundlePath | 'none'

export function trackStep(step: BundleStepName, o: { path?: BundleTrackPath; item?: number; hit?: boolean | null } = {}) {
  track({ name: 'csat_bundle_step', props: { step, path: o.path ?? 'none', item: o.item ?? -1, hit: o.hit ?? null } })
}

const circled = (n: number | null | undefined) => (n != null ? CIRCLED_N[n] ?? String(n) : '')

// ── 근거 → 정답(핵심 장면 ①) ─────────────────────────────────────────

function EvidenceToAnswer({ reveal, answer }: { reveal: ItemReveal; answer: number | null }) {
  const label = reveal.evidence.length ? reveal.roleLabels[reveal.roles[reveal.evidence[0]]] ?? '근거' : '근거'
  return (
    <div className={styles.transform} data-testid="bundle-transform">
      <span className={`${styles.hint} break-keep`}>
        <b>{label}</b> 문장을 옮겨 적은 선지가
      </span>
      <span className={styles.transformLine} aria-hidden="true" />
      <span className={styles.answerChip} data-testid="bundle-answer">
        정답 {circled(answer)}
      </span>
    </div>
  )
}

function CaseLine({ reveal }: { reveal: ItemReveal }) {
  return (
    <p className={`${styles.hint} break-keep`} data-testid="bundle-case">
      <b>이번 사례</b> — {reveal.cue}
    </p>
  )
}

// ── 원문 곁판 ────────────────────────────────────────────────────────

export interface PaperCfg {
  onPick?: (sentence: number) => void
  evidence?: readonly number[]
  lure?: readonly number[]
  mine?: number | null
}

/** 주 판 + (카탈로그가 있으면) 원문 곁판 */
function WithPaper({ catalog, item, cfg, children }: { catalog?: LearnerCatalog | null; item: PublicBundleItem; cfg: PaperCfg; children: ReactNode }) {
  if (!catalog) return <>{children}</>
  return (
    <div className={styles.withPaper}>
      {children}
      <BundlePaper catalog={catalog} itemId={item.id} label={item.label} sentences={item.sentences} onPick={cfg.onPick} evidence={cfg.evidence} lure={cfg.lure} mine={cfg.mine} />
    </div>
  )
}

// ── 공부 문항 ────────────────────────────────────────────────────────

export interface StudyResult {
  path: BundlePath
  outcome: JudgedOutcome
}

export function StudyItem({ bundleId, item, index, firstOfType, makeAdapter, paperCatalog, onDone }: { bundleId: string; item: PublicBundleItem; index: number; firstOfType: boolean; makeAdapter?: AdapterFactory; paperCatalog?: LearnerCatalog | null; onDone: (r: StudyResult) => void }) {
  const [phase, setPhase] = useState<'judge' | 'path'>('judge')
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
      const o = await submitJudge({ slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current, mutationId: mutation.current.id, commit: c, phase: 'practice', src: null })
      trackStep('judge', { item: index, hit: o.isCorrect })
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

  if (phase === 'judge') {
    return (
      <WithPaper catalog={paperCatalog} item={item} cfg={{ onPick: pending ? undefined : (k) => setPicked((p) => (p === k ? null : k)), mine: picked }}>
      <div className={styles.panel} data-testid={`bundle-item-${index}`} data-phase="judge">
        {firstOfType ? (
          <div className={styles.recommend} data-testid="bundle-recommend">
            <span className="break-keep">처음 만나는 유형이에요. 첫 문항은 강의와 같이 가 보길 권해요. 혼자 판단해도 돼요.</span>
            <button type="button" className={styles.quiet} disabled={pending} onClick={() => void skip()} data-testid="bundle-recommend-guided">
              강의와 같이 풀기
            </button>
          </div>
        ) : null}
        <JudgeFirst sentences={item.sentences} phase="practice" pending={pending} error={error} selectedSentence={picked} onSentence={setPicked} onSubmit={(c) => void submit(c)} onSkip={() => void skip()} />
      </div>
      </WithPaper>
    )
  }
  if (!outcome || !reveal || !path) return null
  const done = () => onDone({ path, outcome })
  return (
    <WithPaper catalog={paperCatalog} item={item} cfg={pathPaper}>
    <div className={styles.panel} data-testid={`bundle-item-${index}`} data-phase="path" data-path={path}>
      {path === 'fast' ? <FastPath bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
      {path === 'contrast' ? <ContrastPath bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} index={index} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
      {path === 'guided' ? <GuidedPath bundleId={bundleId} item={item} reveal={reveal} outcome={outcome} index={index} makeAdapter={makeAdapter} paper={setPathPaper} onNext={done} /> : null}
    </div>
    </WithPaper>
  )
}

type PathProps = { bundleId: string; item: PublicBundleItem; reveal: ItemReveal; outcome: JudgedOutcome; makeAdapter?: AdapterFactory; paper: (cfg: PaperCfg) => void; onNext: () => void }

/** 빠른 길 — 근거 → 정답 변환을 한 번 확인하고 다음으로 */
function FastPath({ bundleId, item, reveal, outcome, makeAdapter, paper, onNext }: PathProps) {
  const [active, setActive] = useState<number | null>(null)
  useEffect(() => paper({ evidence: reveal.evidence, mine: outcome.evidenceSentence }), [paper, reveal, outcome])
  return (
    <>
      <h3 className={`${styles.panelTitle} break-keep`} data-testid="bundle-fast">맞혔고 확실했어요. 근거가 정답으로 옮겨진 자리만 확인해요.</h3>
      <SentenceMap sentences={item.sentences} label="근거 자리" evidence={reveal.evidence} roles={reveal.roles} roleLabels={reveal.roleLabels} active={active} />
      <EvidenceToAnswer reveal={reveal} answer={outcome.answer} />
      <CaseLine reveal={reveal} />
      <FragmentPlayer urls={[fragmentUrl(bundleId, { kind: 'transform', slug: item.slug })]} title="근거 → 정답 설명" startLabel="설명 듣기(선택)" sentences={item.sentences} makeAdapter={makeAdapter} onTarget={(s) => setActive(s)} />
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-next">
          다음
        </button>
      </div>
    </>
  )
}

/** 대조 길 — 내가 고른 오답이 비튼 자리를 먼저 짚고, 그 뒤에 비튼 방식 · 함정 이름 · 역할 이름표가 열린다 */
function ContrastPath({ bundleId, item, reveal, outcome, index, makeAdapter, paper, onNext }: PathProps & { index: number }) {
  const wrong = outcome.choice != null && outcome.answer != null && outcome.choice !== outcome.answer ? outcome.choice : null
  const spots = wrong != null ? reveal.lureSpots[String(wrong)] : undefined
  // 짚을 것: 고른 오답의 비튼 자리 · 맞혔지만 헷갈렸으면 정답 근거 · 비튼 자리 자료가 없으면 짚기 없이 공개
  const target: 'lure' | 'evidence' | 'none' = wrong != null ? (spots?.length ? 'lure' : 'none') : 'evidence'
  const [tapped, setTapped] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const opened = target === 'none' || tapped != null
  const hit = tapped == null ? null : target === 'lure' ? lureTapHit(spots, tapped) : reveal.evidence.includes(tapped)
  const tap = (i: number) => {
    if (tapped != null) return
    setTapped(i)
    trackStep('lure_tap', { path: 'contrast', item: index, hit: target === 'lure' ? lureTapHit(spots, i) : reveal.evidence.includes(i) })
  }
  // 곁판: 짚기 전에는 문제지 위에서도 짚을 수 있고, 공개 뒤에는 근거(실선) · 비튼 자리(점선)를 그린다
  useEffect(() => {
    paper(opened ? { evidence: reveal.evidence, lure: spots ?? [], mine: tapped } : { onPick: tap })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, tapped])
  const urls = [
    ...(wrong != null ? [fragmentUrl(bundleId, { kind: 'lure', slug: item.slug, choice: wrong, size: 'long' })] : []),
    fragmentUrl(bundleId, { kind: 'transform', slug: item.slug }),
  ]
  return (
    <>
      <h3 className={`${styles.panelTitle} break-keep`} data-testid="bundle-contrast-ask">
        {target === 'lure'
          ? `내가 고른 ${circled(wrong)}는 지문의 어느 문장을 비틀었을까요? 그 문장을 짚어 보세요.`
          : target === 'evidence'
            ? '답은 맞았어요. 헷갈렸다면 그 답을 정한 문장을 다시 짚어 보세요.'
            : `내가 고른 ${circled(wrong)}가 어디서 어긋났는지 봐요.`}
      </h3>
      <SentenceMap
        sentences={item.sentences}
        label={opened ? '근거와 비튼 자리' : '짚을 문장'}
        picked={tapped}
        evidence={opened ? reveal.evidence : []}
        lure={opened && spots ? spots : []}
        roles={opened ? reveal.roles : null}
        roleLabels={opened ? reveal.roleLabels : null}
        active={active}
        onTap={opened ? undefined : tap}
        testId="bundle-contrast-map"
      />
      {opened ? (
        <div className={styles.reveal} data-testid="bundle-contrast-reveal" data-hit={hit == null ? 'na' : String(hit)}>
          {hit != null ? (
            <small className="break-keep" role="status">
              {hit ? '그 자리예요.' : target === 'lure' ? '비튼 자리는 점선으로 비켜난 막대예요.' : '정답 근거는 실선 막대예요.'}
            </small>
          ) : null}
          {wrong != null && reveal.lureHow[String(wrong)] ? (
            <span className="break-keep" data-testid="bundle-lure-how">
              {circled(wrong)}는 {reveal.lureHow[String(wrong)]}.
            </span>
          ) : null}
          {wrong != null && outcome.traps[String(wrong)] ? <span className={styles.trapName} data-testid="bundle-trap-name">{outcome.traps[String(wrong)]}</span> : null}
        </div>
      ) : null}
      {opened ? (
        <>
          <EvidenceToAnswer reveal={reveal} answer={outcome.answer} />
          <CaseLine reveal={reveal} />
          <FragmentPlayer urls={urls} title="공개 순간 강의" startLabel="이 순간 설명 듣기" sentences={item.sentences} makeAdapter={makeAdapter} onTarget={(s) => setActive(s)} />
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={onNext} data-testid="bundle-next">
              다음
            </button>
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
      />
      {heard ? (
        <>
          <EvidenceToAnswer reveal={reveal} answer={outcome.answer} />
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
  const saving = useRef(false)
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
      <h3 className={`${styles.panelTitle} break-keep`}>두 문항을 겹쳐 보면, 무엇이 같고 무엇이 달랐을까요?</h3>
      <div className={styles.overlay} data-overlaid={overlaid} data-testid="bundle-overlay">
        {data.maps.map((m) => (
          <div key={m.itemId} className={styles.overlayRow}>
            <small className="break-keep">{labels[m.itemId] ?? m.itemId}</small>
            <div className={styles.strip} role="img" aria-label={`${labels[m.itemId] ?? m.itemId} 문장 역할: ${m.roles.map((r) => data.roleLabels[r] ?? r).join(', ')}`}>
              {m.roles.map((r, i) => (
                <span key={i} className={styles.cell} data-role={r} data-key={m.evidence.includes(i) || undefined}>
                  {m.evidence.includes(i) ? data.roleLabels[r] ?? '' : ''}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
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
          <div className={styles.twoCols} data-testid="bundle-same-different">
            <section>
              <h3>같았던 것 — 가져갈 기준</h3>
              <ul className="break-keep">{data.contrast.same.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </section>
            <section>
              <h3>달랐던 것 — 문항마다의 단서</h3>
              <ul className="break-keep">{data.contrast.different.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </section>
          </div>
          <div className={styles.criterion} data-testid="bundle-criterion" data-lecture-target="procedure">
            <p className={`${styles.rule} break-keep`}>{c.rule}</p>
            <ol className={styles.chain}>
              <li data-k="condition"><b>통하는 조건</b><span className="break-keep">{c.condition}</span></li>
              <li data-k="shortcut"><b>빨리 보는 법</b><span className="break-keep">{c.shortcut}</span></li>
              <li data-k="breaks"><b>깨지는 경우</b><span className="break-keep">{c.breaks}</span></li>
              <li data-k="fallback"><b>깨지면 돌아갈 원리</b><span className="break-keep">{c.fallback}</span></li>
            </ol>
          </div>
          <FragmentPlayer urls={[fragmentUrl(bundleId, { kind: 'contrast' })]} title="묶음 대조 강의" startLabel="대조 설명 듣기(선택)" sentences={[]} makeAdapter={makeAdapter} />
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
    void run(() => submitJudge({ slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current, mutationId: id, commit: c, phase: 'transfer', src: item.srcSlug }), false)
  }
  const skip = () => void run(() => skipToReveal({ slug: item.slug, analysisVersion: item.analysisVersion, sessionId: session.current }), true)

  if (!result) {
    return (
      <WithPaper catalog={paperCatalog} item={item} cfg={{ onPick: pending ? undefined : (k) => setPicked((p) => (p === k ? null : k)), mine: picked }}>
      <div className={styles.panel} data-testid="bundle-transfer" data-phase="judge">
        <p className={`${styles.hint} break-keep`}>이번에는 설명 없이 혼자 판단해요. 방금 넣은 기준을 이 문항에 써 보세요.</p>
        <JudgeFirst sentences={item.sentences} phase="transfer" pending={pending} error={error} selectedSentence={picked} onSentence={setPicked} onSubmit={submit} onSkip={skip} />
      </div>
      </WithPaper>
    )
  }
  const { outcome, reveal, skipped } = result
  const kind = skipped || outcome.isCorrect == null ? 'skipped' : transferOutcome(outcome.isCorrect, outcome.evidenceMatch)
  const text = {
    held: '기준이 이 문항에서도 통했어요. 짚은 근거와 고른 답이 같은 자리에서 이어졌어요.',
    answer_only: '답은 이어졌어요. 근거로 짚은 문장은 실선 막대와 달랐어요 — 실선이 근거 문장이에요.',
    missed: '이 문항에서는 판단이 다른 자리로 갔어요. 실선 막대가 근거 문장이고, 그 문장을 옮긴 선지가 정답이에요.',
    skipped: '판단 없이 열었어요. 이번 문항은 혼자 한 기록으로 세지 않아요.',
  }[kind]
  return (
    <WithPaper catalog={paperCatalog} item={item} cfg={{ evidence: reveal.evidence, mine: outcome.evidenceSentence }}>
    <div className={styles.panel} data-testid="bundle-transfer" data-phase="result" data-outcome={kind}>
      <div className={styles.result}>
        <p className={`${styles.panelTitle} break-keep`} role="status" data-testid="bundle-transfer-result">{text}</p>
        <SentenceMap sentences={item.sentences} label="근거 자리" evidence={reveal.evidence} picked={outcome.evidenceSentence} roles={reveal.roles} roleLabels={reveal.roleLabels} testId="bundle-transfer-map" />
        <EvidenceToAnswer reveal={reveal} answer={outcome.answer} />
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
