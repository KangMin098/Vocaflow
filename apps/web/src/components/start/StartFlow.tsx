// apps/web/src/components/start/StartFlow.tsx
// `/start` 배치 화면(지시함 ⑫) — 한 화면 한 행동. 판단 로직은 lib/learner/placement.ts(순수 함수)에만 있다.
//
// 로그인 전: 결과까지 메모리로 진행 → 「시작」 → 초안을 브라우저에 두고 로그인(?next=/start) → 돌아오면 결과 화면에서
//   같은 「시작」 한 번으로 저장(/fit 체험 → 로그인 → 명시 버튼 연결과 같은 방식 — 자동 저장하지 않는다).
// 보호자 동의·연령 확인 화면은 만들지 않는다(법률 검토 전) — 미취학·초등은 「보호자가 진행」 표시만.
'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { savePlacement } from '@/app/start/actions'
import { track } from '@/lib/analytics/client'
import { loginUrlWithReturn } from '@/lib/auth/redirect'
import type { RungExcerpt } from '@/lib/curriculum/excerpt'
import { openHeading, openScopeNote, type OpenItem } from '@/lib/curriculum/start-open'
import type { AudienceBand, SchoolGrade } from '@/lib/learner/audience'
import {
  GRADES_BY_BAND,
  GRADE_LABEL,
  GUARDIAN_CHECKS,
  MAX_RUNG,
  PLACEMENT_DRAFT_KEY,
  applyExcerptVerdict,
  excerptLevelFor,
  guardianPlacement,
  nextPlacementStep,
  parsePlacementDraft,
  startHypothesis,
  usesGuardianCheck,
  type Background,
  type GeneralUse,
  type GuardianCheckKey,
  type PlacementAnswer,
  type PlacementDraft,
  type PlacementItem,
  type PlacementPath,
  type PreschoolAge,
} from '@/lib/learner/placement'
import { isMinorBand } from '@/lib/learner/placementBank'

export interface StartRung {
  level: number
  name: string | null
  /** 지금 열린 것(발행 실측) — 공급을 못 읽었으면 null */
  open: OpenItem[] | null
}

type Step = 'band' | 'path' | 'background' | 'check' | 'guardian' | 'excerpt' | 'result'

const BAND_CARDS: { band: AudienceBand; label: string; guardian: boolean }[] = [
  { band: 'preschool', label: '미취학', guardian: true },
  { band: 'elementary', label: '초등', guardian: true },
  { band: 'middle', label: '중등', guardian: false },
  { band: 'high', label: '고등', guardian: false },
  { band: 'general', label: '일반', guardian: false },
]

const BTN =
  'min-h-[44px] rounded-2xl border border-[var(--bd)] bg-[var(--bg)] px-5 py-3 text-left font-[600] break-keep transition-colors hover:border-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const PRIMARY =
  'min-h-[44px] rounded-2xl bg-[var(--p)] px-6 py-3 font-[700] text-[var(--on-p)] break-keep hover:bg-[var(--p-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'

function readDraft(): PlacementDraft | null {
  try {
    const raw = window.localStorage.getItem(PLACEMENT_DRAFT_KEY)
    return raw ? parsePlacementDraft(JSON.parse(raw)) : null
  } catch {
    return null
  }
}
function writeDraft(d: PlacementDraft | null) {
  try {
    if (d) window.localStorage.setItem(PLACEMENT_DRAFT_KEY, JSON.stringify(d))
    else window.localStorage.removeItem(PLACEMENT_DRAFT_KEY)
  } catch {
    /* 저장소가 막혀도 흐름은 이어진다 — 로그인 뒤 다시 찾으면 된다 */
  }
}

export function StartFlow({
  items: itemSets,
  excerpts: allExcerpts,
  kidExcerpts,
  rungs,
  signedIn,
}: {
  /** 걸러 둔 문항 — 미성년 구간용(민감 낱말 추가 제외)과 일반용 */
  items: { minor: PlacementItem[]; general: PlacementItem[] }
  excerpts: RungExcerpt[]
  /** age_band 가 kids·all 인 글에서만 고른 토막(미성년 구간용) */
  kidExcerpts: RungExcerpt[]
  rungs: StartRung[]
  signedIn: boolean
}) {
  const router = useRouter()
  const [step, setStep] = useState<Step>('band')
  const [band, setBand] = useState<AudienceBand | null>(null)
  const [path, setPath] = useState<PlacementPath>('basic')
  const [hypothesis, setHypothesis] = useState(0)
  const [answers, setAnswers] = useState<PlacementAnswer[]>([])
  const [checks, setChecks] = useState<GuardianCheckKey[]>([])
  const [measured, setMeasured] = useState<number | null>(null)
  const [draft, setDraft] = useState<PlacementDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const headRef = useRef<HTMLHeadingElement>(null)

  // 진입 한 번 + 로그인 뒤 돌아온 초안
  useEffect(() => {
    const d = signedIn ? readDraft() : null
    if (d) {
      setDraft(d)
      setBand(d.band)
      setStep('result')
    }
    track({ name: 'start_viewed', props: { signedIn, resumed: !!d } })
  }, [signedIn])

  // 단계마다 제목으로 초점 — 키보드·화면 낭독기가 새 화면의 처음에서 시작한다
  useEffect(() => {
    headRef.current?.focus()
    const s = step === 'path' ? 'background' : step
    track({ name: 'start_step', props: { step: s, band: band ?? 'none' } })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 단계가 바뀔 때만
  }, [step])

  const minor = band !== null && isMinorBand(band)
  const items = minor ? itemSets.minor : itemSets.general
  const excerpts = minor ? kidExcerpts : allExcerpts
  const excerptLevels = useMemo(() => excerpts.map((e) => e.level), [excerpts])
  const nextAsk = useMemo(
    () => (step === 'check' ? nextPlacementStep(items, answers, hypothesis) : null),
    [step, items, answers, hypothesis],
  )

  // 늘 서 있는 사다리의 불 — 답할 때마다 지금 가설 칸으로 옮겨 간다(글자 없이 움직임으로)
  const liveRung: number | null = (() => {
    if (step === 'result' && draft) return draft.final
    if (step === 'excerpt' && measured !== null) return measured
    if (step === 'check' && nextAsk) return nextAsk.kind === 'ask' ? nextAsk.item.level : nextAsk.level
    if (step === 'guardian') return hypothesis
    if (!band) return null
    const common = BAND_COMMON_RUNG[band]
    if (step === 'path') return common
    // 지금까지 — 영어유치원·학원 답이면 한두 칸 위
    return band === 'general' ? common : Math.min(MAX_RUNG, common + (path === 'advanced' ? 2 : 0))
  })()

  function finish(level: number, excerptVerdict: 'readable' | 'hard' | null, viaGuardian: boolean) {
    if (!band) return
    const final = excerptVerdict ? applyExcerptVerdict(level, excerptVerdict) : level
    const d: PlacementDraft = {
      v: 1,
      band,
      path,
      hypothesis,
      measured: level,
      final,
      excerpt: excerptVerdict,
      guardian: viaGuardian,
      answers: viaGuardian ? [] : answers,
    }
    setDraft(d)
    setStep('result')
    track({
      name: 'start_placed',
      props: { band, level: final, delta: final - hypothesis, hard: excerptVerdict === 'hard', asked: d.answers.length },
    })
  }

  function afterMeasure(level: number, viaGuardian: boolean) {
    setMeasured(level)
    if (excerptLevelFor(level, excerptLevels) === null) finish(level, null, viaGuardian)
    else setStep('excerpt')
  }

  // 낱말 확인이 끝나면 다음 단계로
  useEffect(() => {
    if (step === 'check' && nextAsk?.kind === 'done') afterMeasure(nextAsk.level, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nextAsk 가 바뀔 때만
  }, [nextAsk, step])

  function chooseBackground(bg: Background) {
    const h = startHypothesis(bg, path)
    setHypothesis(h)
    setAnswers([])
    if (usesGuardianCheck(bg.band)) setStep('guardian')
    else if (items.length === 0) afterMeasure(h, false)
    else setStep('check')
  }

  async function commit() {
    if (!draft || saving) return
    if (!signedIn) {
      writeDraft(draft)
      track({ name: 'start_committed', props: { outcome: 'login' } })
      router.push(loginUrlWithReturn('/start'))
      return
    }
    setSaving(true)
    setFailed(false)
    const r = await savePlacement(draft)
    if (r.ok) {
      writeDraft(null)
      track({ name: 'start_committed', props: { outcome: 'saved' } })
      router.push('/hub')
      return
    }
    if (r.reason === 'login') {
      writeDraft(draft)
      track({ name: 'start_committed', props: { outcome: 'login' } })
      router.push(loginUrlWithReturn('/start'))
      return
    }
    track({ name: 'start_committed', props: { outcome: 'failed' } })
    setSaving(false)
    setFailed(true)
  }

  const head = (text: string, sub?: ReactNode) => (
    <header className="mb-6">
      <h1
        ref={headRef}
        tabIndex={-1}
        className="font-display text-[24px] font-[700] break-keep !outline-none focus:!outline-none focus:!shadow-none focus:!ring-0 focus-visible:!outline-none sm:text-[28px]"
      >
        {text}
      </h1>
      {sub ? <p className="mt-2 text-[15px] text-[var(--t2)] break-keep">{sub}</p> : null}
    </header>
  )

  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-10 sm:flex sm:gap-8 sm:px-6">
      <LiveLadder rung={liveRung} />
      <div className="min-w-0 flex-1">
      <Rail step={step} />

      {step === 'band' && (
        <section>
          {head('누가 배우나요?')}
          <ul className="grid gap-3 sm:grid-cols-2">
            {BAND_CARDS.map((c) => (
              <li key={c.band}>
                <button
                  type="button"
                  className={`${BTN} flex w-full items-center justify-between gap-3 text-[18px]`}
                  onClick={() => {
                    setBand(c.band)
                    setStep(c.band === 'general' ? 'background' : 'path')
                  }}
                >
                  <span>{c.label}</span>
                  {c.guardian ? (
                    <span className="rounded-full bg-[var(--ju-light)] px-3 py-1 text-[13px] font-[600] text-[var(--ju-ink)]">
                      보호자가 진행
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 'path' && (
        <section>
          {head('영어유치원·학원을 다녔나요?')}
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['advanced', '다녔어요'],
                ['basic', '아니요'],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                className={`${BTN} text-center text-[18px]`}
                onClick={() => {
                  setPath(p)
                  setStep('background')
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 'background' && band && <BackgroundStep band={band} head={head} onPick={chooseBackground} />}

      {step === 'check' && nextAsk?.kind === 'ask' && (
        <WordCheck
          key={nextAsk.item.id}
          item={nextAsk.item}
          count={answers.length}
          head={head}
          onAnswer={(knew) => setAnswers((a) => [...a, { id: nextAsk.item.id, level: nextAsk.item.level, knew }])}
        />
      )}

      {step === 'guardian' && (
        <section>
          {head('할 수 있는 것을 눌러 주세요', '보호자가 함께 골라요')}
          <ul className="grid gap-3">
            {GUARDIAN_CHECKS.map((c) => {
              const on = checks.includes(c.key)
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    aria-pressed={on}
                    className={`${BTN} flex w-full items-center gap-3 ${on ? 'border-[var(--p)] bg-[var(--p-light)]' : ''}`}
                    onClick={() => setChecks((xs) => (on ? xs.filter((k) => k !== c.key) : [...xs, c.key]))}
                  >
                    <span
                      aria-hidden
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${on ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on-p)]' : 'border-[var(--bd)]'}`}
                    >
                      {on ? '✓' : ''}
                    </span>
                    {c.label}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-6">
            <button type="button" className={PRIMARY} onClick={() => afterMeasure(guardianPlacement(checks), true)}>
              다음
            </button>
          </div>
        </section>
      )}

      {step === 'excerpt' && measured !== null && (
        <ExcerptStep
          level={measured}
          excerpt={excerpts.find((e) => e.level === excerptLevelFor(measured, excerptLevels)) ?? null}
          head={head}
          onVerdict={(v) => finish(measured, v, usesGuardianCheck(band ?? 'general'))}
        />
      )}

      {step === 'result' && draft && (
        <section>
          {head(`V${draft.final}에서 시작해요`, rungs.find((r) => r.level === draft.final)?.name ?? undefined)}
          <Ladder level={draft.final} />
          <OpenThings rung={rungs.find((r) => r.level === draft.final) ?? null} />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" className={PRIMARY} disabled={saving} onClick={() => void commit()}>
              {saving ? '저장하는 중…' : '시작'}
            </button>
            {!signedIn ? <span className="text-[14px] text-[var(--t3)] break-keep">로그인하면 이 칸이 저장돼요</span> : null}
          </div>
          {failed ? (
            <p role="alert" className="mt-3 text-[14px] text-[var(--error-ink)] break-keep">
              저장하지 못했어요. 다시 눌러 주세요.
            </p>
          ) : null}
        </section>
      )}
      </div>
    </div>
  )
}

/** 구간을 고른 순간 불이 가는 그 구간의 흔한 칸(kr_reality_line 의 가운데 학년) */
const BAND_COMMON_RUNG: Record<AudienceBand, number> = { preschool: 0, elementary: 2, middle: 5, high: 7, general: 6 }

/**
 * 늘 서 있는 12칸 사다리 — 넓은 화면은 왼쪽 세로 기둥, 좁은 화면(375px)은 위쪽 가로 띠.
 * 불(밝은 조각)이 가설 칸으로 미끄러져 옮겨 간다. 동작 줄이기에서는 미끄러지는 조각을 숨기고 칸 색이 페이드로만 바뀐다.
 * 정보는 진행 표시·결과 화면이 글로 말하므로 장식으로 숨긴다.
 */
function LiveLadder({ rung }: { rung: number | null }) {
  const cells = Array.from({ length: MAX_RUNG + 1 }, (_, i) => i)
  return (
    <div
      aria-hidden
      className="relative mb-6 h-3 w-full sm:sticky sm:top-10 sm:mb-0 sm:h-[336px] sm:w-5 sm:shrink-0"
      style={{ ['--r' as string]: rung ?? 0 }}
    >
      <ol className="flex h-full w-full sm:flex-col-reverse">
        {cells.map((l) => (
          <li key={l} className="flex-1 p-[2px]">
            <span
              className={`block h-full w-full rounded-full transition-colors duration-[var(--dur-3,400ms)] ${
                rung !== null && l === rung
                  ? 'bg-[var(--p)] motion-safe:bg-[var(--p-light)]'
                  : rung !== null && l < rung
                    ? 'bg-[var(--p-light)]'
                    : 'bg-[var(--bd)]'
              }`}
            />
          </li>
        ))}
      </ol>
      <span
        className={`pointer-events-none absolute left-0 top-0 h-full w-[calc(100%/12)] p-[1px] transition-[transform,opacity] duration-[var(--dur-3,400ms)] ease-out motion-reduce:hidden [transform:translateX(calc(var(--r)*100%))] sm:bottom-0 sm:top-auto sm:h-[calc(100%/12)] sm:w-full sm:[transform:translateY(calc(var(--r)*-100%))] ${
          rung === null ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="block h-full w-full rounded-full bg-[var(--p)] shadow-[0_0_10px_var(--p)]" />
      </span>
    </div>
  )
}

const RAIL: { key: Step[]; label: string }[] = [
  { key: ['band'], label: '누가' },
  { key: ['path', 'background'], label: '지금까지' },
  { key: ['check', 'guardian'], label: '칸 찾기' },
  { key: ['excerpt'], label: '확인' },
  { key: ['result'], label: '결과' },
]

function Rail({ step }: { step: Step }) {
  const at = RAIL.findIndex((r) => r.key.includes(step))
  return (
    <ol className="mb-8 flex gap-1.5" aria-label="진행">
      {RAIL.map((r, i) => (
        <li key={r.label} className="flex-1" aria-current={i === at ? 'step' : undefined}>
          <span
            className={`block h-1.5 rounded-full transition-colors duration-[var(--dur-2,240ms)] ${i <= at ? 'bg-[var(--p)]' : 'bg-[var(--bd)]'}`}
          />
          <span className="sr-only">{r.label}</span>
        </li>
      ))}
    </ol>
  )
}

function BackgroundStep({
  band,
  head,
  onPick,
}: {
  band: AudienceBand
  head: (t: string, s?: ReactNode) => ReactNode
  onPick: (bg: Background) => void
}) {
  if (band === 'preschool') {
    const ages: PreschoolAge[] = [4, 5, 6, 7]
    return (
      <section>
        {head('몇 살인가요?')}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ages.map((a) => (
            <button key={a} type="button" className={`${BTN} text-center text-[18px]`} onClick={() => onPick({ band, age: a })}>
              {a}살
            </button>
          ))}
        </div>
      </section>
    )
  }
  if (band === 'general') {
    const uses: [GeneralUse, string][] = [
      ['school', '학교에서 배운 만큼'],
      ['work', '공부·일에 써요'],
    ]
    return (
      <section>
        {head('영어를 어느 정도 써 왔나요?')}
        <div className="grid gap-3 sm:grid-cols-2">
          {uses.map(([u, label]) => (
            <button key={u} type="button" className={`${BTN} text-[18px]`} onClick={() => onPick({ band, use: u })}>
              {label}
            </button>
          ))}
        </div>
      </section>
    )
  }
  const grades: readonly SchoolGrade[] = GRADES_BY_BAND[band]
  return (
    <section>
      {head('몇 학년인가요?')}
      <div className="grid grid-cols-3 gap-3">
        {grades.map((g) => (
          <button key={g} type="button" className={`${BTN} text-center text-[18px]`} onClick={() => onPick({ band, grade: g })}>
            {GRADE_LABEL[g]}
          </button>
        ))}
      </div>
    </section>
  )
}

function WordCheck({
  item,
  count,
  head,
  onAnswer,
}: {
  item: PlacementItem
  count: number
  head: (t: string, s?: ReactNode) => ReactNode
  onAnswer: (knew: boolean) => void
}) {
  // 1 = 알아요, 2 = 몰라요 — 손을 떼지 않고 이어 가기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') onAnswer(true)
      else if (e.key === '2') onAnswer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onAnswer])
  return (
    <section>
      {head('뜻을 아는 낱말인가요?')}
      <div className="flex min-h-[160px] items-center justify-center rounded-3xl border border-[var(--bd)] bg-[var(--bg2)]">
        <p lang="en" className="font-display text-[40px] font-[700] sm:text-[48px]">
          {item.word}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" className={`${PRIMARY} text-center`} onClick={() => onAnswer(true)}>
          알아요
        </button>
        <button type="button" className={`${BTN} text-center`} onClick={() => onAnswer(false)}>
          몰라요
        </button>
      </div>
      <p className="mt-3 text-center text-[13px] text-[var(--t3)]" aria-live="polite">
        {count + 1}번째
      </p>
    </section>
  )
}

function ExcerptStep({
  level,
  excerpt,
  head,
  onVerdict,
}: {
  level: number
  excerpt: RungExcerpt | null
  head: (t: string, s?: ReactNode) => ReactNode
  onVerdict: (v: 'readable' | 'hard') => void
}) {
  if (!excerpt) return null
  return (
    <section>
      {head('이 글, 읽히나요?', excerpt.level !== level ? `V${level} 칸 글이 아직 없어 V${excerpt.level} 글로 확인해요` : undefined)}
      <blockquote lang="en" className="rounded-3xl border border-[var(--bd)] bg-[var(--bg2)] p-5 text-[18px] leading-[1.7]">
        {excerpt.tokens.map((t, i) => (
          <span key={i}>{t.text}</span>
        ))}
      </blockquote>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" className={`${PRIMARY} text-center`} onClick={() => onVerdict('readable')}>
          읽혀요
        </button>
        <button type="button" className={`${BTN} text-center`} onClick={() => onVerdict('hard')}>
          벅차요
        </button>
      </div>
    </section>
  )
}

/** 사다리 위 내 칸 — 아래에서 올라와 찍힌다(동작 줄이기면 이동 없이 페이드만). */
function Ladder({ level }: { level: number }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(true))
    return () => window.cancelAnimationFrame(id)
  }, [])
  const rungs = Array.from({ length: MAX_RUNG + 1 }, (_, i) => i)
  return (
    <div className="relative mt-2" role="img" aria-label={`사다리 12칸 중 V${level}`}>
      <ol className="flex items-end gap-1">
        {rungs.map((l) => {
          const mine = l === level
          return (
            <li key={l} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`w-full rounded-md transition-all ease-out motion-reduce:transition-opacity ${
                  mine ? 'bg-[var(--p)]' : l < level ? 'bg-[var(--p-light)]' : 'bg-[var(--bd)]'
                }`}
                style={{
                  height: `${16 + l * 6}px`,
                  transitionDuration: `${400 + l * 40}ms`,
                  opacity: shown ? 1 : 0,
                  transform: shown ? 'none' : 'translateY(12px)',
                }}
              />
              <span className={`text-[11px] ${mine ? 'font-[700] text-[var(--p)]' : 'text-[var(--t3)]'}`}>{l}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function OpenThings({ rung }: { rung: StartRung | null }) {
  const open = rung?.open ?? null
  return (
    <div className="mt-6">
      <h2 className="text-[15px] font-[700] text-[var(--t2)] break-keep">{openHeading(rung?.level ?? null, open)}</h2>
      {open && open.length > 0 ? (
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {open.map((o) => (
            <li key={o.label} className="rounded-2xl border border-[var(--bd)] bg-[var(--bg2)] p-3 text-center">
              <p className="font-display text-[22px] font-[700] tabular-nums">{o.count.toLocaleString('ko-KR')}</p>
              <p className="text-[13px] text-[var(--t2)] break-keep">{o.label}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[14px] text-[var(--t3)] break-keep">{open === null ? '자료 수를 못 읽었어요 — 서재에서 바로 찾아볼 수 있어요' : '이 칸 자료는 아직 없어요 — 서재에서 가까운 칸 글을 골라 읽을 수 있어요'}</p>
      )}
      {openScopeNote(rung?.level ?? null, open) && (
        <p data-testid="start-open-scope" className="mt-2 text-[12px] text-[var(--t3)] break-keep">{openScopeNote(rung?.level ?? null, open)}</p>
      )}
    </div>
  )
}
