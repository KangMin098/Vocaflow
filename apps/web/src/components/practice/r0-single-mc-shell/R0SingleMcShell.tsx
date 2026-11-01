// apps/web/src/components/practice/r0-single-mc-shell/R0SingleMcShell.tsx
//
// R0 단일 객관식 개발 셸(T-0376) — 서버가 읽은 같은 시도의 상태(load)를 받아 한 화면을 고른다.
//
// 인증(C1): 개인 내용(ready 문항 · stored 결과 · 시작)은 useStoryAuthGuard 가 **same** 일 때만 그리고 보낸다.
//   checking · changed 는 첫 렌더부터 숨긴다 — Story 화면처럼 확인 전 서버 상태를 보여 주지 않는다.
//   서버는 action 마다 쿠키 세션으로 다시 확인한다. 여기 ownerId 는 비교에만 쓰고 DOM · URL 에 싣지 않는다.
// 세대: material · attempt · owner · load 객체가 바뀌면 렌더 중에 새 세대(단조 증가)를 연다 — A→B→A 도 새 세대라
//   옛 약속 · 핸들러는 표시도 전송도 못 한다. 문항은 세대 + 결속 전체로 key 를 잡아 새로 마운트한다.
// stored 는 검증한 최소 영수증만 읽기 전용으로 — 제출 0. HOLD · 그 밖의 닫힌 상태는 지문 · 선택지를 그리지 않는다.
// 결과는 이 과제 하나의 연습 결과다(전체 실력 · 평가 · 효과 아님).

'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'

import { R0SingleMcTask } from '@/components/practice/R0SingleMcTask'
import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { createR0McAdapter, toUiDisplayItem, type R0ServerSubmitRequest } from '@/lib/learner/r0-single-mc-adapter'

import type { R0McLoadResult, R0McStoredBinding, R0McStoredEnvelope, R0ShellActions } from './load-types'

export const R0_DEV_PATH = '/dev/r0-single-mc'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

interface Props {
  load: R0McLoadResult
  material: string
  attempt: string | null
  actions: R0ShellActions
  /** 주소 바꾸기 · 같은 ID 로 다시 읽기(서버 재렌더) — 실제 화면은 next/navigation 라우터 */
  navigate: { replace: (href: string) => void; refresh: () => void }
  /** 명시적 시작에서만 부른다 — 렌더 · 효과 · 재시도에서 부르지 않는다 */
  newAttemptId: () => string
  authSource?: StoryAuthSource
}

interface Generation {
  key: string
  load: R0McLoadResult
  seq: number
}

let seqCounter = 0

const WRAP = 'mx-auto flex w-full max-w-[720px] flex-col gap-5 px-6 py-10'
const BOX = 'flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-5'
const H = 'm-0 font-display text-[16px] font-[700] text-[var(--t1)] break-keep'
const P = 'm-0 font-body text-[13.5px] leading-relaxed text-[var(--t2)] break-keep'
const BTN =
  'inline-flex min-h-[44px] w-fit items-center justify-center rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--bg)] px-5 font-display text-[13px] font-[700] text-[var(--p)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--p-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none'
const LINK =
  'inline-flex min-h-[44px] w-fit items-center px-1 font-display text-[13px] font-[700] text-[var(--t2)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'

const CLOSED: Record<string, { title: string; body: string }> = {
  off: { title: '이 개발 화면은 꺼져 있어요', body: '서버 설정으로 켜기 전에는 열리지 않아요.' },
  invalid: { title: '주소가 올바르지 않아요', body: '자료 · 시도 값이 하나씩, 정해진 모양이어야 해요. 아무것도 읽지 않았어요.' },
  signed_out: { title: '로그인이 필요해요', body: '로그인한 본인의 시도만 열 수 있어요.' },
  hold: { title: '이 자료는 아직 보류 중이에요', body: '자격 확인이 끝나지 않아 문항을 보여 드리지 않아요.' },
  unknown: { title: '이 과제를 열 수 있는지 아직 확인하지 못했어요', body: '확인이 끝나기 전에는 문항을 보여 드리지 않고 응답도 받지 않아요.' },
  mismatched: { title: '저장된 응답이 지금 과제와 맞지 않아요', body: '예전 판본에 남긴 응답일 수 있어요. 다시 채점하거나 덮어쓰지 않아요.' },
}

const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.length > 0

/**
 * 저장 봉투 검증 — 요청한 자료 · 시도와 같고, 봉투의 다섯 개정 · 자격 개정 · contentHash 가 서버가 대조를 마친
 * load.binding 과 **정확히** 같을 때만. 비어 있지 않다는 것만으로는 통과시키지 않는다.
 */
function verifiedStored(env: R0McStoredEnvelope, binding: R0McStoredBinding, material: string, attempt: string): { choice: number; correct: boolean } | null {
  const r = env?.receipt
  if (!env || env.status !== 'stored' || !r || !binding) return null
  const revs = r.revisions
  const want = { draft: binding.draftId, source: binding.sourceId, excerpt: binding.excerptId, prompt: binding.promptVersion, rubric: binding.rubricRevision }
  const okRevs = !!revs && (['draft', 'source', 'excerpt', 'prompt', 'rubric'] as const).every((k) => nonEmpty(want[k]) && revs[k] === want[k])
  if (
    r.materialId !== material ||
    binding.materialId !== material ||
    r.attemptSessionId !== attempt ||
    !okRevs ||
    !nonEmpty(binding.qualificationRevision) ||
    r.qualificationRevision !== binding.qualificationRevision ||
    !nonEmpty(binding.contentHash) ||
    env.contentHash !== binding.contentHash ||
    !Number.isInteger(r.choice) ||
    r.choice < 1 ||
    r.choice > 5 ||
    typeof r.correct !== 'boolean' ||
    r.stored !== true
  )
    return null
  return { choice: r.choice, correct: r.correct }
}

function Closed({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className={BOX}>
      <h1 className={H}>{title}</h1>
      <p className={P}>{body}</p>
      {children}
    </div>
  )
}

export function R0SingleMcShell({ load, material, attempt, actions, navigate, newAttemptId, authSource }: Props) {
  // 개인 내용(문항 · 저장 결과 · 시작)이 있는 상태만 경계를 건다 — 닫힌 상태는 개인 내용이 없다
  const ownerId = load.state === 'ready' || load.state === 'stored' ? load.ownerId : null
  const { guard, status: auth } = useStoryAuthGuard(ownerId, authSource)

  const key = JSON.stringify([material, attempt, ownerId])
  const genRef = useRef<Generation | null>(null)
  if (!genRef.current || genRef.current.key !== key || genRef.current.load !== load) genRef.current = { key, load, seq: ++seqCounter }
  const gen = genRef.current
  // 시작 · 다시 읽기 잠금 — 세대마다. 같은 프레임 클릭 · Enter · Space 두 번째는 여기서 멈춘다
  const latch = useRef<Generation | null>(null)
  // 같은 시도 다시 읽기 — 실제 전환(router.refresh) 안에서. 진행 중은 반응형 상태로 그리고,
  // 전환이 끝났는데 새 load 가 오지 않으면(실패 · 변화 없음) 잠금을 풀어 다시 누를 수 있게 한다
  const [retrying, startRetry] = useTransition()
  const [retrySeq, setRetrySeq] = useState(0)
  useEffect(() => {
    if (!retrying && latch.current === genRef.current) latch.current = null
  }, [retrying, retrySeq])

  const escape = (
    <Link href="/dev" className={LINK}>
      개발 화면 목록으로
    </Link>
  )

  function once(g: Generation, run: () => void) {
    if (genRef.current !== g || latch.current === g) return
    latch.current = g
    run()
  }

  let body: React.ReactNode
  if (ownerId !== null && auth !== 'same') {
    // 확인 전 · 바뀜 — 개인 내용 숨김(첫 렌더부터)
    body =
      auth === 'changed' ? (
        <Closed title="로그인 상태가 바뀌었어요" body="이 화면을 멈췄어요. 지금 로그인한 계정으로 다시 열어 주세요. 이전에 저장된 응답은 그대로예요.">
          <a href={attempt ? `${R0_DEV_PATH}?material=${encodeURIComponent(material)}&attempt=${attempt}` : `${R0_DEV_PATH}?material=${encodeURIComponent(material)}`} className={BTN}>
            다시 열기
          </a>
        </Closed>
      ) : (
        <Closed title="로그인한 계정을 확인하고 있어요" body="확인이 끝나면 이 시도를 보여 드려요." />
      )
  } else if (load.state === 'unavailable') {
    const g = gen
    body = (
      <Closed title="시도 상태를 읽지 못했어요" body="같은 시도를 다시 읽기만 해요. 새로 응답을 보내지 않아요.">
        <button
          type="button"
          className={BTN}
          onClick={() =>
            once(g, () =>
              startRetry(() => {
                setRetrySeq((n) => n + 1)
                navigate.refresh()
              }),
            )
          }
          disabled={retrying}
          aria-busy={retrying || undefined}
        >
          {retrying ? '다시 읽는 중' : '같은 시도 다시 읽기'}
        </button>
        <p role="status" aria-live="polite" className={P}>
          {retrying ? '같은 시도를 다시 읽고 있어요.' : retrySeq > 0 ? '다시 읽었지만 아직 상태를 확인하지 못했어요. 다시 시도할 수 있어요.' : ''}
        </p>
      </Closed>
    )
  } else if (load.state === 'ready' && load.attemptId === null) {
    const g = gen
    body = (
      <Closed title="새 시도를 시작할 준비가 됐어요" body="시작을 누를 때만 새 시도 번호를 만들어요. 새로 고침 · 오류로는 만들지 않아요.">
        <button
          type="button"
          className={BTN}
          onClick={() =>
            once(g, () => {
              if (!guard.isCurrent(guard.token())) return
              const id = newAttemptId()
              if (!UUID_RE.test(id)) return
              navigate.replace(`${R0_DEV_PATH}?material=${encodeURIComponent(material)}&attempt=${id}`)
            })
          }
        >
          시작
        </button>
      </Closed>
    )
  } else if (load.state === 'stored') {
    const v = attempt && load.attemptId === attempt && load.materialId === material ? verifiedStored(load.envelope, load.binding, material, attempt) : null
    body = v ? (
      <section role="status" aria-label="저장된 응답" className={BOX}>
        <h1 className={H}>이 시도에는 이미 응답했어요</h1>
        <p className={P}>
          {v.choice}번을 골랐고, 이 문항의 기준을 {v.correct ? '충족했어요' : '충족하지 못했어요'}. 이 과제 하나의 연습 결과예요 — 전체 실력에 대한 판정이 아니에요.
        </p>
        <p className={P}>같은 시도로는 다시 보낼 수 없어요.</p>
      </section>
    ) : (
      <Closed {...CLOSED.mismatched} />
    )
  } else if (load.state === 'ready') {
    const d = load.descriptor
    const g = gen
    const attemptId = load.attemptId
    const transport = {
      submit: (req: R0ServerSubmitRequest): Promise<unknown> => {
        const t = guard.token()
        if (genRef.current !== g || !guard.isCurrent(t)) return Promise.resolve({ status: 'signed_out' })
        return actions.submit(load.ownerId, req)
      },
      readStatus: (req: { attemptSessionId: string }): Promise<unknown> => {
        const t = guard.token()
        if (genRef.current !== g || !guard.isCurrent(t)) return Promise.resolve({ status: 'signed_out' })
        return actions.readStatus(load.ownerId, req)
      },
    }
    body =
      d && d.materialId === material && load.materialId === material && attemptId !== null && attemptId === attempt ? (
        <div className="flex flex-col gap-4">
          <R0SingleMcTask
            key={`${g.seq}:${d.materialId}:${d.draftId}:${d.sourceId}:${d.excerptId}:${d.promptVersion}:${d.rubricRevision}:${attemptId}`}
            item={toUiDisplayItem(d)}
            viewerContext={`gen-${g.seq}`}
            attemptId={attemptId}
            eligibility="eligible"
            adapter={createR0McAdapter(d, transport)}
          />
          <p className="m-0 flex flex-wrap items-center gap-x-1 font-body text-[12px] leading-relaxed text-[var(--t3)] break-keep">
            출처: {d.attribution.credit} ·{' '}
            <a href={d.attribution.publisherHome} rel="noopener noreferrer" target="_blank" className="inline-flex min-h-[44px] items-center underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
              {d.attribution.publisher}
            </a>
          </p>
        </div>
      ) : (
        <Closed {...CLOSED.mismatched} />
      )
  } else {
    body = <Closed {...(CLOSED[load.state] ?? CLOSED.unknown)} />
  }

  return (
    <main className={WRAP} data-r0-shell={load.state}>
      <p className="m-0 font-display text-[12px] font-[700] text-[var(--t3)]">개발 전용 · 출처 결속 한 문항 연습</p>
      {body}
      {escape}
    </main>
  )
}
