// apps/web/src/app/(main)/flashcard/FlashcardHubClient.tsx
//
// Flashcard 허브 표시부 — 세션 길이 선택만 클라이언트 상태로 갖는다.
// 데이터는 전부 page.tsx(서버)가 실측해서 넘긴다. 이 파일에는 학습 데이터 상수가 없어야 한다.
//
// 길이를 바꾸면 큐 분포도 같이 바뀐다 — bucketsOf(words, limit) 를 다시 계산하기 때문에
// 화면의 분포는 항상 "지금 시작하면 담길 카드" 와 같다. (자세한 이유는 session-queue.ts 주석)

'use client'

import { Layers } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { TodayQueue } from '@/components/hub/TodayQueue'
import { editorialModuleArtwork } from '@/lib/design/editorial-art'
import { bucketsOf, overdueOf, type SessionQueue } from '@/lib/learner/session-queue'


/** 세션 길이 후보 — 세션에 담긴 것보다 많은 길이는 제안하지 않는다(없는 카드를 약속하지 않게). */
const LENGTH_STEPS = [10, 20, 30] as const

/** '전체' 선택값 — 쿼리스트링에 limit 을 붙이지 않는다는 뜻. */
const ALL = 'all'

export function FlashcardHubClient({ queue, streak }: { queue: SessionQueue; streak: number | null }) {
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

  const note = empty
    ? '단어장에 단어를 추가하면 여기에 복습 카드가 채워져요'
    : !totalKnown
      ? '복습이 급한 것부터 담았어요'
      : queue.capped
        ? `내 단어 ${queue.vocabTotal}개 중 복습이 급한 것부터 담았어요`
        : `내 단어 ${queue.vocabTotal}개를 급한 순서로 담았어요`
  const art = editorialModuleArtwork('tile-flashcard')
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
        className="grid items-center gap-8 rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)] p-6 shadow-[var(--sh-xs)] md:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12 lg:p-10"
      >
        <CardStage words={queue.words.slice(0, 3).map((w) => w.word)} art={art} />

        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <p className="inline-flex items-center gap-2 font-display text-[length:var(--fs-13)] font-[700] text-[var(--t2)]">
              <Layers size={15} aria-hidden strokeWidth={2.25} />
              Flashcard
            </p>
            <h1 className="mt-2 break-keep font-editorial text-[length:var(--fs-32)] font-[700] leading-tight text-[var(--t1)]">
              복습 카드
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
                      on ? 'border-[var(--t1)] bg-[var(--t1)] text-[var(--bg)]' : 'border-[var(--bd)] text-[var(--t2)] hover:border-[var(--t1)]'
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
                <span className={s.emphasis ? 'text-[length:var(--fs-24)] font-[800] text-[var(--t1)]' : 'text-[length:var(--fs-20)] font-[700] text-[var(--t1)]'}>
                  {s.value}
                  {s.unit && <span className="ml-0.5 text-[length:var(--fs-13)] font-[600] text-[var(--t2)]">{s.unit}</span>}
                </span>
              </li>
            ))}
          </ul>

          {/* 제거한 단어장 선택기가 하던 약속(자료를 골라 학습)은 자료 화면에 있다 — 링크로 남긴다. */}
          <p className="break-keep font-body text-[length:var(--fs-13)] leading-relaxed text-[var(--t2)]">
            특정 도서·챕터·단어장으로 학습하려면{' '}
            <Link href="/text" className="font-[600] text-[var(--t1)] underline decoration-dotted">
              내 자료
            </Link>
            에서 그 자료를 열고 카드로 들어오세요.
          </p>
        </div>
      </section>

      <TodayQueue
        buckets={buckets}
        totalLabel={empty ? '0개' : totalKnown ? `내 단어 ${queue.vocabTotal}개 중 ${sessionSize}장` : `${sessionSize}장`}
      />
    </div>
  )
}

/**
 * 카드 무대 — 이번 세션에서 먼저 만날 카드를 실제 크기에 가깝게 세운다. 앞 장은 단어만(뜻은 가린다 — 회상 전 정답 노출 금지),
 * 뒤 두 장은 모서리만 겹친다. 승인된 v5 장면(§0 삽화 행)을 무대 바닥에 옅게 깐다 — 그림체를 새로 정하지 않는다(P5).
 */
function CardStage({ words, art }: { words: string[]; art: string | undefined }) {
  return (
    <div className="relative flex min-h-[300px] flex-col items-center justify-center gap-6 overflow-hidden rounded-[var(--r-lg)] bg-[var(--bg2)] px-6 py-10 md:min-h-[360px] lg:min-h-[460px] lg:flex-row lg:items-end lg:justify-between lg:px-10">
      {art && (
        <Image
          src={art}
          alt=""
          width={1536}
          height={1024}
          sizes="(min-width: 1024px) 260px, 56vw"
          // 장면은 카드와 겹치지 않는 온전한 그림이다 — 겹치면 잘린 기계로 읽혔다(4회차 3인 채점 공통).
          className="pointer-events-none order-2 h-auto w-[56%] max-w-[260px] select-none lg:w-[34%]"
        />
      )}
      {words.length === 0 ? (
        <p className="relative break-keep text-center font-body text-[length:var(--fs-17)] text-[var(--t2)]">단어를 담으면 첫 카드가 여기에 놓여요</p>
      ) : (
        <div className="relative order-1 w-full max-w-[420px] lg:mb-6">
          <div aria-hidden className="relative aspect-[5/3] w-full">
            {words.slice(1).map((_, i) => (
              <span
                key={i}
                className="absolute inset-0 rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)]"
                style={{ transform: `translate(${(i + 1) * 12}px, ${(i + 1) * -10}px) rotate(${(i + 1) * 2}deg)`, zIndex: 1 - i }}
              />
            ))}
            <span className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-3 rounded-[var(--r-xl)] border-2 border-[var(--p)] bg-[var(--bg)] shadow-[var(--sh-md)]">
              <span lang="en" className="font-english text-[length:var(--fs-44)] font-[600] leading-none text-[var(--t1)]">
                {words[0]}
              </span>
              <span className="font-body text-[length:var(--fs-13)] text-[var(--t2)]">뜻을 떠올린 뒤 뒤집어요</span>
            </span>
          </div>
          <p className="mt-5 text-center font-body text-[length:var(--fs-15)] text-[var(--t2)]">
            첫 카드 · <span lang="en" className="font-english font-[600] text-[var(--t1)]">{words[0]}</span>
          </p>
        </div>
      )}
    </div>
  )
}
