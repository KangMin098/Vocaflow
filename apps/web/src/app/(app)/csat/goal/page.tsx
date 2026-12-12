// apps/web/src/app/(app)/csat/goal/page.tsx
//
// 목표 도달 관리(뼈대 v5 · 설계서 C1 v2 §0-보) — 학습지도는 결과 입력만 받는다: 입력 · 지도 · 격차 · 안내 · 계획 · 점검 · 전망.
// 엔진 스위치(CSAT_MAP_ENGINE=v5)가 켜져 있을 때만 연다. 꺼져 있으면 기존 학습지도(/csat)로 보낸다 — v4 경로는 그대로다.
// 단 CSAT_ANALYSIS_V2 가 켜져 있으면 응답지 오답 목록(「무엇부터」 순서가 붙는 시험 기록 탭)으로 보낸다(F 놓침 ⑪ — 첫 화면으로 되돌려 길이 끊겼다).
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { GoalReachScreen } from '@/components/csat/goal/GoalReachScreen'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { loadShortChecksView } from '@/lib/csat/map/v5/check-server'
import { isV5, kice3Only } from '@/lib/csat/map/v5/engine'
import { bankClient, loadBankViewSafe } from '@/lib/csat/map/v5/bank-server'
import { EXAM_KIND_LABEL, examKind, examYear } from '@/lib/csat/map/v5/input-only'
import { basicsImpactOf, goalNow, loadGoalReachView } from '@/lib/csat/map/v5/server'
import { railExams } from '@/lib/csat/rail-data'
import { CsatNavFrame } from '@/components/csat/nav/CsatNavFrame'
import { GoalEngineOff } from '@/components/csat/nav/GoalEngineOff'
import { navV3On } from '@/lib/csat/nav-v3'
import { loadInsertTraining } from '@/lib/csat/map/v5/reading-training-server'
import { evidenceSheetsOf } from '@/lib/csat/map/v5/goal-evidence'
import { pastRoundTimesOf } from '@/lib/csat/map/v5/past-rounds'
import { previewKindOf, previewView } from '@/lib/csat/map/v5/preview'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'

export const metadata: Metadata = { title: '목표까지 — 학습지도' }
export const dynamic = 'force-dynamic'

export default async function GoalReachPage({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  // 엔진 꺼짐: V2 는 첫 화면의 「오답 — 무엇부터」 칸(WrongEntryPanel)으로 바로 — 시험 기록 표는 오답까지 한 번 더 눌러야 했다(F 2026-11-22)
  if (!isV5()) {
    const fallback = process.env.CSAT_ANALYSIS_V2 === '1' ? '/csat#wrong-entry-head' : '/csat'
    // 메뉴 v3: 「학습지도」 메뉴 자리를 지킨다(대문 + 지금 학습 지도로 가는 길) · 옛 메뉴는 전처럼 돌려보낸다
    if (navV3On(process.env.CSAT_NAV_V3)) return <GoalEngineOff exams={await railExams()} href={fallback} />
    redirect(fallback)
  }
  const { userId, identity } = await learnerSession()
  if (identity === 'unavailable') return <main className="break-keep p-6" role="alert"><h1>로그인 정보를 지금 확인하지 못했어요</h1><p className="mt-3">잠시 뒤 이 주소를 다시 열어 주세요.</p></main>
  if (!userId) redirect('/login?next=/csat/goal')
  const db = createAdminClient() as unknown as SupabaseClient
  try {
    const railList = await railExams()
    const labels = new Map(railList.map((e) => [e.exam_id, e.label]))
    const now = goalNow()
    const bankDb = await bankClient()
    const { view, data } = await loadGoalReachView(db, userId, now, undefined, labels, bankDb)
    // 교재 은행(S25) — 칸마다 고를 수 있는 교재 · 이번 주에 할 것. 교재가 없으면 화면은 지금과 같다 · 읽기가 실패하면 교재 자리만 「다시 불러오기」(S51)
    const bank = view.stage === 'ready' ? await loadBankViewSafe(bankDb, data.basis.current ?? 'kice3', view) : null
    // 짧은 확인(2층 근거 도구)은 지도 화면 한 벌과 따로 읽는다 — 그 결과는 칸 상태 · 채울 칸 · 전망에 들어가지 않는다
    const checks = await loadShortChecksView(db, userId, now, data.basis.current ?? 'kice3')
    // 입력할 수 있는 회차 — 정답 · 문항 정보가 DB 에 있는 것. 종류 → 최근 학년도 순
    const order = { suneung: 0, mock: 1, hak_g3: 2, hak_g2: 3, hak_g1: 4 } as const
    const exams = data.exams.map((e) => ({ id: e.id, label: e.label === e.id ? `${EXAM_KIND_LABEL[examKind(e.id)]} ${e.id}` : e.label, kind: examKind(e.id), year: examYear(e.id) }))
      // 「고3 · 수능 기준만」(S41)이면 고1 · 고2 학력평가 회차를 목록에서 뺀다(고3 학력평가는 이 기준의 응답지라 남는다)
      .filter((e) => !kice3Only() || (e.kind !== 'hak_g1' && e.kind !== 'hak_g2'))
      .sort((a, b) => order[a.kind] - order[b.kind] || b.year - a.year || (a.id < b.id ? 1 : -1))
    const screenV2 = process.env.CSAT_MAP_SCREEN_V2 === '1'
    // 검수용 미리보기(?preview=low|mid|one · 개발 서버 · 새 화면만) — 합성 응답지를 실제 계산에 넣은 화면 한 벌. 교재 목록만 실제로 읽는다(쓰기 없음)
    const previewKind = screenV2 ? previewKindOf(searchParams?.preview) : null
    if (previewKind) {
      const pv = previewView(previewKind, now.toISOString())
      const pg = pv.input.goal!
      const pvBank = await loadBankViewSafe(bankDb, 'kice3', pv.view)
      return (<CsatNavFrame exams={railList}>
        <GoalReachScreen preview={previewKind} evidenceSheets={evidenceSheetsOf(pv.input.records, pv.view)} pastRounds={[]} training={null} screenV2 initial={pv.view}
          goal={{ versionId: 0, targetGrade: pg.targetGrade, targetScore: null, targetDate: pg.targetDate, weeklyMinutes: pg.weeklyMinutes }}
          sessions={[]} scoreRecords={[]} exams={exams} hasPlan={false} checks={checks} basicsImpact={null} basis={{ ...data.basis, current: 'kice3', chosen: true }} held={{ sheets: 0, failed: false }} bank={pvBank} kice3Only={kice3Only()} />
      </CsatNavFrame>)
    }
    let training: Awaited<ReturnType<typeof loadInsertTraining>> = null
    let trainingUnavailable = false
    if(screenV2)try{training=await loadInsertTraining(db,bankDb,userId,view,data,bank,now)}catch{trainingUnavailable=true}
    // 새 화면에서는 두 지도 안내를 맨 아래로 — 맨 위는 「목표까지」 머리 하나(물음 1)
    return (<CsatNavFrame exams={railList}>
      {!screenV2 && <>{/* 두 지도를 둘 다 둔다(SWITCH_PLAN §5 #2 ㉠ · S45) — 이 화면이 어느 지도인지 한 줄. 이 페이지는 스위치가 켜졌을 때만 열린다 */}
      <p className="mx-auto max-w-5xl break-keep px-6 pt-6 text-sm text-[var(--t2)]" data-testid="goal-two-maps">
        이 화면은 밖에서 푼 시험의 응답지로 칸을 채우는 지도예요. 문항을 풀며 쌓는 학습 지도는{' '}
        <Link href="/csat" className="inline-flex min-h-[44px] items-center font-semibold text-[var(--t1)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">기출 홈</Link>에 그대로 있어요.
      </p></>}

      <GoalReachScreen evidenceSheets={screenV2?evidenceSheetsOf(data.records,view):undefined} pastRounds={screenV2?pastRoundTimesOf(data.records,view):undefined}trainingUnavailable={trainingUnavailable} training={training} screenV2={screenV2} initial={view} goal={data.goal} sessions={data.sessions} scoreRecords={data.scoreRecords} exams={exams} hasPlan={data.plan !== null} checks={checks} basicsImpact={basicsImpactOf(data, now)} basis={data.basis} held={data.held} bank={bank} kice3Only={kice3Only()} />
      {/* 새 화면은 지도가 하나라고 말한다(D14) — 두 지도 안내 줄은 옛 화면에만 */}
    </CsatNavFrame>)
  } catch (e) {
    console.error('[csat-goal]', e)
    return <main className="break-keep p-6" role="alert"><h1>기록을 불러오지 못했어요</h1><p className="mt-3">저장된 기록은 그대로예요. 잠시 뒤 다시 열어 주세요.</p><a href="/csat/goal" className="mt-3 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="goal-reload">다시 불러오기</a></main>
  }
}
