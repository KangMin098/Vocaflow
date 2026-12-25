'use client'

// apps/web/src/components/csat/imprint/TypeGate.tsx
//
// **유형 관문**(seq 12 A2 · 시안 `samples/imprint-prototype.html` §3) — 그 유형을 처음 만난 첫 문항 앞, 출제자 자리에서 본 「이 유형이 만들어지는 법」 한 장면(약 20초).
//   · 장면은 뿌리 동작 넷의 변주(R1 합쳐서 비움 · R2 방향 뒤집힘 · R3 고리 끊김 · R4 값 하나 바뀜) — 26개를 따로 그리지 않는다. 예문은 `samples.ts` 의 지은 문장.
//   · 자막 띠: 유형 이름 · 뿌리 이름 → 뿌리 동작(roots.json act) → 원장 `essence` 그대로. 화면의 방법 글자는 모두 원장에서 온다(원칙 1).
//   · 아래 걸음 조각 = 원장 `method[].say`(기본 갈래 차례) + 「판단 뒤에 열려요」 잠금 조각. 오답 갈래 · 통념 · 한 줄은 이 조각에 없다(원칙 2).
//   · 강의(`lecture` · `method/gate-lectures.json` 26유형): 있으면 같은 장면에 말을 붙인다 — 0 흔한 생각 · 1 손의 동작(원장 act) · 2 만드는 법(원장 essence · 어려운 말이 있으면 쉬운 말로 푼 문장) · 3 푸는 손.
//     끝 박자에 방금 들은 것을 한 번 되묻고(두 갈래 · 틀리면 만드는 법을 다시 보여 준다 · 기록하지 않음), 맞아야 「이 손으로 풀기」가 열린다. 소리는 눌렀을 때만.
//   · 끝은 학습자의 손 한 번(「이 손으로 풀기」) — 재생만 하고 끝나지 않는다. 「건너뛰기」는 언제나 있다(원칙 3).
//   · 한 번 보면(끝까지 · 건너뜀 · 손) 이 기기에서 그 유형은 한 줄 띠(아이콘 + 유형 이름 + 「다시 보기」)로 접힌다. 저장을 못 해도 화면은 그대로 동작한다.
//   · 모션 줄이기 = 끝 상태를 바로 보인다(이동 · 회전 · 크기 변화 없음, 페이드만).
import { LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useReducedMotion } from '@/components/csat/bundle/Scenes'
import { speak } from '@/components/csat/flows/FilmNarration'
import { track } from '@/lib/analytics/client'
import { gateSampleFor, type GateR1, type GateR2, type GateR3, type GateR4, type GateSample } from '@/lib/csat/imprint/samples'
import { rootById, rootOf, typeName, type RootId } from '@/lib/csat/imprint/roots'
import { defaultStepOrder, type CriteriaSlice } from '@/lib/csat/method/ledger-core'

import type { GateLecture } from '@/lib/csat/method/gate-lectures'

import { ImprintCaption, RootGlyph } from './root-glyph'
import { ToolMini } from './ToolScene'
import im from './imprint.module.css'
import s from './type-gate.module.css'

/** 박자 길이(ms) — 0 이름 · 1 손의 동작 · 2 출제자의 비틀기 · 3 걸음(끝). 합 20초 */
export const TYPE_GATE_BEAT_MS = [3000, 7000, 5000, 5000] as const
export const TYPE_GATE_END = TYPE_GATE_BEAT_MS.length - 1

const KEY = (typeId: string) => `csat-imprint-gate-${typeId}`
/** 이 기기에서 그 유형 관문을 이미 봤나 — 저장소가 없거나 막혀도 false(관문을 연다) */
export const gateSeen = (typeId: string): boolean => { try { return localStorage.getItem(KEY(typeId)) === 'seen' } catch { return false } }
const markSeen = (typeId: string) => { try { localStorage.setItem(KEY(typeId), 'seen') } catch { /* 저장 못 해도 이번 화면은 그대로 */ } }

type Act = 'shown' | 'ended' | 'skipped' | 'done' | 'replay'
const emit = (act: Act, root: RootId) => track({ name: 'csat_imprint', props: { part: 'gate', act, root } })

/** 관문을 닫은 뒤 첫 행동 자리로 — 그 칸의 첫 누를 수 있는 단추(묶음 시작의 보기 · 문항의 첫 단추) */
export function focusFirst(el: HTMLElement | null) {
  const b = el?.querySelector<HTMLElement>('[data-testid="bundle-task"] button:not([disabled]), [data-phase] button:not([disabled])')
  b?.focus()
  b?.scrollIntoView?.({ block: 'center' })
}

/** 유형의 관문 예문 — 같은 뿌리 안에서 유형 순번으로 고른다 */
function sampleOf(typeId: string, root: RootId): GateSample {
  const types = rootById(root)?.types ?? []
  return gateSampleFor(root, Math.max(0, types.indexOf(typeId)))
}

/** 박자의 강의 말 — 1(손의 동작)은 원장 act 를 그대로 쓰므로 대본이 없다 */
const CUE_AT: Record<number, string> = { 0: 'myth', 2: 'made', 3: 'walk' }
const cueText = (lecture: GateLecture | null | undefined, t: string | undefined): string | null => {
  const cue = t ? lecture?.cues.find((c) => c.t === t) : undefined
  return cue ? cue.s.join(' ').replace(/\s*\/\/\s*/g, ' ') : null
}
/** 자막을 읽을 만큼 머문다 — 눈으로 한 자 0.09초 · 소리로 0.16초(더한 뒤 쉼 0.6초). 강의가 없으면 원래 박자 */
export const holdOf = (beat: number, text: string, spoken: boolean): number => Math.max(TYPE_GATE_BEAT_MS[beat] ?? 0, text.length * (spoken ? 160 : 90) + 600)
const hush = () => { try { window.speechSynthesis?.cancel() } catch { /* 음성 없는 기기 */ } }

export function TypeGate({ typeId, criteria, lecture = null, onAct }: { /** 관문 강의 — 없으면 원장 글자만으로 돈다 */ lecture?: GateLecture | null; typeId: string; /** 판단 전 원장 조각 — essence · method.say 만 읽는다 */ criteria: CriteriaSlice | null | undefined; /** 「이 손으로 풀기」 · 건너뛰기 뒤 — 부르는 쪽이 첫 행동 자리로 초점을 옮긴다 */ onAct?: () => void }) {
  const root = rootOf(typeId)
  const rootInfo = root ? rootById(root) : undefined
  const reduced = useReducedMotion()
  // 첫 렌더는 띠(서버 · 저장소 없는 렌더와 같게) — 기기에 본 기록이 없으면 그다음에 펼친다(FlowGate 와 같은 방식)
  const [view, setView] = useState<'band' | 'open'>('band')
  const [beat, setBeat] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const [sound, setSound] = useState(false)
  const [canSpeak, setCanSpeak] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    setCanSpeak('speechSynthesis' in window)
    return hush
  }, [])
  const ready = Boolean(root && rootInfo && criteria?.essence)

  useEffect(() => {
    if (!ready || !root || gateSeen(typeId)) return
    setView('open')
    emit('shown', root)
  }, [ready, root, typeId])
  // 모션 줄이기면 펼칠 때 끝 상태(걸음 · 손 단추까지)를 바로 보인다
  useEffect(() => {
    if (view === 'open' && reduced && !playing) setBeat(TYPE_GATE_END)
  }, [view, reduced, playing])
  const hit = !lecture || pick === lecture.pause.accept
  const asked = beat >= TYPE_GATE_END && lecture != null
  const caption =
    (asked && hit ? cueText(lecture, 'judge') : cueText(lecture, CUE_AT[beat])) ??
    (beat === 0 ? `${typeName(typeId)} · ${rootInfo?.name ?? ''}` : beat === 1 ? (rootInfo?.act ?? '') : (criteria?.essence ?? ''))
  const hold = lecture ? holdOf(beat, caption, sound) : TYPE_GATE_BEAT_MS[beat]
  useEffect(() => {
    if (sound && view === 'open' && caption) speak(caption.replace(/[「」]/g, ''))
  }, [sound, view, caption])
  useEffect(() => {
    if (!playing || !root) return
    if (beat >= TYPE_GATE_END) {
      setPlaying(false)
      markSeen(typeId)
      emit('ended', root)
      return
    }
    const t = window.setTimeout(() => setBeat((b) => b + 1), reduced && !lecture ? 600 : hold)
    return () => window.clearTimeout(t)
  }, [playing, beat, reduced, root, typeId, lecture, hold])

  const fold = useCallback((act: 'skipped' | 'done') => {
    if (!root) return
    markSeen(typeId)
    emit(act, root)
    hush()
    setSound(false)
    setPlaying(false)
    setView('band')
    onAct?.()
  }, [root, typeId, onAct])

  if (!ready || !root || !rootInfo || !criteria) return null
  const name = typeName(typeId)

  if (view === 'band') {
    return (
      <div className={`${im.imprint} ${s.band}`} data-testid="type-gate-band" data-root={root}>
        <span className={s.bandGlyph}><RootGlyph root={root} /></span>
        <span className={`${s.bandName} break-keep`}><b>{name}</b> · {rootInfo.name}</span>
        <button
          type="button"
          className={s.quiet}
          onClick={() => {
            setBeat(0)
            setPick(null)
            setPlaying(false)
            setView('open')
            emit('replay', root)
            window.setTimeout(() => head.current?.focus(), 0)
          }}
          data-testid="type-gate-replay"
        >
          다시 보기
        </button>
      </div>
    )
  }

  const order = defaultStepOrder(criteria)
  const atEnd = beat >= TYPE_GATE_END
  const play = () => {
    setBeat(0)
    setPick(null)
    setPlaying(true)
  }
  const sample = sampleOf(typeId, root)
  // 만드는 법 한 문장 — 대본의 둘째 문장(원장 essence 이거나, 어려운 말을 푼 같은 뜻의 문장)
  const madeLine = lecture?.cues.find((c) => c.t === 'made')?.s[1] ?? criteria.essence

  return (
    <MotionConfig reducedMotion="user">
      <section className={`${im.imprint} ${s.gate}`} aria-labelledby="type-gate-head" data-testid="type-gate" data-root={root} data-beat={beat} data-playing={playing}>
        <div className={s.top}>
          <h3 id="type-gate-head" ref={head} tabIndex={-1} className={`${s.head} break-keep`}>
            <span className={s.headTool}><ToolMini root={root} step={beat >= 1 ? 3 : 0} /></span>
            처음 만나는 유형 · {name}
          </h3>
          <button type="button" className={s.quiet} onClick={() => fold('skipped')} data-testid="type-gate-skip">
            건너뛰기
          </button>
        </div>

        <div className={`${im.stage} ${s.stage}`} aria-hidden="true" data-testid="type-gate-stage">
          <LayoutGroup id={`type-gate-${typeId}`}>
            {sample.root === 'R1' ? <SceneR1 x={sample} beat={beat} /> : sample.root === 'R2' ? <SceneR2 x={sample} beat={beat} /> : sample.root === 'R3' ? <SceneR3 x={sample} beat={beat} /> : <SceneR4 x={sample} beat={beat} />}
          </LayoutGroup>
          <div className={s.walk} data-wait={!atEnd} data-testid="type-gate-walk">
            {order.map((m, k) => (
              <span key={`${m}-${k}`} className={s.walkStep}>
                {k > 0 ? <span className={s.arrow}>→</span> : null}
                <span className={`${s.step} break-keep`} data-testid={`type-gate-step-${k}`}>{k + 1} {criteria.method[m]?.say ?? `${k + 1}번째 걸음`}</span>
              </span>
            ))}
            <span className={`${s.lock} break-keep`} data-testid="type-gate-lock">오답이 만들어지는 법 · 가져갈 한 줄은 내가 먼저 판단한 뒤에 열려요</span>
          </div>
        </div>
        {/* 무대는 그림이라 읽기 프로그램에는 걸음 이름을 목록으로 따로 읽힌다 */}
        <ol className="sr-only" aria-label="이 유형의 걸음">
          {order.map((m, k) => <li key={`${m}-${k}`}>{criteria.method[m]?.say ?? `${k + 1}번째 걸음`}</li>)}
        </ol>

        <ImprintCaption testId="type-gate-caption" action={playing ? undefined : { label: beat === 0 && !atEnd ? '재생' : '다시 재생', onClick: play, testId: 'type-gate-play' }}>
          {caption}
        </ImprintCaption>

        {asked && lecture ? (
          <fieldset className={s.ask} data-testid="type-gate-ask">
            <legend className="break-keep">{lecture.pause.prompt}</legend>
            <div className={s.askRow}>
              {lecture.pause.options.map((o, i) => (
                <button key={o} type="button" className={`${s.askOpt} break-keep`} aria-pressed={pick === i} data-hit={hit && i === lecture.pause.accept} disabled={hit} onClick={() => setPick(i)} data-testid={`type-gate-option-${i}`}>
                  {o}
                </button>
              ))}
            </div>
            <p className={`${s.askSay} break-keep`} role="status">
              {pick == null ? '' : hit ? madeLine : `만드는 장면을 한 번 더 볼게요. ${madeLine}`}
            </p>
          </fieldset>
        ) : null}

        {canSpeak && lecture ? (
          <div>
            <button type="button" className={s.quiet} aria-pressed={sound} onClick={() => { if (sound) hush(); setSound(!sound) }} data-testid="type-gate-sound">
              {sound ? '소리 끄기' : '소리로 듣기'}
            </button>
          </div>
        ) : null}

        {atEnd && hit ? (
          <div className={s.actions}>
            <button type="button" className={s.primary} onClick={() => fold('done')} data-testid="type-gate-go">
              이 손으로 풀기
            </button>
          </div>
        ) : null}
      </section>
    </MotionConfig>
  )
}

// ── 장면 넷(뿌리 동작의 변주) — 박자 0 놓임 · 1 손의 동작 · 2 출제자의 비틀기 · 3 그대로 ──────────

const EASE = [0.6, 0, 0.2, 1] as const
const fly = { layout: true, transition: { layout: { duration: 0.85, ease: EASE } } } as const

/** R1 — 흩어진 조각이 한 말로 모이고(1), 그 자리가 비워진다(2) */
function SceneR1({ x, beat }: { x: GateR1; beat: number }) {
  return (
    <div className={s.r1} data-testid="type-gate-scene-R1">
      <p className={im.en}>
        {x.lines.map((l, i) => (
          <span key={i} className={s.line}>
            {i + 1}. {l.pre}
            {beat < 1 ? (
              <motion.span layoutId={`r1-frag-${i}`} {...fly} className={im.frag}>{l.frag}</motion.span>
            ) : (
              <span className={im.frag} data-state="ghost">{l.frag}</span>
            )}
            {l.post}
          </span>
        ))}
      </p>
      <div className={s.made}>
        <span className={im.en}>{x.lead}</span>
        <span className={s.slot} data-blank={beat >= 2}>
          {beat >= 1 ? (
            <>
              <span className={s.pile}>
                {x.lines.map((l, i) => (
                  <motion.span key={i} layoutId={`r1-frag-${i}`} {...fly} className={`${im.frag} ${s.pileFrag}`}>{l.frag}</motion.span>
                ))}
              </span>
              <span className={s.merged}>{x.merged}</span>
            </>
          ) : (
            <span className={s.merged} data-hidden="true">{x.merged}</span>
          )}
          <span className={s.cover} />
        </span>
        <span className={im.en}>.</span>
      </div>
    </div>
  )
}

/** R2 — 뒤집는 말에서 화살표가 뒤집히고(1), 반대쪽 선지가 지워진다(2) */
function SceneR2({ x, beat }: { x: GateR2; beat: number }) {
  return (
    <div className={s.r2} data-testid="type-gate-scene-R2">
      <p className={im.en}>
        {x.before}{' '}
        <span className={im.frag} data-state={beat >= 1 ? 'hit' : undefined}>{x.turn}</span>{' '}
        {x.after}
      </p>
      <div className={s.dir}>
        <motion.svg viewBox="0 0 100 46" className={s.arrowSvg} animate={{ rotate: beat >= 1 ? 180 : 0 }} transition={{ duration: 0.9, ease: EASE }}>
          <path className={s.arrowPath} d="M26 23H74M62 13l12 10-12 10" />
        </motion.svg>
        <span className={s.opt} data-state={beat >= 2 ? 'out' : undefined}>{x.out}</span>
        <span className={s.opt}>{x.keep}</span>
      </div>
    </div>
  )
}

/** R3 — 받을 말과 받는 말 사이 선이 그려지고(1), 끊긴 채 단락이 섞인다(2) */
function SceneR3({ x, beat }: { x: GateR3; beat: number }) {
  const [gPre, gPost] = splitOnce(x.given, x.target)
  const [nPre, nPost] = splitOnce(x.next, x.anchor)
  const given = (
    <motion.p key="given" layout transition={{ layout: { duration: 0.8, ease: EASE } }} className={`${im.en} ${s.para}`}>
      {gPre}<span className={im.frag}>{x.target}</span>{gPost}
    </motion.p>
  )
  const next = (
    <motion.p key="next" layout transition={{ layout: { duration: 0.8, ease: EASE } }} className={`${im.en} ${s.para}`}>
      {nPre}<span className={im.frag} data-state={beat >= 1 ? 'hit' : undefined}>{x.anchor}</span>{nPost}
    </motion.p>
  )
  return (
    <div className={s.r3} data-testid="type-gate-scene-R3" data-cut={beat >= 2}>
      <svg className={s.link} viewBox="0 0 24 100" preserveAspectRatio="none">
        <path className={s.linkPath} data-drawn={beat >= 1} data-cut={beat >= 2} d="M20 18C2 30 2 70 20 82" pathLength={100} />
      </svg>
      <div className={s.paras}>{beat >= 2 ? [next, given] : [given, next]}</div>
    </div>
  )
}

/** R4 — 선지가 같은 항목 줄에 겹치고(1), 값 하나만 바뀌어 주황이 된다(2) */
function SceneR4({ x, beat }: { x: GateR4; beat: number }) {
  const option = (
    <motion.span layoutId="r4-opt" {...fly} className={s.optRow}>
      {x.optPre}
      <span className={s.val} data-twist={beat >= 2}>{beat >= 2 ? x.to : x.from}</span>
      {x.optPost}
    </motion.span>
  )
  return (
    <div className={s.r4} data-testid="type-gate-scene-R4">
      <dl className={s.rows}>
        {x.rows.map(([k, v], i) => (
          <div key={k} className={s.row} data-on={i === x.row && beat >= 1}>
            <dt>{k}</dt>
            <dd>
              {v}
              {i === x.row && beat >= 1 ? option : null}
            </dd>
          </div>
        ))}
      </dl>
      <p className={s.optLine}>{beat < 1 ? option : <span className={s.optGhost}>{x.optPre}{x.from}{x.optPost}</span>}</p>
    </div>
  )
}

function splitOnce(text: string, part: string): [string, string] {
  const i = text.indexOf(part)
  return i < 0 ? [`${text} `, ''] : [text.slice(0, i), text.slice(i + part.length)]
}
