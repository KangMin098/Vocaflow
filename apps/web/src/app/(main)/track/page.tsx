// apps/web/src/app/(main)/track/page.tsx
//
// 목적 트랙(일반) — 목적 고르기(시험·업무·여행·원서 읽기) → 그 목적의 서가·단어장 묶음(실측)으로
// 이어지는 입구(지시함 3막 K). 수치는 서버가 DB 에서 센 값만 내려 보낸다.

import { SceneArt } from '@/components/layout/SceneArt'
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
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-8">
      <header className="mb-6 flex items-center justify-between gap-4 border-b border-[var(--bd)] pb-4">
        <div>
          <p className="text-[14px] font-semibold text-[var(--t2)]">목적 트랙</p>
          <h1 className="mt-2 break-keep font-display text-[28px] font-[500] leading-tight text-[var(--t1)] sm:text-[36px]">무엇을 위해 읽나요</h1>
        </div>
        <SceneArt src="/illustrations/tines/scene-fluency-v5.png" sizes="192px" className="w-1/4 max-w-[192px] shrink-0" />
      </header>
      <TrackPicker purposes={data.purposes} signedIn={data.signedIn} rungNote={rungNote} requested={requested} />
    </div>
  )
}
