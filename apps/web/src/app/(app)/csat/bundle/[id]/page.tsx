// apps/web/src/app/(app)/csat/bundle/[id]/page.tsx
//
// **기출 묶음 — 같은 설계의 문항 2 + 전이 1**(docs/csat-learner/CSAT_LEARNER_SAMPLE_TASK.md §2 · 샘플).
// 기능 스위치 `CSAT_BUNDLE_SAMPLES=1` 뒤에 있다(꺼지면 404 · 매니페스트 `lab`). 기존 `/csat/item/[slug]` 는 그대로다.
//
// ⚠️ 이 페이지의 HTML · RSC 에는 `PublicBundle` 만 싣는다 — 문항 id · 이름 · 문장 길이 · 분석 판본 · 과제 보기.
//    정답 · 근거 · 비튼 자리 · 역할 · 대조 · 기준 · 과제 accept · 강의 조각 글은 판단 뒤 `/api/csat/bundle/[id]/*` 가 보낸다.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'

import { BookOpen } from 'lucide-react'

import { BundleFlow } from '@/components/csat/bundle/BundleFlow'
import { CsatShell } from '@/components/csat/home/CsatShell'
import { loadBoundJudgmentItem } from '@/app/api/csat/item/[slug]/judgment/bound-item'
import { judgeFirstEligible } from '@/lib/csat/attempts/answer-server'
import { bundleEntries, bundlesEnabled, getBundle, publicBundleOf, type ItemServerInfo } from '@/lib/csat/bundles/load'
import { itemRevealDecision } from '@/lib/csat/embargo-gate'
import { isKiceExam } from '@/lib/csat/exam-id'
import { KICE_ARCHIVE_URL, kiceSourceOf } from '@/lib/csat/kice-source'
import { loadSessionCatalog, type LearnerCatalog } from '@/lib/csat/session/catalog'
import { examOrder } from '@/lib/csat/session/model'
import { loadTheaterAnswer } from '@/lib/csat/judgment-reveal'
import { loadCsatItemExplain } from '@/lib/csat/learner'
import { railExams } from '@/lib/csat/rail-data'
import { teachingModelOf } from '@/lib/csat/teaching-contract'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const def = bundlesEnabled() ? getBundle(id) : null
  return { title: def ? `${def.title} — 기출 묶음` : '기출 묶음', robots: { index: false } }
}

export default async function CsatBundlePage({ params }: { params: Promise<{ id: string }> }) {
  if (!bundlesEnabled()) notFound()
  const { id } = await params
  const def = getBundle(id)
  if (!def) notFound()

  const viewer = await (await createClient()).auth.getUser().then((r) => r.data.user?.id ?? null).catch(() => null)
  const gate = await itemRevealDecision(def.items.map((x) => x.id))
  const admin = createAdminClient() as unknown as SupabaseClient
  const info: Record<string, ItemServerInfo> = {}
  // 왼쪽 원문 열(기기 문제지) — 문항 화면과 같은 카탈로그(글자 없음 · D15). 빠진 문항 · 회차 · 문제지 주소만 보탠다
  let catalog: LearnerCatalog = (await loadSessionCatalog()).catalog
  for (const ref of def.items) {
    const { item } = await loadCsatItemExplain(ref.id)
    if (!item) {
      info[ref.id] = { label: ref.id, analysisVersion: null, sentences: null, judgeable: false }
      continue
    }
    const examId = item.id.split('#')[0]
    const src = kiceSourceOf(examId)
    const paperUrl = src.paperUrl ?? src.listUrl ?? (isKiceExam(examId) ? KICE_ARCHIVE_URL : null)
    catalog = {
      ...catalog,
      items: catalog.items.some((i) => i.id === item.id) ? catalog.items : [...catalog.items, { id: item.id, exam_id: examId, no: item.no, type_id: item.type_id ?? '', points: item.points }],
      exams: catalog.exams[examId] ? catalog.exams : { ...catalog.exams, [examId]: { label: item.exam_label, order: examOrder(examId) } },
      papers: catalog.papers[examId] || !paperUrl ? catalog.papers : { ...catalog.papers, [examId]: { url: paperUrl, direct: src.paperUrl != null } },
    }
    const held = gate.failed || gate.held.has(ref.id)
    // 첫 응답용 지도 — 문장 길이만(answer-split 의 initial). 보류 문항은 읽지 않는다
    const loaded = held ? null : await loadTheaterAnswer(item)
    const bound = held ? null : await loadBoundJudgmentItem(admin, item.id, item.analysis_version ?? null)
    info[ref.id] = {
      label: `${item.exam_label} ${item.no}번`,
      analysisVersion: item.analysis_version ?? null,
      sentences: loaded?.mapSentences?.map((s) => s.chars) ?? null,
      // 묶음은 판단 도구를 붙이지 않는다 — 도구 유형도 답 · 근거 판단으로 받는다(제출 라우트가 bundle 로 같은 예외를 쓴다)
      judgeable: !held && judgeFirstEligible(item, { bundle: true }),
    }
  }
  const bundle = publicBundleOf(def, info, teachingModelOf(def.typeId)?.label ?? def.typeId)

  return (
    <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />기출 묶음</>}>
      <BundleFlow bundle={bundle} signedIn={viewer != null} paperCatalog={catalog} entries={bundleEntries()} gateLecture={getGateLecture(bundle.typeId)} />
    </CsatShell>
  )
}
