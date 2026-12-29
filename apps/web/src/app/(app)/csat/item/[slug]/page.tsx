// apps/web/src/app/(app)/csat/item/[slug]/page.tsx
//
// **학습자용 문항 해설 — 해설 극장.**
//
// 이 라우트가 새로 생긴 이유: 지금까지 학습자가 분석을 볼 수 있는 문항은 **12개**였다.
// 「오늘의 해부」 한 갈래만 두고, 그 갈래가 요구하는 손질된 메타데이터를 가진 문항만
// 통과시켰기 때문이다. 실제 데이터는 **802문항 전부에 공개 분석**, 792문항에 강의가 있다.
// 그래서 문항마다 제 주소를 준다 — 목록에서 눌러 바로 들어오고, 링크로 공유되고,
// 같은 유형의 다음 문항으로 이어진다.
//
// ⚠️ 원문(지문·선지·발문)은 여기에 없다. 평가원 저작물이고 `csat_items_public` 이 주지도 않는다.
//    학습자는 공개 문제지를 곁에 두고 읽고, 화면은 **문장 지도**로 「어디인가」를 가리킨다.
// ⚠️ 관리자 검수용 사본(`/admin/kice/item/[slug]`)은 그대로 둔다 — 강의 검수 하네스가 쓴다.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BookOpen } from 'lucide-react'
import Link from 'next/link'
import { bundleForItem, bundlesEnabled, getBundle, itemFlowFor, publicBundleOf } from '@/lib/csat/bundles/load'
import { ItemFlow } from '@/components/csat/bundle/ItemFlow'
import { teachingModelOf } from '@/lib/csat/teaching-contract'

import { CsatShell } from '@/components/csat/home/CsatShell'
import { getCriteria } from '@/lib/csat/method/ledger'
import type { TheaterMap } from '@/components/csat/theater/AnalysisTheater'
import { AnalysisTheater, CohesionPanel } from '@/components/csat/theater/lazy'
import { railExams } from '@/lib/csat/rail-data'
import { LectureStage } from '@/components/csat/lecture/LectureStage'
import { ContextSensePanel, type ContextSensePanelProps } from '@/components/csat/theater/ContextSensePanel'
import { EvidencePanel } from '@/components/csat/theater/EvidencePanel'
import type { EvidencePanelProps } from '@/lib/knowledge/evidence-locate'
import { PrinciplePanel } from '@/components/csat/theater/PrinciplePanel'
import { PRACTICE_SLUG } from '@/lib/knowledge/practice'
import type { CohesionPanelProps } from '@/lib/knowledge/cohesion-link-labels'
import { KICE_ARCHIVE_URL, kiceSourceOf } from '@/lib/csat/kice-source'
import { fromItemSlug, loadCsatItemExplain } from '@/lib/csat/learner'
import { toItemSlug } from '@/lib/csat/item-slug'
import { lectureDisclosure } from '@/lib/csat/lecture/disclosure'
import { lectureMeta, lectureOutline, loadLecture } from '@/lib/csat/lecture/store'
import { pickNextItem } from '@/lib/csat/next-item'
import { loadSessionCatalog, type LearnerCatalog } from '@/lib/csat/session/catalog'
import { examOrder } from '@/lib/csat/session/model'
import { examIdOf, examLabelOf, isKiceExam } from '@/lib/csat/exam-id'
import { transferFor } from '@/lib/csat/method/transfer'
import { TransferLink } from '@/components/csat/transfer/TransferLink'
import { itemRevealDecision } from '@/lib/csat/embargo-gate'
import { loadTheaterAnswer } from '@/lib/csat/judgment-reveal'
import { loadItemPrinciple } from '@/lib/knowledge/product-server'
import { theaterMinutes } from '@/lib/csat/theater'
import { parseScene } from '@/lib/csat/inquiry/scenes'
import { browseReturn } from '@/lib/csat/browse-url'
import { itemHrefWithCarry, itemMapReturnHref, mapReturnQuery, parseMapReturn, returnQueryOf } from '@/lib/csat/map-return'
import { parseMeaningParams, relationsOfUnit } from '@/lib/csat/meaning-support/model'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadBoundJudgmentItem } from '@/app/api/csat/item/[slug]/judgment/bound-item'
import { judgeFirstEligible, loadDxChoice, loadOwnFirstAnswer } from '@/lib/csat/attempts/answer-server'
import { examConfidence } from '@/lib/csat/cause-probe/server'
import { judgeFirstInScope, parseJudgeEntry } from '@/lib/csat/attempts/entry'
import { loadItemAnswers } from '@/lib/csat/attempts/item-answer'
import { recheckFlowOf } from '@/lib/csat/recheck/flow'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const { item } = await loadCsatItemExplain(fromItemSlug(slug))
  return {
    title: item ? `${item.exam_label} ${item.no}번 — 기출` : '기출 문항',
    description: '근거가 지문의 어디에 있고 오답이 어떻게 만들어졌는지 차례로 봅니다.',
  }
}

export default async function CsatItemTheaterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ view?: string | string[]; scene?: string | string[]; judgmentView?: string | string[]; check?: string; from?: string; dx?: string | string[]; phase?: string | string[]; src?: string | string[]; pair?: string | string[]; back?: string | string[]; meaning?: string | string[]; depth?: string | string[]; rel?: string | string[]; bridge?: string | string[]; ret?: string | string[]; task?: string | string[]; ws?: string | string[]; step?: string | string[]; map_task?: string | string[]; map_ws?: string | string[]; map_plan?: string | string[]; map_goal?: string | string[]; map_origin?: string | string[]; goal_cell?: string | string[]; goal_book?: string | string[] }>
}) {
  const { slug } = await params
  const sp = await searchParams
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  // 일곱 장면 파서 — 옛 장면 값(essence · structure · answer · distractor)은 별칭, 무효값은 평가 과제(UX v3 §2)
  const parsedScene = parseScene(first(sp.scene), first(sp.judgmentView))
  // 확인 모드(학습 지도의 확인 · 다시 확인 · 적용 링크) — 해설을 열기 전에 확인 과제만 푼다(6차).
  //   F01(2026-10-10): 문항을 열면 해설을 바로 보여 주므로 그 열람은 「해설 먼저 봄」으로 남는다 — 그 화면에서 푼 확인 과제는 독립 수행이 아니다.
  //   그래서 지도에서 확인용으로 들어올 때만 해설 극장 · 강의를 그리지 않는다(해설 열람 기록도 없다). 과제 뒤 「해설 보기」 는 일반 화면(F01 그대로).
  const checkMode = sp.check === '1'
  // 학습 지도에서 온 학습자(확인 링크 → 해설 보기)는 지도로 돌아갈 수 있다(v3 M4). 지도의 확인 링크는 모두 check=1 로 온다
  const fromMap = sp.from === 'map' || checkMode
  // 지도 활동 복귀 문맥(v3 M1 후속) — 과제 · 학습 묶음 · 단계. 형식만 검증(lib/csat/map-return)
  const mapCtxQ = mapReturnQuery(parseMapReturn(returnQueryOf(sp)))
  const retQ = browseReturn(first(sp.ret)) ? `&ret=${encodeURIComponent(browseReturn(first(sp.ret))!)}` : ''
  const carry = `${retQ}${fromMap ? `&from=map${mapCtxQ}` : ''}`
  const itemId = fromItemSlug(slug)
  const { item, error, held, gateFailed } = await loadCsatItemExplain(itemId)
  // 보류 시험 문항(오답 원인 Pilot 수집 중) — 정답 · 분석 · 뼈대 · 강의 개요를 화면 데이터에 싣지 않는다(embargo-gate · Pilot 1c8e122fb)
  //   판정 자체가 실패했으면(연결 끊김 — fail-closed 로 닫힘) 「기간」 이 아니라 「확인하지 못했어요 · 다시 불러오기」(E2E-A-3)
  const retryHref = `/csat/item/${encodeURIComponent(slug)}${carry ? `?${carry.slice(1)}` : ''}`
  if (held) {
    return (
      <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />기출 해설</>}>
        <ItemHeldNotice failed={Boolean(gateFailed)} retryHref={retryHref} />
      </CsatShell>
    )
  }
  if (!error && !item) notFound()

  if (error || !item) {
    return (
      <p className="mx-auto max-w-2xl py-10 text-sm leading-relaxed text-[var(--t2)]">
        지금은 해설을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
      </p>
    )
  }

  // 전이 연결(INBOX 2026-12-06 18:15 ⓑ #6) — 문항 끝 「같은 방식으로 나온 다른 문항」 하나. 도착 문항이 보류 · 판정 실패면 세우지 않는다
  const transferData = transferFor(item.id, item.type_id)
  //   짝 문항이 없어 묶음으로 잇는 문항(INBOX 19:00 ⓐ)은 묶음 화면이 켜져 있고 묶음이 있을 때만 세운다
  const transferTo = transferData?.to ?? null
  const transferGate = transferTo ? await itemRevealDecision([transferTo]).catch(() => null) : null
  const transferBundle = transferData?.bundle && bundlesEnabled() ? getBundle(transferData.bundle) : null
  const transfer =
    transferData && transferTo && transferGate && !transferGate.failed && !transferGate.held.has(transferTo) ? (
      <TransferLink
        href={itemHrefWithCarry(toItemSlug(transferTo), carry)}
        label={`${examLabelOf(transferTo) ?? transferTo.split('#')[0]} ${transferTo.split('#')[1]}번`}
        step={transferData.step}
        ask={transferData.ask}
        root={transferData.root}
      />
    ) : transferData && transferBundle ? (
      <TransferLink
        href={`/csat/bundle/${transferBundle.id}`}
        label="같은 유형 묶음"
        step={transferData.step}
        ask={transferData.ask}
        root={transferData.root}
      />
    ) : null

  // 단독 문항 새 과정(지시 10 P5) — item-v1 자료가 있고 스위치가 켜져 있으면 먼저 판단 → 장면 → 한 줄로 연다.
  //   옛 해설 극장은 「전체 분석 보기」(?view=full)로 남는다. 확인 모드 · 지도 복귀 문맥은 옛 화면 그대로 간다(주소 · 기록 계약 유지).
  const flowId = first(sp.view) === 'full' || checkMode || fromMap ? null : itemFlowFor(item.id)
  if (flowId) {
    const flowDef = getBundle(flowId)
    if (flowDef) {
      const flowLoaded = await loadTheaterAnswer(item)
      const flow = publicBundleOf(
        flowDef,
        { [item.id]: { label: `${item.exam_label} ${item.no}번`, analysisVersion: item.analysis_version ?? null, sentences: flowLoaded.mapSentences?.map((x) => x.chars) ?? null, judgeable: judgeFirstEligible(item, { bundle: true }) } },
        teachingModelOf(flowDef.typeId)?.label ?? flowDef.typeId,
      )
      return (
        <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />기출 문항</>} firstStep={!flowRecheck(first(sp.phase), first(sp.src), slug) && getCriteria(flowDef.typeId) != null}>
          <ItemFlow flow={flow} bundleLink={bundleForItem(item.id)} fullHref={`/csat/item/${encodeURIComponent(slug)}?view=full${carry}`} recheck={flowRecheck(first(sp.phase), first(sp.src), slug)} after={transfer} gateLecture={getGateLecture(flow.typeId)} />
          {/* 전이 연결은 공개 뒤 「한 줄」 다음에만(ItemFlow after) — 제출 전에 다른 문항으로 새지 않게(FULL_WALK) */}
        </CsatShell>
      )
    }
  }

  // 정답 자료는 서버 로더 한 곳에서 만들고 첫 응답(initial) · 공개 응답(reveal)으로 나눈다(판단 장면 (b) · T-0147).
  // 이 페이지의 HTML · RSC props 에는 initial 만 싣는다 — 정답 번호 · 정답 근거 · 오답 소거 · 이해 확인 · 비교 선지 번호 ·
  // v3 선지 판정 · 설계 주장 · 문항 원리는 학습자가 정답을 요청하면 판단 라우트가 노출 원장 커밋 뒤에만 보낸다.
  const loaded = await loadTheaterAnswer(item)
  const { initial, siblings, openById } = loaded
  // 지도 문장은 길이만(근거 인용 · 앵커 id 는 공개 응답 — R147-07)
  const map: TheaterMap | null = loaded.mapSentences ? { sentences: loaded.mapSentences, anchors: initial.anchors, placements: initial.placements } : null

  const outline = lectureOutline(item.id)
  const meta = lectureMeta(item.id)
  // 레일 차례 — 첫 응답은 대상(문장 위치 · 블록 · 이름) 없는 중립 차례(R147-10). 원래 차례는 판단 라우트가 노출 원장 뒤에 준다
  const steps = loaded.steps
  // 검증된 「직접 정답 공개」 경계(없거나 대본이 바뀌었으면 verified=false — 「정답 직전까지」 경로를 내주지 않는다)
  const disclosure = lectureDisclosure(item.id, loadLecture(item.id))

  // 「같은 유형 다음 문항」 — V2 경로는 평가원(수능 · 모평) 문항만 잇는다(학평 제외 · 3차 ⑨). 화면의 다시 고르기(AnalysisTheater nextLive)도 같은 규칙
  const nextPick = pickNextItem(process.env.CSAT_ANALYSIS_V2 === '1' ? siblings.filter((s) => isKiceExam(examIdOf(s.id))) : siblings, item.id, () => true)
  // v3.1 원문 이해 교수 설명 — 로더가 결속을 확인하고 단위 ↔ 선지 연결(bridges)을 뺀 첫 응답용 projection 을 준다
  const msHit = { view: loaded.meaningSupport }
  const msParams = msHit.view
    ? parseMeaningParams(
        { meaning: first(sp.meaning) ?? null, depth: first(sp.depth) ?? null, rel: first(sp.rel) ?? null, bridge: first(sp.bridge) ?? null },
        msHit.view.units.map((u) => u.id),
        msHit.view.defaultUnitId,
        (u) => relationsOfUnit(msHit.view!, u).map((r) => r.id),
      )
    : null
  const examId = item.id.split('#')[0]
  const paper = kiceSourceOf(examId)
  // 평가원 회차는 링크가 없으면 평가원 게시판으로, 학평은 갈 곳이 없다(평가원 게시판으로 보내지 않는다)
  const paperUrl = paper.paperUrl ?? paper.listUrl ?? (isKiceExam(examId) ? KICE_ARCHIVE_URL : null)
  // 왼쪽 열(기출문제 원본)이 쓰는 문제지 카탈로그 — 세션 카탈로그는 골격이 있는 문항만 담는다.
  // 이 문항이 빠져 있으면 추출기가 이 번호를 뽑지 않으므로 여기서 한 줄 보탠다(글자는 없다).
  const { catalog: base } = await loadSessionCatalog()
  const paperCatalog: LearnerCatalog = {
    ...base,
    items: base.items.some((i) => i.id === item.id)
      ? base.items
      : [...base.items, { id: item.id, exam_id: examId, no: item.no, type_id: item.type_id ?? '', points: item.points }],
    exams: base.exams[examId] ? base.exams : { ...base.exams, [examId]: { label: item.exam_label, order: examOrder(examId) } },
    papers: base.papers[examId] || !paperUrl
      ? base.papers
      : { ...base.papers, [examId]: { url: paperUrl, direct: paper.paperUrl != null } },
  }

  // 마지막 관문 — 처음 판정과 골격 판정 사이에 보류가 시작됐으면 이미 읽은 정답 · 해설 · 강의 개요를 내지 않는다(Codex P1)
  const lastGate = await itemRevealDecision([item.id])
  if (lastGate.failed || lastGate.held.has(item.id)) {
    return (
      <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />기출 해설</>}>
        <ItemHeldNotice failed={lastGate.failed} retryHref={retryHref} />
      </CsatShell>
    )
  }

  // D 판단 도구(T-0161) — G 현재 판본 결속이 해설 판본과 같고 block 이유가 없을 때만. 정답 없는 JudgmentItem 만 싣는다.
  // 수능 · 모평(단위 결속 0) · 다중 정답 · 결속 깨짐 · 도구 없는 유형은 null(도구 미노출). 실패는 도구만 빠진다
  const judgmentBound = await loadBoundJudgmentItem(createAdminClient() as unknown as SupabaseClient, item.id, item.analysis_version ?? null)
    .catch((e) => { console.error('[csat-item judgment]', e); return { item: null, reason: 'error' } as const })

  // 판단 먼저(2026-11-14) — 서버가 채점할 수 있는 문항에만 연다: 정답 확정 · 판단 도구(TypeJudgment) 없음 · 공개 범위(평가원 · 학평은 플래그).
  // 화면에는 「판단을 받는다」 는 사실과 본인 시험 기록의 고른 답만 간다 — 정답은 제출 응답으로만 온다.
  const judgeEntry = parseJudgeEntry({ dx: first(sp.dx) ?? null, phase: first(sp.phase) ?? null, src: first(sp.src) ?? null }, slug)
  const judgeable = !judgmentBound.item && judgeFirstEligible(item)
  let examChoice: number | null = null
  let examMark: 'sure' | 'unsure' | 'guess' | 'timeout' | null = null
  const viewer = judgeable ? await (await createClient()).auth.getUser().then((r) => r.data.user?.id ?? null).catch(() => null) : null
  if (viewer && judgeEntry.dx) {
    // 본인 회차 · 입력 신뢰도 통과 · 그 문항에 답이 있을 때만 채운다. 아니면(남의 회차 id 포함) 조용히 일반 진입
    const hit = await loadDxChoice(createAdminClient() as unknown as SupabaseClient, viewer, judgeEntry.dx, item.id).catch(() => null)
    examChoice = hit?.status === 'ok' ? hit.value : null
    // 응답지에 남긴 표시(헷갈림 · 찍음 · 못 풂) — 다시 묻지 않고 사실 그대로 보여 준다(S8). 읽지 못하면 비운다
    if (examChoice != null) examMark = await examConfidence(createAdminClient() as unknown as SupabaseClient, viewer, judgeEntry.dx, item.id).catch(() => null)
  }
  // 이미 판단을 남긴 문항이면 그 판단(고른 답 · 짚은 문장)을 넘긴다 — 다시 열었을 때 내 판단과 대조를 되살린다. 정오 · 정답은 넘기지 않는다
  const prior = viewer ? await loadOwnFirstAnswer(createAdminClient() as unknown as SupabaseClient, viewer, item.id, judgeEntry.phase).catch(() => null) : null
  // 재확인 진입 — 원 문항의 처음 · 적용 기록(맞음/틀림)만 넘긴다. 이 문항의 정오는 제출 응답이 채운다. 읽지 못하면 null(빈 흐름)
  const recheckFlow = viewer && judgeEntry.phase === 'delayed' && judgeEntry.src
    ? await loadItemAnswers(createAdminClient() as unknown as SupabaseClient, viewer)
      .then((r) => (r.status === 'ok' ? { ...recheckFlowOf(fromItemSlug(judgeEntry.src as string), r.answers.filter((a) => a.itemRef !== item.id)), recheck: null } : null))
      .catch(() => null)
    : null
  const judge = judgeable ? { examChoice, examMark, dx: examChoice != null ? judgeEntry.dx : null, phase: judgeEntry.phase, src: judgeEntry.src, prior, recheckFlow } : null

  const inBundle = bundleForItem(item.id)
  const theater = (
    <AnalysisTheater
      key={`${item.id}@${item.analysis_version ?? 'none'}`}
      judge={judge}
      judgeUnavailableReason={judgeable ? null : judgmentBound.item ? 'tool' : !judgeFirstInScope(examId) ? 'scope' : 'not-gradable'}
      v2={process.env.CSAT_ANALYSIS_V2 === '1'}
      availableScenes={loaded.scenes}
      title={`${item.exam_label} ${item.no}번`}
      examLabel={item.exam_label}
      typeName={item.type_name}
      points={item.points}
      minutes={theaterMinutes(outline)}
      steps={steps}
      lectureDisclosure={disclosure.verified ? { verified: true, stopBefore: disclosure.stopBefore, preStopRisk: disclosure.preStopRisk } : { verified: false }}
      blocks={initial.blocks}
      checks={initial.checks}
      comparePairs={initial.comparePairs}
      v3Pairs={initial.v3Pairs}
      pairAbsence={loaded.pairAbsence}
      pairWithheld={loaded.pairWithheld}
      initialPairId={first(sp.pair) ?? null}
      currentSlug={slug}
      compareReturn={(() => {
        // 다른 문항의 비교에서 넘어왔다(`back`) — 같은 쌍을 그 문항 쪽에서 다시 연다. 문항 slug 형식만 받는다(열린 리디렉트 방지)
        const b = first(sp.back)
        if (!b || !/^[A-Za-z0-9]+-\d+$/.test(b)) return null
        const bid = fromItemSlug(b)
        const label = openById.get(bid)?.label ?? bid.replace('#', ' ') + '번'
        const pr = first(sp.pair)
        return { href: `/csat/item/${b}?scene=compare${pr ? `&pair=${encodeURIComponent(pr)}` : ''}${carry}`, label }
      })()}
      // 지금 읽은 분석 버전과 같은 버전으로 만든 탐구 데이터만 — 다르면 stale 로 빼고 기존 블록만 보인다
      inquiry={initial.inquiry}
      initialScene={parsedScene.scene}
      initialOverview={first(sp.view) === 'overview'}
      meaningSupport={loaded.meaningSupport}
      initialMeaning={msParams?.unitId ?? null}
      initialDepth={msParams?.depth ?? 'brief'}
      initialRelation={msParams?.relationId ?? null}
      initialBridge={msParams?.bridge ?? false}
      meaningNormalized={msParams?.normalized ?? false}
      initialJudgmentView={parsedScene.judgmentView}
      sceneNormalized={parsedScene.normalized}
      map={map}
      mapFailed={loaded.mapFailed}
      itemId={item.id}
      // 문항 사이를 옮길 때(비교 상대) 이어 갈 문맥 — 서가 조건(ret) · 지도 복귀(from=map · task · ws · step). 모두 검증한 값
      carry={carry}
      // 기출 찾기 — 독립 확인(check=1) 중에는 숨긴다(지정 문항을 임의 선택으로 바꾸지 않는다). 지도 복귀 조각은 위에서 검증한 값
      finder={checkMode ? null : { fromMap, mapCtxQuery: mapCtxQ }}
      // 기출 탐구에서 왔으면 같은 서가 조건으로(서가 경로만 · browseReturn), 아니면 내 학습 지도(v3 M1)
      backHref={browseReturn(first(sp.ret)) ?? '/csat'}
      backTo={browseReturn(first(sp.ret)) ? 'browse' : 'home'}
      // 「학습 지도로」 — 지도 홈(/csat)에 복귀 문맥(이 문항)을 싣는다. 홈의 첫 제안이 「탐구에서 돌아왔어요」 를 보인다
      mapReturn={fromMap ? itemMapReturnHref(parseMapReturn(returnQueryOf(sp)),toItemSlug(item.id)) : null}
      typeHref={item.type_id ? `/csat/browse?type=${encodeURIComponent(item.type_id)}` : null}
      // 같은 유형 다음 문항도 기출 탐구 조건(ret)을 이어 간다 — 「뒤로」 가 처음 고른 서가 조건으로 돌아가게
      // 지도에서 왔으면 지도 복귀 문맥(from=map · task · ws · step)도 이어 간다 — 다음 문항에서 「학습 지도로」 가 사라지지 않게
      next={nextPick ? { href: itemHrefWithCarry(nextPick.item.slug, carry), label: `${nextPick.item.exam_label} ${nextPick.item.no}번` } : null}
      paper={{ catalog: paperCatalog, examId, no: item.no }}
      gate={initial.gate}
      analysisVersion={item.analysis_version ?? null}
      judgmentItem={judgmentBound.item}
      sourceUnitsHash={loaded.boundUnitsHash}
      typeId={item.type_id ?? ''}
      source={{ url: paperUrl, direct: paper.paperUrl != null, reason: paper.reason }}
      siblings={siblings
        .slice()
        .sort((a, b) => b.exam_label.localeCompare(a.exam_label) || a.no - b.no)
        .map((s) => ({ id: s.id, slug: s.slug, label: s.exam_label, no: s.no, current: s.id === item.id }))}
    />
  )

  // 이 문항에서 확인할 읽기 원리(Phase 3) — 채택 사슬 · 적용 active · 주석 서명이 모두 맞을 때만 온다. 하나라도 빠지면 null(화면에 없음).
  // 게이트 조회가 실패해도 해설은 그대로 보인다 — 원리 칸만 빠진다
  const principle = await loadItemPrinciple(item.id).catch((e) => { console.error('[csat-item principle]', e); return null })
  const panel = principle ? (
    principle.taskKey === 'option-restate' || principle.taskKey === 'evidence-locate' ? (
      <EvidencePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as EvidencePanelProps)} />
    ) : principle.taskKey === 'contextual-sense' ? (
      <ContextSensePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as ContextSensePanelProps)} />
    ) : principle.taskKey === 'cohesion-link' ? (
      <CohesionPanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as CohesionPanelProps)} />
    ) : (
      <PrinciplePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as { sentenceCount: number; relationSentence: number })} />
    )
  ) : null
  if (checkMode && panel) {
    return (
      <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />{item.exam_label} {item.no}번 · 직접 확인</>}>
        <div data-testid="item-check-mode">
          <p className="mx-auto mt-6 max-w-3xl break-keep px-4 text-sm leading-relaxed text-[var(--t2)]">
            해설을 보기 전에 혼자 판단해 보는 확인이에요. 공개 문제지의 지문을 보며 문장 번호로 골라 주세요.
          </p>
          {panel}
          <p className="mx-auto mt-4 max-w-3xl break-keep px-4 text-sm">
            <a href={`/csat/item/${toItemSlug(item.id)}?from=map${first(sp.scene) ? `&scene=${parsedScene.scene}` : ''}${mapCtxQ}`} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" data-testid="item-check-explain">
              확인을 마쳤으면 해설 보기 →
            </a>
          </p>
        </div>
      </CsatShell>
    )
  }
  // 확인 모드인데 과제를 못 읽었거나 내려갔으면 해설(정답)을 열지 않는다 — 독립 확인 기회를 소모하지 않게 이용 불가로 끝낸다
  if (checkMode) {
    return (
      <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />{item.exam_label} {item.no}번 · 직접 확인</>}>
        <div data-testid="item-check-unavailable" className="mx-auto mt-6 max-w-3xl break-keep px-4 text-sm leading-relaxed text-[var(--t2)]">
          <p>지금은 이 문항의 확인 과제를 열 수 없어요. 해설은 확인 기회를 지키기 위해 보여 주지 않아요.</p>
          <p className="mt-3">
            <a href={`/csat/diagnosis?tab=map&view=full${mapCtxQ}`} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" data-testid="item-check-unavailable-back">
              학습 지도로 돌아가기 →
            </a>
          </p>
        </div>
      </CsatShell>
    )
  }
  // 새 과정 자료가 있는 문항의 「전체 분석 보기」는 참고 자료다 — 묶음 길을 함께 보이고, 옛 통재생 강의는 세우지 않는다(지시 10 P5 · 제외 문항에서만 남는다)
  const hasNewFlow = itemFlowFor(item.id) != null
  const bundleNote = inBundle ? (
    <p className="break-keep" data-testid="item-in-bundle" style={{ margin: '0 0 12px', fontSize: 14 }}>
      이 문항은 {inBundle.typeLabel} 묶음에 있어요 —{' '}
      <Link href={`/csat/bundle/${inBundle.id}`} data-testid="item-in-bundle-link" style={{ fontWeight: 700, textDecoration: 'underline', display: 'inline-block', minHeight: 44, lineHeight: '44px' }}>
        묶음으로 배우기
      </Link>
    </p>
  ) : null
  const body = principle ? (
    <>
      {bundleNote}
      {theater}
      {principle.taskKey === 'option-restate' || principle.taskKey === 'evidence-locate' ? (
        <EvidencePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as EvidencePanelProps)} />
      ) : principle.taskKey === 'contextual-sense' ? (
        <ContextSensePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as ContextSensePanelProps)} />
      ) : principle.taskKey === 'cohesion-link' ? (
        <CohesionPanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as unknown as CohesionPanelProps)} />
      ) : (
        <>
          <PrinciplePanel slug={toItemSlug(item.id)} principle={principle.principle} why={principle.why} {...(principle.panel as { sentenceCount: number; relationSentence: number })} />
          {/* E11 기출 → Practice: 같은 원리를 다른 기출에서 연습(판정 뒤 복습 예약 → 학습 지도 「다시 보기」 → 이 확인 과제로 재평가) */}
          <p className="mx-auto mt-4 max-w-3xl break-keep px-4 text-sm">
            <a href={`/csat/practice/${PRACTICE_SLUG}`} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              다른 기출 지문으로 한 번 더 확인하기 →
            </a>
          </p>
        </>
      )}
      {transfer}
    </>
  ) : (
    <>
      {bundleNote}
      {theater}
      {transfer}
    </>
  )

  // 강의가 없는 문항은 무대를 세우지 않는다 — 분석 블록과 지도는 그대로 읽힌다.
  // 2026-10-10 1440 통합: 해설 극장도 기출분석공간 레일 안에 둔다(일반 앱 셸에서는 이어서 · 서가 · 연습으로 가는 길이 없었다).
  return (
    <CsatShell place="item" exams={await railExams()} pill={<><BookOpen size={13} aria-hidden="true" />{item.exam_label} {item.no}번</>} bare>
      {meta && !hasNewFlow ? (
        // key = 문항 — 다른 문항으로 옮기면 강의 무대를 새로 세운다(앞 문항의 발화 · 자동 강조가 이어지지 않게 · 기출 찾기 FND3)
        <LectureStage key={item.id} slug={toItemSlug(item.id)} meta={meta} keys={false}>
          {body}
        </LectureStage>
      ) : (
        body
      )}
    </CsatShell>
  )
}

/** 문항을 내보내지 않을 때의 한 줄 — 보류 기간(embargo)과 판정 실패(연결 끊김 · fail-closed)를 다른 말로(E2E-A-3) */
function ItemHeldNotice({ failed, retryHref }: { failed: boolean; retryHref: string }) {
  return (
    <div className="mx-auto max-w-2xl break-keep py-10 text-sm leading-relaxed text-[var(--t2)]" data-testid="item-held" data-reason={failed ? 'gate_failure' : 'embargo'}>
      {failed ? (
        <>
          <p>이 문항을 열 수 있는지 지금 확인하지 못했어요. 연결이 잠깐 끊겼을 수 있어요.</p>
          <p className="mt-3">
            <a href={retryHref} className="underline underline-offset-4" data-testid="item-held-retry">다시 불러오기</a>
          </p>
        </>
      ) : (
        <p>이 회차의 해설은 지금 잠시 닫혀 있어요. 풀이 기록을 모으는 기간이 끝나면 다시 열려요.</p>
      )}
    </div>
  )
}

/** 단독 새 과정의 재확인 진입 — `?phase=delayed&src=<원 문항>` 만 받는다(형식 검증은 parseJudgeEntry). 그 밖은 null */
function flowRecheck(phase: string | undefined, src: string | undefined, slug: string): { src: string } | null {
  const e = parseJudgeEntry({ phase: phase ?? null, src: src ?? null }, slug)
  return e.phase === 'delayed' && e.src ? { src: e.src } : null
}
