// apps/web/src/app/(marketing)/curriculum/page.tsx
// @form: 사다리 — 아래에서 위로 12칸, 칸을 고르면 단계 카드가 열린다(LadderMap)
//
// 공개 커리큘럼 지도(구간 설계 ⑥-1). 로그인은 선택 — 로그인하면 내 칸(진단된 경우)과 지나온 칸이 겹친다.
// 칸 이름·기준선·공급·준비 상태는 전부 DB 실측(`lib/curriculum/load.ts`). 공급을 못 읽으면 「집계 준비 중」.

import { CourseIndex } from '@/components/curriculum/Atlas'
import atlas from '@/components/curriculum/atlas.module.css'
import type { Metadata } from 'next'
import Link from 'next/link'

import { CurriculumViewBeacon } from '@/components/curriculum/CurriculumTrack'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { ExplainerPlayer } from '@/components/explainer-video/ExplainerPlayer'
import { loadCurriculum, loadRungExcerpts } from '@/lib/curriculum/load'
import { loadMyPosition } from '@/lib/curriculum/my-position'
import { buildExplainerInput } from '@/lib/explainer-video/input'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCourseProgressSnapshot } from '@/lib/course/progress-server'
import { CourseProgressSurface } from '@/components/course/CourseProgressSurface'
import { FlowNextBand } from '@/components/layout/FlowNextBand'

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
    <div className={atlas.mapPage}>
      <CurriculumViewBeacon page="map" signedIn={!!my?.signedIn} />
      <header className={atlas.mapHeading}>
        <div>
          <p className={atlas.eyebrow}>Curriculum · 영어 읽기 과정</p>
          <h1>
            내게 맞는 <span className={atlas.soft}>과정</span> 찾기
          </h1>
        </div>
        <div className={atlas.actions}>
          {my?.level != null ? (
            <>
              <a href="#level-map">내 위치 · V{my.level}</a>
              <Link href="/diagnostic">단계 다시 점검</Link>
            </>
          ) : (
            <>
              <Link href="/diagnostic">내 위치 찾기</Link>
              <a href="#level-map">단계별 예문 보기</a>
            </>
          )}
        </div>
      </header>
      <CourseIndex illustrated />

      {courseProgress.viewerId && <CourseProgressSurface snapshot={courseProgress} variant="map" />}

      <div id="level-map" className={atlas.mapBlock}>
        <h2 className={atlas.sectionTitle}>열두 칸의 사다리</h2>
        <p className="mb-6">글 속 낱말의 95%를 아는지에 따라 단계를 나눴어요. 칸을 눌러 예문과 읽을거리를 확인하세요.</p>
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
      {/* 다음 흐름 — 지도를 본 뒤 첫 단계(Read)로 잇는다. 학습 셸 밖 공개 화면이라 여기서 직접 둔다. */}
      <FlowNextBand />
    </div>
  )
}
