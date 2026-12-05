// apps/web/src/components/csat/goal/v2/CheckpointsV2.tsx
//
// 2주 점검(M6 · 물음 7) — 글 벽 대신: 요약 머리(채워짐 · 더 해야 · 모으는 중 숫자) → 급한 칸부터 카드 하나씩.
// 카드는 상태 색 + 기호 + 글자(색만으로 말하지 않는다) · 한 줄 · 주 행동 단추 하나 · 나머지 방법은 「다른 방법」 접힘.
// 판정 · 제안은 view.checkpoints 그대로 쓴다(새 판단 없음). 고르는 kind / method 는 기존 Checkpoints 와 같은 값이다.
'use client'

import { useState } from 'react'

import { keepAllOf, type GoalReachView } from '@/lib/csat/map/v5/compose'
import { parseCell, taskOf, type CellId } from '@/lib/csat/map/v5/definition'
import type { LessonRow } from '@/lib/csat/map/v5/bank'
import { plain, plainText } from '@/lib/csat/map/v5/plain-words'
import { methodOf, type MethodId } from '@/lib/csat/map/v5/plan'
import { lectureL6 } from '@/lib/csat/lecture/guide-scripts'
import type { GuideLecture } from '@/lib/csat/lecture/types'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'

export type CheckKind = 'filled' | 'other_method' | 'lower_level' | 'keep_basic' | 'more_items'
type Card = GoalReachView['checkpoints'][number]

/** 급한 것 먼저 — 아직 안 됨 → 자료 부족 → 모으는 중 → 채워짐(나머지는 맨 뒤) */
const ORDER = ['not_filled', 'insufficient', 'collecting', 'filled'] as const
export const sortCards = (cards: readonly Card[]): Card[] => cards.map((c, i) => ({ c, i })).sort((a, b) => {
  const ra = ORDER.indexOf(a.c.result.outcome as never), rb = ORDER.indexOf(b.c.result.outcome as never)
  return (ra < 0 ? 9 : ra) - (rb < 0 ? 9 : rb) || a.i - b.i
}).map((x) => x.c)

/** 상태 — 색 · 기호 · 쉬운 말 */
export const TONE: Record<string, { color: string; mark: string; label: string }> = {
  filled: { color: '#2E7D5A', mark: '●', label: '채워짐' },
  not_filled: { color: '#9C3A30', mark: '▲', label: '더 해야 해요' },
  insufficient: { color: '#B5803A', mark: '◆', label: '시험 결과가 더 필요해요' },
  collecting: { color: '#8A8278', mark: '○', label: plain('모으는 중') },
}
const toneOf = (o: string) => TONE[o] ?? { color: '#8A8278', mark: '○', label: '기다리는 중' }

/** 요약 머리의 셋 — 채워짐 · 더 해야(아직 안 됨) · 모으는 중(자료 부족 포함) */
export function summaryOf(cards: readonly Card[]): { filled: number; more: number; collecting: number } {
  const n = (o: string) => cards.filter((c) => c.result.outcome === o).length
  return { filled: n('filled'), more: n('not_filled'), collecting: n('collecting') + n('insufficient') }
}

/** 카드 두 문장 — ① 지난 2주에 한 것 ② 시험 결과로 본 것(그 뒤 넣은 결과가 없으면 무엇을 하면 알 수 있는지) */
export function cardLines(c: Card): [string, string] {
  const did = c.execution.weeks > 0 ? `지난 ${c.execution.weeks}주: ${c.execution.done}주 연습했어요.` : `지난 ${c.execution.weeks || 2}주: 계획한 주가 없었어요.`
  const n = c.result.newItems?.[1]
  const seen = n === 0 ? '시험 결과를 넣으면 이 자리가 채워졌는지 알 수 있어요.' : plainText(c.result.message)
  return [did, seen]
}
export const cardLine = (c: Card): string => cardLines(c).join(' ')

const cellName = (cell: CellId) => { const p = parseCell(cell); return p ? `${taskOf(p.task).name} · 난도 ${p.level}단계` : cell }
const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
const btn = `min-h-[44px] rounded-md border border-[var(--bd)] px-4 text-[var(--t1)] ${ring} disabled:opacity-50`
const btnMain = `min-h-[44px] rounded-md border border-[var(--t1)] bg-[var(--t1)] px-4 font-semibold text-[var(--bg)] ${ring} disabled:opacity-50`

/**
 * 길 강의 L6 — 「더 해야 해요」이고 새 시험 문항이 있으며 고를 방법이 있는 카드에서만(04: 「시험 결과가 더 필요해요」에는 내지 않는다).
 * 「N주 연습했고」는 카드 첫 줄의 수 그대로.
 */
export function l6Of(c: Card): { lecture: GuideLecture; present: string[] } | null {
  const [correct, n] = c.result.newItems ?? [0, 0]
  if (c.result.outcome !== 'not_filled' || !n || c.result.proposals.length === 0 || c.execution.weeks <= 0) return null
  return {
    lecture: lectureL6({ cellId: c.cell, cellName: cellName(c.cell), weeksDone: c.execution.done, newN: n, newCorrect: correct }),
    present: [`check:card:${c.cell}`, 'check:options'],
  }
}

/** 카드 머리를 눌렀을 때 — 펼친 카드면 접고, 아니면 그 카드만 펼친다 */
export const nextOpen = (open: string | null, key: string): string | null => (open === key ? null : key)

export interface CheckpointsV2Props {
  view: GoalReachView
  lessons: Record<string, LessonRow[]>
  busy: boolean
  onChoose: (cell: CellId, dueOn: string, kind: CheckKind, method?: MethodId) => void
  onKeepAll: () => void
}

export function CheckpointsV2({ view, lessons, busy, onChoose, onKeepAll }: CheckpointsV2Props) {
  const cards = sortCards(view.checkpoints)
  const [open, setOpen] = useState<string | null>(cards[0] ? `${cards[0].cell}|${cards[0].dueOn}` : null)
  if (!view.checkDue || cards.length === 0) return null
  const s = summaryOf(cards)
  const keepAll = keepAllOf(view).length
  const heads: { key: keyof typeof s; tone: string; label: string }[] = [{ key: 'filled', tone: 'filled', label: '채워짐' }, { key: 'more', tone: 'not_filled', label: '더 해야' }, { key: 'collecting', tone: 'collecting', label: plain('모으는 중') }]
  return (
    <section className="mt-6 rounded-md border border-[var(--bd)] p-4 break-keep" aria-labelledby="chk-v2-h" data-testid="checkpoints-v2">
      <h2 id="chk-v2-h" className="text-lg font-semibold text-[var(--t1)]">2주 점검 — {plain('실행 점검')}, {plain('응답지 점검')}</h2>
      <p className="mt-1 text-[var(--t2)]">2주가 지난 자리마다 다음에 어떻게 할지 하나씩 골라요.</p>
      <ul className="mt-3 grid grid-cols-3 gap-2 [&>li]:min-w-0" data-testid="checkpoints-v2-summary">{heads.map((h) => { const t = toneOf(h.tone); return (
        <li key={h.key} className="rounded-md border border-[var(--bd)] p-3" data-testid={`chk-sum-${h.key}`} data-count={s[h.key]}>
          <span className="block text-3xl font-semibold" style={{ color: t.color }}><span aria-hidden="true">{t.mark} </span>{s[h.key]}</span>
          <span className="text-[var(--t2)]">{h.label} {s[h.key]}{plain('칸')}</span>
        </li>) })}</ul>
      {keepAll > 1 && <button type="button" className={`${btn} mt-3`} disabled={busy} onClick={onKeepAll} data-testid="keep-all-collecting">{`${plain('모으는 중')} ${keepAll}${plain('칸')} 같은 방법으로 이어 가기`}</button>}
      <ol className="mt-3 flex flex-col gap-2">{cards.map((c) => {
        const key = `${c.cell}|${c.dueOn}`, t = toneOf(c.result.outcome), shown = open === key
        const [main, ...rest] = c.result.outcome === 'filled' ? [] : c.result.proposals
        const line = view.lines.find((l) => l.cell === c.cell && l.product)
        const rows = line?.product ? lessons[line.product.id] ?? [] : []
        const l6 = shown ? l6Of(c) : null
        return (
          <li key={key} className="rounded-md border border-[var(--bd)]" data-lecture-target={l6 ? `check:card:${c.cell}` : undefined} style={{ borderLeft: `4px solid ${t.color}` }} data-testid="checkpoint-v2" data-cell={c.cell} data-outcome={c.result.outcome} data-open={shown}>
            <button type="button" className={`flex w-full min-h-[44px] items-center gap-2 px-3 py-2 text-left ${ring}`} aria-expanded={shown} onClick={() => setOpen((o) => nextOpen(o, key))} data-testid={`checkpoint-v2-toggle-${c.cell}`}>
              <span aria-hidden="true" style={{ color: t.color }}>{t.mark}</span>
              <span className="font-semibold text-[var(--t1)]">{cellName(c.cell)}</span>
              <span className="text-[var(--t2)]">· {t.label}</span>
            </button>
            {shown && (
              <div className="px-3 pb-3" data-testid="checkpoint-v2-body">
                <p className="text-[var(--t1)]" data-testid="checkpoint-v2-line" data-weeks={c.execution.weeks} data-done={c.execution.done}>{cardLines(c)[0]}</p>
                <p className="mt-1 text-[var(--t1)]" data-testid="checkpoint-v2-seen">{cardLines(c)[1]}</p>
                <p className="mt-1 text-[var(--t2)]">{plainText(methodOf(c.method).label)} · 점검일 {monthDay(c.dueOn)}{rows.length > 0 ? ` · 교재 ${rows.length}꼭지 중 ${rows.filter((r) => r.done).length}꼭지 마침` : ''}</p>
                {l6 && <div className="mt-1"><GuideLecturePlayer lecture={l6.lecture} present={l6.present} testid={`lecture-l6-${c.cell}`} /></div>}
                <div className="mt-2" data-lecture-target={l6 ? 'check:options' : undefined}>
                  {c.result.outcome === 'filled'
                    ? <button type="button" className={btnMain} disabled={busy} onClick={() => onChoose(c.cell, c.dueOn, 'filled')} data-testid={`ack-${c.cell}`}>확인했어요</button>
                    : main && <button type="button" className={btnMain} disabled={busy} onClick={() => onChoose(c.cell, c.dueOn, main.kind, main.method)} data-testid={`propose-${c.cell}-${main.kind}-${main.method ?? 'none'}`}>{plainText(main.label)}</button>}
                </div>
                {rest.length > 0 && (
                  <details className="mt-2" data-testid="checkpoint-v2-more">
                    <summary className={`min-h-[44px] cursor-pointer py-2 text-[var(--t2)] ${ring}`}>{`다른 방법 ${rest.length}가지`}</summary>
                    <div className="mt-1 flex flex-wrap gap-2">{rest.map((p) => <button key={`${p.kind}-${p.method ?? ''}`} type="button" className={btn} disabled={busy} onClick={() => onChoose(c.cell, c.dueOn, p.kind, p.method)} data-testid={`propose-${c.cell}-${p.kind}-${p.method ?? 'none'}`}>{plainText(p.label)}</button>)}</div>
                  </details>)}
              </div>)}
          </li>)
      })}</ol>
    </section>
  )
}
