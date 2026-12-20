// apps/web/src/app/(marketing)/curriculum/page.tsx
// @form: 사다리 — 아래에서 위로 12칸, 칸을 고르면 단계 카드가 열린다(LadderMap)
//
// 공개 커리큘럼 지도(구간 설계 ⑥-1). 로그인은 선택 — 로그인하면 내 칸(진단된 경우)과 지나온 칸이 겹친다.
// 칸 이름·기준선·공급·준비 상태는 전부 DB 실측(`lib/curriculum/load.ts`). 공급을 못 읽으면 「집계 준비 중」.

import { SceneArt } from '@/components/layout/SceneArt'
import type { Metadata } from 'next'
import Link from 'next/link'

import { BandLink, CurriculumViewBeacon } from '@/components/curriculum/CurriculumTrack'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { ExplainerPlayer } from '@/components/explainer-video/ExplainerPlayer'
import { WRAP } from '@/components/marketing/sections'
import { BANDS, typicalLabel } from '@/lib/curriculum/bands'
import { loadCurriculum, loadRungExcerpts } from '@/lib/curriculum/load'
import { loadMyPosition } from '@/lib/curriculum/my-position'
import { buildExplainerInput } from '@/lib/explainer-video/input'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCourseProgressSnapshot } from '@/lib/course/progress-server'
import { CourseProgressSurface } from '@/components/course/CourseProgressSurface'

export const metadata: Metadata = {
  title: '커리큘럼',
  description: '소리와 첫 단어부터 원어민 학술 어휘까지 12칸 사다리. 칸마다 할 수 있는 것과 지금 준비된 자료를 봅니다.',
  alternates: { canonical: '/curriculum' },
}

export const dynamic = 'force-dynamic'

function adminOrNull() {
  try {
    return createAdminClient()
  } catch {
    return null
  }
}

export default async function CurriculumPage() {
  const db = adminOrNull()
  const [data, my, excerpts, courseProgress] = await Promise.all([
    db ? loadCurriculum(db) : Promise.resolve({ rungs: [], supplyAvailable: false, levelsAvailable: false }),
    loadMyPosition(),
    db ? loadRungExcerpts(db) : Promise.resolve([]),
    getCourseProgressSnapshot(),
  ])
  const explainer = buildExplainerInput(data, excerpts)

  return (
    <div className={`${WRAP} py-6 lg:py-8`}>
      <CurriculumViewBeacon page="map" signedIn={!!my?.signedIn} />
      <header className="grid items-center gap-6 md:grid-cols-[1fr_30%]">
        <div>
          <p className="font-display text-[14px] font-[700] text-[var(--ju)]">커리큘럼</p>
          <h1 className="mt-3 break-keep font-display text-[34px] font-[500] leading-[1.1] tracking-[-0.02em] text-[var(--t1)] md:text-[48px]">
            열두 칸의 사다리
          </h1>
          <p className="mt-4 break-keep font-serif text-[18px] leading-[1.5] text-[var(--t2)]">
            글 속 낱말의 95%를 알면 그 칸의 글을 읽을 수 있어요. 칸을 골라 예문과 읽을거리를 확인하세요.
          </p>
          {my?.signedIn && my.level === null && (
            <p className="mt-4 break-keep font-body text-[14px] text-[var(--t1)]">
              아직 내 칸을 찾지 않았어요.{' '}
              <Link href="/diagnostic" className="inline-flex min-h-[44px] items-center font-[600] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
                내 위치 찾기
              </Link>
            </p>
          )}
        </div>
        <SceneArt src="/illustrations/tines/scene-journey-v5.png" sizes="320px" priority className="hidden max-h-[200px] w-full object-contain md:block" />
      </header>

      {courseProgress.viewerId && <CourseProgressSurface snapshot={courseProgress} variant="map" />}

      <nav aria-label="구간별 안내" className="mt-8 flex flex-wrap gap-2">
        {BANDS.map((b) => (
          <BandLink
            key={b.slug}
            href={`/for/${b.slug}`}
            band={b.band}
            from="map"
            target="band"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--bd)] px-4 font-display text-[14px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            {b.label} · {typicalLabel(b)}
          </BandLink>
        ))}
      </nav>

      <div className="mt-8">
        {data.rungs.length === 0 ? (
          <p className="font-body text-[14px] text-[var(--t2)]">지도를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
        ) : (
          <LadderMap rungs={data.rungs} supplyAvailable={data.supplyAvailable} excerpts={excerpts} my={my && my.level !== null ? my : null} />
        )}
      </div>

      <section aria-label="설명 영상" className="mt-8 grid gap-6 lg:grid-cols-2">
        <ExplainerPlayer videoKey="ladder" input={explainer} />
        <ExplainerPlayer videoKey="readable" input={explainer} />
      </section>

      <p className="mt-10 break-keep font-body text-[13px] text-[var(--t2)]">
        칸을 어떻게 재는지, 무엇이 잠정값인지는{' '}
        <Link href="/standards" className="inline-flex min-h-[44px] items-center underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
          기준과 실측
        </Link>
        에 있습니다.
      </p>
    </div>
  )
}
