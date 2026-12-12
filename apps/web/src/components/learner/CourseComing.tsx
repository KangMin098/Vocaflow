// apps/web/src/components/learner/CourseComing.tsx
//
// 구간별 과정의 「준비 중」 안내(segment-design ⑤-2). 과정 본체가 생기기 전까지 상단 막대의
// 과정 칸이 이 화면으로 온다 — 빈 화면이나 404 대신, 그 구간이 어디로 가는지(도착점 한 줄)와
// **지금 바로 쓸 수 있는 화면**으로 가는 길을 보인다. 수치·효과 약속은 쓰지 않는다.

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { BAND_LABEL, COURSE_BY_BAND, NEXT_BAND } from '@/components/layout/sidebar-config'
import type { AudienceBand } from '@/lib/learner/audience'
import { BAND_RANGE } from '@/lib/learner/ladder-ribbon'

type ComingBand = Exclude<AudienceBand, 'high'>

interface NowLink {
  href: string
  title: string
  body: string
}

/** 구간의 도착점 — 이 과정이 향하는 곳 한 줄. */
const DESTINATION: Record<ComingBand, string> = {
  preschool: '영어 소리에 귀가 익고, 그림을 보며 낱말을 소리로 말해 보는 데까지 갑니다.',
  elementary: '글자와 소리의 규칙을 알고, 처음 보는 낱말도 소리 내어 읽어 보는 데까지 갑니다.',
  middle: '긴 문장을 의미 덩어리로 끊어 읽고, 문장 사이의 연결을 따라가는 데까지 갑니다.',
  general: '여행 · 일 · 시험처럼 내 목적에 맞는 글과 낱말을 골라 이어 가는 데까지 갑니다.',
}

/** 지금 쓸 수 있는 것 — 이미 있는 화면만. */
const USE_NOW: Record<ComingBand, NowLink[]> = {
  preschool: [
    { href: '/library/books', title: '그림책', body: '그림과 함께 읽는 책을 골라요.' },
    { href: '/hub', title: '오늘', body: '오늘 할 것 하나부터.' },
  ],
  elementary: [
    { href: '/library/vocab', title: '단어장', body: '자주 보는 낱말 묶음을 골라요.' },
    { href: '/practice', title: '연습', body: '모은 낱말을 방식을 골라 익혀요.' },
    { href: '/diagnostic', title: '단계 점검', body: '5분이면 지금 칸이 나와요.' },
  ],
  middle: [
    { href: '/library/scripts', title: '짧은 글', body: '한 번에 읽히는 길이의 글을 골라요.' },
    { href: '/scriptquiz', title: 'ScriptQuiz', body: '읽던 본문으로 돌아가 문항으로 확인해요.' },
    { href: '/diagnostic', title: '단계 점검', body: '5분이면 지금 칸이 나와요.' },
  ],
  general: [
    { href: '/library', title: '서재', body: '도서 · 짧은 글 · 단어장 · 교재를 골라요.' },
    { href: '/practice', title: '연습', body: '모은 낱말을 방식을 골라 익혀요.' },
    { href: '/dictate', title: '받아쓰기', body: '들은 것을 통째로 다시 써 봐요.' },
  ],
}

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

export function CourseComing({ band }: { band: ComingBand }) {
  const course = COURSE_BY_BAND[band]
  const [from, to] = BAND_RANGE[band]
  const next = NEXT_BAND[band]
  const nextCourse = next ? COURSE_BY_BAND[next] : null
  return (
    <section
      aria-labelledby="course-coming-title"
      className="mx-auto w-full max-w-[880px] px-4 py-10 lg:px-10"
    >
      <p className="break-keep font-mono text-[11px] font-[700] uppercase tracking-[0.07em] text-[var(--t2)]">
        {BAND_LABEL[band]} 과정 · V{from}~V{to}
      </p>
      <h1
        id="course-coming-title"
        className="mt-2 break-keep font-display text-[30px] font-[600] leading-tight text-[var(--ju)]"
      >
        {course.label}
        <span className="ml-3 inline-flex translate-y-[-4px] items-center rounded-full border border-[var(--bd)] px-2.5 py-0.5 align-middle font-display text-[13px] font-[600] text-[var(--t2)]">
          준비 중
        </span>
      </h1>
      <p className="mt-4 max-w-[52ch] break-keep font-body text-[16px] leading-relaxed text-[var(--t1)]">
        {DESTINATION[band]}
      </p>

      <h2 className="mt-10 break-keep font-display text-[15px] font-[700] text-[var(--ju)]">
        지금 쓸 수 있는 것
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {USE_NOW[band].map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className={`flex min-h-[64px] items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 transition-colors duration-[var(--dur-quick)] hover:bg-[var(--bg2)] ${FOCUS}`}
            >
              <span className="min-w-0">
                <span className="block break-keep font-display text-[15px] font-[600] text-[var(--ju)]">
                  {l.title}
                </span>
                <span className="mt-0.5 block break-keep font-body text-[13px] text-[var(--t2)]">
                  {l.body}
                </span>
              </span>
              <ArrowRight size={16} aria-hidden className="shrink-0 text-[var(--t2)]" />
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link
          href="/curriculum"
          className={`inline-flex min-h-[44px] items-center gap-1 break-keep rounded-full px-2 font-display text-[14px] font-[700] text-[var(--p)] underline-offset-4 hover:underline ${FOCUS}`}
        >
          사다리 지도에서 이 구간 보기 <span aria-hidden>→</span>
        </Link>
        {nextCourse && next && (
          <Link
            href={nextCourse.href}
            className={`inline-flex min-h-[44px] items-center gap-1 break-keep rounded-full px-2 font-display text-[14px] font-[600] text-[var(--ju)] underline-offset-4 hover:underline ${FOCUS}`}
          >
            다음 구간 · {BAND_LABEL[next]} {nextCourse.label} <span aria-hidden>→</span>
          </Link>
        )}
      </div>
    </section>
  )
}
