// apps/web/src/app/(main)/flashcard/FlashcardHubClient.tsx
//
// Flashcard 허브 표시부 — 세션 길이 선택만 클라이언트 상태로 갖는다.
// 데이터는 전부 page.tsx(서버)가 실측해서 넘긴다. 이 파일에는 학습 데이터 상수가 없어야 한다.
//
// 길이를 바꾸면 큐 분포도 같이 바뀐다 — bucketsOf(words, limit) 를 다시 계산하기 때문에
// 화면의 분포는 항상 "지금 시작하면 담길 카드" 와 같다. (자세한 이유는 session-queue.ts 주석)

'use client'

import { Layers, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { MEMORY_LABEL } from '@/lib/framework/memory-labels'
import { bucketsOf, overdueOf, type QueuedWord, type SessionQueue } from '@/lib/learner/session-queue'


/** 세션 길이 후보 — 세션에 담긴 것보다 많은 길이는 제안하지 않는다(없는 카드를 약속하지 않게). */
const LENGTH_STEPS = [10, 20, 30] as const

/** '전체' 선택값 — 쿼리스트링에 limit 을 붙이지 않는다는 뜻. */
const ALL = 'all'

/** 아래 세션 카드 미리보기 칸 수 — 20칸 전부는 표처럼 길었다(13회차 3인 공통). 두 줄(5×2)에서 하나는 「+N장」. */
const DECK_PREVIEW = 9

export interface FirstCard {
  pos: string | null
  example: string | null
}

export function FlashcardHubClient({
  queue,
  streak,
  firstCard = null,
}: {
  queue: SessionQueue
  streak: number | null
  firstCard?: FirstCard | null
}) {
  const total = queue.words.length
  const steps = useMemo(() => LENGTH_STEPS.filter((n) => n < total), [total])
  // 기본은 20장 — 있으면 그것, 없으면 전체. (Cognitive Load: 한 번에 20장이 기존 권장값)
  const [length, setLength] = useState<string>(steps.includes(20) ? '20' : ALL)

  const limit = length === ALL ? undefined : Number(length)
  const buckets = useMemo(() => bucketsOf(queue.words, limit), [queue.words, limit])
  const sessionSize = limit === undefined ? total : Math.min(limit, total)
  const overdue = useMemo(() => overdueOf(queue.words, limit), [queue.words, limit])

  const empty = total === 0
  // 전체 단어 수를 세지 못했으면(vocabTotalKnown=false) 「내 단어 N개」를 말하지 않는다 — N 은 담은 수일 뿐이다(T-0511)
  const totalKnown = queue.vocabTotalKnown !== false
  const href = limit === undefined ? '/flashcard/play' : `/flashcard/play?limit=${limit}`

  // 세션이 전부 새 단어인데 「복습이 급한 것부터」라고 말하면 거짓이다(2026-12-14 12회차 3인 공통 1순위 — 문구와 내용 불일치).
  const allNew = queue.words.slice(0, sessionSize).every((w) => w.state === 'new')
  const order = allNew ? '새 단어부터' : '복습이 급한 것부터'
  const mixedStates = new Set(queue.words.slice(0, sessionSize).map((w) => w.state)).size > 1
  const note = empty
    ? '단어장에 단어를 추가하면 여기에 복습 카드가 채워져요'
    : !totalKnown
      ? `${order} 담았어요`
      : queue.capped
        ? `내 단어 ${queue.vocabTotal}개 중 ${order} 담았어요`
        : allNew
          ? `내 단어 ${queue.vocabTotal}개를 새 단어부터 담았어요`
          : `내 단어 ${queue.vocabTotal}개를 급한 순서로 담았어요`
  const stats: { label: string; value: number | string; unit: string; emphasis?: boolean }[] = [
    // 지표 라벨은 메뉴 이름이 아니라 안내 문구다 — 라벨과 단위는 같은 언어로 간다(2026-12-14 3인 채점).
    { label: '이번 세션', value: sessionSize, unit: '장', emphasis: true },
    { label: '기한 지남', value: overdue, unit: '개' },
    // 모름(null)은 0 으로 그리지 않는다 — '—' 가 「확인하지 못함 · 기록 없음」을 정확히 말한다(T-0432)
    { label: '연속', value: streak ?? '—', unit: streak == null ? '' : '일' },
  ]

  // 골격(2026-12-14 4회차 · DESIGN.md §0 첫 화면 행) — 카드 앱의 주인공은 카드다. 왼쪽 큰 카드 한 장이 화면의 초점이고,
  // 오른쪽 한 기둥에 제목 · 길이 · 시작 · 지표를 모은다. 큐 분포는 그 아래 한 판으로 내려간다.
  // 글자·색만 다듬은 2·3회차는 3인 평균 4.93 에서 멈췄다(docs/design/compare/platform-benchmark.md §6).
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <section
        aria-label="복습 카드"
        className="grid items-center gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14"
      >
        <CardStage words={queue.words.slice(0, 3)} total={sessionSize} detail={firstCard} />

        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <p className="inline-flex items-center gap-2 font-display text-[length:var(--fs-13)] font-[700] text-[var(--t2)]">
              <Layers size={15} aria-hidden strokeWidth={2.25} />
              Flashcard
            </p>
            <h1 className="mt-2 break-keep font-editorial text-[length:var(--fs-32)] font-[700] leading-tight text-[var(--t1)]">
              {allNew && !empty ? '새 단어 카드' : '복습 카드'}
            </h1>
            <p className="mt-2 break-keep font-body text-[length:var(--fs-17)] leading-relaxed text-[var(--t2)]">{note}</p>
          </div>

          {steps.length > 0 && (
            <fieldset className="flex flex-wrap items-center gap-2">
              <legend className="mb-2 font-display text-[length:var(--fs-13)] font-[700] text-[var(--t2)]">한 번에 몇 장</legend>
              {[...steps.map((n) => ({ value: String(n), label: `${n}장` })), { value: ALL, label: `전체 ${total}장` }].map((o) => {
                const on = o.value === length
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setLength(o.value)}
                    className={`inline-flex min-h-11 items-center rounded-full border px-4 font-display text-[length:var(--fs-15)] font-[600] transition-colors duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 ${
                      on ? 'border-[var(--p)] bg-[var(--p-light)] font-[700] text-[var(--t1)]' : 'border-[var(--bd)] text-[var(--t2)] hover:border-[var(--t1)]'
                    }`}
                  >
                    {o.label}
                  </button>
                )
              })}
            </fieldset>
          )}

          {empty ? (
            <p className="font-body text-[length:var(--fs-15)] text-[var(--t2)]">복습할 단어가 아직 없어요</p>
          ) : (
            <Link
              href={href}
              // 행동 색은 하나 — 보라 채움이 이 화면의 주 행동이다(DESIGN.md §0 색 행)
              className="inline-flex min-h-14 w-full items-center justify-center rounded-[var(--r-md)] bg-[var(--p)] px-6 font-display text-[length:var(--fs-20)] font-[700] text-[var(--on-p)] shadow-[var(--sh-sm)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
            >
              {sessionSize}장 시작하기
            </Link>
          )}

          <ul aria-label="이번 세션 지표" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--bd)] pt-4">
            {stats.map((s) => (
              <li key={s.label} data-hero-stat={s.label} className="inline-flex items-baseline gap-1.5 font-display tabular-nums">
                <span className="text-[length:var(--fs-15)] font-[700] text-[var(--t2)]">{s.label}</span>
                {/* 0 이 큰 먹 글자로 서 있으면 첫인상이 「못 한 것」이 된다(10~12회차 3인 공통) — 값은 그대로 말하되 무게를 낮춘다. */}
                <span
                  className={
                    s.emphasis
                      ? 'text-[length:var(--fs-24)] font-[800] text-[var(--t1)]'
                      : s.value === 0 || s.value === '—'
                        ? 'text-[length:var(--fs-17)] font-[600] text-[var(--t3)]'
                        : 'text-[length:var(--fs-20)] font-[700] text-[var(--t1)]'
                  }
                >
                  {s.value}
                  {s.unit && <span className="ml-0.5 text-[length:var(--fs-13)] font-[600] text-[var(--t2)]">{s.unit}</span>}
                </span>
              </li>
            ))}
          </ul>

          {/* 큐 요약 — 아래 따로 있던 「오늘의 큐」 판은 위 지표를 되풀이했다(9회차 3인 공통 1순위). 상태별 수와 먼저 만날 단어를 한 줄로. */}
          {/* 한 상태뿐이면 위 문구와 같은 말이다 — 섞였거나 비었을 때만 보인다(15회차). */}
          {(mixedStates || empty) && (
          <div aria-label="이번 세션 구성" className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-display text-[length:var(--fs-15)] font-[600] text-[var(--t1)]">
                {buckets.filter((b) => b.count > 0).map((b) => (
                  <span key={b.kind} className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(--memory-${b.kind})` }} />
                    {MEMORY_LABEL[b.kind].label} <span className="tabular-nums">{b.count}</span>
                  </span>
                ))}
              </p>
              <p className="font-body text-[length:var(--fs-13)] text-[var(--t2)]">
                {empty ? '0개' : totalKnown ? `내 단어 ${queue.vocabTotal}개 중 ${sessionSize}장` : `${sessionSize}장`}
              </p>
            </div>
          </div>
          )}

          {/* 제거한 단어장 선택기가 하던 약속(자료를 골라 학습)은 자료 화면에 있다 — 링크 한 줄로 남긴다. */}
          <Link href="/text" className="self-start font-display text-[length:var(--fs-15)] font-[600] text-[var(--t2)] underline decoration-dotted underline-offset-4 hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
            도서·단어장에서 골라 학습하기 →
          </Link>
        </div>
      </section>

      {/* 아래 3분의 1이 비어 미완성으로 읽혔다(2026-12-14 11회차 3인 공통 1순위) — 이번 세션에 담긴 카드 전부를 펼쳐 둔다.
          뜻은 일부러 보이지 않는다 — 시작 전에 뜻을 보여 주면 세션의 인출(능동 회상)이 재인으로 바뀐다. */}
      {sessionSize > 0 && (
        <section aria-labelledby="fc-deck-title" className="border-t border-[var(--bd)] pt-6">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="fc-deck-title" className="break-keep font-display text-[length:var(--fs-17)] font-[700] text-[var(--t1)]">
              이번 세션 카드 {Math.min(sessionSize, queue.words.length)}장
            </h2>
            <span className="break-keep font-body text-[length:var(--fs-15)] text-[var(--t2)]">뜻은 카드를 뒤집을 때 나와요</span>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {queue.words.slice(0, Math.min(sessionSize, DECK_PREVIEW)).map((w, i) => (
              <li
                key={`${w.word}-${i}`}
                className="flex min-h-12 items-center gap-2.5 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3.5"
              >
                {/* 모든 칸이 같은 상태면 점은 정보가 없다(12회차 3인 공통) — 상태가 섞일 때만 찍는다. */}
                {mixedStates && (
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `var(--memory-${w.state})` }} />
                )}
                <span lang="en" className="min-w-0 truncate font-english text-[length:var(--fs-17)] font-[600] text-[var(--t1)]">
                  {w.word}
                </span>
                <span className="sr-only">{MEMORY_LABEL[w.state].label}</span>
              </li>
            ))}
            {sessionSize > DECK_PREVIEW && (
              <li className="flex min-h-12 items-center justify-center rounded-[var(--r-md)] border border-dashed border-[var(--bd)] px-3.5 font-display text-[length:var(--fs-15)] font-[700] text-[var(--t2)]">
                +{Math.min(sessionSize, queue.words.length) - DECK_PREVIEW}장
              </li>
            )}
          </ul>
        </section>
      )}

    </div>
  )
}

/**
 * 카드 무대 — 이번 세션에서 먼저 만날 카드를 실제 크기에 가깝게 세운다. 앞 장은 단어만(뜻은 가린다 — 회상 전 정답 노출 금지),
 * 뒤 두 장은 모서리만 겹친다. 장면 그림은 두지 않는다 — 5회차 3인 모두 「카드 학습과 무관한 장식」으로 읽었다. 카드 더미 자체가 그림이다.
 */
function CardStage({ words, total, detail }: { words: QueuedWord[]; total: number; detail: FirstCard | null }) {
  const first = words[0]
  return (
    <div className="relative flex min-h-[300px] flex-col items-center justify-center px-2 py-8 md:min-h-[360px] lg:min-h-[400px]">
      {/* 무대 원화(ChatGPT 생성 원본 · 2026-12-15) — 장식이라 읽기 순서에서 뺀다. 카드가 주인공이므로 옅게 깐다. */}
      <img
        src="/art/flashcard-hero.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full rounded-[var(--r-xl)] object-cover object-left opacity-80"
      />
      {!first ? (
        <p className="relative break-keep text-center font-body text-[length:var(--fs-17)] text-[var(--t2)]">단어를 담으면 첫 카드가 여기에 놓여요</p>
      ) : (
        <div className="relative w-full max-w-[430px] md:ml-auto md:mr-6">
          <div className="relative aspect-[5/3] w-full">
            {words.slice(1).map((_, i) => (
              <span
                key={i}
                aria-hidden
                className="absolute inset-0 rounded-[var(--r-xl)] bg-[var(--bg3)] shadow-[var(--sh-sm)]"
                style={{ transform: `translate(${(i + 1) * 10}px, ${(i + 1) * -10}px) rotate(${(i + 1) * 1.2}deg)`, zIndex: 1 - i }}
              />
            ))}
            {/* 앞 장 = 실제 카드의 앞면. 뜻은 가린다(회상 전 정답 노출 금지) — 대신 이 카드의 기억 상태와 순서를 말한다. */}
            <div className="absolute inset-0 z-[2] flex flex-col rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)] px-7 py-6 shadow-[var(--sh-lg)]">
              <div className="flex items-center justify-between font-display text-[length:var(--fs-13)] font-[700] text-[var(--t2)]">
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(--memory-${first.state})` }} />
                  {MEMORY_LABEL[first.state].label}
                </span>
                <span className="tabular-nums">1 / {total}</span>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-3">
                <span lang="en" className="font-english text-[length:var(--fs-44)] font-[600] leading-none text-[var(--t1)]">
                  {first.word}
                </span>
                {detail?.pos && (
                  <span className="font-english text-[length:var(--fs-15)] italic text-[var(--t2)]">{detail.pos}</span>
                )}
                {/* 예문은 단어 자리를 비워 보여 준다 — 뜻을 말하지 않고 맥락만 준다(앞면이 인출 단서로 남는다). */}
                {detail?.example ? (
                  <span lang="en" className="max-w-[420px] text-center font-english text-[length:var(--fs-17)] leading-snug text-[var(--t2)]">
                    {blankOut(detail.example, first.word)}
                  </span>
                ) : (
                  <span className="font-body text-[length:var(--fs-15)] text-[var(--t2)]">뜻을 떠올린 뒤 뒤집어요</span>
                )}
              </div>
              <span className="inline-flex items-center justify-center gap-1.5 self-center font-display text-[length:var(--fs-13)] font-[600] text-[var(--t2)]">
                <RotateCcw size={14} aria-hidden strokeWidth={2.25} />
                뒤집으면 뜻
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** 예문 속 표제어(와 흔한 굴절형)를 밑줄 칸으로 바꾼다. 못 찾으면 예문 그대로 — 지어내지 않는다. */
export function blankOut(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`\\b${escaped}(s|es|ed|d|ing)?\\b`, 'gi')
  return sentence.replace(re, '_____')
}
