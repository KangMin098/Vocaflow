'use client'

// apps/web/src/components/csat/bundle/Scenes.tsx
//
// 묶음의 핵심 장면 — 시각 시안(docs/csat-learner/samples/bundle-scene-prototype.html)의 언어(지시문 6 §1).
//   · 말 조각이 실제로 건너간다: 지문 쪽 조각이 선지 쪽 자리로 날아가 꽂히고, 출발 자리엔 테두리만 남은 조각이 남는다.
//   · 색의 뜻은 셋뿐: ask(남색) = 근거 · past(회색) = 이미 놓인 말 · twist(주황) = 바뀐 곳. 정오 색은 없다.
//     이름은 묶음의 관계 낱말(reveal.scene)로만 바뀐다 — 빈칸이면 틀 / 누적된 말 / 뒤집힌 방향.
//   · 공개되면 지문이 재배열된다: 배경 문장은 얇게 접히고 근거 문장만 크게 열려 조각을 내놓는다.
//   · 한 장면에 한 가지. 장면 아래 검은 띠에 지금 일어나는 한 문장만 — 화면 읽기 프로그램도 같은 문장을 듣는다.
//   · 정답 번호는 조각이 다 꽂힌 뒤에야 잠긴다. 오답은 그대로 간 말(테두리 조각)과 바뀐 말(취소선 + 주황 조각)을 가른다.
//   · 겹침은 근거 칸을 기준으로 두 줄을 밀어 맞춘 뒤 붙인다 — 같았던 것은 띠가 겹치고, 달랐던 것만 이름표로 남는다.
// 박자는 강의 큐(onCue)가 오면 그 순간에, 없으면 스스로. 모션 줄이기면 처음부터 끝 상태. 「다시 보기」 는 키보드로 된다.

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { RootGlyph } from '@/components/csat/imprint/root-glyph'
import type { RootId } from '@/lib/csat/imprint/roots'
import { CIRCLED_N, DEFAULT_SCENE_WORDS, type BlankGate, type BundlePair, type GatePass, type ContrastReveal, type ItemReveal, type LurePair, type SceneWords } from '@/lib/csat/bundles/model'

import styles from './scenes.module.css'
import { sceneRenderable, TypeAnswerScene } from './TypeScenes'

const BEAT_MS = 1400
const SETTLE_MS = 700
export const circled = (n: number | null | undefined) => (n != null ? CIRCLED_N[n] ?? String(n) : '')
/** 선지 번호 + 조사 — 읽는 소리(일 · 이 · 삼 · 사 · 오)의 받침을 따른다: ①은 ②는 ③은 ④는 ⑤는 */
export const circledWith = (n: number | null | undefined, batchim: string, open: string) => `${circled(n)}${n === 1 || n === 3 ? batchim : open}`
const isEn = (s: string) => /[a-z]/i.test(s) && !/[가-힣]/.test(s)

/** 모션 줄이기 — matchMedia 가 없는 환경(정적 렌더 · 시험)도 끝 상태를 바로 보인다 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    if (!mq) return
    setReduced(mq.matches)
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

/**
 * 지금 몇 박자까지 놓였나 — 외부 박자(강의 큐)가 있으면 그것, 없으면 스스로 한 박자씩. 모션 줄이기면 전부.
 * replay 가 바뀌면 스스로 처음부터 다시 간다(그동안은 외부 박자를 따르지 않는다).
 */
export function useBeats(n: number, external?: number | null, replay = 0): number {
  const reduced = useReducedMotion()
  const [own, setOwn] = useState(0)
  const [ownMode, setOwnMode] = useState(false)
  useEffect(() => {
    if (reduced || n === 0) return
    setOwn(0)
    setOwnMode(replay > 0)
    let k = 0
    let t: ReturnType<typeof setTimeout>
    const next = () => {
      k++
      setOwn(k)
      if (k < n) t = setTimeout(next, BEAT_MS)
    }
    t = setTimeout(next, 600)
    return () => clearTimeout(t)
  }, [n, reduced, replay])
  useEffect(() => {
    if (external != null) setOwnMode(false)
  }, [external])
  if (reduced) return n
  return external != null && !ownMode ? Math.min(n, Math.max(external, 0)) : own
}

/** 강의 큐 → 박자: 조각의 큐를 박자 수만큼 고르게 나눈다(첫 큐에서 첫 박자) */
export function beatOfCue(index: number, total: number, beats: number): number {
  if (beats <= 0 || total <= 0) return 0
  // 마지막 박자(잠금 · 도장)는 마지막 큐가 시작될 때 온다(지시문 9 §3). 앞 큐들은 1 … beats-1 을 고르게 나눈다.
  // 큐가 박자보다 적어 박자를 건너뛰면 useSteppedBeat 가 건너뛴 박자를 차례로 보인다.
  if (total === 1 || index >= total - 1) return beats
  return Math.min(beats - 1, 1 + Math.floor((Math.max(0, index) * (beats - 1)) / (total - 1)))
}

/** 건너뛴 박자를 한 칸씩(STEP_MS 간격) 보인다 — 조각이 한꺼번에 순간이동하지 않는다. 뒤로 가거나 null 은 바로 따른다. */
export const STEP_MS = 500
export function useSteppedBeat(target: number | null): number | null {
  const [shown, setShown] = useState<number | null>(target)
  const last = useRef(0)
  useEffect(() => {
    if (target == null || shown == null || target < shown) {
      if (target !== shown) setShown(target)
      return
    }
    if (target === shown) return
    const wait = Math.max(0, last.current + STEP_MS - Date.now())
    const t = setTimeout(() => {
      last.current = Date.now()
      setShown((s) => (s == null ? target : Math.min(target, s + 1)))
    }, wait)
    return () => clearTimeout(t)
  }, [target, shown])
  return shown
}

/** 조각이 자리를 옮기면 옛 자리에서 새 자리로 미끄러진다(FLIP) — 모션 줄이기면 그냥 놓인다 */
function useFlight(deps: unknown) {
  const reduced = useReducedMotion()
  const box = useRef<HTMLDivElement | null>(null)
  const last = useRef(new Map<string, { x: number; y: number; at: string }>())
  useLayoutEffect(() => {
    const root = box.current
    if (!root) return
    const next = new Map<string, { x: number; y: number; at: string }>()
    root.querySelectorAll<HTMLElement>('[data-fly]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const id = el.dataset.fly!
      const at = el.dataset.at ?? ''
      next.set(id, { x: r.left, y: r.top, at })
      const prev = last.current.get(id)
      if (!reduced && prev && prev.at !== at && typeof el.animate === 'function') {
        el.animate([{ transform: `translate(${prev.x - r.left}px, ${prev.y - r.top}px) scale(1.06)` }, { transform: 'none' }], { duration: 850, easing: 'cubic-bezier(.2,.8,.2,1)' })
      }
    })
    last.current = next
  }, [deps, reduced])
  return box
}

/** 늦게 따라오는 박자 — 조각이 꽂히고 한 숨 뒤에 글자가 바뀐다 */
export function useSettled(shown: number): number {
  const reduced = useReducedMotion()
  const [settled, setSettled] = useState(shown)
  useEffect(() => {
    if (reduced || shown < settled) {
      setSettled(shown)
      return
    }
    const t = setTimeout(() => setSettled(shown), SETTLE_MS)
    return () => clearTimeout(t)
  }, [shown, reduced, settled])
  return reduced ? shown : settled
}

// ── 공통 틀: 무대 + 자막 띠 ───────────────────────────────────────────

/** 자막 속 「 」 = 학생의 속말 — 색을 달리한다 */
export function captionNodes(line: string): ReactNode[] {
  return line.split(/(「[^」]*」)/).map((p, i) => (p.startsWith('「') ? <q key={i} className={styles.inner}>{p.slice(1, -1)}</q> : <span key={i}>{p}</span>))
}

/**
 * 장면 틀 — 아래 검은 띠는 **강의 자막 하나**(지시문 7 §2): 강의 조각의 그 시점 문장만 싣고, 말이 쉬는 동안(caption null)은 비워 둔다.
 * 강의가 아예 붙지 않는 장면(caption 을 넘기지 않음 — 「강의 없이 정리만 보기」 · 결과 정리)에는 띠를 그리지 않고 「다시 보기」만 둔다.
 * 기계가 만든 문장은 띠에 싣지 않는다 — 화면 읽기 프로그램용 이동 알림(`announce`)만 보이지 않게 읽힌다.
 */
/** 공개 뒤 장면의 뿌리(seq 12 A2 · 원칙 4) — 첫 박자에 그 뿌리의 동작 아이콘을 자막 띠 왼쪽에 붙인다(「아까 그 손」). 없으면 예전 띠 */
export const SceneRootContext = createContext<RootId | null>(null)

export function Stage({ testId, data, caption, announce, onReplay, children, size = 'big', label }: { testId?: string; data?: Record<string, string | number | boolean>; caption?: ReactNode | null; announce?: string; onReplay?: () => void; children: ReactNode; size?: 'big' | 'small'; label: string }) {
  const attrs = Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, String(v)]))
  const root = useContext(SceneRootContext)
  const glyph = root != null && (data?.beat == null || Number(data.beat) === 0) ? root : null
  return (
    <figure className={styles.scene} data-size={size} data-testid={testId} aria-label={label} {...attrs}>
      <div className={styles.stage}>{children}</div>
      {announce ? (
        <span className="sr-only" aria-live="polite" data-testid="bundle-scene-announce">
          {announce}
        </span>
      ) : null}
      {size === 'big' && caption === undefined && onReplay ? (
        <button type="button" className={styles.replayPlain} onClick={onReplay}>
          다시 보기
        </button>
      ) : null}
      {size === 'big' && caption !== undefined ? (
        <figcaption className={styles.cap}>
          {glyph ? (
            <span className={styles.whoGlyph} data-testid="bundle-scene-glyph" data-root={glyph}>
              <RootGlyph root={glyph} play />
            </span>
          ) : (
            <span className={styles.who} aria-hidden="true">
              장면
              <br />
              자막
            </span>
          )}
          <span className={`${styles.say} break-keep`} aria-live="polite" data-testid="bundle-scene-caption" data-empty={caption == null}>
            {typeof caption === 'string' ? captionNodes(caption) : caption}
          </span>
          {onReplay ? (
            <button type="button" className={styles.replay} onClick={onReplay}>
              다시 보기
            </button>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  )
}

/** 지문 줄 — 막대 길이는 글자 수 비례. 접힌 배경 · 열린 근거 · 흐려진 나머지 */
function Rows({ lengths, open, past, pastLabel, askLabel, folded, children }: { lengths: number[]; open: number; past: (k: number) => boolean; pastLabel: string; askLabel: string; folded: boolean; children: ReactNode }) {
  const max = Math.max(1, ...lengths)
  const pastIdx = lengths.map((_, k) => k).filter((k) => past(k))
  const tagAt = pastIdx[Math.floor(pastIdx.length / 2)]
  return (
    <ol className={styles.rows} aria-label="지문 문장">
      {lengths.map((len, k) => {
        const state = k === open ? 'ask' : past(k) ? 'past' : 'after'
        return (
          <li key={k} className={styles.row} data-state={state} data-folded={folded} aria-label={`${k + 1}번째 문장${state === 'ask' ? ` — ${askLabel}` : state === 'past' && folded ? ` — ${pastLabel}` : ''}`}>
            <i aria-hidden="true">{k + 1}</i>
            {state === 'ask' && folded ? (
              <div className={styles.askBox}>
                <p className={styles.askLabel}>{askLabel}</p>
                {children}
              </div>
            ) : (
              <span className={styles.bar} style={{ width: `${Math.max(18, Math.round((len / max) * 88))}%` }} aria-hidden="true" />
            )}
            {k === tagAt && folded ? <span className={`${styles.tag} break-keep`}>{pastLabel}</span> : null}
          </li>
        )
      })}
    </ol>
  )
}

function Token({ id, at, kind, children, en }: { id: string; at: string; kind: 'ask' | 'ink' | 'keep' | 'was' | 'new' | 'ghost' | 'lid'; children: ReactNode; en?: boolean }) {
  return (
    <span className={`${styles.tok} break-keep`} data-kind={kind} data-fly={kind === 'ghost' ? undefined : id} data-at={at} lang={en ? 'en' : undefined}>
      {children}
    </span>
  )
}

const slotName = (k: BundlePair['k'] | number, words: SceneWords) => (typeof k === 'number' ? `${words.ask} · ${k + 1}번 문장` : String(k))
const fallbackLengths = (n: number) => Array.from({ length: Math.max(n, 1) }, (_, k) => 60 + ((k * 37) % 40))

// ── (가) 근거 → 정답 ─────────────────────────────────────────────────

// ── 빈칸 — 쌓인 방향 → 틀 → 조각 통과(지시문 7 §3) ─────────────────────
// 박자 0 = 앞 문장들이 한 방향으로 쌓인다 · 1 = 빈칸 문장이 열리고 틀이 선다(남색) · 2 = 조각이 틀을 지난다 · 3 = 결과(맞물려 잠김 | 튕겨 도장)
/** 틀 통과 장면의 박자 — 0 쌓인 방향 · 1 틀 · 2 통과 · 3 결과 */
export const GATE_BEATS = 3

export function GateScene({ gate, pass, choice, answer, trap, beat = null, caption, size = 'big' }: { gate: BlankGate; pass: GatePass; choice: number | null; answer: number | null; trap?: string; beat?: number | null; caption?: ReactNode | null; size?: 'big' | 'small' }) {
  const [replay, setReplay] = useState(0)
  const own = useBeats(GATE_BEATS, beat, replay)
  const shown = size === 'small' ? GATE_BEATS : own
  const settled = useSettled(shown)
  const isAnswer = pass.agree
  const done = settled >= GATE_BEATS || (size === 'small' && shown >= GATE_BEATS)
  const announce = shown === 0
    ? `앞 문장들이 쌓은 방향 — ${gate.stack}.`
    : shown === 1
      ? `빈칸 문장이 열리고 틀 「${gate.frame}」이 선다.${gate.flips ? ' 이 틀은 들어간 말을 뒤집는다.' : ''}`
      : shown === 2
        ? `「${pass.piece}」가 틀을 지난다 — ${pass.through}.`
        : isAnswer
          ? `쌓인 방향과 맞물렸다 — 정답 ${circled(answer)}.`
          : `쌓인 방향과 반대로 나왔다${trap ? ` — ${trap}` : ''}.`
  const testId = isAnswer ? 'bundle-transform' : `bundle-lure-scene-${choice}`
  const data: Record<string, string | number | boolean> = isAnswer ? { beat: shown, total: GATE_BEATS, lock: done, gate: true } : { size, beat: shown, total: GATE_BEATS, gate: true }
  return (
    <Stage testId={testId} data={data} caption={caption} announce={announce} onReplay={size === 'big' ? () => setReplay((r) => r + 1) : undefined} size={size} label={isAnswer ? '선지 조각이 빈칸의 틀을 지나는 장면' : `선지 ${circledWith(choice, '이', '가')} 틀에서 튕기는 장면`}>
      <div className={styles.gate} data-flips={gate.flips} data-agree={isAnswer}>
        <div className={styles.gateStack} data-on={shown >= 0}>
          <span className={styles.gateArrow} aria-hidden="true">→</span>
          <span className="break-keep">{gate.stack}</span>
          <small className="break-keep">앞 문장들이 쌓은 방향</small>
        </div>
        <div className={styles.gateRow}>
          <div className={styles.gateFrame} data-on={shown >= 1} data-flips={gate.flips}>
            <span lang="en" className={styles.gateFrameWord}>{gate.frame}</span>
            {gate.flips ? <span className={styles.gateFlip} aria-hidden="true">⟲</span> : null}
            <small className="break-keep">{gate.note}</small>
          </div>
          <div className={styles.gatePiece} data-on={shown >= 2} data-at={shown >= 3 ? (isAnswer ? 'lock' : 'bounce') : shown >= 2 ? 'through' : 'wait'} data-vocab={!!pass.vocab}>
            <span className="break-keep">{choice != null ? `${circled(choice)} ` : ''}{pass.piece}</span>
          </div>
        </div>
        <div className={styles.gateOut} data-on={shown >= 2}>
          <span className={styles.gateArrow} aria-hidden="true">{shown >= 3 && !isAnswer ? '←' : '→'}</span>
          <span className="break-keep">{pass.through}</span>
        </div>
        {isAnswer ? (
          <div className={styles.lock} data-on={done} aria-hidden={!done}>
            <span className={styles.ring} data-testid="bundle-answer">{done ? circled(answer) : ''}</span>
            <span className="break-keep">쌓인 방향과 같은 쪽 — 맞물렸다</span>
          </div>
        ) : (
          <div className={styles.stamp} data-on={shown >= 3}>
            {/* 함정 이름은 문항 분석 한 곳에서만(지시문 9 §1) — 강의 · 「내가 걸린 곳」 · 다른 오답 보기와 같은 값 */}
            {trap ? (
              <span className={styles.trapTag} data-testid={size === 'big' ? 'bundle-trap-name' : undefined}>
                {trap}
              </span>
            ) : null}
            {pass.vocab ? <span className="break-keep">지문과 같은 낱말 — 방향만 반대</span> : null}
          </div>
        )}
      </div>
    </Stage>
  )
}

// ── 순서 — 단락 사슬: 머리 단서가 앞 단락 꼬리에 걸린다(지시문 8 §2) ─────────
// 박자 i = i번째 이음매가 걸린다. 걸 고리가 없는 이음매(bare)는 숨기지 않고 「내용으로 잇는다」로 보인다.
const isChainStep = (k: unknown): boolean => typeof k === 'string' && /^\S.*→\s*\S/.test(k)
export function ChainScene({ pairs, answer, beat = null, caption }: { pairs: BundlePair[]; answer: number | null; beat?: number | null; caption?: ReactNode | null }) {
  const [replay, setReplay] = useState(0)
  const total = pairs.length
  const shown = useBeats(total, beat, replay)
  const settled = useSettled(shown)
  const lock = settled >= total
  const ends = (k: string) => k.split('→').map((x) => x.trim())
  const order = pairs.length ? [ends(pairs[0].k)[0], ...pairs.map((p) => ends(p.k)[1] ?? '')] : []
  const cur = pairs[shown - 1]
  const announce = shown === 0
    ? '단락마다 머리를 앞 단락 꼬리에 걸어 봅니다.'
    : lock
      ? `${order.join(' → ')} — 정답 ${circled(answer)}.`
      : cur
        ? cur.link === 'bare'
          ? `${cur.k}: 걸 고리가 없다 — 「${cur.from}」를 내용으로 「${cur.to}」에 잇는다.`
          : `${cur.k}: 머리 「${cur.from}」가 앞 꼬리 「${cur.to}」에 걸린다.`
        : ''
  return (
    <Stage testId="bundle-transform" data={{ beat: shown, total, lock, chain: true }} caption={caption} announce={announce} onReplay={() => setReplay((r) => r + 1)} label="단락이 앞 단락에 걸리는 장면">
      <ol className={styles.chain}>
        {order.map((name, i) => {
          const p = i > 0 ? pairs[i - 1] : null
          const on = i === 0 || shown >= i
          return (
            <li key={name + i} className={styles.chainItem} data-on={on}>
              {p ? (
                <div className={styles.chainLink} data-link={p.link ?? 'cue'} data-on={shown >= i}>
                  {p.link === 'bare' ? (
                    <span className="break-keep">
                      <b>걸 고리가 없다</b> → 내용으로 잇는다 · {p.to}
                    </span>
                  ) : (
                    <span className="break-keep">
                      <span aria-hidden="true">↶</span> 앞 꼬리에 걸림 · {p.to}
                    </span>
                  )}
                </div>
              ) : null}
              <div className={styles.chainBlock} data-on={on}>
                <span className={styles.chainName}>{name}</span>
                {p ? (
                  <Token id={`c${i}`} at="src" kind={p.link === 'bare' ? 'ghost' : 'ask'} en={isEn(p.from)}>
                    {p.from}
                  </Token>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
      <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
        <span className={styles.ring} data-testid="bundle-answer">{lock ? circled(answer) : ''}</span>
        <span className="break-keep">{order.join(' → ')}</span>
      </div>
    </Stage>
  )
}

export function AnswerScene(props: { reveal: ItemReveal; answer: number | null; beat?: number | null; sentences?: number[]; caption?: ReactNode | null }) {
  const ts = props.reveal.typeScene
  // 모르는 꼴의 유형 장면은 건너뛰고 짝 장면으로 간다(오류로 화면이 멈추지 않게)
  if (ts && sceneRenderable(ts)) return <TypeAnswerScene scene={ts} answer={props.answer} beat={props.beat} caption={props.caption} />
  const g = props.reveal.gate
  if (g) return <GateScene gate={g} pass={g.answer} choice={props.answer} answer={props.answer} beat={props.beat} caption={props.caption} />
  const chain = props.reveal.pairs?.answer ?? []
  // 단락 사슬은 순서 자료(k 가 「(A) → (C)」 꼴)일 때만 — 삽입 · 무관한 문장도 link 를 적어 두어 순서 장면이 잘못 열렸다(2026-12-24)
  if (chain.length && chain.every((p) => p.link && isChainStep(p.k))) return <ChainScene pairs={chain} answer={props.answer} beat={props.beat} caption={props.caption} />
  return <PairAnswerScene {...props} />
}

function PairAnswerScene({ reveal, answer, beat = null, sentences, caption }: { reveal: ItemReveal; answer: number | null; beat?: number | null; sentences?: number[]; caption?: ReactNode | null }) {
  const words = reveal.scene ?? DEFAULT_SCENE_WORDS
  const pairs = reveal.pairs?.answer ?? []
  const total = pairs.length
  const [replay, setReplay] = useState(0)
  // 박자 0 = 지문 재배열(접기) · 1..n = 조각 하나씩 건너감
  const shown = useBeats(total + 1, beat == null ? null : beat + (beat > 0 ? 1 : 0), replay)
  const settled = useSettled(shown)
  const box = useFlight(shown)
  const lengths = sentences?.length ? sentences : fallbackLengths(reveal.roles.length)
  const open = reveal.evidence[0] ?? -1
  const folded = shown >= 1
  const landed = Math.max(0, shown - 1)
  // 건너갈 조각이 없으면 기다릴 것도 없다 — 바로 잠긴다
  const lock = total === 0 || settled >= total + 1
  const cur = pairs[landed - 1]
  const announce = !folded
    ? `${words.past}은 접고, ${words.ask}만 엽니다.`
    : total === 0
      ? `${open + 1}번째 문장 — 여기가 ${words.ask}. 정답 ${circled(answer)}.`
    : landed === 0
      ? `${open + 1}번째 문장 — 여기가 ${words.ask}. 이 조각들이 선지로 건너갑니다.`
      : lock
        ? `${total}개 자리가 다 맞물렸다 — 정답 ${circled(answer)}.`
        : cur
          ? `「${cur.from}」가 ${slotName(cur.k, words)} 자리 「${cur.to}」로 옮겨졌다.${cur.lid ? ` ${cur.lid} 이 씌워져 방향이 뒤집힌다.` : ''}`
          : ''
  const hookIcon = (p: BundlePair) => (p.hook === 'back' ? '↶' : p.hook === 'fwd' ? '↷' : null)
  return (
    <Stage testId="bundle-transform" data={{ beat: Math.max(0, shown - 1), total, lock }} caption={caption} announce={announce} onReplay={() => setReplay((r) => r + 1)} label="근거가 정답이 되는 장면">
      <div className={styles.duo} ref={box}>
        <div>
          <p className={styles.colh}>지문</p>
          <Rows lengths={lengths} open={open} past={(k) => k < open && !reveal.evidence.includes(k)} pastLabel={words.past} askLabel={words.ask} folded={folded}>
            <div className={styles.toks}>
              {pairs.map((p, i) =>
                i < landed ? (
                  <Token key={`g${i}`} id={`a${i}`} at="ghost" kind="ghost" en={isEn(p.from)}>
                    {p.from}
                  </Token>
                ) : (
                  <Token key={`t${i}`} id={`a${i}`} at="src" kind="ask" en={isEn(p.from)}>
                    {p.from}
                  </Token>
                ),
              )}
            </div>
          </Rows>
        </div>
        <div className={styles.gap} aria-hidden="true" />
        <div>
          <p className={styles.colh}>선지</p>
          <div className={styles.choice}>
            <h4 className={styles.choiceHead}>
              <span className={styles.num} data-lock={lock} data-testid="bundle-answer" aria-label={lock ? `정답 ${circled(answer)}` : '정답은 조각이 다 꽂힌 뒤에'}>
                {lock ? circled(answer) : ''}
              </span>
              정답 선지의 뼈대
            </h4>
            {pairs.map((p, i) => (
              <div key={i} className={styles.slot} data-hook={p.hook ?? undefined}>
                <span className="break-keep">
                  {hookIcon(p) ? <b aria-hidden="true">{hookIcon(p)} </b> : null}
                  {slotName(p.k, words)}
                </span>
                <div className={styles.dock}>
                  {i < landed ? (
                    <>
                      {p.lid ? (
                        <span className={styles.lid} data-on={settled > i + 1} lang="en">
                          {p.lid}
                        </span>
                      ) : null}
                      <Token id={`a${i}`} at="dock" kind={settled > i + 1 ? 'ink' : 'ask'} en={settled > i + 1 ? false : isEn(p.from)}>
                        {settled > i + 1 ? p.to : p.from}
                      </Token>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
            <div className={styles.lock} data-on={lock} aria-hidden={!lock}>
              <span className={styles.ring}>{lock ? circled(answer) : ''}</span>
              {/* 짝 자료가 없는 문항에 「0개 자리」 라고 말하지 않는다 */}
              <span className="break-keep">{total ? `${total}개 자리, 모두 맞물렸다` : `정답 ${circled(answer)}`}</span>
            </div>
          </div>
        </div>
      </div>
    </Stage>
  )
}

// ── (나) 내 오답이 어긋난 곳 ─────────────────────────────────────────

type LureStep = { pair: number; part: 'keep' | 'from' }

export function LureScene(props: { reveal?: ItemReveal; choice: number; pairs: LurePair[]; trap?: string; how?: string; size: 'big' | 'small'; beat?: number | null; sentences?: number[]; caption?: ReactNode | null }) {
  const g = props.reveal?.gate
  const pass = g?.lures?.[String(props.choice)]
  if (g && pass) return <GateScene gate={g} pass={pass} choice={props.choice} answer={null} trap={props.trap} beat={props.beat} caption={props.caption} size={props.size} />
  return <PairLureScene {...props} />
}

function PairLureScene({ reveal, choice, pairs, trap, how, size, beat = null, sentences, caption }: { reveal?: ItemReveal; choice: number; pairs: LurePair[]; trap?: string; how?: string; size: 'big' | 'small'; beat?: number | null; sentences?: number[]; caption?: ReactNode | null }) {
  const words = reveal?.scene ?? DEFAULT_SCENE_WORDS
  const steps: LureStep[] = pairs.flatMap((p, i) => [...(p.keep ? [{ pair: i, part: 'keep' as const }] : []), { pair: i, part: 'from' as const }])
  const total = steps.length + 1 // 마지막 박자 = 함정 이름 도장
  const [replay, setReplay] = useState(0)
  const own = useBeats(total, beat, replay)
  const shown = size === 'small' ? total : own
  const settled = useSettled(shown)
  const box = useFlight(shown)
  const spot = reveal?.lureSpots[String(choice)]?.[0] ?? reveal?.evidence[0] ?? 0
  const lengths = sentences?.length ? sentences : fallbackLengths(reveal?.roles.length ?? spot + 3)
  const landedAt = (pi: number, part: 'keep' | 'from') => steps.findIndex((s) => s.pair === pi && s.part === part) + 1
  const stamped = shown >= total
  const last = steps[Math.min(shown, steps.length) - 1]
  const lp = last ? pairs[last.pair] : null
  const announce = shown === 0
    ? `선지 ${circledWith(choice, '이', '가')} 지문에서 무엇을 가져왔는지 봅니다.`
    : stamped
      ? `${trap ?? words.twist} — ${how ?? '바뀐 말이 지문에 없다'}.`
      : lp && last.part === 'keep'
        ? `「${lp.keep}」는 그대로 건너갔다.`
        : lp
          ? `「${lp.from}」가 선지에선 「${lp.to}」로 바뀌었다 — ${lp.kind}.`
          : ''
  const body = (
    <div className={styles.duo} ref={box} data-compact={size === 'small'}>
      {size === 'big' ? (
        <>
          <div>
            <p className={styles.colh}>지문</p>
            <Rows lengths={lengths} open={spot} past={(k) => k < spot} pastLabel={words.past} askLabel={words.ask} folded>
              <div className={styles.toks}>
                {pairs.flatMap((p, i) => [
                  ...(p.keep ? [shown >= landedAt(i, 'keep') ? <Token key={`gk${i}`} id={`k${i}`} at="ghost" kind="ghost">{p.keep}</Token> : <Token key={`k${i}`} id={`k${i}`} at="src" kind="keep">{p.keep}</Token>] : []),
                  shown >= landedAt(i, 'from') ? <Token key={`gf${i}`} id={`f${i}`} at="ghost" kind="ghost" en={isEn(p.from)}>{p.from}</Token> : <Token key={`f${i}`} id={`f${i}`} at="src" kind="ask" en={isEn(p.from)}>{p.from}</Token>,
                ])}
              </div>
            </Rows>
          </div>
          <div className={styles.gap} aria-hidden="true" />
        </>
      ) : null}
      <div>
        {size === 'big' ? <p className={styles.colh}>내가 고른 선지</p> : null}
        <div className={styles.choice}>
          <h4 className={styles.choiceHead}>
            <span className={styles.num} data-lock="true">{circled(choice)}</span>
            {size === 'big' ? '이 선지가 지문에서 가져온 것' : '어긋난 곳'}
          </h4>
          {pairs.map((p, i) => (
            <div key={i} className={styles.slot}>
              <span className="break-keep">{typeof p.k === 'number' ? `${p.k + 1}번 문장` : p.k}</span>
              <div className={styles.dock}>
                {p.keep && shown >= landedAt(i, 'keep') ? (
                  <Token id={`k${i}`} at="dock" kind="keep">
                    {p.keep}
                  </Token>
                ) : null}
                {shown >= landedAt(i, 'from') ? (
                  <>
                    <Token id={`f${i}`} at="dock" kind={settled >= landedAt(i, 'from') && p.from !== p.to ? 'was' : 'keep'} en={isEn(p.from)}>
                      {p.from}
                    </Token>
                    {settled >= landedAt(i, 'from') && p.from !== p.to ? (
                      <span className={`${styles.tok} break-keep`} data-kind="new" aria-label={`${words.twist}: ${p.to}`}>
                        {p.to}
                      </span>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ))}
          <div className={styles.stamp} data-on={stamped}>
            {trap ? (
              <span className={styles.trapTag} data-testid={size === 'big' ? 'bundle-trap-name' : undefined}>
                {trap}
              </span>
            ) : null}
            {[...new Set(pairs.map((p) => p.kind))].map((k) => (
              <span key={k} className={`${styles.kindTag} break-keep`}>
                {k}
              </span>
            ))}
            {how ? (
              <small className="break-keep" data-testid={size === 'big' ? 'bundle-lure-how' : undefined}>
                {circledWith(choice, '은', '는')} {how}.
              </small>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
  return (
    <Stage testId={`bundle-lure-scene-${choice}`} data={{ size, beat: shown, total }} caption={caption} announce={announce} onReplay={size === 'big' ? () => setReplay((r) => r + 1) : undefined} size={size} label={`선지 ${circledWith(choice, '이', '가')} 어긋난 장면`}>
      {body}
    </Stage>
  )
}

/** 고른 오답은 크게, 나머지 오답은 눌렀을 때 작게 — 같은 조각 · 세 색 언어의 끝 상태 */
export function LureSet({ reveal, chosen, traps, withOthers = true, beat = null, sentences, caption }: { reveal: ItemReveal; chosen: number | null; traps: Record<string, string>; withOthers?: boolean; beat?: number | null; sentences?: number[]; caption?: ReactNode | null }) {
  const lures = reveal.pairs?.lures ?? {}
  const others = !withOthers
    ? []
    : Object.keys(lures)
        .map(Number)
        .filter((n) => n !== chosen && lures[String(n)]?.length)
        .sort((a, b) => a - b)
  const [open, setOpen] = useState<number | null>(null)
  const big = chosen != null && lures[String(chosen)]?.length ? chosen : null
  return (
    <div className={styles.lureSet}>
      {big != null ? <LureScene reveal={reveal} choice={big} pairs={lures[String(big)]} trap={traps[String(big)]} how={reveal.lureHow[String(big)]} size="big" beat={beat} sentences={sentences} caption={caption} /> : null}
      {others.length ? (
        <div className={styles.otherLures} role="group" aria-label="다른 오답이 어긋난 자리">
          {others.map((n) => (
            <button key={n} type="button" className={styles.otherBtn} aria-expanded={open === n} onClick={() => setOpen((o) => (o === n ? null : n))} data-testid={`bundle-lure-other-${n}`}>
              <span className={styles.num} data-lock="true" aria-hidden="true">
                {circled(n)}
              </span>
              <span className="break-keep">{n}번이 어긋난 곳</span>
            </button>
          ))}
        </div>
      ) : null}
      {open != null && lures[String(open)] ? <LureScene key={open} reveal={reveal} choice={open} pairs={lures[String(open)]} trap={traps[String(open)]} how={reveal.lureHow[String(open)]} size="small" /> : null}
    </div>
  )
}

// ── (다) 두 문항 겹쳐 보기 ───────────────────────────────────────────

type CellKind = 'past' | 'ask' | 'after'

function cellsOf(m: ContrastReveal['maps'][number]): CellKind[] {
  const first = m.evidence.length ? Math.min(...m.evidence) : m.roles.length
  return m.roles.map((_, k) => (m.evidence.includes(k) ? 'ask' : k < first ? 'past' : 'after'))
}

/**
 * 두 줄을 근거 칸 기준으로 밀어 맞추고(1) 붙인다(2) — 달랐던 것만 이름표(3) · 깨지는 자리 표시(4).
 * overlaid 가 false 면 나란히 칠해진 두 줄만.
 */
export function ContrastOverlay({ data, labels, overlaid, beat = null, caption }: { data: ContrastReveal; labels: Record<string, string>; overlaid: boolean; beat?: number | null; caption?: ReactNode | null }) {
  const [A, B] = data.maps
  const words = data.scene ?? DEFAULT_SCENE_WORDS
  const [replay, setReplay] = useState(0)
  const steps = useBeats(overlaid ? 4 : 0, beat, replay)
  const shown = overlaid ? steps : 0
  if (!A || !B) return null
  const ca = cellsOf(A)
  const cb = cellsOf(B)
  const askA = ca.indexOf('ask')
  const askB = cb.indexOf('ask')
  const shift = shown >= 1 && askA >= 0 && askB >= 0 ? askA - askB : 0
  const left = Math.max(0, -shift)
  // 맞춘 뒤 가장 긴 줄의 칸 수 — 칸 너비를 이 수에 맞춰 줄여 마지막 칸이 잘리지 않게(지시문 7 §4)
  const fullShift = askA >= 0 && askB >= 0 ? askA - askB : 0
  const fullLeft = Math.max(0, -fullShift)
  const span = Math.max(ca.length + fullLeft, cb.length + fullLeft + fullShift)
  const marks = data.contrast.marks ?? []
  const frameDiffer = A.frame && B.frame && A.frame !== B.frame
  const nameA = labels[A.itemId] ?? A.itemId
  const nameB = labels[B.itemId] ?? B.itemId
  const announce = shown === 0
    ? `${nameA}, ${nameB}. 두 줄을 나란히 칠했다 — 회색은 ${words.past}, 남색은 ${words.ask}.`
    : shown === 1
      ? `${words.ask}을 기준으로 맞춰 본다.`
      : shown === 2
        ? `겹치니 뼈대가 같다 — 앞은 ${words.past}, 한 자리가 ${words.ask}.`
        : shown === 3
          ? frameDiffer
            ? `달랐던 것: ${A.frame} 대 ${B.frame}.`
            : '달랐던 것은 이름표로만 남는다.'
          : marks.length
            ? `깨지는 자리: ${marks.map((m) => m.note).join(' · ')}.`
            : `${data.refrain ?? data.criterion.rule}`
  const strip = (m: typeof A, cells: CellKind[], side: 'a' | 'b', offset: number) => (
    <div className={styles.strip} data-side={side}>
      <div className={`${styles.nm} break-keep`}>{side === 'a' ? nameA : nameB}</div>
      <div className={styles.cells} style={{ '--shift': offset } as CSSProperties}>
        {cells.map((c, k) => {
          const pins = shown >= 4 ? marks.filter((x) => x.item === m.itemId && x.at === k) : []
          return (
            <span key={k} className={styles.cell} data-c={c} data-mark={pins.length > 0} aria-label={`${k + 1}번째 문장 — ${c === 'ask' ? words.ask : c === 'past' ? words.past : '그 뒤'}`}>
              {/* 틀 이름표와 깨지는 자리가 한 칸에 겹치면 한 이름표로(시안: 「decided 여기선 용건」) */}
              {c === 'ask' && shown >= 3 && m.frame && !pins.length ? (
                <span className={`${styles.frameTag} break-keep`} data-pos={side === 'a' ? 'up' : 'down'} data-differ={!!frameDiffer}>
                  {m.frame}
                </span>
              ) : null}
              {pins.map((x) => (
                <span key={x.at} className={`${styles.pin} break-keep`} data-pos={side === 'a' ? 'up' : 'down'} data-testid="bundle-break-mark">
                  <span aria-hidden="true">↯</span> {c === 'ask' && m.frame ? `${m.frame} · ` : ''}
                  {x.note}
                </span>
              ))}
            </span>
          )
        })}
      </div>
    </div>
  )
  return (
    <Stage testId="bundle-overlay" data={{ overlaid, beat: shown }} caption={caption} announce={announce} onReplay={overlaid ? () => setReplay((r) => r + 1) : undefined} label={`${nameA} 과 ${nameB} 의 문장 역할 겹치기`}>
      <div className={styles.ov} data-merged={shown >= 2} style={{ '--n': span } as CSSProperties}>
        {strip(A, ca, 'a', left)}
        <div className={styles.mid} aria-hidden="true" />
        {strip(B, cb, 'b', left + shift)}
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span data-c="past">{words.past}</span>
        <span data-c="ask">{words.ask}</span>
        <span data-c="after">그 뒤</span>
      </div>
    </Stage>
  )
}
