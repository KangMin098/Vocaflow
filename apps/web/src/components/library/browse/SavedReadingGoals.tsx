// apps/web/src/components/library/browse/SavedReadingGoals.tsx
//
// 저장한 읽기 목표(R0 C-RD1) — 로그인한 학습자가 직접 고른 목표를 저장 · 멈춤 · 다시 시작하고, 바뀐 기록을 그대로 본다.
//
// 이것은 **학습자가 고른 목표**다. 수준을 재지 않았고, 저장 · 지문 클릭은 능력 증명이 아니다. 목표 없이도 모든 글 ·
//   연습 · 체험은 그대로 열려 있다(이 컴포넌트는 아무것도 막지 않는다).
// 계정 경계: viewerId(서버가 확인한 본인)마다 컨트롤러를 새로 만들고, 개인 내용은 useStoryAuthGuard 가 same 이고
//   load 의 ownerId 가 viewerId 와 같을 때만 그린다. A→B 는 첫 렌더부터 숨기고 옛 컨트롤러의 응답은 버린다.
// 포트는 주입한다 — 실제 저장소 연결은 B(T-0380) 승인 뒤의 별도 작업이다.

'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { CREATE_OP, ReadingGoalController, type ReadingGoalOp, type ReadingGoalSnapshot } from '@/lib/learner/reading-goals/controller'
import { CURRENT_READING_GOAL_TEMPLATE, READING_GOAL_MEANING, readingGoalTemplate } from '@/lib/learner/reading-goals/template'
import type { ReadingGoalPort, ReadingGoalRevision } from '@/lib/learner/reading-goals/types'

interface Props {
  /** 서버가 쿠키 세션으로 확인한 본인(로그인 전이면 null) — 비교에만 쓰고 그리지 않는다 */
  viewerId: string | null
  port: ReadingGoalPort
  newRequestKey?: () => string
  authSource?: StoryAuthSource
}

const BOX = 'flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4'
const P = 'm-0 font-body text-[13px] leading-relaxed text-[var(--t2)] break-keep'
const SMALL = 'm-0 font-body text-[12px] leading-relaxed text-[var(--t3)] break-keep'
const BTN =
  'inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--p)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--p-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none'
const BTN_SOFT =
  'inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none'

const ACTION_LABEL = { create: '저장', pause: '멈춤', resume: '다시 시작' } as const
const LIFECYCLE_LABEL = { active: '진행 중', paused: '멈춤' } as const

const TIME_FMT = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
function when(iso: string): string {
  return TIME_FMT.format(new Date(iso))
}

function wordingOf(r: Pick<ReadingGoalRevision, 'templateId' | 'templateVersion'>): string {
  return readingGoalTemplate(r.templateId, r.templateVersion)?.wording ?? `알 수 없는 목표 판본(${r.templateId} v${r.templateVersion})`
}

function defaultKey(): string {
  return crypto.randomUUID().toLowerCase()
}

const EMPTY: ReadingGoalSnapshot = { view: 'loading', ownerId: null, goals: [], history: [], ops: {}, reloading: false }
const noop = () => () => {}

export function SavedReadingGoals({ viewerId, port, newRequestKey = defaultKey, authSource }: Props) {
  const { guard, status: auth } = useStoryAuthGuard(viewerId, authSource)

  // 주인 · 포트 · 인증 경계 · 인증 세대마다 컨트롤러 하나(단조) — 렌더 중에 바꿔 첫 렌더부터 옛 주인의 상태를 읽지 않는다.
  // 컨트롤러는 만들 때의 인증 토큰으로만 열린다: 그 뒤 인증이 바뀌면(세대 증가) 영영 닫혀, 붙잡힌 옛 핸들러도 포트를 부르지 못한다.
  const ref = useRef<{ viewerId: string | null; port: ReadingGoalPort; guard: typeof guard; gen: number; c: ReadingGoalController | null } | null>(null)
  const gen = guard.generation
  if (!ref.current || ref.current.viewerId !== viewerId || ref.current.port !== port || ref.current.guard !== guard || ref.current.gen !== gen) {
    const token = guard.token()
    const owner = viewerId
    // 이 렌더의 고유 수명 항목 — 다음 렌더가 ref 를 바꾸는 순간(커밋 직후 · passive dispose 전이라도) 옛 컨트롤러의 관문이 닫힌다
    const entry: NonNullable<typeof ref.current> = { viewerId, port, guard, gen, c: null }
    entry.c = owner ? new ReadingGoalController(port, newRequestKey, owner, () => ref.current === entry && guard.accepts(token, owner)) : null
    ref.current = entry
  }
  const c = ref.current.c

  useEffect(() => {
    if (!c) return
    c.activate()
    return () => c.dispose()
  }, [c])

  // 인증이 같은 사람으로 확인된 뒤에만 처음 읽는다(확인 전 · 바뀜이면 포트 0)
  useEffect(() => {
    if (c && auth === 'same') void c.loadIfIdle()
  }, [c, auth])

  const snap = useSyncExternalStore(c ? c.subscribe : noop, c ? c.getSnapshot : () => EMPTY, c ? c.getSnapshot : () => EMPTY)

  const heading = (
    <div className="flex flex-col gap-1">
      <h2 id="saved-reading-goals-title" className="m-0 font-display text-[15px] font-[700] text-[var(--t1)] break-keep">
        저장한 읽기 목표
      </h2>
      <p className={SMALL}>{READING_GOAL_MEANING}. 목표 없이도 모든 글과 연습을 그대로 쓸 수 있어요.</p>
    </div>
  )

  let body: React.ReactNode
  if (!viewerId || snap.view === 'signed_out') {
    body = <p className={P}>로그인하면 읽기 목표를 저장해 두고 이어 볼 수 있어요.</p>
  } else if (auth !== 'same' || (snap.view === 'own' && snap.ownerId !== viewerId)) {
    body = (
      <p role="status" className={P}>
        {auth === 'changed' ? '로그인 상태가 바뀌어 목표를 숨겼어요. 지금 계정으로 다시 열어 주세요.' : '로그인한 계정을 확인하고 있어요.'}
      </p>
    )
  } else if (snap.view === 'loading') {
    body = (
      <p role="status" className={P}>
        목표를 불러오는 중이에요.
      </p>
    )
  } else if (snap.view === 'owner_mismatch') {
    body = (
      <p role="status" className={P}>
        다른 계정의 응답이 와서 목표를 숨겼어요. 지금 계정으로 다시 열어 주세요.
      </p>
    )
  } else if (snap.view === 'unavailable') {
    body = (
      <div role="status" className="flex flex-col gap-2">
        <p className={P}>목표를 불러오지 못했어요. 저장한 목표가 없다는 뜻은 아니에요.</p>
        <button type="button" className={`${BTN_SOFT} w-fit`} onClick={() => void c?.load()} disabled={snap.reloading} aria-busy={snap.reloading || undefined}>
          {snap.reloading ? '다시 불러오는 중' : '다시 불러오기'}
        </button>
      </div>
    )
  } else if (c) {
    body = <OwnGoals c={c} snap={snap} />
  }

  return (
    <section aria-labelledby="saved-reading-goals-title" className={BOX} data-reading-goals={snap.view}>
      {heading}
      {body}
    </section>
  )
}

function OpNotice({ c, op }: { c: ReadingGoalController; op: ReadingGoalOp }) {
  const what = ACTION_LABEL[op.req.action]
  switch (op.phase) {
    case 'sending':
      return (
        <p role="status" className={P}>
          {what} 요청을 보내는 중이에요.
        </p>
      )
    case 'unconfirmed':
    case 'checking':
      return (
        <div role="status" className="flex flex-col gap-2">
          <p className={P}>
            {what} 요청이 저장됐는지 {op.statusReadFailed ? '아직 ' : ''}확인하지 못했어요. 같은 요청의 상태를 먼저 확인해 주세요.
          </p>
          <button type="button" className={`${BTN_SOFT} w-fit`} onClick={() => c.checkStatus(op.id)} disabled={op.phase === 'checking'} aria-busy={op.phase === 'checking' || undefined}>
            {op.phase === 'checking' ? '확인하는 중' : '같은 요청 상태 확인'}
          </button>
        </div>
      )
    case 'absent':
      return (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <p className={`${P} w-full`}>{what} 요청이 저장되지 않았어요. 같은 요청을 다시 보낼 수 있어요.</p>
          <button type="button" className={BTN} onClick={() => c.confirm(op.id)}>
            같은 요청 다시 보내기
          </button>
          <button type="button" className={BTN_SOFT} onClick={() => c.cancel(op.id)}>
            취소
          </button>
        </div>
      )
    case 'conflict': {
      // 더 새 개정이 이미 의도한 상태면 적용할 것이 없다 — 적용 버튼 대신 그 사실만
      const already = op.req.action !== 'create' && op.current?.lifecycle === (op.req.action === 'pause' ? 'paused' : 'active')
      return (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p className={`${P} w-full`}>
            다른 곳에서 먼저 바뀌었어요(개정 {op.current?.revision} · {op.current ? LIFECYCLE_LABEL[op.current.lifecycle] : ''}). 덮어쓰지 않았어요.
            {already && ' 이미 원하던 상태예요.'}
          </p>
          {op.req.action !== 'create' && !already && (
            <button type="button" className={BTN} onClick={() => c.applyOnNewer(op.id)}>
              새 개정에 {what} 적용
            </button>
          )}
          <button type="button" className={BTN_SOFT} onClick={() => c.cancel(op.id)}>
            그대로 두기
          </button>
        </div>
      )
    }
    case 'invalid':
      return (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p className={`${P} w-full`}>{what} 요청을 받을 수 없었어요. 바뀐 것은 없어요.</p>
          <button type="button" className={BTN_SOFT} onClick={() => c.cancel(op.id)}>
            닫기
          </button>
        </div>
      )
    default:
      return null
  }
}

function OwnGoals({ c, snap }: { c: ReadingGoalController; snap: ReadingGoalSnapshot }) {
  const t = CURRENT_READING_GOAL_TEMPLATE
  const create = snap.ops[CREATE_OP]
  const hasCurrent = snap.goals.some((g) => g.templateId === t.templateId)
  const history = [...snap.history].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt) || a.revision - b.revision)

  return (
    <div className="flex flex-col gap-4">
      {snap.goals.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="목표">
          {snap.goals.map((g) => {
            const op = snap.ops[g.goalId]
            const busy = !!op
            return (
              <li key={g.goalId} className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-3">
                <p className="m-0 font-body text-[14px] font-[600] leading-relaxed text-[var(--t1)] break-keep">{wordingOf(g)}</p>
                <p className={SMALL}>
                  {LIFECYCLE_LABEL[g.lifecycle]} · 개정 {g.revision} · {when(g.recordedAt)}
                </p>
                {!busy && (
                  <button type="button" className={`${BTN_SOFT} w-fit`} onClick={() => c.change(g.goalId, g.lifecycle === 'active' ? 'pause' : 'resume')}>
                    {g.lifecycle === 'active' ? '잠시 멈추기' : '다시 시작하기'}
                  </button>
                )}
                {op && <OpNotice c={c} op={op} />}
              </li>
            )
          })}
        </ul>
      )}

      {!hasCurrent && !create && (
        <div className="flex flex-col gap-2">
          <p className={P}>
            고를 수 있는 목표: <b className="text-[var(--t1)]">{t.wording}</b>
          </p>
          <button type="button" className={`${BTN} w-fit`} onClick={() => c.draftCreate()}>
            이 목표 저장하기
          </button>
        </div>
      )}

      {create && create.phase === 'draft' && (
        <div className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--p)] p-3" role="group" aria-label="목표 저장 확인">
          <p className={P}>
            <b className="text-[var(--t1)]">{t.wording}</b> — 이 목표를 저장할까요? {READING_GOAL_MEANING}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN} onClick={() => c.confirm(CREATE_OP)}>
              저장
            </button>
            <button type="button" className={BTN_SOFT} onClick={() => c.cancel(CREATE_OP)}>
              취소
            </button>
          </div>
        </div>
      )}
      {create && create.phase !== 'draft' && <OpNotice c={c} op={create} />}

      {history.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 font-display text-[13px] font-[700] text-[var(--t1)]">바뀐 기록</h3>
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {history.map((h) => (
              <li key={`${h.goalId}:${h.revision}`} className={SMALL}>
                {when(h.recordedAt)} · {ACTION_LABEL[h.action]} · 개정 {h.revision} · {wordingOf(h)}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
