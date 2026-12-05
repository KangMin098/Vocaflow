// apps/web/src/components/curriculum/BandPage.tsx
// @form: 사다리 조각 — 이 구간 근처 칸만 보이는 작은 지도(LadderMap compact)
//
// 구간 페이지 본체(구간 설계 ⑥-2 · 4차 판정 §0-4-4) — /for/preschool · elementary · middle · high · adult 가 이것을 그린다.
// 뼈대: 약속 한 문장 → 그 구간에서 하는 것 시연(글자·도형 모션) → 근처 칸 사다리 → 지금 열린 자료(실측) → 다음 구간.
// 숫자는 DB 실측만이다. 0 이면 0 이라고 쓴다. 없는 자산(영상·그림·보호자 기능)을 있는 것처럼 꾸미지 않는다.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BandDemo } from '@/components/curriculum/BandDemo'
import { BandLink, CurriculumViewBeacon } from '@/components/curriculum/CurriculumTrack'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { ExplainerPlayer } from '@/components/explainer-video/ExplainerPlayer'
import { WRAP } from '@/components/marketing/sections'
import { bandBySlug, nearRange, nextBand, shelfRange, typicalLabel, type BandSlug } from '@/lib/curriculum/bands'
import {
  loadBandOpenCounts,
  loadBandReadAlongCount,
  loadBandShelf,
  loadCurriculum,
  loadPictureBookCandidates,
  loadRungExcerpts,
  type CurriculumData,
  type ShelfBook,
} from '@/lib/curriculum/load'
import { loadMyPosition } from '@/lib/curriculum/my-position'
import type { RungExcerpt } from '@/lib/curriculum/excerpt'
import { buildExplainerInput } from '@/lib/explainer-video/input'
import { createAdminClient } from '@/lib/supabase/admin'

const PROMISE: Record<BandSlug, string> = {
  preschool: '소리와 그림으로 첫 낱말을 만납니다.',
  elementary: '소리 규칙으로 낱말을 읽고, 짧은 이야기책 한 권을 끝까지 읽습니다.',
  middle: '교과서 밖의 글을 처음부터 끝까지 읽어 냅니다.',
  high: '시험 지문을 끝까지 읽고, 근거가 되는 문장으로 답을 고릅니다.',
  adult: '목적에 맞는 칸까지, 원문으로 올라갑니다.',
}

/** 보호자 기능이 필요한 구간 — 아직 없으므로 「준비 중」 한 줄만 */
const GUARDIAN_BANDS: readonly BandSlug[] = ['preschool', 'elementary']

export function bandMetadata(slug: BandSlug): Metadata {
  const def = bandBySlug(slug)
  if (!def) return { title: '구간' }
  return {
    title: `${def.label} — 커리큘럼`,
    description: `${def.label} — ${PROMISE[def.slug]} 이 구간 근처의 칸과 지금 열린 자료.`,
    alternates: { canonical: `/for/${def.slug}` },
  }
}

const H2 = 'break-keep font-display text-[22px] font-[600] text-[var(--t1)]'
const SECTION = 'mt-12 border-t border-[var(--bd)] pt-8'

function fmt(n: number): string {
  return n.toLocaleString('ko-KR')
}

export async function BandPage({ slug }: { slug: BandSlug }) {
  const def = bandBySlug(slug)
  if (!def) notFound()
  const range = shelfRange(def)
  const near = nearRange(def)
  let db: ReturnType<typeof createAdminClient> | null = null
  try {
    db = createAdminClient()
  } catch {
    db = null
  }
  const empty: CurriculumData = { rungs: [], supplyAvailable: false, levelsAvailable: false }
  const wantsPictureBooks = slug === 'preschool' || slug === 'elementary'
  const [data, shelf, my, excerpts, pictureCandidates, shelfCounts, readAlong] = await Promise.all([
    db ? loadCurriculum(db) : Promise.resolve(empty),
    db ? loadBandShelf(db, def.band, range.min, range.max, 8) : Promise.resolve<ShelfBook[] | null>(null),
    loadMyPosition(),
    db ? loadRungExcerpts(db) : Promise.resolve<RungExcerpt[]>([]),
    db && wantsPictureBooks ? loadPictureBookCandidates(db) : Promise.resolve<number | null>(null),
    db ? loadBandOpenCounts(db, def.band, range.min, range.max) : Promise.resolve(null),
    db && wantsPictureBooks ? loadBandReadAlongCount(db, def.band, range.min, range.max) : Promise.resolve<number | null>(null),
  ])
  const next = nextBand(def.band)
  const inRange = data.supplyAvailable ? data.rungs.filter((r) => r.level >= range.min && r.level <= range.max && r.supply) : []
  // 책·글 수는 구간 서가 규칙(지시함 ⑩-2)을 건 수다 — 칸 범위 발행 수 가운데 이 구간 기본 서가에 오르는 것만.
  const open =
    data.supplyAvailable && shelfCounts && shelfCounts.book !== null && shelfCounts.article !== null
    ? {
        book: shelfCounts.book,
        article: shelfCounts.article,
        word_set: inRange.reduce((n, r) => n + r.supply!.word_set.published, 0),
      }
    : null

  return (
    <div className={`${WRAP} py-10 lg:py-14`}>
      <CurriculumViewBeacon page="band" band={def.band} signedIn={!!my?.signedIn} />

      <header className="max-w-[46rem]">
        <p className="font-display text-[14px] font-[700] text-[var(--ju)]">
          {def.label} · {typicalLabel(def)}
        </p>
        <h1 className="mt-3 break-keep font-display text-[32px] font-[500] leading-[1.15] text-[var(--t1)] md:text-[44px]">{PROMISE[def.slug]}</h1>
      </header>

      <section aria-label="이 구간에서 하는 것" className="mt-8">
        <BandDemo slug={def.slug} />
      </section>

      {/* 설명 영상 ③~⑦ 자리 — 등록(components/explainer-video/registry.ts)이 없으면 아무것도 그리지 않는다 */}
      <ExplainerPlayer videoKey={def.slug} input={buildExplainerInput(data, excerpts)} className="mt-8 max-w-[42rem]" />

      <section aria-labelledby="band-map" className={SECTION}>
        <h2 id="band-map" className={H2}>이 구간 근처의 칸</h2>
        <div className="mt-5 max-w-[42rem]">
          {data.rungs.length === 0 ? (
            <p className="font-body text-[14px] text-[var(--t2)]">지도를 불러오지 못했어요.</p>
          ) : (
            <LadderMap
              rungs={data.rungs}
              supplyAvailable={data.supplyAvailable}
              mode="compact"
              focusBand={def.slug}
              visible={near}
              excerpts={excerpts}
              from="band"
              my={my && my.level !== null ? my : null}
            />
          )}
          {next && near.max < 11 && (
            <p className="mt-3 font-body text-[14px] text-[var(--t1)]">
              <BandLink
                href={`/for/${next.slug}`}
                band={def.band}
                from="band"
                target="next_band"
                className="inline-flex min-h-[44px] items-center underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
              >
                이후 {next.label}으로 이어짐 →
              </BandLink>
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="band-open" className={SECTION}>
        <h2 id="band-open" className={H2}>
          지금 열린 자료 <span className="font-body text-[14px] font-[400] text-[var(--t2)]">· {typicalLabel(def)}에서 읽히는 것</span>
        </h2>
        {open ? (
          <dl className="mt-4 grid max-w-[36rem] grid-cols-3 gap-4">
            {[
              { label: '읽히는 책', n: open.book, unit: '권' },
              { label: '읽히는 글', n: open.article, unit: '편' },
              { label: '단어장', n: open.word_set, unit: '개' },
            ].map((x) => (
              <div key={x.label} className="flex flex-col-reverse">
                <dt className="font-body text-[13px] text-[var(--t2)]">{x.label}</dt>
                <dd className="font-mono text-[26px] font-[700] text-[var(--t1)]">
                  {fmt(x.n)}
                  <span className="ml-0.5 font-body text-[13px] font-[400] text-[var(--t2)]">{x.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-4 font-body text-[14px] text-[var(--t2)]">집계 준비 중</p>
        )}
        {wantsPictureBooks && (
          <ul aria-label="두 가지 읽기" className="mt-4 space-y-1 break-keep font-body text-[14px] text-[var(--t1)]">
            <li>
              혼자 읽는 책{' '}
              {shelfCounts && shelfCounts.book !== null ? (
                <>
                  <b className="font-mono">{fmt(shelfCounts.book)}</b>권
                </>
              ) : (
                <span className="text-[var(--t2)]">집계 준비 중</span>
              )}
            </li>
            <li>
              함께 읽는 그림책{' '}
              {readAlong !== null ? (
                <>
                  <b className="font-mono">{fmt(readAlong)}</b>권
                </>
              ) : (
                <span className="text-[var(--t2)]">집계 준비 중</span>
              )}
            </li>
          </ul>
        )}
        {wantsPictureBooks && pictureCandidates !== null && pictureCandidates > 0 && (
          <p className="mt-3 break-keep font-body text-[14px] text-[var(--t1)]">
            그림책 목록 후보 <b className="font-mono">{fmt(pictureCandidates)}</b>권 · 권리 판정 중(아직 읽을 수 없어요)
          </p>
        )}
        {shelf && shelf.length > 0 && (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {shelf.map((b) => (
              <li key={`${b.level}-${b.title}`} className="rounded-[var(--r-md)] border border-[var(--bd)] p-4">
                <p className="font-mono text-[12px] font-[700] text-[var(--ju)]">{wantsPictureBooks ? `V${b.level}부터 혼자 읽혀요` : `V${b.level}부터 읽혀요`}</p>
                <p className="mt-1 break-keep font-serif text-[16px] text-[var(--t1)]">{b.title}</p>
                {b.author && <p className="mt-1 font-body text-[13px] text-[var(--t2)]">{b.author}</p>}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 break-keep font-body text-[14px] text-[var(--t2)]">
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
            `${def.course.label} 과정 화면 — 준비 중`
          )}
        </p>
        {GUARDIAN_BANDS.includes(def.slug) && (
          <p className="mt-1 break-keep font-body text-[14px] text-[var(--t2)]">보호자 주간 요약·동의 관리 — 준비 중</p>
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
