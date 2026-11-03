// apps/web/src/components/textfit/TrialLinkConsent.tsx
//
// `/fit` 고정 예시 체험 → 계정 연결 동의 화면(T-0359 subrole B) + ReadingTrial 의 선택적 기록 어댑터.
//   동결 경계: lib/textfit/trial-link-contract.ts(75e9b332) — 여기서는 그 타입 · 클라이언트만 쓴다.
//   흐름: 「연결할 기록 확인」(prepare, POST — 마운트 때 자동 호출하지 않는다) → 정확한 요약 → 동의 기본 NO →
//         명시적 연결(claim) 또는 연결하지 않기(decline) → 서버 성공 뒤에만 연결된 결과(result)를 보인다.
//   저장 · 연결 실패는 절대 「저장됨 · 연결됨」으로 보이지 않는다. 거절 · 만료는 가입 · 학습을 막지 않는다.
//   계측(T-0360): 로그인 사용자의 동의 화면이 처음 그려질 때 fit_trial_link_opened 1회 · 명시적 클릭만 fit_trial_link_action{action}.
//   완료 · 재시도 · 다시 그리기 · 실패는 보내지 않는다. 식별자 · 답 · 정오는 싣지 않는다. 계측 실패는 동의 흐름을 막지 않는다.
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Link2, RotateCcw } from 'lucide-react'

import { BTN, CARD } from '@/components/ui/tines-kit'
import { track } from '@/lib/analytics/client'
import type { TrialLinkAction } from '@/lib/analytics/events'
import { useUser } from '@/hooks/useAuth'
import type { DcpGradeResult } from '@/lib/learner/dcp'
import {
  TRIAL_LINK_PAGE_PATH,
  createTrialLinkFetchClient,
  isTrialWithdrawResult,
  type TrialChoice,
  type TrialLinkClient,
  type TrialLinkErrorCode,
  type TrialLinkSummary,
  type TrialLinkedRecord,
} from '@/lib/textfit/trial-link-contract'
import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from '@/lib/textfit/reading-trial'

const NEXT = encodeURIComponent(TRIAL_LINK_PAGE_PATH)
export const TRIAL_LINK_LOGIN_HREF = `/login?next=${NEXT}`
export const TRIAL_LINK_SIGNUP_HREF = `/signup?next=${NEXT}`
/** 거절 · 만료 · 연결 뒤 계속 가는 곳 — 가입 · 학습은 연결과 무관하게 이어진다 */
const CONTINUE_HREF = '/dashboard'

/** 오류 코드별 정직한 안내 — 다시 시도가 의미 있는 코드만 retry */
export const TRIAL_LINK_ERROR_COPY: Record<TrialLinkErrorCode, { text: string; retry: boolean }> = {
  gate_disabled: { text: '지금은 체험 기록 연결을 열지 않았어요.', retry: false },
  bad_origin: { text: '요청 출처를 확인하지 못했어요. 이 화면을 새로 열어 다시 시도해 주세요.', retry: true },
  bad_request: { text: '요청 모양이 올바르지 않아 처리하지 않았어요.', retry: false },
  duplicate_cookie: { text: '이 브라우저에 체험 표시가 겹쳐 있어 안전하게 연결할 수 없어요.', retry: false },
  rate_limited: { text: '요청이 너무 잦아요. 잠시 뒤 다시 시도해 주세요.', retry: true },
  unauthenticated: { text: '로그인한 계정에서만 연결할 수 있어요. 로그인 뒤 이 화면으로 돌아와요.', retry: false },
  no_chain: { text: '이 브라우저에서 연결할 체험 기록을 찾지 못했어요.', retry: false },
  chain_frozen: { text: '이 체험 기록은 보호를 위해 잠겼어요(다른 곳에서 재사용 흔적). 연결하지 않아요.', retry: false },
  chain_closed: { text: '이 체험 기록은 이미 연결 · 거절 · 포기로 끝났어요.', retry: false },
  expired: { text: '연결 대기 시간이 지나 연결하지 않았어요.', retry: false },
  pending_missing: { text: '연결 대기 정보가 없어요. 기록 확인부터 다시 해 주세요.', retry: false },
  pending_other_account: { text: '이 연결 대기는 다른 계정에서 시작됐어요. 그 계정으로 로그인하거나, 이 브라우저의 연결 흐름만 끝낼 수 있어요.', retry: false },
  already_linked_other: { text: '이 체험 기록은 이미 다른 계정에 연결돼 있어요. 이 계정에는 옮기지 않아요.', retry: false },
  consent_required: { text: '연결하려면 동의를 직접 선택해야 해요.', retry: false },
  link_missing: { text: '해제할 연결을 찾지 못했어요.', retry: false },
  link_other_account: { text: '이 연결은 지금 로그인한 계정의 것이 아니라 해제할 수 없어요.', retry: false },
  link_withdrawn: { text: '이 연결은 이미 해제돼 있어요.', retry: false },
  // 네트워크 · 해석 실패도 이 코드로 온다(fetch 어댑터) — 서버가 이미 처리했을 수 있어 「바뀌지 않았다」고 말하지 않는다
  store_unavailable: { text: '서버 응답을 확인하지 못했어요.', retry: true },
}

/** U03 — 변경 요청 뒤 store_unavailable(네트워크 · 해석 실패 포함)은 결과를 알 수 없다. 그 밖의 코드는 쓰기 전 확정 거부다 */
const isUnknownOutcome = (code: TrialLinkErrorCode) => code === 'store_unavailable'

/** U02 — 마운트 수명 · 세대 가드. 언마운트 뒤나 더 새 요청이 시작된 뒤 도착한 응답은 버린다 */
function useLiveGuard() {
  const alive = useRef(true)
  const gen = useRef(0)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  return () => {
    const my = ++gen.current
    return () => alive.current && my === gen.current
  }
}

/** 명시적 클릭 한 번 → action 한 건. 계측이 던져도 화면 동작은 이어진다 */
function emitAction(action: TrialLinkAction) {
  try {
    track({ name: 'fit_trial_link_action', props: { action } })
  } catch {
    // 계측은 부가 정보 — 동의 흐름을 막지 않는다
  }
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '—')

// ── ReadingTrial 어댑터 ─────────────────────────────────────────────────
export type TrialRecordStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; responseCount: number }
  | { kind: 'failed'; code: TrialLinkErrorCode }
  /** 요청은 나갔는데 응답을 확인하지 못함 — 서버가 기록했을 수도, 아닐 수도 있다 */
  | { kind: 'unknown' }

function toChoice(v: unknown): TrialChoice | null {
  const n = Number(v)
  return n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null
}

/**
 * 켜졌을 때의 grade — 서버 record 가 채점한다(클라이언트 정오를 보내지 않는다).
 * 저장 실패면 로컬 채점으로 연습은 이어 가되 상태는 failed(저장됨으로 보이지 않는다).
 */
export function createLinkedTrialGrade(
  client: TrialLinkClient,
  localGrade: (itemId: string, answer: Record<string, unknown>) => Promise<DcpGradeResult>,
  onStatus: (s: TrialRecordStatus, choice: TrialChoice | null) => void,
) {
  return async (itemId: string, answer: Record<string, unknown>): Promise<DcpGradeResult> => {
    const choice = toChoice(answer.choice)
    if (itemId !== TRIAL_ITEM_ID || choice === null) return localGrade(itemId, answer)
    onStatus({ kind: 'saving' }, choice)
    const res = await recordChoice(client, choice)
    onStatus(res.status, choice)
    if (res.graded) return res.graded
    return localGrade(itemId, answer)
  }
}

export async function recordChoice(
  client: TrialLinkClient,
  choice: TrialChoice,
): Promise<{ status: TrialRecordStatus; graded: DcpGradeResult | null }> {
  const r = await client.record({ itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice }).catch(() => null)
  if (!r || (!r.ok && isUnknownOutcome(r.code))) return { status: { kind: 'unknown' }, graded: null }
  if (!r.ok) return { status: { kind: 'failed', code: r.code }, graded: null }
  return {
    status: { kind: 'saved', responseCount: r.responseCount },
    graded: { ok: true, correct: r.correct, attemptId: null, answerKey: r.answerKey },
  }
}

/** 체험 아래 상태 줄 — 저장 성공일 때만 로그인 · 가입 연결을 권한다(선택) */
export function TrialRecordNotice({ status, onRetry }: { status: TrialRecordStatus; onRetry: () => void }) {
  if (status.kind === 'idle') return null
  if (status.kind === 'saving')
    return (
      <p role="status" className="m-0 break-keep font-body text-[12.5px] text-[var(--t2)]" data-testid="fit-trial-record-saving">
        이 브라우저에 체험 답을 기록하는 중…
      </p>
    )
  if (status.kind === 'unknown')
    return (
      <div role="alert" className="flex flex-col gap-2" data-testid="fit-trial-record-unknown">
        <p className="m-0 break-keep font-body text-[12.5px] text-[var(--t1)]">
          결과를 확인하지 못했어요 — 이 답이 이 브라우저에 기록됐는지 알 수 없어요. 연습은 그대로 이어져요. 로그인하면 연결 화면에서 실제로 남은 기록을 확인할 수 있어요.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={TRIAL_LINK_LOGIN_HREF} prefetch={false} className={BTN.soft} data-testid="fit-trial-link-login">
            로그인하고 기록 확인하기
          </Link>
          <button type="button" onClick={onRetry} className={BTN.secondary} data-testid="fit-trial-record-retry">
            <RotateCcw size={15} strokeWidth={2} aria-hidden />
            이 답 다시 기록하기
          </button>
        </div>
      </div>
    )
  if (status.kind === 'failed')
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3" data-testid="fit-trial-record-failed" data-code={status.code}>
        <p className="m-0 break-keep font-body text-[12.5px] text-[var(--t1)]">
          체험 답을 기록하지 않았어요. {TRIAL_LINK_ERROR_COPY[status.code].text}
        </p>
        {TRIAL_LINK_ERROR_COPY[status.code].retry && (
          <button type="button" onClick={onRetry} className={BTN.secondary} data-testid="fit-trial-record-retry">
            <RotateCcw size={15} strokeWidth={2} aria-hidden />
            다시 기록하기
          </button>
        )}
      </div>
    )
  return (
    <div className="flex flex-col gap-2" data-testid="fit-trial-record-saved">
      <p role="status" className="m-0 break-keep font-body text-[12.5px] text-[var(--t1)]">
        이 브라우저에 안내 연습 기록 1건이 남았어요(응답 {status.responseCount}회 · 최신 답만 보관). 원하면 로그인해 내 계정에 연결할 수 있어요 — 선택이에요.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href={TRIAL_LINK_LOGIN_HREF} prefetch={false} className={BTN.soft} data-testid="fit-trial-link-login">
          로그인하고 연결 살펴보기
        </Link>
        <Link href={TRIAL_LINK_SIGNUP_HREF} prefetch={false} className={BTN.secondary} data-testid="fit-trial-link-signup">
          가입하고 연결 살펴보기
        </Link>
      </div>
    </div>
  )
}

// ── 동의 화면 ───────────────────────────────────────────────────────────
type Step =
  | { kind: 'start' }
  | { kind: 'read_failed' }
  | { kind: 'busy'; op: 'prepare' | 'claim' | 'decline' | 'abandon' | 'result' }
  | { kind: 'summary'; summary: TrialLinkSummary }
  | { kind: 'error'; code: TrialLinkErrorCode; retryOp: 'prepare' | 'claim' | 'decline' | 'abandon' | 'result'; summary: TrialLinkSummary | null }
  | { kind: 'declined' }
  | { kind: 'abandoned' }
  /** checked = 결과 확인(복구)으로 읽은 것 — 「방금 연결했어요」라고 말하지 않는다 */
  | { kind: 'linked'; records: TrialLinkedRecord[] | null; replayed: boolean; checked?: boolean }
  /** U03 — 변경 요청 뒤 응답 확인 실패. 결과를 말하지 않고 내 상태 확인만 준다(변경 자동 재전송 없음) */
  | { kind: 'unknown'; op: 'claim' | 'decline' | 'abandon' }

/**
 * U02 — 비공개 화면 · 동의 상태 · 핸들러를 지금 확인된 로그인 사용자에 묶는다.
 *   사용자가 바뀌면 key 로 안쪽을 새로 마운트해 이전 사용자의 요약 · 결과 · 동의 상태를 버리고,
 *   이전 사용자 요청의 늦은 응답은 언마운트 가드가 버린다.
 */
export function TrialLinkConsent({ client: given }: { client?: TrialLinkClient }) {
  const client = useMemo(() => given ?? createTrialLinkFetchClient(), [given])
  const { user, isLoading } = useUser()
  return (
    <section className={`${CARD.line} flex flex-col gap-4 p-4 md:p-6`} data-testid="trial-link" aria-labelledby="trial-link-title">
      <h1 id="trial-link-title" className="m-0 break-keep font-display text-[20px] font-[700] text-[var(--t1)]">
        체험 기록을 내 계정에 연결할까요?
      </h1>
      <p className="m-0 break-keep font-body text-[13px] text-[var(--t2)]">
        연결은 선택이에요. 연결하지 않아도 가입 · 학습은 그대로 이어져요. 먼저 무엇이 연결되는지 정확히 확인해요.
      </p>
      {isLoading ? (
        <p role="status" className="m-0 break-keep font-body text-[13px] text-[var(--t2)]" data-testid="trial-link-viewer-loading">
          로그인 상태를 확인하는 중…
        </p>
      ) : !user ? (
        <div className="flex flex-col gap-3" data-testid="trial-link-signed-out">
          <p className="m-0 break-keep font-body text-[13.5px] text-[var(--t1)]">로그인한 계정에서만 연결할 수 있어요. 로그인 뒤 이 화면으로 돌아와요.</p>
          <div className="flex flex-wrap gap-2">
            <Link href={TRIAL_LINK_LOGIN_HREF} prefetch={false} className={BTN.primary} data-testid="trial-link-login">
              로그인하기
            </Link>
            <Link href={TRIAL_LINK_SIGNUP_HREF} prefetch={false} className={BTN.secondary} data-testid="trial-link-signup">
              가입하기
            </Link>
          </div>
        </div>
      ) : (
        <ViewerConsent key={user.id} client={client} />
      )}
    </section>
  )
}

function ViewerConsent({ client }: { client: TrialLinkClient }) {
  const [step, setStep] = useState<Step>({ kind: 'start' })
  /** 동의 — 기본 NO. 체크해야만 연결 버튼이 열린다 */
  const [agree, setAgree] = useState(false)
  const lastSummary = useRef<TrialLinkSummary | null>(null)
  const inflight = useRef(false)
  const begin = useLiveGuard()
  // 진입 1회 — 다시 그리기 · StrictMode 이중 실행에는 다시 보내지 않는다(사용자 전환은 key 로 새 화면이라 새로 센다)
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    try {
      track({ name: 'fit_trial_link_opened', props: {} })
    } catch {
      // 계측 실패는 화면에 영향 없음
    }
  }, [])
  /** 사용자가 직접 누른 행동 — 진행 중 요청이 있어 무시되는 클릭은 세지 않는다 */
  function act(action: TrialLinkAction, go: () => Promise<void>) {
    if (!inflight.current) emitAction(action)
    void go()
  }

  async function run(op: 'prepare' | 'claim' | 'decline' | 'abandon' | 'result', replayed = false, checked = false, existingRead = false) {
    if (inflight.current) return
    inflight.current = true
    const current = begin()
    setStep({ kind: 'busy', op })
    try {
      const r = await (op === 'prepare'
        ? client.prepare()
        : op === 'claim'
          ? client.claim()
          : op === 'decline'
            ? client.decline()
            : op === 'abandon'
              ? client.abandon()
              : client.result()
      ).catch(() => ({ ok: false as const, code: 'store_unavailable' as const }))
      // 언마운트(사용자 전환 포함) 뒤 · 더 새 요청 뒤 도착한 응답은 성공이든 실패든 적용하지 않는다
      if (!current()) return
      if (!r.ok) {
        // F01 — 상태 확인(checked) 읽기 실패: 성공한 claim 영수증이 없으므로 결과 불명 그대로(읽기 전용 재확인만)
        if (op === 'result' && existingRead) setStep({ kind: 'read_failed' })
        else if (op === 'result' && checked) setStep({ kind: 'unknown', op: 'claim' })
        // claim 성공 영수증이 있고 결과 읽기만 실패 — 연결됨은 사실이므로 그대로 두고 결과만 다시 읽게 한다
        else if (op === 'result') setStep({ kind: 'linked', records: null, replayed })
        else if ((op === 'claim' || op === 'decline' || op === 'abandon') && isUnknownOutcome(r.code)) setStep({ kind: 'unknown', op })
        else setStep({ kind: 'error', code: r.code, retryOp: op, summary: lastSummary.current })
        return
      }
      if ('summary' in r) {
        lastSummary.current = r.summary
        setAgree(false)
        setStep({ kind: 'summary', summary: r.summary })
      } else if ('records' in r) setStep({ kind: 'linked', records: r.records, replayed, checked })
      else if (r.status === 'declined') setStep({ kind: 'declined' })
      else if (r.status === 'abandoned') setStep({ kind: 'abandoned' })
      else if (r.status === 'linked') {
        inflight.current = false
        await run('result', r.replayed)
      }
    } finally {
      inflight.current = false
    }
  }

  const readExisting = (
    <button type="button" onClick={() => act('status', () => run('result', false, true, true))} className={`${BTN.secondary} self-start`} data-testid="trial-link-read-existing">
      내 계정에 연결된 기록 보기
    </button>
  )
  const s = step
  return (
    <div className="flex flex-col gap-4" data-testid="trial-link-viewer">
      {s.kind === 'start' && (
        <>
          <button type="button" onClick={() => void run('prepare')} className={`${BTN.primary} self-start`} data-testid="trial-link-prepare">
            연결할 기록 확인하기
          </button>
          {readExisting}
        </>
      )}

      {s.kind === 'busy' && (
        <p role="status" className="m-0 break-keep font-body text-[13px] text-[var(--t2)]" data-testid="trial-link-busy" data-op={s.op}>
          {s.op === 'claim' ? '연결하는 중…' : s.op === 'result' ? '연결된 기록을 불러오는 중…' : '서버에 확인하는 중…'}
        </p>
      )}

      {s.kind === 'summary' && <SummaryView summary={s.summary} agree={agree} setAgree={setAgree} run={async (op) => act(op, () => run(op))} />}

      {s.kind === 'error' && (
        <div role="alert" className="flex flex-col gap-3" data-testid="trial-link-error" data-code={s.code}>
          <p className="m-0 break-keep font-body text-[13.5px] text-[var(--t1)]">
            {TRIAL_LINK_ERROR_COPY[s.code].text} {s.retryOp === 'claim' && !isUnknownOutcome(s.code) ? '이 계정에 연결되지 않았어요.' : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            {TRIAL_LINK_ERROR_COPY[s.code].retry && (
              <button type="button" onClick={() => void run(s.retryOp)} className={BTN.secondary} data-testid="trial-link-retry">
                <RotateCcw size={15} strokeWidth={2} aria-hidden />
                다시 시도
              </button>
            )}
            {(['no_chain', 'chain_closed', 'expired'] as TrialLinkErrorCode[]).includes(s.code) && readExisting}
            {s.code === 'unauthenticated' && (
              <Link href={TRIAL_LINK_LOGIN_HREF} prefetch={false} className={BTN.soft} data-testid="trial-link-login">
                로그인하기
              </Link>
            )}
            {s.code === 'pending_other_account' && (
              <button type="button" onClick={() => act('abandon', () => run('abandon'))} className={BTN.secondary} data-testid="trial-link-abandon">
                이 브라우저에서 연결 흐름 끝내기
              </button>
            )}
            <Link href={CONTINUE_HREF} prefetch={false} className={BTN.soft} data-testid="trial-link-continue">
              연결 없이 계속하기
            </Link>
          </div>
        </div>
      )}

      {s.kind === 'read_failed' && (
        <div role="alert" className="flex flex-col gap-3" data-testid="trial-link-read-failed">
          <p className="m-0 break-keep font-body text-[13.5px] text-[var(--t1)]">이 계정에 연결된 기록을 불러오지 못했어요. 연결 상태는 확인되지 않았어요.</p>
          <button type="button" onClick={() => void run('result', false, true, true)} className={`${BTN.secondary} self-start`} data-testid="trial-link-result-retry">
            다시 불러오기
          </button>
        </div>
      )}

      {s.kind === 'unknown' && (
        <div role="alert" className="flex flex-col gap-3" data-testid="trial-link-unknown" data-op={s.op}>
          <p className="m-0 break-keep font-body text-[13.5px] text-[var(--t1)]">
            결과를 확인하지 못했어요. 요청이 서버에서 처리됐을 수도, 아닐 수도 있어요. 다시 보내지 말고 지금 상태를 먼저 확인해요.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => act('status', () => (s.op === 'claim' ? run('result', false, true) : run('prepare')))}
              className={BTN.primary}
              data-testid="trial-link-check-status"
            >
              내 연결 상태 확인하기
            </button>
            <Link href={CONTINUE_HREF} prefetch={false} className={BTN.soft} data-testid="trial-link-continue">
              연결 없이 계속하기
            </Link>
          </div>
        </div>
      )}

      {s.kind === 'declined' && (
        <Done testid="trial-link-declined" text="연결하지 않았어요. 체험 기록은 이 계정에 붙지 않았고, 가입 · 학습은 그대로 이어져요." />
      )}
      {s.kind === 'abandoned' && <Done testid="trial-link-abandoned" text="이 브라우저의 체험 연결 흐름을 끝냈어요. 이미 계정에 연결된 기록이 있다면 그대로예요 — 이 동작은 연결을 해제하거나 지우지 않아요." />}

      {s.kind === 'linked' && (
        <div className="flex flex-col gap-3" data-testid="trial-link-linked" data-replayed={s.replayed ? '1' : '0'}>
          <p role="status" className="m-0 break-keep font-body text-[13.5px] font-[700] text-[var(--t1)]">
            <Link2 size={15} strokeWidth={2} aria-hidden className="mr-1 inline" />
            {s.checked
              ? s.records !== null && s.records.length === 0
                ? '이 계정의 체험 기록 연결 상태를 확인했어요.'
                : '이 계정에 연결된 체험 기록을 확인했어요.'
              : s.replayed
                ? '이미 이 계정에 연결돼 있던 기록이에요(다시 옮기지 않았어요).'
                : '이 계정에 연결했어요.'}
          </p>
          {s.records !== null && s.records.length === 0 ? (
            <div className="flex flex-col gap-2" data-testid="trial-link-none">
              <p className="m-0 break-keep font-body text-[13px] text-[var(--t1)]">이 계정에 연결된 체험 기록이 없어요.</p>
              <button type="button" onClick={() => void run('prepare')} className={`${BTN.secondary} self-start`} data-testid="trial-link-prepare-again">
                연결할 기록 다시 확인하기
              </button>
            </div>
          ) : s.records === null ? (
            <div role="alert" className="flex flex-wrap items-center gap-3" data-testid="trial-link-result-failed">
              <p className="m-0 break-keep font-body text-[13px] text-[var(--t1)]">연결된 기록을 불러오지 못했어요.</p>
              <button type="button" onClick={() => void run('result', s.replayed, s.checked)} className={BTN.secondary} data-testid="trial-link-result-retry">
                <RotateCcw size={15} strokeWidth={2} aria-hidden />
                다시 불러오기
              </button>
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="trial-link-records">
              {s.records.map((r) => (
                <li key={r.recordId} className={`${CARD.warm} break-keep p-3 font-body text-[13px] text-[var(--t1)]`} data-testid="trial-link-record">
                  고정 예시 문항 · 고른 답 {r.choice}번 · {r.correct ? '맞힘' : '다시 볼 답'} · 응답 {r.responseCount}회 · {fmt(r.firstAt)} ~ {fmt(r.lastAt)}
                  <span className="mt-1 block text-[12px] text-[var(--t2)]" data-testid="trial-link-provenance">
                    안내(guided) 연습 기록 — 독립 평가 · 진단 점수 · 숙달이 아니며 다른 학습 기록과 따로 보여요.
                  </span>
                  <WithdrawControl client={client} linkId={r.linkId} />
                </li>
              ))}
            </ul>
          )}
          <Link href={CONTINUE_HREF} prefetch={false} className={`${BTN.primary} self-start`} data-testid="trial-link-continue">
            계속하기
          </Link>
        </div>
      )}
    </div>
  )
}

function SummaryView({
  summary,
  agree,
  setAgree,
  run,
}: {
  summary: TrialLinkSummary
  agree: boolean
  setAgree: (v: boolean) => void
  run: (op: 'claim' | 'decline') => Promise<void>
}) {
  const empty = summary.recordCount === 0
  return (
    <div className="flex flex-col gap-3" data-testid="trial-link-summary">
      <dl className={`${CARD.warm} m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 p-3 font-body text-[13px] text-[var(--t1)]`}>
        <dt className="break-keep text-[var(--t2)]">연결될 기록</dt>
        <dd className="m-0" data-testid="trial-link-count">
          {summary.recordCount}건 (응답 {summary.responseCount}회, 최신 답만)
        </dd>
        <dt className="break-keep text-[var(--t2)]">기간</dt>
        <dd className="m-0" data-testid="trial-link-period">
          {fmt(summary.firstAt)} ~ {fmt(summary.lastAt)}
        </dd>
        <dt className="break-keep text-[var(--t2)]">모듈</dt>
        <dd className="m-0 break-keep" data-testid="trial-link-module">
          /fit 고정 예시 읽기 체험 ({summary.module})
        </dd>
        <dt className="break-keep text-[var(--t2)]">성격</dt>
        <dd className="m-0 break-keep" data-testid="trial-link-assistance">
          안내(guided) 연습 — 해설을 함께 본 기록이며 독립 평가가 아니에요
        </dd>
        <dt className="break-keep text-[var(--t2)]">대기 만료</dt>
        <dd className="m-0" data-testid="trial-link-expires">
          {fmt(summary.pendingExpiresAt)} — 지나면 연결하지 않고 끝나요
        </dd>
      </dl>
      {empty ? (
        <Done testid="trial-link-empty" text="연결할 기록이 없어요. 가입 · 학습은 그대로 이어져요." />
      ) : (
        <>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 break-keep font-body text-[13.5px] text-[var(--t1)]">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              className="h-5 w-5 accent-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
              data-testid="trial-link-agree"
            />
            위 기록 1건만 이 계정에 연결하는 데 동의해요
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!agree} onClick={() => void run('claim')} className={`${BTN.primary} disabled:cursor-not-allowed disabled:opacity-50`} data-testid="trial-link-accept">
              동의하고 연결하기
            </button>
            <button type="button" onClick={() => void run('decline')} className={BTN.secondary} data-testid="trial-link-decline">
              연결하지 않기
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function Done({ testid, text }: { testid: string; text: string }) {
  return (
    <div className="flex flex-col gap-3" data-testid={testid}>
      <p role="status" className="m-0 break-keep font-body text-[13.5px] text-[var(--t1)]">
        {text}
      </p>
      <Link href={CONTINUE_HREF} prefetch={false} className={`${BTN.primary} self-start`} data-testid="trial-link-continue">
        계속하기
      </Link>
    </div>
  )
}

// ── 연결 해제(S03) ──────────────────────────────────────────────────────
type Withdraw =
  | { kind: 'idle' }
  | { kind: 'confirm' }
  | { kind: 'busy' }
  | { kind: 'withdrawn'; replayed: boolean }
  | { kind: 'refused'; code: TrialLinkErrorCode }
  | { kind: 'failed'; code: TrialLinkErrorCode }
  /** U03 — 응답 확인 실패 · 모양이 어긋난 성공: 해제됐는지 알 수 없다 */
  | { kind: 'unknown' }
  | { kind: 'checking' }
  /** 상태 확인 결과 아직 연결돼 있음 */
  | { kind: 'still-linked' }

/** 연결된 기록 하나의 의도적 해제 — 확인 단계 · 취소 · 정확한 범위 문구 · 정직한 결과 */
export function WithdrawControl({ client, linkId }: { client: TrialLinkClient; linkId: string }) {
  const [w, setW] = useState<Withdraw>({ kind: 'idle' })
  const inflight = useRef(false)
  const begin = useLiveGuard()
  async function go() {
    if (inflight.current) return
    inflight.current = true
    const current = begin()
    setW({ kind: 'busy' })
    try {
      const r = await client.withdraw(linkId).catch(() => null)
      if (!current()) return
      if (r && r.ok && isTrialWithdrawResult(r as unknown as Record<string, unknown>) && r.linkId === linkId) setW({ kind: 'withdrawn', replayed: r.replayed })
      else if (r && !r.ok && r.code === 'link_withdrawn') setW({ kind: 'withdrawn', replayed: true })
      // 응답 없음 · 해석 실패 · 모양이 어긋난 성공 · store_unavailable — 결과를 말하지 않는다
      else if (!r || r.ok || isUnknownOutcome(r.code)) setW({ kind: 'unknown' })
      else if (TRIAL_LINK_ERROR_COPY[r.code].retry) setW({ kind: 'failed', code: r.code })
      else setW({ kind: 'refused', code: r.code })
    } finally {
      inflight.current = false
    }
  }
  /** 읽기 전용 상태 확인(result) — 해제를 다시 보내지 않는다 */
  async function check() {
    if (inflight.current) return
    inflight.current = true
    const current = begin()
    setW({ kind: 'checking' })
    try {
      const r = await client.result().catch(() => null)
      if (!current()) return
      if (!r || !r.ok) setW({ kind: 'unknown' })
      else setW(r.records.some((x) => x.linkId === linkId) ? { kind: 'still-linked' } : { kind: 'withdrawn', replayed: true })
    } finally {
      inflight.current = false
    }
  }
  if (w.kind === 'unknown' || w.kind === 'checking')
    return (
      <div role="alert" className="mt-2 flex flex-wrap items-center gap-2" data-testid="trial-link-withdraw-unknown">
        <p className="m-0 break-keep text-[13px] text-[var(--t1)]">결과를 확인하지 못했어요 — 해제됐는지 알 수 없어요. 다시 보내지 말고 상태를 먼저 확인해요.</p>
        <button type="button" disabled={w.kind === 'checking'} onClick={() => {
          if (!inflight.current) emitAction('status')
          void check()
        }} className={BTN.secondary} data-testid="trial-link-withdraw-check">
          {w.kind === 'checking' ? '확인하는 중…' : '연결 상태 확인하기'}
        </button>
      </div>
    )
  if (w.kind === 'idle' || w.kind === 'still-linked')
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {w.kind === 'still-linked' && (
          <p role="status" className="m-0 break-keep text-[13px] text-[var(--t1)]" data-testid="trial-link-still-linked">
            확인해 보니 이 기록은 아직 연결돼 있어요.
          </p>
        )}
        <button type="button" onClick={() => setW({ kind: 'confirm' })} className={BTN.secondary} data-testid="trial-link-withdraw">
          연결 해제
        </button>
      </div>
    )
  if (w.kind === 'confirm' || w.kind === 'busy')
    return (
      <div role="group" aria-label="연결 해제 확인" className="mt-2 flex flex-col gap-2" data-testid="trial-link-withdraw-confirm">
        <p className="m-0 break-keep text-[13px] text-[var(--t1)]" data-testid="trial-link-withdraw-scope">
          이 안내 연습 기록 1건만 이 계정과의 연결을 끊어요. 다른 학습 기록은 그대로예요. 연결 · 해제 이력은 비공개 감사 기록으로 남아요 — 모든 데이터를 지우는 것이 아니에요.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={w.kind === 'busy'} onClick={() => {
              if (!inflight.current) emitAction('withdraw')
              void go()
            }} className={BTN.primary} data-testid="trial-link-withdraw-confirm-btn">
            {w.kind === 'busy' ? '해제하는 중…' : '이 기록 연결 해제하기'}
          </button>
          <button type="button" disabled={w.kind === 'busy'} onClick={() => setW({ kind: 'idle' })} className={BTN.secondary} data-testid="trial-link-withdraw-cancel">
            취소
          </button>
        </div>
      </div>
    )
  if (w.kind === 'withdrawn')
    return (
      <p role="status" className="m-0 mt-2 break-keep text-[13px] text-[var(--t1)]" data-testid="trial-link-withdrawn" data-replayed={w.replayed ? '1' : '0'}>
        {w.replayed ? '이 기록은 이미 연결이 해제돼 있어요.' : '이 기록 1건의 연결을 해제했어요. 비공개 감사 기록은 남아 있어요.'}
      </p>
    )
  return (
    <div role="alert" className="mt-2 flex flex-wrap items-center gap-2" data-testid={w.kind === 'refused' ? 'trial-link-withdraw-refused' : 'trial-link-withdraw-failed'} data-code={w.code}>
      <p className="m-0 break-keep text-[13px] text-[var(--t1)]">연결을 해제하지 않았어요. {TRIAL_LINK_ERROR_COPY[w.code].text}</p>
      {w.kind === 'failed' && (
        <button type="button" onClick={() => setW({ kind: 'confirm' })} className={BTN.secondary} data-testid="trial-link-withdraw-retry">
          <RotateCcw size={15} strokeWidth={2} aria-hidden />
          다시 시도
        </button>
      )}
    </div>
  )
}
