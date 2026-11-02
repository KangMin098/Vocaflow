// apps/web/src/components/teacher/ReceivedAssignments.tsx
//
// 받은 단어 과제 (학생) — 학급이 실제로 **배달하는** 첫 번째 것.
//
// 왜 `/teacher` 에 두는가: 학급은 교사·학생이 공유하는 하나의 표면이다. 학생용 라우트를
//   새로 만들면 학습자 표면이 22 → 23 이 된다(진단 F5 는 4개 이하를 목표로 한다).
//   같은 화면에서 역할에 따라 다른 것을 보여주는 편이 옳다.
//
// 규약: Memory Decay 4색 · 44px 타깃 · 4상태 · motion-reduce · 색 + 글자 병행.

'use client'

import Link from 'next/link'
import { BookOpen, Check, ChevronDown, Loader2, Search } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'
import { useId, useRef, useState } from 'react'

import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import { wordVaultSearchHref } from '@/lib/dictation/word-vault-link'
import type { ClassAssignment } from '@/lib/teacher/assignment-actions'
import { markAssignmentCollected } from '@/lib/teacher/assignment-actions'

interface Props {
  assignments: ClassAssignment[]
  /** 조회 실패 — 빈 목록이 "받은 게 없다" 로 읽히지 않게 한다. */
  failed?: boolean
  /** 이미 담은 과제 id — 서버가 알려준다. */
  collectedIds?: string[]
  /** 서버가 확인한 로그인 사용자 id — 브라우저 세션이 같은 사람으로 확인될 때만 단어장 검색 링크를 보인다(T-0273). */
  viewerId?: string | null
}

export function ReceivedAssignments({ assignments, failed = false, collectedIds = [], viewerId = null }: Props) {
  // 확인 중(checking) · 계정 바뀜 · 로그아웃(changed) · 서버 viewer 없음이면 링크 0 — 이전 계정의 과제에서 지금 계정의 단어장으로 잇지 않는다
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId)
  const linkable = viewerId !== null && authStatus === 'same'
  const [collected, setCollected] = useState<Set<string>>(new Set(collectedIds))
  /** 진행 중인 담기 하나 — 그 요청만의 순번(op)과 수명(scope)으로 소유한다. 다른 요청의 finally 는 이것을 지우지 못한다 */
  const [busy, setBusy] = useState<{ id: string; op: number; scope: string } | null>(null)
  const opSeq = useRef(0)
  const [error, setError] = useState<string | null>(null)
  /**
   * 결과를 모르는 담기(요청 자체가 거부 · 응답 유실) — 담겼는지 · 안 담겼는지 단정하지 않는다.
   * 그 요청을 보낸 수명(보는 사람 · 인증 세대 · 그 과제)에 묶어, 맥락이 바뀐 뒤 도착한 옛 거부가 지금 화면을 덮지 않게 한다.
   */
  const [uncertain, setUncertain] = useState<{ scope: string; assignmentId: string } | null>(null)
  const scopeOf = (assignmentId: string) => JSON.stringify([viewerId, guard.generation, assignmentId])
  const liveScopes = useRef<Set<string>>(new Set())
  liveScopes.current = new Set(assignments.map((x) => scopeOf(x.id)))
  /**
   * 뜻이 비어 **게임에 안 나오는** 낱말 수.
   *
   * 담기는 성공했는데 그 낱말들만 조용히 안 풀리면, 학습자는 이유를 알 수 없다
   * (`fetchDueGameWords` 가 `.neq('meaning','')` 로 거른다). 드문 경우지만 말해 준다.
   */
  const [unplayable, setUnplayable] = useState(0)

  // 진행 중인 담기 — 같은 프레임 두 번째 클릭 · Enter 를 막는다(busy state 는 다음 렌더에야 보인다)
  const inflight = useRef<Set<string>>(new Set()) // 수명(scope) 단위 — 같은 과제 id 라도 보는 사람 · 인증 세대가 바뀌면 다른 수명

  async function handleCollect(a: ClassAssignment) {
    const scope = scopeOf(a.id)
    if (inflight.current.has(scope)) return
    inflight.current.add(scope)
    const op = ++opSeq.current
    setBusy({ id: a.id, op, scope })
    setError(null)
    setUncertain(null)
    try {
      const res = await markAssignmentCollected(a.id)
      if (!res.ok) {
        setError(res.error ?? '기록하지 못했어요.')
        return
      }
      setCollected((prev) => new Set(prev).add(a.id))
      setUnplayable(res.unplayable ?? 0)
    } catch {
      // 요청이 거부됐다 — 서버에서 담겼을 수도 있다. 성공 · 실패로 말하지 않고, 담음 표시 · 게임 제외 수도 바꾸지 않는다.
      // 그 사이 보는 사람 · 인증 · 과제 목록이 바뀌었으면 옛 결과를 지금 화면에 올리지 않는다.
      if (liveScopes.current.has(scope)) setUncertain({ scope, assignmentId: a.id })
    } finally {
      inflight.current.delete(scope)
      // 지금 진행 중 표시가 **이 요청의 것**일 때만 푼다 — 그 사이 다른 요청(다른 과제 · 바뀐 수명)이 시작됐으면 그대로 둔다
      setBusy((b) => (b && b.op === op ? null : b))
    }
  }

  const showUncertain = uncertain !== null && liveScopes.current.has(uncertain.scope) && !collected.has(uncertain.assignmentId)

  if (failed) {
    return (
      <p
        role="status"
        className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[13.5px] text-[var(--t2)]"
      >
        받은 과제를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.
      </p>
    )
  }

  if (assignments.length === 0) return null

  return (
    <section aria-label="받은 단어 과제" className="flex flex-col gap-3">
      <h2 className="m-0 font-display text-[15px] font-[700] text-[var(--t1)]">받은 단어</h2>

      {error && (
        <p
          role="alert"
          className="m-0 rounded-[var(--r-md)] border border-[var(--memory-risk)] bg-[var(--bg2)] px-4 py-3 font-body text-[13px] text-[var(--memory-risk-ink)]"
        >
          {error}
        </p>
      )}

      {showUncertain && (
        <p
          role="alert"
          className="m-0 rounded-[var(--r-md)] border border-[var(--memory-shaky)] bg-[var(--bg2)] px-4 py-3 font-body text-[13px] leading-[1.6] text-[var(--t1)] break-keep"
        >
          담기 결과를 확인하지 못했어요. 담겼을 수도, 아직 안 담겼을 수도 있어요. 잠시 뒤 새로고침해서 확인해 주세요.
        </p>
      )}

      {/*
        담기는 됐는데 그중 몇 개가 **게임에 안 나오는** 경우 — 뜻이 비어 있으면 문제를
        만들 수 없어 `fetchDueGameWords` 가 거른다. 말해 주지 않으면 학습자는
        "왜 이 단어만 안 나오지" 를 영영 알 수 없다. 드문 경우라 조용한 한 줄로 둔다.
      */}
      {unplayable > 0 && (
        <p
          role="status"
          className="m-0 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[12.5px] leading-[1.6] text-[var(--t2)]"
        >
          <b className="tabular-nums text-[var(--t1)]">{unplayable}개</b>는 뜻이 비어 있어 단어장에는
          담겼지만 게임에는 나오지 않아요. 단어장에서 뜻을 채우면 바로 나옵니다.
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {assignments.map((a) => {
          const done = collected.has(a.id)
          const busyHere = busy !== null && busy.id === a.id && busy.scope === scopeOf(a.id)
          return (
            <li
              key={a.id}
              className="flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <p className="m-0 flex items-center gap-2 font-display text-[14px] font-[700] text-[var(--t1)]">
                    <BookOpen size={14} aria-hidden className="text-[var(--t3)]" />
                    {a.title}
                  </p>
                  <p className="m-0 font-body text-[12px] text-[var(--t3)]">
                    {a.className} · {(() => {
                      const r = readReceivedWords(a.words)
                      return r.ok ? `단어 ${r.words.length}개` : '단어 목록 확인 불가'
                    })()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!done && !busyHere) void handleCollect(a)
                  }}
                  // 진행 중에는 disabled 대신 aria-disabled — 초점이 버튼에 남아 결과(오류 · 확인 못 함) 뒤 바로 다시 쓸 수 있다
                  disabled={done}
                  aria-disabled={busyHere || undefined}
                  aria-busy={busyHere || undefined}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--ju)] px-4 font-display text-[13px] font-[600] text-[var(--bg)] transition-all duration-[var(--dur-normal)] hover:brightness-110 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:cursor-default disabled:border-[var(--bd)] disabled:bg-[var(--bg3)] disabled:text-[var(--t2)] aria-disabled:cursor-default aria-disabled:opacity-70 motion-reduce:transition-none"
                >
                  {busyHere ? (
                    <Loader2 size={14} aria-hidden className="animate-spin motion-reduce:animate-none" />
                  ) : done ? (
                    <Check size={14} aria-hidden style={{ color: 'var(--memory-stable)' }} />
                  ) : (
                    <Gwonjeom size={14} aria-hidden />
                  )}
                  {done ? '담았어요' : '단어장에 담기'}
                </button>
              </div>

              {/* 단어는 접지 않고 바로 보여준다 — 담기 전에 무엇인지 알아야 담는다. 24개를 넘으면 「전체 보기」로 나머지까지(T-0234) */}
              {/* key = 과제 id + 단어 목록 — 같은 과제라도 목록이 바뀌면 펼침을 처음(닫힘)으로 되돌린다 */}
              <ReceivedWords key={`${a.id}:${receivedWordsKey(a.words)}`} words={a.words} linkable={linkable} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** 받은 단어 한 행 — 화면에 그리는 형태. 뜻이 없으면 null(뜻 없이 받은 그대로 보인다). */
export interface ReceivedWord {
  w: string
  m: string | null
}

/** 처음에 보이는 수 — 이보다 많으면 「전체 보기」로 펼친다 */
export const RECEIVED_PREVIEW = 24

/**
 * 받은 과제의 단어 목록을 읽는다. 배열이 아니거나 행 하나라도 형식이 어긋나면 `ok:false` —
 * 잘못된 행을 버리고 남은 것을 「전체」라 부르지 않는다. 빈 배열은 형식이 맞는 0개(`ok:true`)다.
 */
export function readReceivedWords(words: unknown): { ok: true; words: ReceivedWord[] } | { ok: false } {
  if (!Array.isArray(words)) return { ok: false }
  const out: ReceivedWord[] = []
  for (const r of words as unknown[]) {
    if (typeof r !== 'object' || r === null) return { ok: false }
    const { w, m } = r as { w?: unknown; m?: unknown }
    if (typeof w !== 'string' || w.trim().length === 0) return { ok: false }
    if (m != null && typeof m !== 'string') return { ok: false }
    out.push({ w, m: typeof m === 'string' && m.trim().length > 0 ? m : null })
  }
  return { ok: true, words: out }
}

/** 영어 낱말 꼴 — 글자로 시작 · 끝나고 사이에 하이픈 · 아포스트로피만(공백 · 숫자 · 기호 없음). */
const ENGLISH_WORD = /^[A-Za-z]+(?:['-][A-Za-z]+)*$/

/**
 * 받은 낱말 → 내 단어장 검색 링크(T-0273). 기존 wordVaultSearchHref 그대로에 `from=/teacher` 복귀만 더한다.
 * 영어 낱말 꼴이 아니면 null(링크 없음). 검색 링크일 뿐 — 저장됨 · 과제 전용 목록 · 복습 기한을 약속하지 않는다.
 */
export function receivedWordVaultHref(word: string): string | null {
  const w = word.trim()
  if (!ENGLISH_WORD.test(w)) return null
  const href = wordVaultSearchHref(w)
  return href ? `${href}&${new URLSearchParams({ from: '/teacher' }).toString()}` : null
}

/**
 * 단어 목록의 결속값 — 목록(순서 · 낱말 · 뜻)이 하나라도 바뀌면 달라진다. 펼침 상태를 이 값에 묶는다.
 * 짧은 문자열 해시(FNV-1a 32bit)라 key 가 목록 길이만큼 길어지지 않는다. 읽을 수 없는 값도 JSON 문자열로 구분한다.
 */
export function receivedWordsKey(words: unknown): string {
  let s: string
  try {
    s = JSON.stringify(words) ?? String(words)
  } catch {
    s = String(words)
  }
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${s.length.toString(36)}-${h.toString(36)}`
}

/** 카드 하나의 단어 — 펼침 상태는 카드마다 따로(과제 id + 목록 결속값으로 key) · 담기 · 기록 · 조회를 부르지 않는다 */
function ReceivedWords({ words, linkable }: { words: unknown; linkable: boolean }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const read = readReceivedWords(words)

  if (!read.ok) {
    return (
      <p role="status" className="m-0 break-keep font-body text-[12.5px] leading-[1.6] text-[var(--t2)]" data-testid="received-words-invalid">
        받은 단어 목록을 확인할 수 없어요 — 저장된 목록의 형식이 맞지 않아요.
      </p>
    )
  }
  if (read.words.length === 0) {
    return (
      <p className="m-0 break-keep font-body text-[12.5px] leading-[1.6] text-[var(--t2)]" data-testid="received-words-empty">
        받은 단어가 없어요.
      </p>
    )
  }
  const more = read.words.length > RECEIVED_PREVIEW
  const shown = open || !more ? read.words : read.words.slice(0, RECEIVED_PREVIEW)
  return (
    <div className="flex flex-col gap-2">
      <ul id={listId} className="flex flex-wrap gap-2" data-testid="received-words">
        {shown.map((w, i) => (
          <li
            key={i}
            data-testid="received-word"
            className="inline-flex max-w-full items-baseline gap-2 break-words rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg2)] py-1 pl-3 pr-2 font-body text-[12.5px] text-[var(--t1)]"
          >
            <span className="min-w-0 break-all">{w.w}</span>
            {w.m && <span className="min-w-0 break-keep text-[11.5px] text-[var(--t3)]">{w.m}</span>}
            {(() => {
              const href = linkable ? receivedWordVaultHref(w.w) : null
              if (!href) return null
              return (
                <Link
                  href={href}
                  // 누르기 전에는 아무것도 요청하지 않는다 — 담기 · 조회 호출 0
                  prefetch={false}
                  data-testid="received-word-vault-link"
                  aria-label={`내 단어장에서 ${w.w.trim()} 찾기`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--r-full)] text-[var(--t2)] hover:bg-[var(--bg)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1"
                >
                  <Search size={14} aria-hidden />
                </Link>
              )
            })()}
          </li>
        ))}
      </ul>
      {more && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((o) => !o)}
          data-testid="received-words-toggle"
          className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--r-md)] px-2 font-display text-[12.5px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1"
        >
          <ChevronDown size={14} aria-hidden className={open ? 'rotate-180' : ''} />
          {open ? '단어 접기' : `전체 ${read.words.length}개 보기 · 외 ${read.words.length - RECEIVED_PREVIEW}개`}
        </button>
      )}
    </div>
  )
}
