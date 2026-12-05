// apps/web/src/app/(app)/csat/bundle/page.tsx
//
// **기출 묶음 목록(지시문 8 §3)** — 기능 스위치 `CSAT_BUNDLE_SAMPLES=1` 뒤(꺼지면 404).
// 싣는 것은 유형 이름 · 회차 · 시험지 회차뿐이다. 가져갈 한 줄 · 정답 · 근거는 목록에 없다.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BookOpen } from 'lucide-react'

import { BundleList } from '@/components/csat/bundle/BundleList'
import { CsatShell } from '@/components/csat/home/CsatShell'
import { bundleEntries, bundlesEnabled, standaloneEntries } from '@/lib/csat/bundles/load'
import { railExams } from '@/lib/csat/rail-data'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: '묶음으로 배우기 — 기출 묶음', robots: { index: false } }

export default async function CsatBundleListPage() {
  if (!bundlesEnabled()) notFound()
  return (
    <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />기출 묶음</>}>
      <BundleList entries={bundleEntries()} standalone={standaloneEntries()} />
    </CsatShell>
  )
}
