// apps/web/src/components/csat/goal/v2/GuideSceneV2.tsx
'use client'
// 「길」 첫 순간 — 그림이 설명하고 글은 이름표만. 남은 칸을 누름 → 응답이 회차 줄로 갈라짐 → 교재 조각으로 이어짐.
// 장면은 진행도 p 하나로 그려진다(scene/). Motion 은 p 를 누른 데까지만 옮긴다 — 자동 재생 · 반복 없음.
// 되돌리기: 단계 단추 · Escape. 빠른 연속 선택은 마지막 선택만 남는다(이전 이동은 멈추고 그 자리에서 이어감).
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion, type AnimationPlaybackControls } from 'motion/react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellId } from '@/lib/csat/map/v5/definition'
import { goalEvidenceOf, type EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { track } from '@/lib/analytics/client'
import { GuideScene, hitBoxes, sceneLayout } from '../scene'
import { guideSceneDataOf } from '../scene/scene-data'
import type { GuideSceneData, SceneCell } from '../scene/types'
import s from './guide-scene.module.css'

const EASE = [0.22, 1, 0.36, 1] as const
/** 이동 거리가 긴 장면 전환만 300~400ms. 되돌림은 짧게. */
const DUR = { open: 0.36, book: 0.4, back: 0.24, swap: 0.18 }
type Stage = 0 | 1 | 2

export function sentenceOf(data: GuideSceneData, selected: string | null, stage: Stage): string {
  const c = data.missing.find((x) => x.id === selected)
  if (!c || stage === 0) return `목표까지 남은 자리 ${data.missing.length}개`
  if (stage === 1) {
    const [p, q] = c.sheets.slice(-2).map((x) => x.marks.filter(Boolean).length / Math.max(1, x.marks.length))
    if (c.sheets.length < 2) return '회차 줄을 아직 잇지 못했어요'
    return q > p ? '최근 회차가 더 채워졌어요' : q < p ? '최근 회차에서 줄이 줄었어요' : '두 회차가 같은 길이예요'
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

export function GuideSceneV2({ view, goal, bank, sheets, onBook, onSelect }: {
  view: GoalReachView; goal: GoalView | null; bank: BankView | null; sheets: EvidenceSheet[]
  onBook: (cell: CellId) => void; onSelect?: (cell: CellId) => void
}) {
  const data = guideSceneDataOf(view, goal, bank, sheets)
  const reduce = useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(358)
  const [selected, setSelected] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>(0)
  const pv = useMotionValue(0)
  const [p, setP] = useState(0)
  useMotionValueEvent(pv, 'change', setP)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const token = useRef(0)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const set = () => setWidth(Math.max(300, Math.round(el.getBoundingClientRect().width)))
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => () => run.current?.stop(), [])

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
    if (selected && pv.get() > 0) {
      // 열린 칸을 먼저 접고(짧게) 새 칸을 연다 — 그 사이 다른 선택이 오면 마지막 것만 이어 간다
      void to(0, DUR.swap).then(() => { if (t !== token.current) return; setSelected(id); void to(1, DUR.open) })
    } else { setSelected(id); pv.jump(Math.min(pv.get(), 0)); void to(1, DUR.open) }
  }
  const go = (next: Stage) => {
    if (!selected) return
    ++token.current
    setStage(next)
    void to(next, next === 2 ? DUR.book : DUR.back)
  }
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape' || !selected) return
    e.preventDefault()
    if (stage === 2) go(1)
    else { const id = selected; choose(id); document.getElementById(`scene-cell-${id}`)?.focus() }
  }

  const sel = data.missing.find((c) => c.id === selected) ?? null
  const shownStage: Stage = sel ? stage : 0
  const layout = sceneLayout(data, width, selected, selected ? shownStage : 0)
  const hits = hitBoxes(layout, data, selected)
  const m = sel ? goalEvidenceOf(view, goal, bank, sheets, sel.id as CellId) : null
  const label = !sel ? `목표까지 남은 자리 ${data.missing.length}개: ${data.missing.map((c) => `${c.name} ${c.correct}/${c.n}`).join(', ')}`
    : shownStage === 1 ? `${sel.name} 회차별 정답 ${sel.sheets.map((x) => `${x.label} ${x.marks.filter(Boolean).length}/${x.marks.length}`).join(', ')}`
      : sel.book ? `${sel.name} 교재 ${sel.book.label}, 오늘 ${sel.book.lessons.filter((x) => x.today).map((x) => `${x.unitNo}단원 ${x.lessonNo}꼭지`).join('')}` : `${sel.name} 교재 없음`

  return (
    <section className={s.scene} aria-labelledby="scene-h" onKeyDown={onKey} data-testid="guide-scene" data-open={selected ?? 'none'} data-stage={shownStage}>
      <h3 id="scene-h" className={s.sentence} aria-live="polite">{sentenceOf(data, selected, shownStage)}</h3>
      <div ref={wrap} className={s.canvas}>
        <GuideScene data={data} width={width} selected={selected} p={p} title={label} />
        {hits.map((h) => {
          const c = data.missing.find((x) => x.id === h.id)!
          const isOpen = selected === h.id
          return (
            <button key={h.id} id={`scene-cell-${h.id}`} type="button" className={s.hit} aria-expanded={isOpen}
              style={{ left: h.box.x, top: h.box.y, width: h.box.w, height: h.box.h }}
              onClick={() => choose(h.id)}>
              <span className={s.sr}>{c.name}{c.gate ? ' · 도달을 확인할 때 꼭 보는 자리' : ''} {c.correct}/{c.n}{trailSays(c)}{isOpen ? ' 접기' : ' 응답 보기'}</span>
            </button>
          )
        })}
      </div>
      {data.missing.some((c) => c.gate) && <p className="mt-1 text-sm text-[var(--t2)]" data-testid="scene-gate-legend"><span aria-hidden="true">◆ </span>도달을 확인할 때 꼭 보는 자리예요.</p>}
      {sel && (
        <div className={s.controls}>
          <nav className={s.steps} aria-label="이 자리의 단계">
            <button type="button" aria-current={shownStage === 1 ? 'step' : undefined} onClick={() => go(1)}>① 응답</button>
            <span aria-hidden="true" className={s.stepLine} />
            <button type="button" aria-current={shownStage === 2 ? 'step' : undefined} onClick={() => go(2)} disabled={sel.sheets.length === 0}>② 교재</button>
          </nav>
          {shownStage === 1 && sel.sheets.length > 0 && <button type="button" className={s.primary} onClick={() => go(2)}>교재로 →</button>}
          {shownStage === 2 && sel.book && <button type="button" className={s.primary} onClick={() => onBook(sel.id as CellId)} data-testid="scene-book-open">이 꼭지 열기</button>}
        </div>
      )}
      {sel && m && (
        <details className={s.why}>
          <summary>근거 보기</summary>
          <p>{m.reason}</p>
          {sel.sheets.map((x) => <p key={x.label}>{x.label} · {x.date} · {x.marks.filter(Boolean).length}/{x.marks.length}</p>)}
          <p>합 {sel.correct}/{sel.n} · 안정 기준에 아직 못 미쳐요.</p>
          {shownStage === 2 && <><p>{m.action}</p><p>다음 확인 · {m.expectation}</p></>}
        </details>
      )}
    </section>
  )
}
