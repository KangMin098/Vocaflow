// apps/web/src/components/csat/goal/v2/PlanWeeksV2.tsx
//
// 주 단위 계획(M4) — 주차 띠(이번 주 강조 · 지난 주 흐리게) + 이번 주 칸별 교재 카드(권 이름 · 꼭지 수 · 까닭 한 줄).
// 「바꾸기」 는 onChange(cell) 만 부른다. 교재가 없는 줄에 교재가 있으면 카드에서 바로 「이 교재 넣기」(onPick — 저장은 화면이 pickChoices 로).
'use client'

import { useState } from 'react'

import Link from 'next/link'

import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { lessonsOf, type CellOffer } from '@/lib/csat/map/v5/bank'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { bookTitle, plain, plainText } from '@/lib/csat/map/v5/plain-words'
import { parseCell, taskOf, type CellId } from '@/lib/csat/map/v5/definition'
import { LESSONS_PER_WEEK, type PlanChoice, type WeekSlot } from '@/lib/csat/map/v5/plan'

import { noBookNext } from './noBook'
import { stepsOf } from '../scene/scene-data'
import { insertBookReason } from '@/lib/csat/map/v5/reading-training'
import type { LessonRow } from '@/lib/csat/map/v5/bank'

const cellName = (cell: CellId) => { const p = parseCell(cell)!; return `${taskOf(p.task).name} · 난도 ${p.level}단계` }
const btnMain = 'inline-flex min-h-[44px] items-center rounded-md bg-[var(--t1)] px-4 font-semibold text-[var(--bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const btn = 'inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-3 text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'

const MARKS_UNKNOWN = /^찍음 표시를 받지 않은 기록/

/** 까닭 한 줄 — 그 칸 안내의 첫 사실, 없으면 누적 안내 */
export function reasonOf(view: GoalReachView, cell: CellId, offer?: CellOffer, lesson?: LessonRow): string {
  const training = offer ? insertBookReason(offer,lesson) : null
  if (training) return training
  const g = view.guidance.find((x) => x.cell === cell)
  if (!g) return `${plain('필요 칸')}라서 계획에 넣었어요.`
  // 「찍음 표시를 받지 않은 기록」 사실은 칸마다 같은 말이라 카드마다 되풀이됐다 — 기록 탭 한 곳(record-marks-unknown)에 둔다. 사실 자체는 그대로(guidance 불변)
  const facts = g.facts.filter((f) => !MARKS_UNKNOWN.test(f))
  if (g.lacking) return plainText(`아직 판단할 자료가 부족해요 — ${g.accumulate}`)
  // 그 사실 하나뿐이었으면 자료가 부족하다고 하지 않는다 — 지금 수만
  return plainText(facts[0] ?? g.accumulate)
}

/** 카드에서 교재를 넣을 때 저장할 계획 — 지금 열린 줄 그대로 + 그 칸에만 교재(기존 Plan 의 「이 교재 넣기」 와 같은 값) */
export function pickChoices(view: GoalReachView, cell: CellId, offer: Pick<CellOffer, 'id' | 'title' | 'fit'>): PlanChoice[] {
  return view.lines.filter((l) => !l.closed).map((l, i) => ({
    cell: l.cell, method: l.method, itemsPerWeek: l.itemsPerWeek, included: l.included, priority: i,
    ...(l.cell === cell ? { product: { id: offer.id, title: offer.title, lessonsPerWeek: LESSONS_PER_WEEK.base, fit: offer.fit } } : l.product ? { product: l.product } : {}),
  }))
}

/**
 * 교재 줄의 다음 꼭지 — 마치지 않았고 닫히지 않은 첫 꼭지. 없으면 null.
 * 1440 막다른 길: 「이번 주에 할 것」(bank.week)은 이번 주 슬롯의 칸만 그려서, 교재를 넣은 칸이 뒤 주차에 배분되면 「풀기」 가 아무 데도 없었다.
 */
export function nextLessonOf(bank: BankView | null, productId: string): { href: string; label: string } | null {
  const r = (bank?.lessons[productId] ?? []).find((x) => !x.done && !x.closed)
  return r ? { href: `/csat/goal/lesson/${productId}/${r.lessonId}`, label: `${r.unitNo}단원 ${r.lessonNo}꼭지 풀기` } : null
}

/**
 * 교재 한 권의 「전체 꼭지」 — 길의 걸음 수(scene-data stepsOf)와 같은 목록(bank.lessons = 실제 차례)에서 센다.
 * 카탈로그 값(units × lessonsPerUnit)은 판에 실제 놓인 꼭지와 다를 수 있어, 차례를 읽었으면 차례가 이긴다(결과 문서 18 §3). 못 읽었으면 카탈로그 값.
 */
export function bookLessonTotal(bank: BankView | null, offer: Pick<CellOffer, 'id' | 'units' | 'lessonsPerUnit'>): number {
  return stepsOf(bank?.lessons[offer.id] ?? [])?.total ?? lessonsOf(offer)
}

/** 주 하나의 숫자 셋 — 자리 수 · 교재 꼭지 수(교재를 놓은 줄의 주당 꼭지) · 분 */
export function weekCounts(view: GoalReachView, w: WeekSlot): { cells: number; lessons: number; minutes: number } {
  const lessons = w.cells.reduce((n, c) => n + (view.lines.find((l) => l.cell === c && !l.closed)?.product?.lessonsPerWeek ?? 0), 0)
  return { cells: w.cells.length, lessons, minutes: w.minutes }
}

/** 주 띠 — 주마다 숫자 셋, 누르면 그 주의 자리 이름을 아래에 편다(이번 주 강조 · 지난 주 흐리게) */
export function WeekStrip({ view, weeks, now }: { view: GoalReachView; weeks: readonly WeekSlot[]; now: number | null }) {
  const [open, setOpen] = useState<number | null>(null)
  const shown = weeks.find((w) => w.week === open) ?? null
  return (
    <div data-testid="week-strip">
      <ol className="mt-3 flex gap-1 overflow-x-auto pb-1 [contain:paint]" aria-label="주차 띠" data-testid="plan-v2-strip">{weeks.map((w) => {
        const state = now === null ? 'next' : w.week < now ? 'past' : w.week === now ? 'now' : 'next'
        const k = weekCounts(view, w)
        return (
          <li key={w.week} aria-current={state === 'now' ? 'step' : undefined} data-testid="plan-v2-week" data-week={w.week} data-state={state} className={`shrink-0 ${state === 'past' ? 'opacity-50' : ''}`}>
            <button type="button" aria-expanded={open === w.week} onClick={() => setOpen(open === w.week ? null : w.week)} data-testid="plan-v2-week-toggle"
              className={`min-h-[44px] min-w-[7.5rem] rounded-md px-2 py-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${state === 'now' ? 'border-2 border-[var(--t1)] font-semibold' : 'border border-[var(--bd)]'}`}>
              {w.week}주{state === 'now' ? ' · 이번 주' : ''}
              <span className="block text-sm font-normal text-[var(--t2)] tabular-nums" data-testid="plan-v2-week-counts">학습 자리 {k.cells}개 · 교재 {k.lessons}꼭지</span>
            </button>
          </li>)
      })}</ol>
      {shown && <p className="mt-2 break-keep" data-testid="plan-v2-week-cells" data-week={shown.week}>{shown.week}주에 할 {plain('칸')}: {shown.cells.map(cellName).join(' · ')}</p>}
    </div>
  )
}

export interface PlanWeeksV2Props { view: GoalReachView; bank: BankView | null; busy?: boolean; onChange?: (cell: CellId) => void; onPick?: (cell: CellId, offer: CellOffer) => void; onOpenBook?: (cell: CellId) => void }

export function PlanWeeksV2({ view, bank, busy = false, onChange, onPick, onOpenBook }: PlanWeeksV2Props) {
  if (!view.planFrozen || !view.alloc) {
    return <p className="mt-6 break-keep" data-testid="plan-v2-none">아직 세운 계획이 없어요. <a href="#plan-h" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="plan-v2-none-cta">아래 계획을 확인하고 시작</a></p>
  }
  const weeks = view.alloc.weeks.filter((w) => w.cells.length > 0)
  const now = view.progress?.week ?? weeks[0]?.week ?? null
  const thisWeek = view.alloc.weeks.find((w) => w.week === now) ?? null
  const lineOf = (cell: CellId) => view.lines.find((l) => l.cell === cell && !l.closed)
  return (
    <section className="mt-6 rounded-md border border-[var(--bd)] p-4" aria-labelledby="plan-v2-h" data-testid="plan-v2">
      <h2 id="plan-v2-h" className="text-lg font-semibold">목표까지 훈련 순서</h2>
      <p>지금 익힐 판단 → 교재·꼭지 → 새 기출에서 혼자 확인 → 다음 판단</p>
      <details><summary className="min-h-[44px] cursor-pointer py-3 focus-visible:outline focus-visible:outline-2">이전에 저장한 주차 계획 보기</summary><WeekStrip view={view} weeks={weeks} now={now} /></details>
      {thisWeek && thisWeek.cells.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="plan-v2-cards">{thisWeek.cells.map((cell) => {
          const line = lineOf(cell)
          const pick = line?.product ?? null
          const offer = pick ? bank?.offers[cell]?.find((o) => o.id === pick.id) : undefined
          const first = !pick ? bank?.offers[cell]?.find((o) => !o.finished) : undefined
          const nb = !pick && !bank?.failed && (!first || first.tier === 'neighbor') ? noBookNext(view.basis, cell, bank?.offers[cell] ?? []) : null
          // 같은 칸의 다른 정확 단 권(V 08:45) — 맨 앞 권 말고도 고를 수 있게
          const others = first ? (bank?.offers[cell] ?? []).filter((o) => !o.finished && o.tier === 'exact' && o.id !== first.id) : []
          return (
            <li key={cell} className="rounded-md border border-[var(--bd)] p-3" data-testid="plan-v2-card" data-cell={cell}>
              <h3 className="font-semibold break-keep">{cellName(cell)}</h3>
              <p className="mt-1 break-keep" data-testid="plan-v2-book">{pick ? `교재 「${bookTitle(offer?.title ?? pick.title)}」 · 이번 주 ${pick.lessonsPerWeek}꼭지${offer ? ` (전체 ${bookLessonTotal(bank, offer)}꼭지)` : ''}` : nb ? nb.says : `앱 밖에서 기출로 · 주 ${line?.itemsPerWeek ?? 0}문항`}</p>
              <p className="mt-1 break-keep text-[var(--t2)]" data-testid="plan-v2-reason">{reasonOf(view, cell, offer, pick ? bank?.lessons[pick.id]?.find(l=>!l.done&&!l.closed) : undefined)}</p>
              {onOpenBook && <button type="button" className={`${btn} mt-2 mr-2`} onClick={() => onOpenBook(cell)}>교재·판단 순서 보기</button>}
              {pick && (() => { const n = nextLessonOf(bank, pick.id); return n ? <Link href={n.href} className={`${btnMain} mt-2`} data-testid="plan-v2-lesson-open" aria-label={`${cellName(cell)} ${n.label}`}>풀기</Link> : null })()}
              {first && onPick && (
                <div className="mt-2 border-t border-[var(--bd)] pt-2" data-testid="plan-v2-offer" data-product={first.id}>
                  <p className="break-keep">{first.tier === 'neighbor' ? '비슷한 교재' : '앱에서 풀 수 있는 교재'}: 「{bookTitle(first.title)}」 · {bookLessonTotal(bank, first)}꼭지</p>
                  <button type="button" className={`${btnMain} mt-2`} disabled={busy} onClick={() => onPick(cell, first)} aria-label={`${cellName(cell)}에 교재 「${bookTitle(first.title)}」 넣기`} data-testid={`plan-v2-add-${cell}`}>이 교재 넣기</button>
                  {others.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="plan-v2-other-books">
                      <span className="break-keep text-[var(--t2)]">다른 권 {others.length}</span>
                      {others.map((o) => (
                        <button key={o.id} type="button" className={btn} disabled={busy} onClick={() => onPick(cell, o)} aria-label={`${cellName(cell)}에 교재 「${bookTitle(o.title)}」 넣기`} data-testid={`plan-v2-add-other-${o.id}`}>{bookTitle(o.title)}</button>
                      ))}
                    </div>)}
                </div>)}
              {nb?.kind === 'past' && <Link href={nb.href} className={`${btnMain} mt-2`} data-testid="plan-v2-past" data-items={nb.items}>{nb.cta}</Link>}
              {onChange && !(first && onPick) && nb?.kind !== 'past' && <button type="button" className={`${btn} mt-2`} onClick={() => onChange(cell)} aria-label={`${cellName(cell)} 교재 바꾸기`} data-testid="plan-v2-change">바꾸기</button>}
            </li>)
        })}</ul>
      ) : <p className="mt-3 text-[var(--t2)]" data-testid="plan-v2-rest">이번 주에 나눠 둔 자리가 없어요 — 다음 주 띠를 봐요.</p>}
      {(() => {
        // 교재를 넣었지만 이번 주 슬롯에 없는 줄 — 그 주차를 말하고 지금 먼저 풀 길을 둔다
        const later = view.lines.filter((l) => !l.closed && l.product && !(thisWeek?.cells.includes(l.cell) ?? false))
        if (later.length === 0) return null
        return (
          <ul className="mt-3 flex flex-col gap-2" data-testid="plan-v2-later-books">{later.map((l) => {
            const n = nextLessonOf(bank, l.product!.id)
            const at = view.alloc!.weeks.find((w) => now !== null && w.week > now && w.cells.includes(l.cell))?.week ?? null
            return (
              <li key={l.cell} className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--bd)] p-3 break-keep" data-testid="plan-v2-later-book" data-cell={l.cell}>
                <span>{cellName(l.cell)} — 교재 「{bookTitle(l.product!.title)}」{at !== null ? ` · ${at}주차 계획` : ' · 저장된 주차에 아직 배치되지 않았어요'} · 지금 열면 이번 주 계획 밖에서 미리 연습해요</span>
                {n && <Link href={n.href} className={btnMain} data-testid="plan-v2-lesson-open" aria-label={`${cellName(l.cell)} ${n.label}`}>풀기</Link>}
              </li>)
          })}</ul>)
      })()}
    </section>
  )
}
