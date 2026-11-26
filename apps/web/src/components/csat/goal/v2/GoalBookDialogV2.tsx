// apps/web/src/components/csat/goal/v2/GoalBookDialogV2.tsx
'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { MapDialog } from '@/components/csat/diagnosis/map/MapDialog'
import map from '@/components/csat/diagnosis/map/map.module.css'
import { fitSays, lessonsOf, type CellOffer } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { CellId } from '@/lib/csat/map/v5/definition'
import type { ProductPick } from '@/lib/csat/map/v5/plan'
import { bookTitle } from '@/lib/csat/map/v5/plain-words'
import { toItemSlug } from '@/lib/csat/item-slug'
import { focusReason, goalCellName } from './GoalFocusV2'
import { JudgmentRouteV2 } from './JudgmentRouteV2'
import { nextLessonOf } from './PlanWeeksV2'
import { noBookNext } from './noBook'
import s from './goal-journey.module.css'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'
import { insertBookReason } from '@/lib/csat/map/v5/reading-training'
import { withMapReturn } from '@/lib/csat/map-return'

export function GoalBookDialogV2({
  cell,
  view,
  bank,
  busy,
  error,
  onClose,
  onPick,
  draftPick,
  planOnly = false,
  initialPick,
}: {
  cell: CellId
  view: GoalReachView
  bank: BankView | null
  busy: boolean
  error?: string | null
  onClose: () => void
  onPick: (cell: CellId, offer: CellOffer) => Promise<void>
  draftPick?: ProductPick | null
  planOnly?: boolean
  initialPick?: string | null
}) {
  const id = useId()
  const router = useRouter()
  const afterNavigation = useRef<(() => void) | null>(null)
  useCloseOnBack(true, onClose, { canClose: !busy, afterUnwindRef: afterNavigation })
  const follow = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    if (busy) return
    afterNavigation.current = () => router.push(href)
    onClose()
  }
  const offers = bank?.offers[cell] ?? []
  const saved = planOnly ? draftPick : view.lines.find((l) => l.cell === cell && !l.closed)?.product
  const [pick, setPick] = useState(initialPick && offers.some(o => o.id === initialPick) ? initialPick : saved?.id ?? offers.find((o) => !o.finished)?.id ?? '')
  const [tab, setTab] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const chosen = offers.find((o) => o.id === pick)
  const next = saved ? nextLessonOf(bank, saved.id) : null
  const wrongs = view.guidance.find((g) => g.cell === cell)?.itemExplanations?.filter((e) => e.itemRef) ?? []
  const wrongHref = (itemRef: string, session: string | null) => withMapReturn(`/csat/item/${toItemSlug(itemRef)}${session ? `?dx=${encodeURIComponent(session)}` : ''}`, { mapOrigin: 'goal', goalCell: cell, goalBook: chosen?.id ?? saved?.id })
  const selectTab = (n: number) => {
    setTab(n)
    panel.current?.parentElement?.scrollTo(0, 0)
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n =
      e.key === 'ArrowRight'
        ? (tab + 1) % 2
        : e.key === 'ArrowLeft'
          ? (tab + 1) % 2
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? 1
              : null
    if (n === null) return
    e.preventDefault()
    selectTab(n)
    document.getElementById(`${id}-tab-${n}`)?.focus()
  }
  const nb = noBookNext(view.basis, cell, offers)
  return (
    <div className={`${map.root} ${s.dialogScope}`}>
      <MapDialog
        wide
        labelledBy={`${id}-title`}
        testId="goal-book-dialog"
        onClose={() => { if (!busy) onClose() }}
        head={
          <>
            <div className={s.identity}>
              <span className={s.tile}>
                <BookOpen size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 id={`${id}-title`}>{goalCellName(cell)}</h2>
                <small>내 약점에서 고르는 교재</small>
              </div>
            </div>
            <div className={s.tabs} role="tablist" aria-label="교재 상세">
              {['이유·교재', '판단·재점검'].map((label, n) => (
                <button
                  type="button"
                  key={label}
                  id={`${id}-tab-${n}`}
                  role="tab"
                  aria-selected={tab === n}
                  aria-controls={`${id}-panel`}
                  tabIndex={tab === n ? 0 : -1}
                  onKeyDown={onKey}
                  onClick={() => selectTab(n)}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        }
        foot={
          <>
            <span className={s.muted}>
            {planOnly ? '계획을 저장할 때 함께 반영돼요' : saved ? '현재 계획의 교재를 확인해요' : '선택 후 기존 계획에 저장해요'}
            </span>
          {!bank?.failed && !planOnly && saved?.id === pick && !next ? (
              <Link className={s.primary} href="/csat/goal#chk-h" onClick={e => follow(e, '/csat/goal#chk-h')}>지도에서 재점검</Link>
          ) : !bank?.failed && !planOnly && saved?.id === pick && next ? (
              <Link className={s.primary} href={next.href} onClick={e => follow(e, next.href)} data-testid="goal-book-start">
                {next.label}
              </Link>
            ) : (
              <button
                type="button"
                className={s.primary}
                disabled={busy || bank?.failed || !chosen || chosen.id === saved?.id}
                onClick={() => {
                  if (chosen) void onPick(cell, chosen)
                }}
                data-testid="goal-book-save"
              >
              {busy ? '저장 중…' : planOnly ? '이 교재 선택' : '이 교재로 계획하기'}
              </button>
            )}
          </>
        }
      >
        <div
          className={s.panel}
          ref={panel}
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-tab-${tab}`}
          tabIndex={0}
        >
          {error && <p role="alert">{error}</p>}
          {initialPick && !offers.some(o => o.id === initialPick) && <p role="status" data-testid="goal-return-book-missing">전에 보던 교재를 지금 이 자리에서 찾지 못했어요. 아래에는 현재 고를 수 있는 교재를 보여 드려요.</p>}
          {tab === 0 ? (
            <>
              <section className={s.section}>
                <h3>왜 이 자리를 먼저 하나요?</h3>
                <p>{focusReason(view, cell)}</p>
                <p className={s.muted}>
                  목표에 필요한 자리의 기존 우선순위예요. 풀이 전에 근거가 부족한지, 실제 오답이 쌓였는지
                  구분해요.
                </p>
                {wrongs.map((e) => (
                  <Link
                    key={`${e.dxSession}-${e.itemRef}`}
                    className={`${s.button} mr-2 mt-3`}
                    href={wrongHref(e.itemRef!, e.dxSession)}
                    onClick={event => follow(event, wrongHref(e.itemRef!, e.dxSession))}
                  >
                    내 오답 {e.no}번 보기
                  </Link>
                ))}
              </section>
              <section className={s.section}>
                <h3>이 자리에서 연습할 교재</h3>
                {bank?.failed ? (
                  <p role="status">교재를 불러오지 못했어요. 창을 닫고 학습지도에서 다시 불러와 주세요.</p>
                ) : !offers.length ? (
                  <>
                    <p>{nb.says}</p>
                    {nb.kind === 'past' && (
                      <Link className={`${s.button} mt-3`} href={nb.href} onClick={e => follow(e, nb.href)}>
                        {nb.cta}
                      </Link>
                    )}
                  </>
                ) : (
                  <fieldset>
                    <legend className={s.muted}>한 권을 고르면 아래에 맞춤 이유가 나와요.</legend>
                    {offers.map((o) => (
                      <label key={o.id} className={s.choice} data-selected={o.id === pick}>
                        <input
                          type="radio"
                          name={`${id}-book`}
                          value={o.id}
                          checked={o.id === pick}
                          onChange={() => setPick(o.id)}
                        />
                        <span className={s.book} aria-hidden="true">
                          <BookOpen size={16} />
                        </span>
                        <span>
                          <strong>{bookTitle(o.title)}</strong>
                          <small>
                            {o.units}단원 · {lessonsOf(o)}꼭지 · 꼭지당 약 {o.lessonMinutes}분
                            {o.finished ? ' · 모두 마침' : ''}
                            {o.id === saved?.id ? ' · 현재 계획' : ''}
                          </small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
                {chosen && (
                  <p data-testid="goal-book-fit">
                    {fitSays(chosen, cell, bank?.byBasis ? { basis: view.basis, byBasis: true } : null)}
                  </p>
                )}
                {chosen && insertBookReason(chosen,(bank?.lessons[chosen.id]??[]).find(l=>!l.closed&&!l.done)) && <p data-testid="goal-book-training">{insertBookReason(chosen,(bank?.lessons[chosen.id]??[]).find(l=>!l.closed&&!l.done))}</p>}
              </section>
            </>
          ) : (
            <>
              <JudgmentRouteV2 key={chosen?.id ?? cell} itemTypes={chosen?.itemTypes ?? []} />
              <section className={s.section}>
                <h3>풀고 돌아오면 무엇이 달라지나요?</h3>
                <div className={s.comparison}>
                  <div>
                    <strong>교재에서 연습한 것</strong>
                    <p>마친 꼭지와 풀이 기록에 더해져요. 지도의 실력 판정은 바뀌지 않아요.</p>
                  </div>
                  <div>
                    <strong>새 문항에서 확인한 것</strong>
                    <p>다음 시험의 응답지를 넣어 확인해요. 재점검에서 이전 결과와 비교해요.</p>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </MapDialog>
    </div>
  )
}
