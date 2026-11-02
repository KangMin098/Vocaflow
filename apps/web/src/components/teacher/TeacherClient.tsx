// apps/web/src/components/teacher/TeacherClient.tsx
// 교사 허브 — 클래스 개설/목록(초대코드·멤버수) + 초대코드 참여. Calm UI. P4.2.

'use client'

import { ArrowRight, Check, Copy, Plus, Users } from 'lucide-react'
import { AreaHero } from '@/components/layout/AreaHero'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, useTransition } from 'react'

import {
  createClass,
  joinClassByCode,
  noteInviteShared,
  type MyMembership,
  type TeacherClass,
} from '@/lib/teacher/class-actions'
import { SpotState } from '@/components/ui/SpotState'
import { inviteUrl } from '@/lib/teacher/invite-link'

function InviteCopyControl({ c, requests }: { c: TeacherClass; requests: { current: number } }) {
  const fieldId = useId()
  const mounted = useRef(false)
  const attempt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [feedback, setFeedback] = useState<{ status: 'copied' | 'failed'; url: string } | null>(null)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      attempt.current += 1
      if (timer.current !== null) clearTimeout(timer.current)
    }
  }, [])

  async function copy() {
    const currentAttempt = ++attempt.current
    const currentRequest = ++requests.current
    const current = () => mounted.current && attempt.current === currentAttempt && requests.current === currentRequest
    if (timer.current !== null) clearTimeout(timer.current)
    setFeedback(null)
    const url = inviteUrl(window.location.origin, c.invite_code)
    try {
      const written = navigator.clipboard?.writeText(url)
      if (!written) throw new Error('Clipboard unavailable')
      await written
    } catch {
      if (current()) setFeedback({ status: 'failed', url })
      return
    }
    if (!current()) return
    setFeedback({ status: 'copied', url })
    timer.current = setTimeout(() => {
      if (mounted.current && attempt.current === currentAttempt) setFeedback(null)
    }, 1500)
    // Only a completed programmatic copy is sharing telemetry; manual fallback is not.
    void Promise.resolve().then(() => noteInviteShared()).catch(() => {})
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 py-2 font-mono text-[13px] font-[700] tracking-[0.12em] text-[var(--t1)] transition-colors hover:border-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
        aria-label={`${c.name} 초대 링크 복사 (코드 ${c.invite_code})`}
        title="초대 링크가 복사돼요 — 학생이 누르면 바로 참여 화면으로 갑니다"
      >
        {c.invite_code}
        {feedback?.status === 'copied' ? (
          <Check size={13} className="text-[var(--success)]" aria-hidden />
        ) : (
          <Copy size={13} className="text-[var(--t2)]" aria-hidden />
        )}
      </button>
      {feedback?.status === 'failed' && (
        <div className="w-full min-w-0 space-y-2">
          <p role="alert" className="m-0 break-keep font-body text-[12.5px] leading-[1.6] text-[var(--error-ink)]">
            초대 링크를 복사하지 못했어요. 아래 주소를 선택해 직접 복사해 주세요.
          </p>
          <label htmlFor={fieldId} className="block break-keep font-display text-[12px] font-[700] text-[var(--t2)]">
            {c.name} 초대 링크
          </label>
          <input
            id={fieldId}
            readOnly
            value={feedback.url}
            onFocus={(event) => event.currentTarget.select()}
            className="block min-h-11 w-full min-w-0 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 font-mono text-[12px] text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          />
        </div>
      )}
    </>
  )
}

export function TeacherClient({
  classes,
  memberships,
  hasReceived = false,
  receivedFailed = false,
  unavailable = false,
}: {
  classes: TeacherClass[]
  memberships: MyMembership[]
  /**
   * 받은 과제가 하나라도 있는가.
   *
   * 없으면 참여 중인 학급 아래에 **무엇을 기다리는 중인지** 적는다 —
   * `ReceivedAssignments` 는 빈 목록에서 `return null` 이라 아무것도 그리지 않고,
   * 학생 화면에는 반 이름 하나만 남는다(2026-08-27 실측).
   */
  hasReceived?: boolean
  /**
   * 받은 과제 조회가 **실패했는가**(T-0235). true 면 빈 목록은 「아직 과제가 오지 않음」이 아니다 —
   * 대기 안내를 그리지 않는다(실패 고지는 `ReceivedAssignments` 가 한다). 학급 조회 실패(`unavailable`)와 따로다.
   */
  receivedFailed?: boolean
  /**
   * 목록을 **불러오지 못했는가**. true 면 빈 목록은 "클래스가 없다" 가 아니다.
   *
   * 이 구별이 없어서 classes/class_members 가 삭제된 동안(20260719 → 20260812)
   * 교사에게 "개설한 클래스가 없어요" 로 보였다 — 조회 실패가 정상 상태를 흉내 냈다.
   */
  unavailable?: boolean
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  // React 18 의 startTransition 은 async 콜백의 await 를 기다리지 않는다 — pending 이 응답 전에 풀려 버튼이 다시 켜졌다.
  // 그래서 개설 · 참여마다 자기 진행 중 상태와 동기 잠금(ref)을 둔다. 응답이 정착할 때까지 잠기고, 자기 잠금만 푼다.
  const [busy, setBusy] = useState<{ create: boolean; join: boolean }>({ create: false, join: false })
  const lock = useRef<{ create: number | null; join: number | null }>({ create: null, join: null })
  const opSeq = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  /**
   * 하나의 쓰기 요청 — 거부(네트워크 · 서버 오류)는 결과를 모르는 것으로 알린다(성공 · 실패 단정 없음 · 자동 재시도 없음).
   * 화면이 사라진 뒤 도착한 응답은 버린다.
   */
  function run(kind: 'create' | 'join', call: () => Promise<{ ok: boolean; error?: string }>, onOk: () => void, fallback: string, unknown: string) {
    if (lock.current[kind] !== null) return
    const op = ++opSeq.current
    lock.current[kind] = op
    setBusy((b) => ({ ...b, [kind]: true }))
    setError(null)
    let p: Promise<{ ok: boolean; error?: string }>
    try {
      p = call()
    } catch (e) {
      p = Promise.reject(e)
    }
    p.then(
      (res) => {
        if (!alive.current) return
        if (res.ok) {
          onOk()
          startTransition(() => router.refresh())
        } else setError(res.error ?? fallback)
      },
      () => {
        if (alive.current) setError(unknown)
      },
    ).finally(() => {
      if (lock.current[kind] !== op) return
      lock.current[kind] = null
      if (alive.current) setBusy((b) => ({ ...b, [kind]: false }))
    })
  }
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const copyRequests = useRef(0)

  /** 내 학급 중 한 곳이라도 학생이 있는가 — "다음 할 일" 이 갈리는 기준. */
  const hasStudents = classes.some((c) => c.member_count > 0)

  function handleCreate() {
    run(
      'create',
      () => createClass(name),
      () => setName(''),
      '개설에 실패했어요.',
      '개설 결과를 확인하지 못했어요. 클래스가 만들어졌을 수도 있으니, 다시 누르기 전에 새로고침해서 클래스 목록을 확인해 주세요.',
    )
  }

  function handleJoin() {
    run(
      'join',
      () => joinClassByCode(code),
      () => setCode(''),
      '참여에 실패했어요.',
      '참여 결과를 확인하지 못했어요. 이미 참여됐을 수도 있으니, 다시 누르기 전에 새로고침해서 참여 중인 클래스를 확인해 주세요.',
    )
  }

  /**
   * 초대코드 복사 — **여기가 교사 퍼널의 4.5단계다.**
   *
   * noteInviteShared() 가 없으면 funnel_events.invite_shared 는 영원히 0행이고,
   * 그러면 대시보드의 "초대코드를 공유했고 → 학생이 왔다" **분모가 0** 이라 그 구간을
   * 아예 못 읽는다. 복사는 클라이언트에서 끝나 어떤 표에도 흔적이 남지 않는다 —
   * 파생으로 대체할 수 없는 둘 중 하나다(lib/analytics/funnel.ts 참조).
   *
   * 2026-08-26 프로덕션 빌드가 이 누락을 no-unused-vars 로 잡았다. import 만 있고
   * 호출이 없었다 — 화면은 멀쩡히 돌고 계측만 조용히 죽어 있는 모양이었다.
   *
   * ── 복사되는 것: **코드가 아니라 링크다** (2026-08-26) ──────────────
   * 그전에는 `ABC123` 여섯 글자만 클립보드에 들어갔다. 그것을 받은 학생은
   * ① 주소를 찾아 ② 가입하고 ③ `클래스` 화면을 찾아 ④ 코드를 붙여넣어야 했다 —
   * ③ 은 학생이 스스로 도달할 이유가 없는 화면이다.
   * 이제 `/join/ABC123` 이 그 넷을 한 번의 클릭으로 만든다.
   *
   * 코드 자체는 화면에 계속 보인다 — 링크를 못 여는 상황(칠판·인쇄물·구두 전달)에서
   * 손으로 넣을 수 있어야 하고, 그 입력창도 이 화면에 그대로 있다.
   */
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      {/* DD-68 — 서가 · 만화와 같은 구역 머리. 타일은 교실(tile-teacher), 수치 알약은 청록. */}
      <AreaHero
        kicker="교사 · 클래스"
        title="클래스"
        sub="클래스를 만들어 초대코드로 학생을 모아요"
        tile="tile-teacher"
        tint="teal"
      />

      {/* 조회 실패 고지 — 빈 목록이 "클래스가 없음" 으로 읽히지 않게. 개설·참여 자체는
          막지 않는다(쓰기 경로는 별개로 살아 있을 수 있다). */}
      {unavailable && (
        <p
          role="status"
          className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 py-2 font-body text-[12.5px] leading-[1.6] text-[var(--t2)]"
        >
          클래스 목록을 지금 불러오지 못했어요. 아래가 비어 있어도{' '}
          <b className="text-[var(--t1)]">클래스가 사라진 것은 아니에요</b> — 잠시 후 새로고침해 주세요.
        </p>
      )}

      {error && (
        <p role="alert" className="break-keep font-body text-[13px] text-[var(--error-ink)]">
          {error}
        </p>
      )}

      {/* 개설 / 참여 */}
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4">
          <span className="font-display text-[13px] font-[700] text-[var(--t1)]">클래스 만들기</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 3-2반 영어"
            aria-label="클래스 이름"
            className="h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 font-body text-[14px] text-[var(--t1)] focus:border-[var(--p)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          />
          <button
            type="button"
            onClick={() => {
              if (!busy.create) handleCreate()
            }}
            // 진행 중에는 disabled 대신 aria-disabled — 초점이 남아 결과 뒤 바로 이어서 쓸 수 있다
            disabled={!busy.create && !name.trim()}
            aria-disabled={busy.create || undefined}
            aria-busy={busy.create || undefined}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--p)] font-display text-[13px] font-[700] text-[var(--on-p)] transition-colors hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-70"
          >
            <Plus size={14} strokeWidth={2} aria-hidden /> {busy.create ? '개설하는 중' : '개설'}
          </button>
        </section>

        <section className="flex flex-col gap-2 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4">
          <span className="font-display text-[13px] font-[700] text-[var(--t1)]">초대코드로 참여</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            aria-label="초대코드"
            maxLength={6}
            className="h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 font-mono text-[14px] uppercase tracking-[0.15em] text-[var(--t1)] focus:border-[var(--p)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          />
          <button
            type="button"
            onClick={() => {
              if (!busy.join) handleJoin()
            }}
            disabled={!busy.join && code.trim().length < 4}
            aria-disabled={busy.join || undefined}
            aria-busy={busy.join || undefined}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] font-display text-[13px] font-[700] text-[var(--t2)] transition-colors hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-70"
          >
            {busy.join ? '참여하는 중' : '참여하기'}
          </button>
        </section>
      </div>

      {/* 내가 만든 클래스 */}
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[13px] font-[700] uppercase tracking-[0.06em] text-[var(--t2)]">
          내가 만든 클래스 ({classes.length})
        </h2>
        {classes.length === 0 ? (
          <SpotState art="empty-page" size="sm" role="status" title="아직 만든 클래스가 없어요" body="위에서 첫 클래스를 만들어 보세요." />
        ) : (
          <ul className="flex flex-col gap-2">
            {classes.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[14px] font-[700] text-[var(--t1)]">
                    {c.name}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-body text-[12px] text-[var(--t2)]">
                    <Users size={11} aria-hidden /> 학생 {c.member_count}명
                  </p>
                  {/*
                    학생이 없는 학급은 **아직 아무 일도 일어나지 않은 학급**이다.
                    "학생 0명" 만 쓰고 옆에 코드 칩을 두면 처음 온 교사는 그 칩이 무엇인지
                    알 수 없다 — 실측했을 때 첫 화면에 `TSTEM1` 만 덩그러니 있었다.
                  */}
                  {c.member_count === 0 && (
                    <p className="m-0 mt-1 font-body text-[11.5px] leading-[1.55] text-[var(--t3)]">
                      코드를 누르면 <b className="text-[var(--t2)]">초대 링크</b>가 복사돼요 — 반
                      채팅방에 붙여넣으면 학생이 눌러서 들어옵니다.
                    </p>
                  )}
                </div>
                <InviteCopyControl key={`${c.id}:${c.invite_code}`} c={c} requests={copyRequests} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/*
        **이 화면의 유일한 출구.**

        2026-08-26 실측: `/teacher` 에는 나가는 링크가 **하나도 없었다.** 학급을 만들고
        초대 링크를 나눠 준 교사가 그다음 할 일이 화면 어디에도 없었다 —
        "보낸 단어" 구역은 보낸 것이 없으면 `return null` 이라 기능이 있는지조차 안 보인다.

        보내는 기능은 이미 있다. `/text/new` 에서 지문을 붙여넣고 단어를 뽑으면
        `SendToClassButton` 이 나온다. 그런데 링크가 **한 방향뿐이었다** —
        추출 화면은 학급을 알고(학급이 없으면 여기로 보낸다), 학급 화면은 추출을 몰랐다.

        학급이 있을 때만 보여준다. 없으면 먼저 만드는 것이 순서다.
      */}
      {/*
        학생이 한 명도 없으면 **다음 할 일은 보내기가 아니라 부르기**다.
        보낼 대상이 없는데 "단어를 보내세요" 라고 하면 그 화면은 틀린 말을 하는 것이고,
        교사는 시킨 대로 해도 아무 일이 안 일어난다(2026-08-27 실측: 학생 0명인 첫 화면이
        정확히 그 상태였다).
      */}
      {classes.length > 0 && !hasStudents && (
        <section className="flex flex-col gap-2 rounded-[var(--r-lg)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] p-4">
          <h2 className="m-0 font-display text-[13px] font-[700] text-[var(--t1)]">
            다음 — 학생 부르기
          </h2>
          <p className="m-0 font-body text-[12.5px] leading-[1.65] text-[var(--t2)]">
            위 <b>초대코드를 누르면 링크가 복사</b>돼요. 반 채팅방이나 알림장에 붙여넣으면 학생이
            눌러서 바로 들어옵니다. 학생이 들어온 뒤에 단어를 보낼 수 있어요.
          </p>
        </section>
      )}

      {classes.length > 0 && hasStudents && (
        <section className="flex flex-col gap-2 rounded-[var(--r-lg)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] p-4">
          <h2 className="m-0 font-display text-[13px] font-[700] text-[var(--t1)]">
            다음 — 우리 반에 단어 보내기
          </h2>
          <p className="m-0 font-body text-[12.5px] leading-[1.65] text-[var(--t2)]">
            교과서 지문이나 수업 프린트를 붙여넣으면 어려운 낱말을 골라 줘요. 그중 보낼 것만
            추려 학급에 보내면 학생 화면에 <strong>받은 단어</strong>로 도착합니다.
          </p>
          <Link
            href="/text/new"
            className="mt-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[var(--r-md)] bg-[var(--p)] px-4 font-display text-[13px] font-[700] text-[var(--on-p)] transition-opacity duration-[var(--dur-normal)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] motion-reduce:transition-none"
          >
            지문 붙여넣기
            <ArrowRight size={14} aria-hidden />
          </Link>
        </section>
      )}

      {/* 참여 중인 클래스 */}
      {memberships.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-[13px] font-[700] uppercase tracking-[0.06em] text-[var(--t2)]">
            참여 중인 클래스 ({memberships.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {memberships.map((m) => (
              <li
                key={m.class_id}
                className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 font-display text-[14px] font-[700] text-[var(--t1)]"
              >
                {m.class_name}
              </li>
            ))}
          </ul>
          {/*
            **받은 것이 없는 학생은 막다른 골목에 있다.**
            들어온 직후가 정확히 그 상태이고, 그때 아무 말도 없으면 학생은
            잘못 들어온 줄 안다(실측: 반 이름 한 줄 말고는 화면에 아무것도 없었다).
          */}
          {!hasReceived && !receivedFailed && (
            <p className="m-0 rounded-[var(--r-md)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[12.5px] leading-[1.65] text-[var(--t2)]">
              선생님이 단어를 보내면 여기에 <b className="text-[var(--t1)]">받은 단어</b>로
              도착해요. 그때까지는 <b className="text-[var(--t1)]">내 단어장</b>으로 하던 학습을
              이어가면 됩니다.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
