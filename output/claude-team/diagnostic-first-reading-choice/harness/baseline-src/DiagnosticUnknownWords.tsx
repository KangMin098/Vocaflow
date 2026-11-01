// apps/web/src/components/diagnostic/DiagnosticUnknownWords.tsx
//
// 진단 결과 — 이번 진단에서 내가 「모릅니다」를 고른 단어(T-0332).
// - 목록은 **이번 결과를 만든 문항 · 응답 묶음** 하나에서만 나온다(question_id 정확 일치 · knew === false). 추론 · 보정 없음.
// - 내 자기 응답이다 — 정답 · 오답 · 숙달 · 측정된 실력이라고 말하지 않는다.
// - 단어마다 기존 WordVault 검색 링크(wordVaultSearchHref)만 준다. 담기 · 이미 있음 · 사전 항목을 약속하지 않고, 펼치기 · 고르기에 네트워크가 없다.
// - 펼침은 결과 묶음(sourceKey)에 묶인다 — 새 진단 결과가 오면 접힌 채로 시작하고, 같은 결과를 다시 그리면 유지한다.

'use client'

import { useState } from 'react'

import { wordVaultSearchHref } from '@/lib/dictation/word-vault-link'

export interface UnknownWord {
  word: string
  href: string
}

/** ok:false = 문항 · 응답 묶음을 읽을 수 없다 — 개수를 짐작해 말하지 않는다. */
export type UnknownWordsView = { ok: true; words: UnknownWord[] } | { ok: false }

const idOf = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

/**
 * 문항 순서대로 「모릅니다」 응답의 낱말을 모은다.
 * - 빈 · 없는 ID 는 버린다. 같은 ID 문항이 둘 이상이면(어느 낱말인지 모호) 그 ID 는 뺀다.
 * - 같은 문항의 응답이 서로 다르면(알아요 · 모릅니다) 그 ID 는 뺀다. 같은 값의 중복 응답은 하나로 본다.
 * - 화면에 보일 표면(앞뒤 공백 제거)이 같으면 처음 것 하나만 남긴다. 검색 경로를 못 만드는 표면(빈 낱말)은 버린다.
 * - 모은 낱말이 없을 때 빈 목록(ok)은 모든 문항이 모호하지 않은 「알아요」일 때만 — 그 밖에는 ok:false.
 */
export function selfReportedUnknownWords(questions: unknown, responses: unknown): UnknownWordsView {
  if (!Array.isArray(questions) || !Array.isArray(responses) || questions.length === 0 || responses.length === 0) return { ok: false }

  const qCount = new Map<string, number>()
  for (const q of questions) {
    const id = idOf((q as { id?: unknown } | null)?.id)
    if (id) qCount.set(id, (qCount.get(id) ?? 0) + 1)
  }
  const answers = new Map<string, Set<boolean>>()
  for (const r of responses) {
    const id = idOf((r as { question_id?: unknown } | null)?.question_id)
    const knew = (r as { knew?: unknown } | null)?.knew
    if (!id || typeof knew !== 'boolean') continue
    const set = answers.get(id) ?? new Set<boolean>()
    set.add(knew)
    answers.set(id, set)
  }

  const seen = new Set<string>()
  const words: UnknownWord[] = []
  for (const q of questions) {
    const id = idOf((q as { id?: unknown } | null)?.id)
    if (!id || qCount.get(id) !== 1) continue
    const a = answers.get(id)
    if (!a || a.size !== 1 || !a.has(false)) continue
    const raw = (q as { word?: unknown }).word
    if (typeof raw !== 'string') continue
    const word = raw.trim()
    const href = wordVaultSearchHref(word)
    if (!href || seen.has(word)) continue
    seen.add(word)
    words.push({ word, href })
  }
  if (words.length > 0) return { ok: true, words }
  // 「없어요」는 모든 문항이 유효 · 단일 ID · 빈 아닌 낱말이고 응답이 모호하지 않게 「알아요」뿐일 때만 —
  //   빠진 · 엉뚱한 · 깨진 · 서로 다른 응답 때문에 비었으면 「모두 앎」으로 말하지 않는다
  const allKnown = questions.every((q) => {
    const id = idOf((q as { id?: unknown } | null)?.id)
    const raw = (q as { word?: unknown } | null)?.word
    const a = id ? answers.get(id) : undefined
    return !!id && qCount.get(id) === 1 && typeof raw === 'string' && !!raw.trim() && !!a && a.size === 1 && a.has(true)
  })
  return allKnown ? { ok: true, words: [] } : { ok: false }
}

/** 펼친 목록 — 문항 순서 그대로, 낱말마다 내 단어장 검색 링크 하나. */
export function UnknownWordList({ id, words }: { id: string; words: UnknownWord[] }) {
  return (
    <div id={id}>
      <ul className="mt-3 flex flex-col gap-2">
        {words.map((w) => (
          <li key={w.word}>
            <a
              href={w.href}
              className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-2 transition-colors hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            >
              <span lang="en" className="min-w-0 break-all font-editorial text-[16px] text-[var(--t1)]">
                {w.word}
              </span>
              <span className="shrink-0 break-keep font-display text-[12px] font-[600] text-[var(--p)]">내 단어장에서 찾기</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 break-keep font-body text-[12px] text-[var(--t2)]">
        검색만 해요 — 단어장에 담지 않고, 이미 있는지는 단어장 화면에서 확인돼요.
      </p>
    </div>
  )
}

export function DiagnosticUnknownWords({
  sourceKey,
  questions,
  responses,
}: {
  /** 이번 결과 묶음의 식별 — 바뀌면 펼침을 버린다 */
  sourceKey: number
  questions: unknown
  responses: unknown
}) {
  // 펼친 결과 묶음 — 지금 묶음과 같을 때만 펼친 것으로 본다(새 결과에 옛 펼침이 한 번도 붙지 않는다)
  const [openFor, setOpenFor] = useState<number | null>(null)
  const open = openFor === sourceKey
  const view = selfReportedUnknownWords(questions, responses)
  const listId = `diag-unknown-list-${sourceKey}`

  return (
    <section aria-labelledby="diag-unknown-h" className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]" data-testid="diag-unknown">
      <h2 id="diag-unknown-h" className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">
        내가 모른다고 답한 단어
      </h2>
      <p className="mt-1 break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">
        이번 진단에서 「모릅니다」를 고른 내 응답이에요. 정답 · 오답이나 측정된 실력이 아니에요.
      </p>
      {!view.ok ? (
        <p className="mt-3 break-keep font-body text-[13px] text-[var(--t2)]">응답 기록을 확인할 수 없어 단어를 보여 드리지 않아요.</p>
      ) : view.words.length === 0 ? (
        <p className="mt-3 break-keep font-body text-[13px] text-[var(--t2)]">이번 진단에서 「모릅니다」로 답한 단어가 없어요.</p>
      ) : (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpenFor(open ? null : sourceKey)}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            data-testid="diag-unknown-toggle"
          >
            <span className="break-keep">{open ? `${view.words.length}개 단어 접기` : `${view.words.length}개 단어 보기`}</span>
          </button>
          {open && <UnknownWordList id={listId} words={view.words} />}
        </>
      )}
    </section>
  )
}
