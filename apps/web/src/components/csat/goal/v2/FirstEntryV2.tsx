// apps/web/src/components/csat/goal/v2/FirstEntryV2.tsx
'use client'
//
// 처음 온 학습자의 길 탭(06 묶음 4 · 05 S1 · 04 §4-2 (가)) — 필름 끝 장면의 예시 길이 이 자리에 남는다.
//   가치 문장 한 줄 → 예시 길(「예시」 표시가 끝까지) → 「어느 시험을 준비해요?」 → 「어디까지 갈 건가요?」 → 단추 하나 「응답지 넣기」.
// 길 위 자리 수는 지어내지 않는다 — 고른 시험 · 등급의 목표 판(marginCells)의 수를 그대로 읽는다. 등급을 고르기 전이나
// 표에서 읽을 수 없으면 수를 쓰지 않고 모양만 그린다. 채운 · 남은 구분은 예시일 뿐이라 수를 붙이지 않는다.
// 이 컴포넌트는 아무것도 저장하지 않는다 — 「응답지 넣기」의 저장(시험 기준)은 부르는 쪽(onStart)이 한다.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { BASIS_LABEL, marginCells, type Basis, type Grade } from '@/lib/csat/map/v5/definition'
import { lectureL1 } from '@/lib/csat/lecture/guide-scripts'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'

/** 처음 화면이 그리는 강의 대상 — 목표 등급 줄 · 예시 길 · 「응답지 넣기」 줄 */
export const L1_PRESENT = ['goal:head', 'goal:path', 'goal:next'] as const

/** 시험 단추 차례 — 고3 · 수능 먼저(04 §4-2 (가)) */
export const FIRST_BASES: readonly Basis[] = ['kice3', 'g2', 'g1']
const GRADES: readonly Grade[] = [1, 2, 3, 4, 5, 6, 7, 8]
/** 모양만 그릴 때의 기둥 수 — 화면에 수로 쓰지 않는다 */
const SHAPE_ONLY = 12
/** 예시에서 서 있는(남은) 자리 — 모양 구분일 뿐이라 수를 쓰지 않는다. 누운 것 : 선 것 ≈ 2 : 1(최소 셋) — 등급마다 모양이
 *  「거의 다 왔다」 쪽으로 치우치지 않게(검수 묶음4 ④) */
export function exampleStanding(count: number): number {
  return Math.min(count, Math.max(3, Math.round(count / 3)))
}

/** 처음 화면에서 고른 등급 — 기기에만 기억했다가 목표 칸을 열 때 미리 골라 둔다(서버 저장 아님 · 검수 묶음4 결정) */
export const FIRST_GRADE_KEY = 'csat-goal-first-grade'
export function rememberFirstGrade(g: Grade): void {
  try { localStorage.setItem(FIRST_GRADE_KEY, String(g)) } catch { /* 못 쓰면 목표 칸에서 다시 고른다 */ }
}
export function recallFirstGrade(): Grade | null {
  try {
    const n = Number(localStorage.getItem(FIRST_GRADE_KEY))
    return Number.isInteger(n) && n >= 1 && n <= 8 ? (n as Grade) : null
  } catch { return null }
}

/** 고른 시험 · 등급의 필요 자리 수(목표 판). 읽을 수 없으면 null — 화면은 수를 쓰지 않는다 */
export function neededCount(basis: Basis | null, grade: Grade | null): number | null {
  if (!basis || !grade) return null
  const n = marginCells(grade, basis).length
  return n > 0 ? n : null
}

export function FirstEntryV2({ initialBasis, kice3Only = false, busy = false, onStart, onReplay, preview = false }: {
  initialBasis: Basis | null
  kice3Only?: boolean
  busy?: boolean
  /** 「응답지 넣기」 — 고른 시험(없으면 null) · 등급(없으면 null) */
  onStart: (basis: Basis | null, grade: Grade | null) => void
  /** 「다시 보기」(전체판) */
  onReplay: () => void
  /** 개발 미리보기 — 화면 위에 미리보기라고 적는다 */
  preview?: boolean
}) {
  const [basis, setBasis] = useState<Basis | null>(kice3Only ? 'kice3' : initialBasis)
  const [grade, setGrade] = useState<Grade | null>(null)
  const reduce = useReducedMotion()
  const n = neededCount(basis ?? 'kice3', grade)
  const count = n ?? SHAPE_ONLY
  const standing = exampleStanding(count)
  const bases = kice3Only ? (['kice3'] as Basis[]) : FIRST_BASES
  const t = { duration: reduce ? 0 : 0.22, ease: [0.2, 0, 0, 1] as const }
  const says = n !== null && grade ? `목표 ${grade}등급까지 필요한 자리 ${n}개 — 채운 · 남은 구분은 예시예요.` : '예시예요. 내 길은 시험 한 번이면 그려져요.'

  return (
    <section aria-labelledby="first-h" className="flex flex-col gap-5" data-testid="first-entry" data-basis={basis ?? 'none'} data-grade={grade ?? 'none'} data-count={n ?? 'shape'}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="first-h" className="text-2xl font-semibold">내 학습지도</h1>
        <div className="flex items-center gap-3 text-xs text-[var(--t2)]">
          {preview && <span className="rounded border border-dashed border-[var(--bd)] px-2 py-1" data-testid="first-preview">미리보기 · 저장하지 않아요</span>}
          <button type="button" className="min-h-[44px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" aria-haspopup="dialog" onClick={onReplay} data-testid="first-replay">어떻게 데려가나 · 다시 보기</button>
        </div>
      </header>

      <p className="text-xl font-semibold" data-testid="first-value">「열심히」가 아니라 어디를, 무엇으로.</p>

      <figure className="relative m-0 rounded-xl border border-[var(--bd)] p-4 pt-8" data-testid="first-road" data-lecture-target="goal:path" aria-describedby="first-road-says">
        <span className="absolute left-3 top-2 rounded border border-[var(--t2)] px-1.5 text-xs font-semibold text-[var(--t2)]" data-testid="first-example-tag">예시</span>
        <div className="flex items-end gap-3">
          <motion.ol layout className="flex h-20 min-w-0 flex-1 items-end gap-[3px]" aria-hidden="true" transition={t}>
            <AnimatePresence initial={false}>
              {Array.from({ length: count }, (_, i) => {
                const stand = i >= count - standing
                return (
                  <motion.li key={i} layout className="flex-1 rounded-sm" data-state={stand ? 'stand' : 'lie'}
                    style={{ minWidth: 4, background: stand ? 'transparent' : 'var(--t1)', border: stand ? '2px solid var(--t1)' : 'none' }}
                    initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: stand ? 72 : 8 }} exit={{ opacity: 0, height: 0 }} transition={t} />
                )
              })}
            </AnimatePresence>
          </motion.ol>
          <span className="shrink-0 pb-1 text-sm font-semibold" data-testid="first-dest">▶ {basis && grade ? `${BASIS_LABEL[basis]} ${grade}등급` : grade ? `${grade}등급` : basis ? BASIS_LABEL[basis] : '목표'}</span>
        </div>
        <figcaption className="mt-3 flex flex-wrap gap-x-4 text-xs text-[var(--t2)]">
          <span><span aria-hidden="true" className="mr-1 inline-block h-1.5 w-4 rounded-sm bg-[var(--t1)] align-middle" />누운 것 = 채운 자리</span>
          <span><span aria-hidden="true" className="mr-1 inline-block h-3 w-1.5 rounded-sm border-2 border-[var(--t1)] align-middle" />선 것 = 남은 자리</span>
        </figcaption>
        <p id="first-road-says" className="mt-2 text-sm" aria-live="polite" data-testid="first-road-says">{says}</p>
      </figure>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 font-semibold">어느 시험을 준비해요?</legend>
        <div className="flex flex-wrap gap-2">
          {bases.map((b) => (
            <button key={b} type="button" aria-pressed={basis === b} onClick={() => setBasis(b)} data-testid={`first-basis-${b}`}
              className={'min-h-[44px] rounded-full border px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ' + (basis === b ? 'border-[var(--t1)] bg-[var(--t1)] font-semibold text-white' : 'border-[var(--bd)] text-[var(--t1)]')}>
              {BASIS_LABEL[b]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 border-0 p-0" data-lecture-target="goal:head">
        <legend className="mb-2 font-semibold">어디까지 갈 건가요?</legend>
        <div className="flex flex-wrap gap-2">
          {GRADES.map((g) => (
            <button key={g} type="button" aria-label={`${g}등급`} aria-pressed={grade === g} onClick={() => { setGrade(g); if (!preview) rememberFirstGrade(g) }} data-testid={`first-grade-${g}`}
              className={'min-h-[44px] min-w-[44px] rounded-md border text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ' + (grade === g ? 'border-[var(--t1)] bg-[var(--t1)] font-semibold text-white' : 'border-[var(--bd)] text-[var(--t1)]')}>
              {g}
            </button>
          ))}
          <span className="self-center text-sm text-[var(--t2)]" aria-hidden="true">등급</span>
        </div>
      </fieldset>

      {/* 강의(L1)는 채운 단추 옆 글자 단추 — 채운 단추는 「응답지 넣기」 하나 */}
      <div className="flex flex-wrap items-center justify-end gap-4" data-lecture-target="goal:next">
        <GuideLecturePlayer lecture={lectureL1(grade, n)} present={L1_PRESENT} testid="lecture-l1" />
        <button type="button" disabled={busy} onClick={() => onStart(basis, grade)} data-testid="first-start"
          className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--t1)] px-6 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-60">
          {busy ? '여는 중…' : '응답지 넣기'}
        </button>
      </div>
    </section>
  )
}
