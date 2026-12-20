// apps/web/src/app/(main)/track/page.tsx
//
// 목적 트랙(일반) — 목적 고르기(시험·업무·여행·원서 읽기) → 그 목적의 서가·단어장 묶음(실측)으로
// 이어지는 입구(지시함 3막 K). 수치는 서버가 DB 에서 센 값만 내려 보낸다.

import { CourseHead } from '@/components/curriculum/Atlas'
import atlas from '@/components/curriculum/atlas.module.css'
import type { Metadata } from 'next'

import { TrackPicker } from '@/components/track/TrackPicker'
import { loadTrack } from '@/lib/track/load'

export const metadata: Metadata = { title: '목적 트랙' }
export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams?: { purpose?: string | string[] } }) {
  const data = await loadTrack()
  const requested = typeof searchParams?.purpose === 'string' ? searchParams.purpose : undefined
  const rungNote = data.rungDiagnosed ? `내 칸 V${data.rung}까지` : `V${data.rung}까지 · 단계 점검 전`
  return (
    <div className={atlas.stage}>
      <CourseHead slug="adult" title="무엇을 위해 읽나요?" />
      <TrackPicker purposes={data.purposes} signedIn={data.signedIn} rungNote={rungNote} requested={requested} />
    </div>
  )
}
