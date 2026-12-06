// apps/web/src/lib/csat/learner.ts
//
// 학습자에게 내보내는 기출 분석 — **우리가 쓴 것만 나간다.**
//
// ⚠️ 평가원 지문 원문(`csat_items.passage`)은 여기 어디에서도 읽지 않는다. 학습자 화면이
//    쓰는 것은 유형 리포트와 문항 분석(우리 저작물)이고, 원문은 분석 안의 짧은 인용
//    (`answer_locus.quote`)까지다. 원문 전체가 필요하면 평가원 공개자료로 보내야 한다.
//
// 그래서 이 파일은 **일반 클라이언트**(RLS 적용)를 쓴다. service_role 을 쓰면 실수 한 번에
// 지문이 새므로, 새지 않는 것을 코드 구조로 보장한다 — RLS 가 published 만 열어 준다.

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'
import { examLabelOf, examOrder, schoolYearOf } from './exam-id'
import { createCsatClient, selectScopeItems } from './client'
import { embargoedItemIds, itemRevealDecision } from './embargo-gate'
import { examFilter, inScope as inScopeId, KICE_SCOPE, reportKey, SCOPES, type CsatScope } from './scope'
import { pagedSelect, pagedSelectIn } from '@/lib/supabase/paged-select'
import { learnerText } from './learner-text'
import { capQuoteWords, QUOTE_WORD_CAP } from './quote-display'
import { analysisWithOverlay, typeReportWithOverlay } from './method/overlay'
export { capQuoteWords, QUOTE_WORD_CAP } from './quote-display'

/**
 * RLS 를 그대로 따르는 학습자 클라이언트. `@vocaflow/types` 의 `Database` 는 스키마에서
 * 생성되므로 마이그레이션 `20260902055354` 적용 전 타입에는 `csat_*` 가 없다.
 * 완화 지점을 이 한 함수로 모은다 — 타입 재생성 뒤 제네릭만 되돌리면 전 경로가 다시 검사된다.
 */
async function csatDb(): Promise<SupabaseClient> {
  return (await createClient()) as unknown as SupabaseClient
}

export interface CsatTypeCard {
  type_id: string
  name: string
  section: string
  status: 'active' | 'retired'
  /** 사정권 기출에서 이 유형이 몇 문항인가 — 출제 비중 */
  items: number
  /** 최근 4개년(2023~) 문항 수 — 현행 설계에서의 비중 */
  recent: number
  /** 분석이 준비됐나 */
  ready: boolean
  /** 준비된 경우 한 줄 — 학습자가 실제로 미끄러지는 지점 */
  headline: string | null
  time_budget_sec: number | null
}

export interface CsatTypeDetail {
  type_id: string
  name: string
  items: number
  n_analyzed: number
  answer_locus_pattern: string | null
  procedure: { step: string; on_fail?: string }[]
  recurring_traps: { trap: string; count?: number; signature?: string }[]
  /** 접어 두기 전 전체 개수 — 화면이 «6/31» 처럼 말할 수 있어야 한다 */
  recurring_traps_total: number
  failure_modes: string[]
  failure_modes_total: number
  time_budget_sec: number | null
}

type TypeRow = { id: string; name: string; section: string; status: string }
type ItemRow = { type_id: string | null; exam_id: string }
type ReportRow = {
  type_id: string
  n_analyzed: number
  recurring_traps: unknown
  answer_locus_pattern: string | null
  procedure_steps: unknown
  failure_modes: unknown
  time_budget_sec: number | null
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

/** 회차 id 에서 학년도를 읽는다 — `2026` · `2014A` · `M2606` */
/** 비었거나 공백뿐이면 `null` — 화면이 빈 층을 그리지 않게 한다. */
const nonEmpty = (v: string | null | undefined): string | null => {
  const t = (v ?? '').trim()
  return t ? t : null
}

/** 학년도 — 회차 id 문법은 `exam-id.ts` 한곳이 읽는다 */
const yearOf = schoolYearOf

/**
 * 유형 카드 목록.
 *
 * **분석이 없는 유형도 숨기지 않는다.** 숨기면 학습자는 그 유형이 시험에 안 나온다고 읽는다.
 * 대신 「분석 준비 중」으로 담백하게 적는다(Calm UI — 없는 것을 재촉하지 않는다).
 */
/**
 * @param scope 관리자 `/admin/kice?set=hakpyeong&grade=N`. 학평 통계는 **문항 표 전체**(서비스 역할)로 센다 —
 *   학습자 뷰는 발행된 학평만 주므로 그것으로 세면 출제 수가 발행분으로 줄어든다. 평가원은 그대로 학습자 뷰.
 */
export async function loadCsatTypeCards(scope: CsatScope = KICE_SCOPE): Promise<{ cards: CsatTypeCard[]; error: string | null }> {
  const db = await csatDb()
  const svc = scope.set !== 'kice'
  const rk = reportKey(scope)

  // ⚠️ 문항은 **세는 것**이라 상한에 걸리면 안 된다. 2026-09-05 실측 802행으로 아직
  //    1,000 아래지만, 잘리는 날 오류 없이 「출제 비중」이 낮아진다(같은 결함이
  //    `loadCsatTypeItems` 에서는 이미 터져 68%를 「준비 중」으로 적고 있었다).
  type Res = { data: unknown; error: { message: string } | null }
  let itemRows: ItemRow[]
  let types: Res
  let reports: Res
  try {
    const [t, rows, r] = await Promise.all([
      db.from('csat_types').select('id, name, section, status').eq('in_scope', true),
      // 유형 카드의 기출 수는 통계 — 범위의 집합만(평가원: 학습자 뷰 organizer · 학평: 문항 표 전체를 학년 범위로, id 커서)
      svc
        ? selectScopeItems<ItemRow>(scope, 'type_id, exam_id')
        : pagedSelect<ItemRow>(
            (from, to) => db.from('csat_items_public').select('type_id, exam_id').eq('in_scope', true).eq('organizer', 'kice').range(from, to),
            'CSAT 유형 카드 문항',
          ),
      db.from('csat_type_reports').select('type_id, failure_modes, time_budget_sec').eq('status', 'published').eq('organizer', rk.organizer).eq('grade', rk.grade),
    ])
    types = t
    itemRows = rows
    reports = r
  } catch (e) {
    return { cards: [], error: e instanceof Error ? e.message : String(e) }
  }

  const bad = [types, reports].find((r) => r.error)
  if (bad?.error) return { cards: [], error: bad.error.message }

  const count = new Map<string, { items: number; recent: number }>()
  for (const it of itemRows) {
    if (!it.type_id) continue
    const e = count.get(it.type_id) ?? { items: 0, recent: 0 }
    e.items += 1
    if (yearOf(it.exam_id) >= 2023) e.recent += 1
    count.set(it.type_id, e)
  }

  const repOf = new Map(
    ((reports.data ?? []) as { type_id: string; failure_modes: unknown; time_budget_sec: number | null }[]).map(
      (r) => [r.type_id, r],
    ),
  )

  const cards: CsatTypeCard[] = ((types.data ?? []) as TypeRow[])
    .map((t) => {
      const c = count.get(t.id) ?? { items: 0, recent: 0 }
      const rep = repOf.get(t.id)
      const modes = arr<string>(rep?.failure_modes)
      return {
        type_id: t.id,
        name: t.name,
        section: t.section,
        status: t.status === 'retired' ? ('retired' as const) : ('active' as const),
        items: c.items,
        recent: c.recent,
        ready: Boolean(rep),
        headline: modes[0] ?? null,
        time_budget_sec: rep?.time_budget_sec ?? null,
      }
    })
    // 현행 설계에서 많이 나오는 유형부터. 폐지 유형은 뒤로 — 없애지는 않는다(옛 기출을 푸는 학습자가 있다)
    .sort((a, b) => Number(a.status === 'retired') - Number(b.status === 'retired') || b.recent - a.recent || b.items - a.items)

  return { cards, error: null }
}

/** 유형 하나의 분석 상세. 없으면 null (아직 준비되지 않은 유형) */
export async function loadCsatTypeDetail(typeId: string, scope: CsatScope = KICE_SCOPE): Promise<{ detail: CsatTypeDetail | null; error: string | null }> {
  const svc = scope.set !== 'kice'
  const rk = reportKey(scope)
  const db = await csatDb()

  // 문항 수는 **세는 값**이므로 여기도 페이지네이션한다 — 한 유형 최대 115행(실측)이라
  // 지금은 안 잘리지만, 세는 조회에 상한을 그대로 두면 언젠가 조용히 틀린다.
  let typeRes: { data: unknown; error: { message: string } | null }
  let itemCount: number
  let repRes: { data: unknown; error: { message: string } | null }
  try {
    const [t, rows, r] = await Promise.all([
      db.from('csat_types').select('id, name').eq('id', typeId).maybeSingle(),
      svc
        ? selectScopeItems<{ type_id: string | null }>(scope, 'type_id', typeId)
        : pagedSelect<{ type_id: string | null }>(
            (from, to) => db.from('csat_items_public').select('type_id').eq('in_scope', true).eq('type_id', typeId).eq('organizer', 'kice').range(from, to),
            'CSAT 유형 상세 문항',
          ),
      db
        .from('csat_type_reports')
        .select('type_id, n_analyzed, recurring_traps, answer_locus_pattern, procedure_steps, failure_modes, time_budget_sec')
        .eq('type_id', typeId)
        .eq('organizer', rk.organizer).eq('grade', rk.grade)
        .eq('status', 'published')
        .maybeSingle(),
    ])
    typeRes = t
    itemCount = rows.length
    repRes = r
  } catch (e) {
    return { detail: null, error: e instanceof Error ? e.message : String(e) }
  }

  const bad = [typeRes, repRes].find((r) => r.error)
  if (bad?.error) return { detail: null, error: bad.error.message }
  const t = typeRes.data as { id: string; name: string } | null
  if (!t) return { detail: null, error: null }

  // 분석 overlay(M5) — 평가원 보고의 함정 이름을 원장 오답 갈래로 덮어 읽는다
  const repRaw = repRes.data as ReportRow | null
  const rep = repRaw ? typeReportWithOverlay(typeId, repRaw, rk) : null
  if (!rep) {
    return {
      detail: {
        type_id: t.id,
        name: t.name,
        items: itemCount,
        n_analyzed: 0,
        answer_locus_pattern: null,
        procedure: [],
        recurring_traps: [],
        recurring_traps_total: 0,
        failure_modes: [],
        failure_modes_total: 0,
        time_budget_sec: null,
      },
      error: null,
    }
  }

  return {
    detail: {
      type_id: t.id,
      name: t.name,
      items: itemCount,
      n_analyzed: rep.n_analyzed,
      answer_locus_pattern: rep.answer_locus_pattern,
      procedure: arr<{ step: string; on_fail?: string }>(rep.procedure_steps),
      // **화면에 다 쏟지 않는다.** 청크를 합치면 한 유형의 함정 31종·실패 지점 61개가 된다.
      // 그것은 원장의 값이지 학습자가 한 번에 읽을 것이 아니다(작업기억 ~4항목 · Cognitive Load).
      // 잘라 낸 것이 아니라 **접어 둔 것**이므로 화면이 전체 개수를 함께 말한다.
      recurring_traps: arr<{ trap: string; count?: number; signature?: string }>(rep.recurring_traps)
        .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
        .slice(0, 6),
      recurring_traps_total: arr<unknown>(rep.recurring_traps).length,
      failure_modes: arr<string>(rep.failure_modes).slice(0, 6),
      failure_modes_total: arr<unknown>(rep.failure_modes).length,
      time_budget_sec: rep.time_budget_sec,
    },
    error: null,
  }
}

/** 한 회차를 번호 순서로 푸는 계획의 한 줄 */
export interface CsatPlanRow {
  no: number
  type_id: string
  type_name: string
  points: number | null
  time_budget_sec: number | null
  ready: boolean
  /** 이 유형의 첫 단계 — 번호를 만났을 때 가장 먼저 할 동작 */
  first_step: string | null
}

export interface CsatPlan {
  exam_id: string
  exam_label: string
  rows: CsatPlanRow[]
  scope_points: number
  /** 절차가 준비된 문항의 시간 예산 합 */
  budget_sec: number
  ready_items: number
  /** 시험에서 독해에 쓸 수 있는 시간(초). 영어 70분 중 듣기 약 25분을 뺀 값 */
  available_sec: number
  error: string | null
}

/** 영어 시험 70분 = 4,200초. 듣기 방송이 약 25분(1,500초)이므로 독해 몫은 2,700초다. */
export const CSAT_READING_SECONDS = 2700

/**
 * **한 회차 주파 계획.**
 *
 * 유형별 분석을 낱개로 읽는 것과, 그것을 **번호 순서로 늘어놓는 것**은 다른 물건이다.
 * 시험장에서 학습자가 만나는 것은 유형 목록이 아니라 18번부터 45번까지의 줄이고,
 * 그 줄을 시간 안에 통과할 수 있는지가 **독해 실점 0** 의 실제 조건이다.
 *
 * 그래서 이 화면은 **시간 예산 합계를 시험 시간과 나란히 적는다.** 합이 넘으면 절차가
 * 아무리 옳아도 쓸 수 없다 — 그건 분석의 결함이지 학습자의 결함이 아니다.
 *
 * 번호별 유형은 2019학년도부터 고정이므로(이 저장소 실측 명제 E11) 최신 회차 하나를
 * 본으로 쓴다. 본이 될 회차가 없으면 빈 계획을 돌려준다.
 */
/** @param scope 평가원 = 최신 수능 · 학평 = 그 학년의 최신 학력평가 */
export async function loadCsatPlan(scope: CsatScope = KICE_SCOPE): Promise<CsatPlan> {
  const db = await csatDb()
  const rk = reportKey(scope)
  const empty: CsatPlan = {
    exam_id: '',
    exam_label: '',
    rows: [],
    scope_points: 0,
    budget_sec: 0,
    ready_items: 0,
    available_sec: CSAT_READING_SECONDS,
    error: null,
  }

  const ef = examFilter(scope)
  const examRes =
    scope.set === 'kice'
      ? await db.from('csat_exams').select('id, label, year, month, kind').eq('kind', 'suneung').order('year', { ascending: false }).limit(1).maybeSingle()
      : await db
          .from('csat_exams')
          .select('id, label, year, month, kind')
          .eq('organizer', 'edu_office')
          .eq('grade', ef.grade ?? 3)
          .order('year', { ascending: false })
          .order('month', { ascending: false })
          .limit(1)
          .maybeSingle()
  if (examRes.error) return { ...empty, error: examRes.error.message }
  const exam = examRes.data as { id: string; label: string } | null
  if (!exam) return empty

  const [itemsRes, typesRes, repsRes] = await Promise.all([
    // 학평 회차는 발행 여부와 무관하게 회차 전체를 본다(관리자 계획) — 서비스 역할로 그 회차만 짚는다
    scope.set === 'kice'
      ? db.from('csat_items_public').select('no, type_id, points').eq('exam_id', exam.id).eq('in_scope', true)
      : createCsatClient().from('csat_items').select('no, type_id, points').eq('exam_id', exam.id).eq('in_scope', true),
    db.from('csat_types').select('id, name'),
    db.from('csat_type_reports').select('type_id, time_budget_sec, procedure_steps').eq('status', 'published').eq('organizer', rk.organizer).eq('grade', rk.grade),
  ])
  const bad = [itemsRes, typesRes, repsRes].find((r) => r.error)
  if (bad?.error) return { ...empty, exam_id: exam.id, exam_label: exam.label, error: bad.error.message }

  const nameOf = new Map(((typesRes.data ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]))
  const repOf = new Map(
    ((repsRes.data ?? []) as { type_id: string; time_budget_sec: number | null; procedure_steps: unknown }[]).map(
      (r) => [r.type_id, r],
    ),
  )

  const rows: CsatPlanRow[] = ((itemsRes.data ?? []) as { no: number; type_id: string | null; points: number | null }[])
    .filter((i) => i.type_id)
    .map((i) => {
      const rep = repOf.get(i.type_id as string)
      const steps = arr<{ step?: string }>(rep?.procedure_steps)
      return {
        no: i.no,
        type_id: i.type_id as string,
        type_name: nameOf.get(i.type_id as string) ?? i.type_id!,
        points: i.points,
        time_budget_sec: rep?.time_budget_sec ?? null,
        ready: Boolean(rep),
        first_step: steps[0]?.step ?? null,
      }
    })
    .sort((a, b) => a.no - b.no)

  return {
    exam_id: exam.id,
    exam_label: exam.label,
    rows,
    scope_points: rows.reduce((a, r) => a + (r.points ?? 0), 0),
    budget_sec: rows.reduce((a, r) => a + (r.time_budget_sec ?? 0), 0),
    ready_items: rows.filter((r) => r.ready).length,
    available_sec: CSAT_READING_SECONDS,
    error: null,
  }
}

// ─────────────────────────────────────────────────────────────────────
// 문항 단위 — **「이 문제의 답이 왜 이것인가」**
//
// 유형 리포트는 "이 유형은 이렇게 푼다" 를 말한다. 그런데 학습자가 실제로 막히는 자리는
// **눈앞의 한 문항**이고, 알고 싶은 것은 "그래서 왜 ③인가" 하나다. 그 답이 화면에 없으면
// 유형 절차는 외울 것이 하나 더 늘어난 것에 지나지 않는다.
//
// ⚠️ **원문은 여기서도 안 나간다.** 지문·선지는 평가원 저작물이라 `csat_items_public` 뷰에
//    컬럼 자체가 없다. 이 화면이 내보내는 것은 **우리가 쓴 설명**과 그 안의 짧은 인용까지이고,
//    학습자는 문항 원문을 평가원 공개자료에서 함께 본다. 곧 이 화면은 **해설**이다.
// ─────────────────────────────────────────────────────────────────────

// URL 에 쓰는 문항 id — 정의는 `item-slug.ts`(아무것도 import 하지 않는 순수 모듈)에 있다.
// 여기서는 부르는 쪽의 import 경로를 유지하려고 다시 내보낸다.
export { fromItemSlug, toItemSlug } from './item-slug'
import { toItemSlug } from './item-slug'
import { parseDesign, type PassageDesign } from './design'

export interface CsatItemBrief {
  id: string
  slug: string
  exam_label: string
  no: number
  points: number | null
  answer: number | null
  /** 정답 확정 근거가 실제로 적혀 있나 — 없으면 목록에서 「준비 중」으로 말한다 */
  explained: boolean
}

export interface CsatItemExplain {
  id: string
  exam_label: string
  no: number
  points: number | null
  answer: number | null
  type_id: string | null
  type_name: string | null
  /** 답을 모르는 회차 — 정답표가 없으면 「왜 정답인가」를 쓸 수 없다 */
  answer_unknown: boolean
  /**
   * **1층 — 이 문항이 재는 능력.** 한 호흡(중앙값 91자 · 최대 215자, 실측 2026-09-17).
   *
   * ⚠️ 802문항 **전부**에 쓰여 있었는데 이 로더가 한 번도 안 읽었다 — 그래서 화면에 한 번도
   *   안 나왔다. 해설이 「왜 ③인가」부터 시작하면 학습자는 **무엇을 연습하는 중인지** 모른 채
   *   근거를 따라간다. 이것이 그 틀이다.
   */
  measured_ability: string | null
  /** **2층 — 출제 의도.** 중앙값 177자 · 최대 438자라 기본으로 접는다. 역시 한 번도 안 나왔다. */
  design_intent: string | null
  /** ① 답이 왜 이것인가 */
  why_correct: string | null
  evidence_quote: string | null
  /** 표시 상한 때문에 말줄임표를 붙였는가. 원래 인용의 말줄임과 구별한다. */
  evidence_quote_truncated?: boolean
  evidence_reasoning: string | null
  /** ② 나머지가 왜 아닌가 */
  distractors: { n: number; trap: string | null; why_tempting: string | null; how_to_reject: string | null }[]
  /** ③ 다시 풀 때의 순서 */
  procedure: { step: string; on_fail?: string }[]
  /** 유형 일반 절차(csat_type_reports.procedure_steps) — 이 문항 밖으로 옮겨 쓸 수 있는 순서. 없으면 [] */
  type_procedure: { step: string; on_fail?: string }[]
  /** 그 절차를 뽑은 분석 문항 수 */
  type_procedure_n: number | null
  required_vocab: string[]
  time_budget_sec: number | null
  /** **출제 설계 주석** — 문장 역할 · 구조 패턴 · 정답 표현 변환(`lib/csat/design.ts`). 주석 없는 문항은 null */
  design: PassageDesign | null
  /** 읽은 발행 분석의 버전 — 이 버전에 묶인 파생물(탐구 데이터 등)만 보인다. 분석이 없으면 null */
  analysis_version: number | null
}

type AnalysisRow = {
  item_id: string
  version: number
  answer_unknown: boolean
  measured_ability?: string | null
  design_intent?: string | null
  answer_locus: { quote?: string; reasoning?: string; passage_design?: unknown } | null
  choice_analysis: {
    n: number
    verdict?: string
    trap?: string | null
    why_correct?: string | null
    why_tempting?: string | null
    how_to_reject?: string | null
  }[] | null
  solve_procedure: { step: string; on_fail?: string }[] | null
  required_vocab: string[] | null
  time_budget_sec: number | null
}

/**
 * 한 유형에 딸린 기출 문항 목록 — 최신 회차 먼저.
 *
 * ⚠️ **조회 실패와 「아직 없음」을 같은 값으로 뭉개지 않는다.** 예전에는 둘 다 `[]` 라
 *    화면이 「이 유형의 기출」 섹션을 **아무 말 없이 통째로 지웠다** — 문항 해설로 가는
 *    유일한 문이 그 섹션이다. 게다가 머리글의 「기출 41문항」은 다른 쿼리라 그대로 떠서
 *    한 화면 안에서 서로 모순됐다. 같은 파일의 다른 로더들
 *    (`loadCsatTypeCards`·`loadCsatTypeDetail`·`loadCsatPlan`)은 전부 `error` 를 밖으로
 *    내보낸다 — 이 함수만 삼키고 있었다.
 */
export async function loadCsatTypeItems(
  typeId: string,
  scope?: CsatScope,
): Promise<{ items: CsatItemBrief[]; error: string | null }> {
  const db = await csatDb()
  // 문항은 학습자 뷰(평가원 + 발행된 학평)에서, 회차 이름은 «받은 문항의 회차만» id 로 짚어 읽는다 —
  // 회차 표를 통째로 평가원으로 좁히면 발행된 학평 문항의 이름이 비었다(2026-10-01 학평 전면 적용)
  // 범위: 평가원 + 발행 학평 목록(같은 목록 · 출처로 가른다)
  const itemsAll = await db.from('csat_items_public').select('id, exam_id, no, points, answer').eq('type_id', typeId).eq('in_scope', true)
  // 관리자가 범위를 고르면 그 집합(학년)만 — 같은 판정을 id 로(scope.ts inScope)
  const itemsRes = scope && itemsAll.data
    ? { ...itemsAll, data: (itemsAll.data as { id: string }[]).filter((r) => inScopeId(r.id, scope)) }
    : itemsAll
  const examIds = [...new Set(((itemsRes.data ?? []) as { exam_id: string }[]).map((r) => r.exam_id))]
  const examsRes = examIds.length
    ? await db.from('csat_exams').select('id, label, year, month').in('id', examIds)
    : { data: [], error: null }
  if (itemsRes.error || examsRes.error) {
    return { items: [], error: itemsRes.error?.message ?? examsRes.error?.message ?? '기출 목록을 불러오지 못했어요.' }
  }

  const exam = new Map(
    ((examsRes.data ?? []) as { id: string; label: string; year: number; month: number }[]).map((e) => [e.id, e]),
  )
  const items = (itemsRes.data ?? []) as {
    id: string
    exam_id: string
    no: number
    points: number | null
    answer: number | null
  }[]

  // ⚠️ **이 유형의 문항만 받는다.** 예전에는 `csat_item_analyses` 의 published 를 **전량**
  //    받아 세었는데, 그 표는 한 문항에 버전마다 한 행이라 2026-09-05 실측 **2,234행**이었다.
  //    PostgREST 는 오류 없이 1,000행에서 끊으므로 뒤쪽 문항의 분석이 통째로 사라졌고,
  //    화면은 **802문항 중 544(68%)를 「준비 중」** 이라고 적었다 — 눌러 들어가면 해설이
  //    멀쩡히 다 나오는데도. 학습자는 그 문항을 안 누른다(없다고 말했으니까).
  //    한 유형은 최대 115문항(실측)이라 `.in()` 으로 좁히면 상한과 무관해지고,
  //    버전이 더 쌓여도 `pagedSelectIn` 이 끝까지 받는다.
  let aRows: { item_id: string; version: number; choice_analysis: AnalysisRow['choice_analysis'] }[] = []
  try {
    aRows = await pagedSelectIn<{
      item_id: string
      version: number
      choice_analysis: AnalysisRow['choice_analysis']
    }>(
      items.map((i) => i.id),
      (chunk, from, to) =>
        db
          .from('csat_item_analyses')
          .select('item_id, choice_analysis, version')
          .eq('status', 'published')
          .in('item_id', chunk)
          .range(from, to),
      'CSAT 유형 문항 해설 판정',
    )
  } catch {
    // 해설 유무를 못 읽은 것이지 문항이 없는 것은 아니다 — 목록은 그대로 내주고
    // 「준비 중」 표시만 붙지 않는다(없는 것을 있다고 말하지 않는 쪽이 맞다).
    aRows = []
  }

  // 같은 이유로 여기도 버전이 여럿이다. 「해설 있음」은 **최신 버전**으로 판정한다 —
  // 옛 버전에만 근거가 있고 최신에는 없는 경우를 「있음」으로 세면 빈 해설로 학습자를 보낸다.
  // 「설명이 있다」의 기준은 **정답 선지에 why_correct 가 있는가** 하나다.
  // 분석 행이 있다는 것만으로 있다고 말하면, 비어 있는 해설로 학습자를 보내게 된다.
  const latest = new Map<string, { version: number; choice_analysis: AnalysisRow['choice_analysis'] }>()
  for (const r of aRows) {
    const cur = latest.get(r.item_id)
    if (!cur || r.version > cur.version) latest.set(r.item_id, r)
  }
  const explained = new Set(
    [...latest.entries()]
      .filter(([, r]) => (r.choice_analysis ?? []).some((c) => c.verdict === 'correct' && (c.why_correct ?? '').length >= 40))
      .map(([id]) => id),
  )

  // 보류 시험 문항은 정답 · 해설 유무를 내지 않는다(목록에는 남긴다 — 문항이 없다고 말하지 않는다)
  const held = await embargoedItemIds(items.map((i) => i.id))
  const brief = items
    .map((it) => ({
      id: it.id,
      slug: toItemSlug(it.id),
      exam_label: exam.get(it.exam_id)?.label ?? examLabelOf(it.exam_id) ?? it.exam_id,
      no: it.no,
      points: it.points,
      answer: held.has(it.id) ? null : it.answer,
      explained: !held.has(it.id) && explained.has(it.id),
    }))
    .sort((a, b) => {
      // 최근 회차부터 — 학평의 학년·같은 달 순서까지 정렬 규칙 한곳(exam-id.ts examOrder)
      return examOrder(b.id) - examOrder(a.id) || a.no - b.no
    })

  return { items: brief, error: null }
}

/** 문항 하나의 해설 */
export async function loadCsatItemExplain(
  id: string,
  opts: { admin?: boolean } = {},
): Promise<{ item: CsatItemExplain | null; error: string | null; held?: true; gateFailed?: true }> {
  // 보류 시험 문항(오답 원인 Pilot 수집 중)이면 정답 · 분석을 읽기 전에 멈춘다 — 판정 실패도 보류(embargo-gate).
  //   gateFailed = 보류가 아니라 판정 자체가 실패한 것(연결 끊김 등) — 화면만 다른 말을 한다(E2E-A-3). held 는 둘 다 true(fail-closed).
  // 관리자 검수 화면(인증된 관리자 경로)은 관문 밖이다 — 막으면 보류 문항이 관리자에게 404 가 된다(Codex P2)
  if (!opts.admin) {
    const d = await itemRevealDecision([id])
    if (d.failed || d.held.has(id)) return { item: null, error: null, held: true, ...(d.failed ? { gateFailed: true as const } : {}) }
  }
  const db = await csatDb()
  const [itemRes, aRes] = await Promise.all([
    db.from('csat_items_public').select('id, exam_id, no, points, answer, type_id').eq('id', id).maybeSingle(),
    // ⚠️ **한 문항에 published 가 여러 행 있다.** 드레인이 분석을 고칠 때 덮어쓰지 않고
    //    **버전을 올려 새 행**을 넣기 때문이다(옛 분석을 지우지 않는 것이 그 설계의 요점이다).
    //    그래서 `maybeSingle()` 은 여러 행을 만나 **빈손으로 돌아온다** — 화면은 멀쩡히 뜨고
    //    「아직 쓰는 중이에요」만 뜬다. DB 에는 근거가 다 들어 있는데도.
    //    실측 2026-09-03: 606건을 보강 적재한 직후 이 화면이 전부 그렇게 보였고, e2e 가 잡았다.
    //    **언제나 최신 버전 하나**를 집는다.
    db
      .from('csat_item_analyses')
      .select(
        'item_id, answer_unknown, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, required_vocab, time_budget_sec, version',
      )
      .eq('item_id', id)
      .eq('status', 'published')
      .order('version', { ascending: false })
      .limit(1),
  ])
  if (itemRes.error) return { item: null, error: itemRes.error.message }
  if (!itemRes.data) return { item: null, error: null }

  const it = itemRes.data as { id: string; exam_id: string; no: number; points: number | null; answer: number | null; type_id: string | null }
  const itemReportKey = reportKey(SCOPES.find((sc) => inScopeId(it.id, sc)) ?? KICE_SCOPE)
  const [examRes, typeRes, repRes] = await Promise.all([
    db.from('csat_exams').select('label').eq('id', it.exam_id).maybeSingle(),
    it.type_id ? db.from('csat_types').select('name').eq('id', it.type_id).maybeSingle() : Promise.resolve({ data: null }),
    // 유형 일반 절차 — 이 문항이 속한 집합(평가원 · 학평 학년)의 발행 보고서. 못 읽어도 해설은 그대로
    it.type_id
      ? db.from('csat_type_reports').select('procedure_steps, n_analyzed').eq('type_id', it.type_id).eq('status', 'published')
          .eq('organizer', itemReportKey.organizer).eq('grade', itemReportKey.grade).limit(1)
      : Promise.resolve({ data: [] as unknown[] }),
  ])
  const rep = ((repRes.data ?? []) as { procedure_steps: unknown; n_analyzed: number | null }[])[0] ?? null

  // 분석 overlay(M5) — 고친 칸이 있으면 덮어 읽는다(원본 행은 그대로)
  const aRaw = ((aRes.data ?? [])[0] ?? null) as AnalysisRow | null
  const a = aRaw ? analysisWithOverlay(it.id, aRaw) : null
  const chs = a?.choice_analysis ?? []
  const correct = chs.find((c) => c.verdict === 'correct') ?? null

  return {
    item: {
      id: it.id,
      exam_label: (examRes.data as { label?: string } | null)?.label ?? it.exam_id,
      no: it.no,
      points: it.points,
      answer: it.answer,
      type_id: it.type_id,
      type_name: (typeRes.data as { name?: string } | null)?.name ?? null,
      answer_unknown: a?.answer_unknown === true,
      // 학습자 문장은 분석 작업 메모를 걷어 낸다(learner-text — 원본 분석은 그대로)
      measured_ability: learnerText(nonEmpty(a?.measured_ability), it.type_id),
      design_intent: learnerText(nonEmpty(a?.design_intent), it.type_id),
      why_correct: learnerText(correct?.why_correct ?? null, it.type_id),
      evidence_quote: capQuoteWords(a?.answer_locus?.quote ?? null),
      evidence_quote_truncated: (a?.answer_locus?.quote?.trim().split(/\s+/).length ?? 0) > QUOTE_WORD_CAP,
      evidence_reasoning: learnerText(a?.answer_locus?.reasoning ?? null, it.type_id),
      design: parseDesign(a?.answer_locus?.passage_design),
      analysis_version: a?.version ?? null,
      distractors: chs
        .filter((c) => c.verdict === 'distractor')
        .map((c) => ({
          n: c.n,
          trap: c.trap ?? null,
          why_tempting: learnerText(c.why_tempting ?? null, it.type_id),
          how_to_reject: learnerText(c.how_to_reject ?? null, it.type_id),
        }))
        .sort((x, y) => x.n - y.n),
      procedure: a?.solve_procedure ?? [],
      type_procedure: arr<{ step: string; on_fail?: string }>(rep?.procedure_steps).filter((p) => typeof p?.step === 'string' && p.step.trim().length > 0),
      type_procedure_n: rep?.n_analyzed ?? null,
      required_vocab: a?.required_vocab ?? [],
      time_budget_sec: a?.time_budget_sec ?? null,
    },
    error: null,
  }
}
