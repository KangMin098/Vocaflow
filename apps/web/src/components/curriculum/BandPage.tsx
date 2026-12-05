// apps/web/src/components/curriculum/BandPage.tsx
// @form: 사다리 — 이 구간의 범위만 진하게 남긴 작은 지도(LadderMap compact)
//
// 구간 페이지 본체(구간 설계 ⑥-2) — /for/preschool · elementary · middle · high · adult 다섯 라우트가 이것을 그린다.
// 라우트를 정적 다섯 개로 둔 이유: sitemap 회귀가 공개 동적 라우트를 따로 다루기 때문이고, 구간은 닫힌 다섯이다.
// 순서: 영상 자리(정지 장면 + 「영상 준비 중」) → 도착점 한 줄 → 지도의 범위 → 과정의 스텝 → 서가의 실제 책 → 다음 구간 → 시작하기.
// 도착점·스텝은 DB 의 칸 이름(capability_name_ko)으로만 말한다 — 효과 주장(기간·등급)을 하지 않는다.
// 과정 화면은 고등(Cast · /csat)만 있다. 나머지는 「준비 중」.

import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'

import { BandLink, CurriculumViewBeacon } from '@/components/curriculum/CurriculumTrack'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { WRAP } from '@/components/marketing/sections'
import { bandBySlug, nextBand, shelfRange, type BandSlug } from '@/lib/curriculum/bands'
import { loadBandShelf, loadCurriculum, type CurriculumData, type ShelfBook } from '@/lib/curriculum/load'
import { loadMyPosition } from '@/lib/curriculum/my-position'
import { createAdminClient } from '@/lib/supabase/admin'

const STILL: Record<BandSlug, string> = {
  preschool: '/illustrations/tines/scene-listen-v5.png',
  elementary: '/illustrations/tines/scene-recall-v5.png',
  middle: '/illustrations/tines/scene-reason-v5.png',
  high: '/illustrations/tines/scene-journey-v5.png',
  adult: '/illustrations/tines/scene-library-v5.png',
}

export function bandMetadata(slug: BandSlug): Metadata {
  const def = bandBySlug(slug)
  if (!def) return { title: '구간' }
  return {
    title: `${def.label} — 커리큘럼`,
    description: `${def.label} 구간이 서는 칸(V${def.min}~V${def.max})과 지금 준비된 자료.`,
    alternates: { canonical: `/for/${def.slug}` },
  }
}

const H2 = 'break-keep font-display text-[22px] font-[600] text-[var(--t1)]'
const SECTION = 'mt-12 border-t border-[var(--bd)] pt-8'

export async function BandPage({ slug }: { slug: BandSlug }) {
  const def = bandBySlug(slug)
  if (!def) notFound()
  const range = shelfRange(def)
  let db: ReturnType<typeof createAdminClient> | null = null
  try {
    db = createAdminClient()
  } catch {
    db = null
  }
  const empty: CurriculumData = { rungs: [], supplyAvailable: false, levelsAvailable: false }
  const [data, shelf, my] = await Promise.all([
    db ? loadCurriculum(db) : Promise.resolve(empty),
    db ? loadBandShelf(db, range.min, range.max, 8) : Promise.resolve<ShelfBook[] | null>(null),
    loadMyPosition(),
  ])
  const destination = def.typical ? data.rungs.find((r) => r.level === def.typical!.max) ?? null : null
  const steps = data.rungs.filter((r) => r.level >= range.min && r.level <= range.max)
  const next = nextBand(def.band)

  return (
    <div className={`${WRAP} py-10 lg:py-14`}>
      <CurriculumViewBeacon page="band" band={def.band} signedIn={!!my?.signedIn} />

      {/* 영상 자리 — 정지 장면 */}
      <figure className="relative aspect-[16/7] w-full overflow-hidden rounded-[var(--r-lg,12px)] bg-[var(--bg2)]">
        <Image src={STILL[def.slug]} alt="" fill sizes="(min-width: 1360px) 1280px, 100vw" className="object-cover" priority />
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-[var(--bg)] px-3 py-1 font-display text-[12px] font-[600] text-[var(--t1)]">
          영상 준비 중
        </figcaption>
      </figure>

      <header className="mt-8 max-w-[46rem]">
        <p className="font-display text-[14px] font-[700] text-[var(--ju)]">
          {def.label} · V{def.min}~V{def.max}
        </p>
        <h1 className="mt-3 break-keep font-display text-[32px] font-[500] leading-[1.15] text-[var(--t1)] md:text-[44px]">
          {destination?.capability
            ? `흔히 닿는 칸 — V${destination.level} ${destination.capability}`
            : def.typical
              ? '도착점 준비 중'
              : '정해진 끝 칸 없이, 목적에 맞는 칸까지'}
        </h1>
      </header>

      <section aria-labelledby="band-map" className={SECTION}>
        <h2 id="band-map" className={H2}>지도에서 이 구간</h2>
        <div className="mt-5 max-w-[42rem]">
          {data.rungs.length === 0 ? (
            <p className="font-body text-[14px] text-[var(--t2)]">지도를 불러오지 못했어요.</p>
          ) : (
            <LadderMap rungs={data.rungs} supplyAvailable={data.supplyAvailable} mode="compact" focusBand={def.slug} from="band" my={my && my.level !== null ? my : null} />
          )}
        </div>
      </section>

      <section aria-labelledby="band-course" className={SECTION}>
        <h2 id="band-course" className={H2}>과정의 스텝</h2>
        <ol className="mt-4 space-y-2">
          {steps.map((r) => (
            <li key={r.level} className="flex items-baseline gap-3 font-body text-[15px]">
              <span className="w-10 shrink-0 font-mono text-[13px] font-[700] text-[var(--ju)]">V{r.level}</span>
              <span className="break-keep text-[var(--t1)]">{r.capability ?? '이름 준비 중'}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 break-keep font-body text-[14px] text-[var(--t1)]">
          {def.course.href ? (
            <BandLink
              href={def.course.href}
              band={def.band}
              from="band"
              target="course"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
            >
              {def.course.label} 열기
            </BandLink>
          ) : (
            <span className="text-[var(--t2)]">{def.course.label} 과정 화면은 준비 중입니다. 지금은 서재와 연습으로 이 칸들을 오를 수 있어요.</span>
          )}
        </p>
      </section>

      <section aria-labelledby="band-shelf" className={SECTION}>
        <h2 id="band-shelf" className={H2}>
          이 구간 서가의 책 <span className="font-body text-[14px] font-[400] text-[var(--t2)]">· V{range.min}~V{range.max}에서 읽히는 책</span>
        </h2>
        {shelf === null ? (
          <p className="mt-4 font-body text-[14px] text-[var(--t2)]">집계 준비 중</p>
        ) : shelf.length === 0 ? (
          <p className="mt-4 font-body text-[14px] text-[var(--t2)]">준비 중 — 이 칸에서 읽히는 책을 모으고 있어요.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {shelf.map((b) => (
              <li key={`${b.level}-${b.title}`} className="rounded-[var(--r-md)] border border-[var(--bd)] p-4">
                <p className="font-mono text-[12px] font-[700] text-[var(--ju)]">V{b.level}부터 읽혀요</p>
                <p className="mt-1 break-keep font-serif text-[16px] text-[var(--t1)]">{b.title}</p>
                {b.author && <p className="mt-1 font-body text-[13px] text-[var(--t2)]">{b.author}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="다음과 시작" className={`${SECTION} flex flex-wrap items-center gap-3`}>
        {next && (
          <BandLink
            href={`/for/${next.slug}`}
            band={def.band}
            from="band"
            target="next_band"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--bd)] px-5 font-display text-[14px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            다음 구간 · {next.label}
          </BandLink>
        )}
        <BandLink
          href="/curriculum"
          band={def.band}
          from="band"
          target="map"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--bd)] px-5 font-display text-[14px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          전체 지도
        </BandLink>
        <BandLink
          href="/signup"
          band={def.band}
          from="band"
          target="start"
          className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--p)] px-5 font-display text-[14px] font-[700] text-[var(--on-p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
        >
          시작하기
        </BandLink>
      </section>
    </div>
  )
}
