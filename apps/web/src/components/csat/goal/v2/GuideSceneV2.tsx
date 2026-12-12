// apps/web/src/components/csat/goal/v2/GuideSceneV2.tsx
'use client'
// 「길」 첫 순간 — 그림이 설명하고 글은 이름표만. 남은 칸을 누름 → 응답이 회차 줄로 갈라짐 → 교재 조각으로 이어짐.
// 장면은 진행도 p 하나로 그려진다(scene/). Motion 은 p 를 누른 데까지만 옮긴다 — 자동 재생 · 반복 없음.
// 되돌리기: 단계 단추 · Escape. 빠른 연속 선택은 마지막 선택만 남는다(이전 이동은 멈추고 그 자리에서 이어감).
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, type AnimationPlaybackControls } from 'motion/react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { parseCell, STABLE_MIN_ITEMS, STABLE_RATE, taskOf, type CellId } from '@/lib/csat/map/v5/definition'
import { statusOf } from '@/lib/csat/map/v5/cells'
import { goalEvidenceOf, type EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { track } from '@/lib/analytics/client'
import { GuideScene, hitBoxes, sceneLayout } from '../scene'
import { guideSceneDataOf, sceneRowsOf, SCENE_ROWS } from '../scene/scene-data'
import type { GuideSceneData, SceneCell } from '../scene/types'
import { textWidth } from '../scene/layout'
import { openSheetInput } from './sheetEntry'
import { takeWalked } from './walked'
import type { L3Values } from '@/lib/csat/lecture/guide-scripts'
import { nowOf } from './firstScreen'
import s from './guide-scene.module.css'

const textWidthOf = (t: string) => textWidth(t, 13)

const EASE = [0.22, 1, 0.36, 1] as const
/** 이동 거리가 긴 장면 전환만 300~400ms. 되돌림은 짧게. */
const DUR = { open: 0.36, book: 0.4, back: 0.24, swap: 0.18 }
type Stage = 0 | 1 | 2
type CardStep = 1 | 2 | 3

export function sentenceOf(data: GuideSceneData, selected: string | null, stage: Stage): string {
  const c = data.missing.find((x) => x.id === selected)
  if (!c || stage === 0) return `목표까지 남은 자리 ${data.missing.length}개`
  if (stage === 1) {
    const [p, q] = c.sheets.slice(-2).map((x) => x.marks.filter(Boolean).length / Math.max(1, x.marks.length))
    if (c.sheets.length < 2) return '회차 줄을 아직 잇지 못했어요'
    // 나빠진 변화를 앞세우지 않는다(검수 첫화면 ③) — 줄어든 때는 회차를 나란히 놓았다고만
    return q > p ? '최근 회차가 더 채워졌어요' : q < p ? '두 회차를 나란히 놓았어요' : '두 회차가 같은 길이예요'
  }
  if (!c.book) return '이 자리에 맞는 교재가 아직 없어요'
  return c.book.kind === 'neighbor' ? '비슷한 교재로 먼저 해요' : c.book.kind === 'done' ? '이 교재의 꼭지를 모두 마쳤어요' : '오늘은 이 꼭지 하나만 해요'
}

/** 화면 낭독용 — 그림의 확인 줄 끝 · 걸음 줄을 말로 */
export function trailSays(c: SceneCell): string {
  const short = c.short ?? 0
  const check = short === 'none' ? ' · 아직 본 문제가 없어요' : short > 0 ? ` · ${short}문제 더 보면 정해져요` : ''
  return `${check}${c.steps ? ` · 걸음 ${c.steps.done}/${c.steps.total}` : ''}`
}

/** 「이 자리 보기」(응답지 저장 장면)가 다시 연 길 — 이 표식이 있을 때만 「먼저」 자리 카드를 연 채로 시작한다(검수 첫화면 ③) */
export const OPEN_SEAT_KEY = 'vf:goal-open-seat'
/** 길 탭에 들어올 때 자리 카드를 열어 둘까 — 주소의 강의 표식(?lecture=) 또는 「이 자리 보기」 표식만. #plan-h 같은 다른 표식은 열지 않는다 */
export function openOnEntry(search: string, store: Pick<Storage, 'getItem' | 'removeItem'> | null): boolean {
  if (new URLSearchParams(search).has('lecture')) return true
  try { if (store?.getItem(OPEN_SEAT_KEY) === '1') { store.removeItem(OPEN_SEAT_KEY); return true } } catch { /* 못 읽으면 닫힌 채 */ }
  return false
}

export function GuideSceneV2({ view, goal, bank, sheets, onBook, onSelect, near = null }: {
  view: GoalReachView; goal: GoalView | null; bank: BankView | null; sheets: EvidenceSheet[]
  onBook: (cell: CellId) => void; onSelect?: (cell: CellId) => void
  /** 가까운 목적지의 자리(검수 첫화면 ②) — 길 띠에서 이 남은 칸만 또렷하게 */
  near?: readonly string[] | null
}) {
  const data = guideSceneDataOf(view, goal, bank, sheets)
  const reduce = useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(358)
  const [selected, setSelected] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>(0)
  const [step, setStep] = useState<CardStep>(1)
  const [stableOpen, setStableOpen] = useState(false)
  const pv = useMotionValue(0)
  const [p, setP] = useState(0)
  useMotionValueEvent(pv, 'change', setP)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const token = useRef(0)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    // 길 띠는 상자 폭 전체(검수 묶음12 ①) — 숨은 채 붙어 폭이 0 이면 처음 값(358)에 머물지 않게, 0 은 건너뛰고
    // 상자(section)와 창 크기 변화 · 다음 그림 틀에서 다시 잰다
    const host = el.parentElement ?? el
    const set = () => { const w = Math.round(el.getBoundingClientRect().width || host.getBoundingClientRect().width); if (w > 0) setWidth(Math.max(300, w)) }
    set()
    const raf = requestAnimationFrame(set)
    const ro = new ResizeObserver(set)
    ro.observe(el)
    ro.observe(host)
    window.addEventListener('resize', set)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', set) }
  }, [])
  useEffect(() => () => run.current?.stop(), [])
  // 「방금 걸은 자리」(05 S6-1) — 꼭지 완료 장면에서 돌아왔으면 그 자리 줄을 화면 안으로, 방금 찬 걸음 점을 한 번 채운다(300ms · 줄이기에서는 없음)
  const [walked, setWalked] = useState<string | null>(null)
  useEffect(() => { setWalked(takeWalked()) }, [])
  useEffect(() => {
    if (!walked) return
    const el = document.getElementById(`scene-cell-${walked}`)
    el?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [walked, reduce])

  const to = useCallback((target: number, duration: number) => {
    run.current?.stop()
    if (reduce) { pv.jump(target); return Promise.resolve() }
    const c = animate(pv, target, { duration, ease: EASE })
    run.current = c
    return c.then(() => undefined)
  }, [pv, reduce])

  const choose = (id: string) => {
    const t = ++token.current
    if (selected === id) { setStage(0); void to(0, DUR.back).then(() => { if (t === token.current) setSelected(null) }); return }
    track({ name: 'csat_path_chosen', props: { axis: 'goal_workspace', need: 'evidence', action: 'go' } })
    onSelect?.(id as CellId)
    setStage(1)
    setStep(1)
    if (selected && pv.get() > 0) {
      // 열린 칸을 먼저 접고(짧게) 새 칸을 연다 — 그 사이 다른 선택이 오면 마지막 것만 이어 간다
      void to(0, DUR.swap).then(() => { if (t !== token.current) return; setSelected(id); void to(1, DUR.open) })
    } else { setSelected(id); pv.jump(Math.min(pv.get(), 0)); void to(1, DUR.open) }
  }
  // 들어올 때 자리 카드는 닫혀 있다 — 강의 · 「이 자리 보기」 표식이 있을 때만 「먼저」 자리를 연다(검수 첫화면 ③)
  useEffect(() => {
    const first = data.missing[0]?.id
    if (first && openOnEntry(window.location.search, window.sessionStorage)) choose(first)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // 카드 단계 ①응답 ②까닭 ③꼭지 — 그림은 ①②가 응답(p1), ③이 교재(p2). ②는 그림 위 배점 막대만 더한다
  const go = (next: CardStep) => {
    if (!selected) return
    ++token.current
    track({ name: 'csat_guide_card_step', props: { step: next } })
    setStep(next)
    const st: Stage = next === 3 ? 2 : 1
    setStage(st)
    void to(st, st === 2 ? DUR.book : DUR.back)
  }
  // 길 강의(L3)가 자리 카드의 세 단계를 차례로 가리킨다 — 강의 큐에 맞춰 카드를 연다(누른 것과 같은 동작 · 화면은 굴리지 않는다)
  const pendingStep = useRef<CardStep | null>(null)
  const lectureRef = useRef<(key: string) => void>(() => {})
  lectureRef.current = (key: string) => {
    const first = data.missing[0]?.id
    if (!first) return
    const want: CardStep | null = key === 'goal:rows' ? 1 : key === 'goal:points' ? 2 : key === 'goal:next' ? 3 : null
    if (key === 'goal:path' && selected) { choose(selected); return }
    if (want === null) return
    if (want === 3 && selected !== first) return
    if (selected !== first) { choose(first); if (want > 1) pendingStep.current = want; return }
    if (step !== want) go(want)
  }
  useEffect(() => {
    if (pendingStep.current && selected) { const n = pendingStep.current; pendingStep.current = null; go(n) }
  }, [selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = (e: Event) => lectureRef.current((e as CustomEvent<string>).detail)
    window.addEventListener(GUIDE_CUE_EVENT, on)
    return () => window.removeEventListener(GUIDE_CUE_EVENT, on)
  }, [])
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape' || !selected) return
    e.preventDefault()
    if (step > 1) go(step === 3 ? 2 : 1)
    else { const id = selected; choose(id); document.getElementById(`scene-cell-${id}`)?.focus() }
  }

  const { rows, rest } = sceneRowsOf(data.missing, selected)
  // 길에는 「먼저」와 그다음 둘만 줄로 선다(기둥에서 고른 자리는 그 아래에 열림). 길 칸 줄(채운 자리 포함)은 그대로 전부
  // 닫힌 줄에는 맞음 · 틀림 표시를 늘어놓지 않는다 — 이름 · 「지금 1/8」 · 걸음 점만. 표시는 연 자리에서만(검수 첫화면 ③)
  const shownData: GuideSceneData = { ...data, missing: rows.map((c) => (c.id === selected ? c : { ...c, sheets: [], now: nowOf(c) })) }
  const sel = rows.find((c) => c.id === selected) ?? null
  const shownStage: Stage = sel ? stage : 0
  const shownStep: CardStep = sel ? step : 1
  const layout = sceneLayout(shownData, width, selected, selected ? shownStage : 0)
  const hits = hitBoxes(layout, shownData, selected)
  const m = sel ? goalEvidenceOf(view, goal, bank, sheets, sel.id as CellId) : null
  const reasons = sel ? reasonBarsOf(view, sel.id, data.missing) : []
  const reasonShown = sel ? reasonShownOf(reasons, sel.id) : { shown: [], more: 0 }
  // 길 칸 묶음 — 안정 칸 먼저, 그다음 남은 칸(scene types). 수를 그 묶음 바로 아래에 붙인다(검수 묶음3 ⑥)
  const stableN = data.road.filter((r) => r.stable).length
  const roadBottom = layout.roadY + layout.cell.h
  const groupOf = (from: number, to: number) => (to > from ? { x: layout.road[from].x, end: layout.road[to - 1].x + layout.road[to - 1].w } : null)
  const stableSpan = groupOf(0, stableN)
  const missingSpan = groupOf(stableN, data.road.length)
  // 「남은 자리 N」은 길에서 줄로 내려오는 끈들의 오른쪽에 둔다 — 끈이 글자 위로 지나가지 않게(검수 묶음2 ②)
  const strings = rows.map((c) => layout.road[layout.roadIndex[c.id]]).filter(Boolean).map((r) => r.x + r.w / 2)
  // 채운 자리가 하나도 없으면 「남은 자리 N」 은 띠 왼쪽 끝 아래(가운데에 띄우지 않는다 · 검수 첫화면 ④) — 흰 바탕이 끈을 덮는다
  const missingX = missingSpan && stableN === 0 ? missingSpan.x : missingSpan ? Math.min(Math.max(missingSpan.x, ...strings.map((x) => x + 8)), Math.max(missingSpan.x, width - 90)) : 0
  const stable = goalEvidenceOf(view, goal, bank, sheets).stable
  const label = !sel ? `목표까지 남은 자리 ${data.missing.length}개: ${data.missing.map((c) => `${c.name} ${c.correct}/${c.n}`).join(', ')}`
    : shownStage === 1 ? `${sel.name} 회차별 정답 ${sel.sheets.map((x) => `${x.label} ${x.marks.filter(Boolean).length}/${x.marks.length}`).join(', ')}`
      : sel.book ? `${sel.name} 교재 ${sel.book.label}, 오늘 ${sel.book.lessons.filter((x) => x.today).map((x) => `${x.unitNo}단원 ${x.lessonNo}꼭지`).join('')}` : `${sel.name} 교재 없음`

  return (
    <section className={s.scene} aria-labelledby="scene-h" onKeyDown={onKey} data-testid="guide-scene" data-open={selected ?? 'none'} data-stage={shownStage} data-rows={rows.length}>
      {/* 닫힌 길의 자막(남은 자리 수)은 길 그림의 점선 칸 묶음 아래 이름표가 대신한다 — 낭독에는 남긴다(검수 묶음3 ⑥) */}
      <h3 id="scene-h" className={sel ? s.sentence : s.sr} aria-live="polite">{sel && shownStep === 2 ? reasonSentenceOf(reasons, sel.id) : sentenceOf(data, selected, shownStage)}</h3>
      {/* 자리 카드 머리 — 단계 스위치는 바뀌는 그림 바로 위(같은 시야) */}
      {sel && (
        <div className={s.head} data-testid="scene-card-head">
          <nav className={s.steps} aria-label="이 자리의 단계">
            <button type="button" aria-current={shownStep === 1 ? 'step' : undefined} onClick={() => go(1)}>① 응답</button>
            <span aria-hidden="true" className={s.stepLine} />
            <button type="button" aria-current={shownStep === 2 ? 'step' : undefined} onClick={() => go(2)} disabled={reasons.length === 0}>② 까닭</button>
            <span aria-hidden="true" className={s.stepLine} />
            <button type="button" aria-current={shownStep === 3 ? 'step' : undefined} onClick={() => go(3)} disabled={sel.sheets.length === 0}>③ 꼭지</button>
          </nav>
          {shownStep === 3 && sel.book && <button type="button" className={s.secondary} onClick={() => onBook(sel.id as CellId)} data-testid="scene-book-open">교재 · 꼭지 보기</button>}
        </div>
      )}
      {/* 네모가 무엇인지 한 줄 — 길 띠 바로 위(검수 첫화면 ④). ◆ 가 있으면 그 뜻을 같은 줄에 */}
      <p className={s.legend} data-testid="scene-legend">네모 하나 = 시험이 묻는 능력 한 가지. 채우면 눕습니다.{data.missing.some((c) => c.gate) && <span data-testid="scene-gate-legend"> <span aria-hidden="true">◆</span> 도달을 확인할 때 꼭 보는 자리</span>}</p>
      <div ref={wrap} className={s.canvas} data-lecture-target="goal:path goal:rows">
        <GuideScene data={shownData} width={width} selected={selected} p={p} title={label} near={near} />
        {stableSpan && stable.length > 0 && (
          <button type="button" className={s.groupLabel} style={{ left: stableSpan.x, top: roadBottom }} aria-expanded={stableOpen}
            onClick={() => setStableOpen((v) => !v)} data-testid="scene-stable-toggle">채운 자리 {stable.length}</button>
        )}
        {missingSpan && (
          <span className={s.groupText} style={{ left: missingX, top: roadBottom }} data-testid="scene-missing-label">남은 자리 {data.missing.length}</span>
        )}
        {/* ② 까닭 — 열린 자리의 줄 안(① 응답이 있던 자리)에 놓는다. 길은 움직이지 않는다(검수 묶음3 ④) */}
        {sel && shownStep === 2 && layout.frame && (
          <div className={s.reasonBox} data-lecture-target="goal:points" style={{ top: layout.frame.y + 56, height: Math.max(0, layout.frame.h - 60) }} data-testid="scene-reason-box">
            <ul className={s.bars} data-testid="scene-reason" aria-label="같은 등급 단계 자리의 회당 배점">
              {reasonShown.shown.map((r) => {
                const max = Math.max(1, ...reasonShown.shown.map((x) => x.points))
                const mine = r.cell === sel.id
                const note = reasonNoteOf(r)
                return (
                  <li key={r.cell} aria-current={mine ? true : undefined} data-faded={note ? 'true' : undefined}>
                    <span>{r.name}</span>
                    <span className={s.bar} aria-hidden="true"><span style={{ width: `${Math.round((r.points / max) * 100)}%` }} /></span>
                    <span>{mine ? `${r.points}점 · 순서의 근거예요` : note || <span className={s.sr}>{r.points}점</span>}{mine && note ? ` · ${note}` : ''}</span>
                  </li>
                )
              })}
            </ul>
            {reasonShown.more > 0 && <p className={s.more} data-testid="scene-reason-more">자리 {reasonShown.more}개 더</p>}
          </div>
        )}
        {hits.map((h) => {
          const c = rows.find((x) => x.id === h.id)!
          const isOpen = selected === h.id
          const rank = data.missing.indexOf(c)
          return (
            <button key={h.id} id={`scene-cell-${h.id}`} type="button" className={s.hit} aria-expanded={isOpen} data-lecture-target={`goal:cell:${h.id}`}
              style={{ left: h.box.x, top: h.box.y, width: h.box.w, height: h.box.h }}
              onClick={() => choose(h.id)}>
              {rank < SCENE_ROWS && !isOpen && <span className={s.rank} aria-hidden="true" data-testid="scene-rank">{rank + 1}</span>}
              {!isOpen && <span className={s.whyLink} aria-hidden="true" data-testid="scene-why">왜 이 자리예요?</span>}
              <span className={s.sr}>{rank < SCENE_ROWS ? `${rank + 1}번째 · ` : ''}{c.name}{c.gate ? ' · 도달을 확인할 때 꼭 보는 자리' : ''} {c.correct}/{c.n}{trailSays(c)}{isOpen ? ' 접기' : ' 응답 보기'}</span>
            </button>
          )
        })}
        {walked && (() => {
          const dots = layout.trails[walked]?.dots ?? []
          const d = [...dots].reverse().find((x) => x.filled)
          if (!d) return null
          const name = rows.find((c) => c.id === walked)?.name
          // 흰 원판이 줄어들며 아래의 채운 점이 드러난다 — 한 번만. 줄이기에서는 움직임 없이 낭독 한 줄만
          return <span data-testid="scene-walked" data-cell={walked}>
            {!reduce && <motion.span aria-hidden="true" className="pointer-events-none absolute rounded-full bg-white" style={{ left: d.x - d.r - 1, top: d.y - d.r - 1, width: d.r * 2 + 2, height: d.r * 2 + 2 }}
              initial={{ scale: 1 }} animate={{ scale: 0 }} transition={{ duration: 0.3, delay: 0.2, ease: EASE }} />}
            <span className={s.sr} role="status">{name ? `방금 걸은 자리 · ${name}` : '방금 걸은 자리'}</span>
          </span>
        })()}
        {/* 확인 줄 끝의 점선 빈 네모 = 다음 시험 결과를 넣는 입구(검수 묶음2 ③) — 새 단추가 아니라 그 네모 자체 */}
        {Object.entries(layout.trails).map(([id, t]) => {
          if (t.pending.length === 0) return null
          const first = t.pending[0], lastBox = t.pending[t.pending.length - 1]
          const end = t.label ? t.label.x + textWidthOf(t.label.text) : lastBox.x + lastBox.w
          const h = 44, y = first.y + first.h / 2 - h / 2
          // 걸음(교재 꼭지)은 다 찼는데 확인(시험)이 아직인 자리 — 빈 네모가 한 번 가볍게 흔들린다(05 S7 · 줄이기에서는 움직임 없이 테두리만)
          const waiting = t.dots.length > 0 && t.dots.every((d) => d.filled)
          return (
            <button key={`next-${id}`} type="button" className={waiting ? `${s.pendingHit} ${s.waiting}` : s.pendingHit} style={{ left: first.x - 4, top: y, width: Math.max(44, end - first.x + 8), height: h }}
              onClick={() => openSheetInput()} data-testid="scene-next-sheet" data-waiting={waiting ? 'true' : undefined}>
              <span className={s.sr}>{rows.find((c) => c.id === id)?.name}{waiting ? ' · 걸음은 다 걸었어요, 다음 시험에서 확인해요' : ''} · 다음 시험 결과 넣기</span>
            </button>
          )
        })}
      </div>
      {stableOpen && stable.length > 0 && <ul className={s.foldList} data-testid="scene-stable">{stable.map((id) => { const pc = parseCell(id)!, st = statusOf(view.map, id); return <li key={id}>{taskOf(pc.task).name} · 난도 {pc.level} · {st.correct}/{st.n}</li> })}</ul>}
      {rest.length > 0 && (
        <div className={s.rest} data-testid="scene-rest">
          <span className={s.restLabel}>나머지 {rest.length}</span>
          {rest.map((c) => (
            <button key={c.id} id={`scene-cell-${c.id}`} type="button" className={s.pillar} data-faded={c.short ? 'true' : undefined} aria-expanded={selected === c.id}
              style={{ height: 44 + Math.round(16 * (c.n ? 1 - c.correct / c.n : 1)) }} onClick={() => choose(c.id)} data-testid="scene-pillar">
              <span className={s.sr}>{c.name}{c.gate ? ' · 도달을 확인할 때 꼭 보는 자리' : ''} {c.correct}/{c.n}{trailSays(c)}{selected === c.id ? ' 접기' : ' 자리 열기'}</span>
            </button>
          ))}
        </div>
      )}
      {sel && m && (
        <details className={s.why}>
          <summary>근거 보기</summary>
          <p>{m.reason}</p>
          {sel.sheets.map((x) => <p key={x.label}>{x.label} · {x.date} · {x.marks.filter(Boolean).length}/{x.marks.length}</p>)}
          <p>합 {sel.correct}/{sel.n} · 안정 기준에 아직 못 미쳐요. 안정은 {STABLE_MIN_ITEMS}문항 이상 · 정답 비율 {STABLE_RATE * 100}% 이상이에요. 이미 본 문항은 빼고, 찍음 · 시간 초과는 정답으로 세지 않아요.</p>
          <p>{view.map.window.from ? `${view.map.window.from.slice(0, 10)}부터 ${view.asOf.slice(0, 10)}까지의 응답지 ${view.map.window.records}회로 봤어요.` : '판정할 응답지가 없어요.'}{view.current.takenAt ? ` 성적 기록 ${view.current.takenAt.slice(0, 10)}.` : ''}</p>
          <p>등급별로 필요한 자리 표는 가상 학습자의 합성 응답지로 만든 것이에요. 실제 학습자 자료가 아니에요.</p>
          {shownStep === 3 && <><p>{m.action}</p><p>다음 확인 · {m.expectation}</p><p>어떤 선지 때문에 틀렸는지는 아직 확인 전이에요. 이 행동은 읽기 훈련의 제안이며 오답 원인 확정이 아니에요.</p>{m.offers.length > 1 && <p>동등 후보 {m.offers.length}권 · 교재별 효과의 우열은 확인되지 않았어요.</p>}<p>교재 완료와 설명 열람은 연습 기록이에요. 다음 응답지의 유지와 목표 도달은 따로 확인해요.</p></>}
        </details>
      )}
    </section>
  )
}

/**
 * 길 강의 L3 의 학습자 값 · 이 화면에 그려지는 대상 키 — 길 그림과 같은 자료(guideSceneDataOf)에서 읽는다.
 * 강의가 틀린 말을 하게 되는 경우는 null(강의를 내지 않는다): 남은 자리가 없음 · 오늘 걸음의 자리와 길의 1번이 다름 ·
 * 1번 자리가 같은 단계의 정할 수 있는 자리 중 배점이 가장 큰 자리가 아님(「제일 커」가 거짓이 된다).
 */
export function l3Of(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[], todayCell: string | null): { values: L3Values; present: string[] } | null {
  const data = guideSceneDataOf(view, goal, bank, sheets)
  const c = data.missing[0]
  if (!c || (todayCell && todayCell !== c.id)) return null
  const bars = reasonBarsOf(view, c.id, data.missing)
  const own = bars.find((b) => b.cell === c.id)
  const top = bars.filter((b) => b.short === 0)[0]
  if (!own || own.short !== 0 || !top || top.points !== own.points) return null
  const marks = c.sheets.map((x) => ({ k: x.marks.filter(Boolean).length, n: x.marks.length }))
  const [p, q] = marks.slice(-2)
  const recent = marks.length >= 2 && p.n && q.n && q.k / q.n > p.k / p.n ? q.k : null
  const stable = goalEvidenceOf(view, goal, bank, sheets).stable.length
  return {
    values: { stable, missing: data.missing.length, cellId: c.id, cellName: c.name, sheets: c.sheets.length, n: c.n, correct: c.correct, short: c.short !== undefined && c.short !== 0, points: own.points || null, recentCorrect: recent },
    present: ['goal:path', 'goal:rows', `goal:cell:${c.id}`, 'goal:points', 'goal:next'],
  }
}

/** 길 강의 큐 알림 — detail = 대상 키(`goal:rows` …). 재생기 쪽(GoalEvidencePathV2)이 보낸다 */
export const GUIDE_CUE_EVENT = 'vf:guide-cue'

export interface ReasonBar { cell: string; name: string; points: number; short: number | 'none' }

/** 까닭 — 이 자리와 같은 등급 단계의 남은 자리 · 회당 평균 배점(순서의 근거). 계산은 gap 그대로, 그리기만.
 *  short 는 장면 자료(SceneCell.short) 그대로 — 아직 정할 수 없어 순서에서 뒤로 간 자리(그림에서 흐림) */
export function reasonBarsOf(view: GoalReachView, cell: string, missing: SceneCell[] = []): ReasonBar[] {
  const order = view.gap?.order ?? []
  const own = order.find((g) => g.cell === cell)
  if (!own) return []
  return order.filter((g) => g.step === own.step).map((g) => { const pc = parseCell(g.cell)!; return { cell: g.cell, name: `${taskOf(pc.task).name} · 난도 ${pc.level}`, points: taskOf(pc.task).pointsPerExam, short: missing.find((c) => c.id === g.cell)?.short ?? 0 } })
    .sort((a, b) => b.points - a.points)
}

export const REASON_TOP = 5
/** 막대는 위에서 다섯 개까지 — 고른 자리가 그 밖이면 다섯째 자리에 넣는다. 나머지는 「자리 N개 더」 */
export function reasonShownOf(bars: ReasonBar[], cell: string): { shown: ReasonBar[]; more: number } {
  let shown = bars.slice(0, REASON_TOP)
  const own = bars.find((b) => b.cell === cell)
  if (own && !shown.includes(own)) shown = [...shown.slice(0, REASON_TOP - 1), own]
  return { shown, more: bars.length - shown.length }
}

/** ② 까닭 자막 — 그림과 같은 말(검수 묶음3 ③) */
export function reasonSentenceOf(bars: ReasonBar[], cell: string): string {
  const ready = bars.filter((b) => b.short === 0)
  const own = bars.find((b) => b.cell === cell)
  if (!own) return '같은 단계 자리의 배점이에요.'
  if (own.short !== 0) return '아직 정할 수 없는 자리라 순서에서 뒤로 갔어요.'
  return ready[0]?.cell === cell || (ready[0] && ready[0].points === own.points) ? '지금 정할 수 있는 자리 중 가장 큰 자리예요.' : '지금 정할 수 있는 자리 중 배점이 더 큰 자리가 먼저예요.'
}

export function reasonNoteOf(b: ReasonBar): string {
  return b.short === 'none' ? '아직 본 문제가 없어요' : b.short > 0 ? `${b.short}문제 더 보면 정해져요` : ''
}
