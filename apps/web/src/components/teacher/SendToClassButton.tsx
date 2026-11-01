// apps/web/src/components/teacher/SendToClassButton.tsx
//
// 추출한 단어를 **우리 반에 보내기** — 교사 채널 루프의 시작점.
//
// 어디에 붙는가: `/text/new` 의 단어 추출 결과. 교사의 실제 작업 순서가
//   "지문 붙여넣기 → 어려운 단어 → 반에 보내기" 라 그 자리가 맞다.
//   새 화면을 만들지 않는다(진단 F5 — 학습자 표면 22개를 더 늘리지 않는다).
//
// 학급이 없으면 **버튼 자체를 그리지 않는다.** 눌러 봐야 "학급이 없어요" 가 뜨는 버튼은
//   기능이 아니라 광고다. 대신 학급을 만들러 갈 링크 한 줄만 둔다.

'use client'

import { Check, Loader2, Send } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import type { AssignmentWord } from '@/lib/teacher/assignment-actions'
import { createAssignment } from '@/lib/teacher/assignment-actions'
import type { TeacherClass } from '@/lib/teacher/class-actions'

interface Props {
  /** 내가 가르치는 학급들. 비어 있으면 안내만 보여준다. */
  classes: TeacherClass[]
  /** 보낼 낱말 — 지문이 아니라 낱말만 넘긴다(저작권 · DB CHECK 와 같은 선). */
  words: AssignmentWord[]
  /** 과제 이름 기본값 (예: 글 제목). 교사가 고칠 수 있다. */
  defaultTitle?: string
}

/** 보낸 결과 한 건 — 그 요청을 보낼 때 묶은 맥락(학급 · 이름 · 낱말 전체) 그대로다. */
interface Delivery {
  wordsKey: string
  classId: string
  className: string
  title: string
  count: number
}

/** 낱말 payload 전체(w · m · v · 순서)로 맥락을 가른다 — 개수가 같아도 다른 선택이면 다른 맥락이다. */
function wordsKeyOf(words: AssignmentWord[]): string {
  return JSON.stringify(words.map((x) => [x.w, x.m ?? null, x.v ?? null]))
}

export function SendToClassButton({ classes, words, defaultTitle = '' }: Props) {
  const [open, setOpen] = useState(false)
  // null = 아직 고르지 않음. 학급 목록이 늦게 와도(ExtractionPanel 은 비동기로 읽는다) 펼칠 때
  // 그때의 첫 학급을 고른다. 고른 학급이 목록에서 사라지면 다른 학급으로 옮기지 않고 비운다.
  const [pick, setPick] = useState<string | null>(null)
  const [title, setTitle] = useState(defaultTitle)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<Delivery | null>(null)
  const [other, setOther] = useState<Delivery | null>(null)
  const [error, setError] = useState<{ ctx: string; message: string } | null>(null)
  // 같은 프레임의 두 번째 클릭·Enter 는 state 가 바뀌기 전에 들어온다 — ref 로 막는다
  const inflight = useRef(false)
  const alive = useRef(true)
  const latest = useRef({ wordsKey: '', classId: '', title: '' })

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const wordsKey = wordsKeyOf(words)
  const lost = pick !== null && !classes.some((c) => c.id === pick)
  const classId = pick === null ? (classes[0]?.id ?? '') : lost ? '' : pick
  const effectiveTitle = title.trim() || '단어 과제'
  latest.current = { wordsKey, classId, title: effectiveTitle }
  // 오류는 학급 · 이름 · 낱말 전체 묶음에 붙는다 — 하나라도 바뀌면 그 오류는 지금 초안의 것이 아니다
  const ctx = JSON.stringify([wordsKey, classId, effectiveTitle])

  if (words.length === 0) return null

  if (classes.length === 0) {
    return (
      <p className="m-0 font-body text-[12.5px] leading-[1.6] text-[var(--t3)]">
        학급을 만들면 이 단어를 학생들에게 바로 보낼 수 있어요.{' '}
        <Link
          href="/teacher"
          className="border-b border-[var(--p)] text-[var(--p)] transition-opacity duration-[var(--dur-normal)] hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] motion-reduce:transition-none"
        >
          클래스 만들기
        </Link>
      </p>
    )
  }

  function handleOpen() {
    // 펼치는 순간 보이는 학급을 「고른 학급」으로 고정한다 — 그 뒤 목록이 바뀌어도 몰래 옮기지 않는다
    if (pick === null && classes[0]) setPick(classes[0].id)
    setOpen(true)
  }

  async function handleSend() {
    if (inflight.current || !classId) return
    inflight.current = true
    // 보내는 순간의 맥락을 통째로 묶는다 — 응답이 늦게 와도 이 묶음에만 결과를 붙인다
    const snap: Delivery = {
      wordsKey,
      classId,
      className: classes.find((c) => c.id === classId)?.name ?? '',
      title: effectiveTitle,
      count: words.length,
    }
    const payload = words.map((x) => ({ ...x }))
    setBusy(true)
    setError(null)
    setOther(null)
    let res: { ok: boolean; error?: string } | null = null
    let thrown = false
    try {
      res = await createAssignment(snap.classId, snap.title, payload)
    } catch {
      thrown = true
    }
    inflight.current = false
    if (!alive.current) return
    setBusy(false)
    const now = latest.current
    const same = now.wordsKey === snap.wordsKey && now.classId === snap.classId && now.title === snap.title
    if (thrown || !res?.ok) {
      // 이미 떠난 요청은 취소됐다고 말할 수 없다 — 던짐은 「확인하지 못함」으로 알린다
      const message = thrown
        ? '보냈는지 확인하지 못했어요. 보낸 과제 목록을 확인한 뒤 다시 보내 주세요.'
        : (res?.error ?? '보내지 못했어요.')
      setError({ ctx: JSON.stringify([snap.wordsKey, snap.classId, snap.title]), message })
      return
    }
    if (same) {
      setSent(snap)
      setOpen(false)
    } else {
      // 요청 중에 낱말 · 학급 · 이름이 바뀌었다 — 지금 초안은 아직 보내지 않은 것이다
      setOther(snap)
    }
  }

  if (sent && sent.wordsKey === wordsKey && !open) {
    return (
      <p className="m-0 flex items-center gap-2 font-body text-[13px] text-[var(--t2)]">
        <Check size={15} aria-hidden style={{ color: 'var(--memory-stable)' }} />
        <span>
          <b>{sent.className}</b>에 「{sent.title}」({sent.count}개)를 보냈어요 — 학생 화면{' '}
          <b>클래스</b>에서 받아 볼 수 있어요.
        </span>
      </p>
    )
  }

  const shownError = error && error.ctx === ctx ? error.message : null

  return (
    <div className="flex flex-col gap-3">
      {!open ? (
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--ju)] px-4 font-display text-[13px] font-[600] text-[var(--bg)] transition-all duration-[var(--dur-normal)] hover:brightness-110 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] motion-reduce:transition-none"
        >
          <Send size={14} aria-hidden />
          우리 반에 보내기 ({words.length}개)
        </button>
      ) : (
        <div className="flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-4">
          <label className="flex flex-col gap-2">
            <span className="font-display text-[12px] font-[700] text-[var(--t1)]">학급</span>
            <select
              value={classId}
              onChange={(e) => setPick(e.target.value)}
              aria-invalid={lost || undefined}
              aria-describedby={lost ? 'send-class-lost' : undefined}
              className="min-h-[44px] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[13.5px] text-[var(--t1)] focus:border-[var(--p)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
            >
              {!classId && (
                <option value="" disabled>
                  학급을 고르세요
                </option>
              )}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.member_count}명)
                </option>
              ))}
            </select>
          </label>
          {lost && (
            <p
              id="send-class-lost"
              role="alert"
              className="m-0 font-body text-[12.5px] text-[var(--memory-risk-ink)]"
            >
              고른 학급이 목록에서 사라졌어요. 보낼 학급을 다시 골라 주세요.
            </p>
          )}

          <label className="flex flex-col gap-2">
            <span className="font-display text-[12px] font-[700] text-[var(--t1)]">
              과제 이름
            </span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="예: 3과 본문 · 9월 모의 21번"
              className="min-h-[44px] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[13.5px] text-[var(--t1)] placeholder:text-[var(--t3)] focus:border-[var(--p)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
            />
          </label>

          <p className="m-0 font-body text-[12px] leading-[1.6] text-[var(--t3)]">
            지문은 보내지 않고 <b>낱말과 뜻만</b> 전달돼요.
          </p>

          {other && (
            <p role="status" className="m-0 font-body text-[12.5px] leading-[1.6] text-[var(--t2)]">
              앞서 보낸 요청 — <b>{other.className}</b>에 「{other.title}」({other.count}개)는
              보냈어요. 지금 고른 내용은 아직 보내지 않았어요.
            </p>
          )}

          {shownError && (
            <p
              role="alert"
              className="m-0 font-body text-[12.5px] text-[var(--memory-risk-ink)]"
            >
              {shownError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSend}
              disabled={busy || !classId}
              aria-busy={busy || undefined}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--ju)] px-4 font-display text-[13px] font-[600] text-[var(--bg)] transition-all duration-[var(--dur-normal)] hover:brightness-110 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
            >
              {busy ? (
                <Loader2 size={14} aria-hidden className="animate-spin motion-reduce:animate-none" />
              ) : (
                <Send size={14} aria-hidden />
              )}
              {busy ? '보내는 중' : `보내기 (${words.length}개)`}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[600] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] motion-reduce:transition-none"
            >
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
