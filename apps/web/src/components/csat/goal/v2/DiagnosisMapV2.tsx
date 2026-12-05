// apps/web/src/components/csat/goal/v2/DiagnosisMapV2.tsx
//
// 진단 지도(M3) — 영역(과제) × 난도 1~4 자리를 색 지도로 보인다. 상태는 색 + 모양 기호 + 글자 라벨 셋을 함께 쓴다(색만으로 말하지 않는다).
// 목표에 필요한 자리는 굵은 테두리. 자리를 누르면 아래에 까닭 한 줄 · 그 자리의 교재 첫 권 · 내 오답 기출 링크.
'use client'

import Link from 'next/link'
import { useState } from 'react'

import { toItemSlug } from '@/lib/csat/item-slug'
import { withMapReturn } from '@/lib/csat/map-return'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellState, CellStatus } from '@/lib/csat/map/v5/cells'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { bookTitle, plain } from '@/lib/csat/map/v5/plain-words'
import { marginCells, MIN_ITEMS, parseCell, STABLE_MIN_ITEMS, taskOf, tasksOf, type CellId, type Grade, type Level } from '@/lib/csat/map/v5/definition'

import { noBookNext } from './noBook'

export type MapTone = 'weak' | 'collecting' | 'stable' | 'none'
export const TONE: Record<MapTone, { label: string; mark: string; color: string }> = {
  weak: { label: '아직 못 채운', mark: '▲', color: '#9C3A30' },
  collecting: { label: plain('모으는 중'), mark: '◐', color: '#B5803A' },
  stable: { label: '안정', mark: '●', color: '#2E7D5A' },
  none: { label: '자료 없음', mark: '○', color: '#8A8278' },
}
const LEVELS: Level[] = [1, 2, 3, 4]

/** 칸 상태 → 지도 색 넷. 흔들림 · 비어 있음은 약함, 자료 부족 · 안정(문항 적음)은 모으는 중, 0문항은 자료 없음 */
export function toneOf(st: Pick<CellStatus, 'n' | 'state'>): MapTone {
  if (st.n === 0) return 'none'
  if (st.state === 'stable') return 'stable'
  if (st.state === 'shaky' || st.state === 'empty') return 'weak'
  return 'collecting'
}

const STATE_WHY: Record<CellState, string> = {
  stable: '4문항에 3문항꼴(75%) 이상 맞혀 안정이에요',
  stable_few: `맞히고 있지만 문항이 ${STABLE_MIN_ITEMS}개가 안 돼 아직 굳히지 않았어요`,
  shaky: '절반 이상은 맞히지만 75%에 못 미쳐 흔들려요',
  empty: '절반 미만으로 맞혀 비어 있어요',
  insufficient: `넣은 문항이 ${MIN_ITEMS}개가 안 돼 아직 판단할 수 없어요`,
}
/** 자리 아래 까닭 한 줄 — 맞힌 수 / 문항 수 · 상태 이유 */
export function cellWhy(st: Pick<CellStatus, 'n' | 'correct' | 'state'>): string {
  if (st.n === 0) return '이 자리 문항이 든 시험 결과가 아직 없어요 — 시험 결과를 넣으면 채워져요.'
  return `${st.n}문항 중 ${st.correct}개 맞힘 · ${STATE_WHY[st.state]}.`
}
/** 칸을 누를 때 — 같은 칸이면 접고, 다른 칸이면 그 칸을 편다 */
export const nextOpen = (open: CellId | null, cell: CellId): CellId | null => (open === cell ? null : cell)
const cellName = (cell: CellId) => { const p = parseCell(cell)!; return `${taskOf(p.task).name} · 난도 ${p.level}단계` }
const emptyOf = (cell: CellId): CellStatus => ({ cell, ...parseCell(cell)!, n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 })
const linkBox = 'inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

export interface DiagnosisMapV2Props { view: GoalReachView; bank: BankView | null; targetGrade: Grade | null; defaultCell?: CellId | null; onOpenBook?: (cell: CellId) => void }

export function DiagnosisMapV2({ view, bank, targetGrade, defaultCell = null, onOpenBook }: DiagnosisMapV2Props) {
  const [open, setOpen] = useState<CellId | null>(defaultCell)
  const need = new Set<CellId>(targetGrade ? marginCells(targetGrade, view.basis) : (view.gap?.order.map((g) => g.cell) ?? []))
  const statusOf = (cell: CellId) => view.map.cells[cell] ?? emptyOf(cell)
  const tasks = tasksOf(view.basis).filter((t) => t.id !== 'L0')
  const guide = new Map(view.guidance.map((g) => [g.cell, g]))
  return (
    <section className="mt-6 rounded-md border border-[var(--bd)] p-4" aria-labelledby="map-v2-h" data-testid="map-v2">
      <h2 id="map-v2-h" className="text-lg font-semibold">진단 지도</h2>
      <p className="mt-1 break-keep text-[var(--t2)]">자리마다 문제 유형 하나와 난도 한 단계예요. 굵은 테두리는 {plain('필요 칸')}예요. 자리를 누르면 까닭과 할 것이 아래에 나와요.</p>
      {view.map.window.records === 0 && <p className="mt-2 break-keep" role="note" data-testid="map-v2-empty">아직 넣은 시험 결과가 없어 모든 자리가 비어 있어요. <a href="#rec-h" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="map-v2-empty-cta">시험 결과 넣기</a></p>}
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 break-keep" data-testid="map-v2-legend">
        {(Object.keys(TONE) as MapTone[]).map((k) => <span key={k}><span aria-hidden="true" style={{ color: TONE[k].color }}>{TONE[k].mark}</span> {TONE[k].label}</span>)}
        <span><span aria-hidden="true" className="inline-block h-3 w-3 border-2 border-[var(--t1)] align-middle" /> {plain('필요 칸')}</span>
      </p>
      <div className="mt-3 overflow-x-auto [contain:paint]" tabIndex={0} role="region" aria-label="진단 지도 — 유형 × 난도">
        <table className="w-full min-w-[560px] text-left">
          <thead><tr className="text-[var(--t2)]"><th scope="col" className="py-1 pr-2 font-normal">유형</th>{LEVELS.map((l) => <th key={l} scope="col" className="px-1 font-normal">난도 {l}</th>)}</tr></thead>
          <tbody>{tasks.map((t) => (
            <tr key={t.id}>
              <th scope="row" className="break-keep py-1 pr-2 font-normal">{t.name}<span className="block text-[var(--t2)]">{t.section === 'listening' ? '듣기' : '독해'}</span></th>
              {LEVELS.map((l) => {
                const cell = `${t.id}-D${l}` as CellId
                const st = statusOf(cell)
                const tone = toneOf(st)
                const needed = need.has(cell)
                return (
                  <td key={l} className="p-1">
                    <button type="button" aria-expanded={open === cell} aria-controls="map-v2-detail" aria-label={`${cellName(cell)} — ${TONE[tone].label}${needed ? ` · ${plain('필요 칸')}` : ''}`}
                      onClick={() => setOpen(nextOpen(open, cell))}
                      className={`flex min-h-[44px] w-full items-center gap-1 rounded-md px-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${needed ? 'border-2 border-[var(--t1)]' : 'border border-[var(--bd)]'}`}
                      style={{ boxShadow: `inset 4px 0 0 ${TONE[tone].color}` }}
                      data-testid="map-v2-cell" data-cell={cell} data-tone={tone} data-need={String(needed)}>
                      <span aria-hidden="true" style={{ color: TONE[tone].color }}>{TONE[tone].mark}</span>
                      <span className="break-keep">{TONE[tone].label}</span>
                      {st.n > 0 && <span className="ml-auto tabular-nums text-[var(--t2)]">{st.correct}/{st.n}</span>}
                    </button>
                  </td>)
              })}
            </tr>))}</tbody>
        </table>
      </div>
      <div id="map-v2-detail" aria-live="polite">
        {open && (() => {
          const st = statusOf(open)
          const book = bank?.offers[open]?.[0]
          const wrong = (guide.get(open)?.itemExplanations ?? []).filter((e) => e.itemRef)
          return (
            <div className="mt-3 border-t border-[var(--bd)] pt-3" data-testid="map-v2-detail" data-cell={open}>
              <h3 className="font-semibold">{cellName(open)}{need.has(open) ? ` · ${plain('필요 칸')}` : ''}</h3>
              <p className="mt-1 break-keep" data-testid="map-v2-why">{cellWhy(st)}</p>
              {onOpenBook && <button type="button" className={`${linkBox} mt-2`} onClick={() => onOpenBook(open)} data-testid="map-v2-open-book">이 자리의 이유·교재 보기</button>}
              {(() => {
                if (bank?.failed) return <p className="mt-1 break-keep" data-testid="map-v2-book">교재를 지금 불러오지 못했어요.</p>
                if (book && book.tier !== 'neighbor') return <p className="mt-1 break-keep" data-testid="map-v2-book">{`교재: ${bookTitle(book.title)}`}</p>
                const nb = noBookNext(view.basis, open, bank?.offers[open] ?? [])
                return (<>
                  <p className="mt-1 break-keep" data-testid="map-v2-book" data-kind={nb.kind}>{nb.says}</p>
                  {nb.kind === 'past' && <Link className={`${linkBox} mt-2 font-semibold`} href={nb.href} data-testid="map-v2-past" data-items={nb.items}>{nb.cta}</Link>}
                  {nb.kind === 'neighbor' && <a className={`${linkBox} mt-2 font-semibold`} href={view.planFrozen ? "#plan-v2-h" : "#plan-h"} data-testid="map-v2-neighbor">계획에서 이 교재 넣기</a>}
                </>)
              })()}
              {wrong.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2" data-testid="map-v2-wrong">{wrong.map((e) => (
                  <li key={`${e.dxSession}-${e.itemRef}`}><Link className={linkBox} href={withMapReturn(`/csat/item/${toItemSlug(e.itemRef)}${e.dxSession ? `?dx=${encodeURIComponent(e.dxSession)}` : ''}`, {mapOrigin:'goal',goalCell:open,goalBook:view.lines.find(l=>l.cell===open&&!l.closed)?.product?.id??book?.id})} data-testid="map-v2-wrong-item">내 오답 {e.no}번 보기</Link></li>))}</ul>)}
            </div>)
        })()}
      </div>
    </section>
  )
}
