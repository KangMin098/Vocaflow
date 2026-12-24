// apps/web/src/lib/csat/bundles/load.ts
//
// **서버 전용 — 기출 묶음 자료의 정답 보호 경계.** 묶음 정의(`<id>.json`)와 강의 조각(`<id>.lecture.json`)을 읽어
//   ① 첫 응답용 `PublicBundle`(정답 · 근거 · 함정 · 역할 · 대조 · 기준 · 과제 accept 없음)
//   ② 노출 원장(learning_exposures · answer_direct) 확인 뒤의 공개 자료(문항 메모 · 대조 장 · 강의 조각)
// 로 나눈다. 클라이언트 컴포넌트는 이 파일을 import 하지 않는다(정답이 번들에 들어간다).

import 'server-only'
import { criteriaSliceOf } from '../method/ledger'
import { lureBundleOf } from '../method/reveal-ledger'

import type { SupabaseClient } from '@supabase/supabase-js'

import { examLabelOf } from '@/lib/csat/exam-id'
import { toItemSlug } from '@/lib/csat/item-slug'
import { teachingModelOf } from '@/lib/csat/teaching-contract'
import { captionText } from '@/lib/csat/lecture/caption-text'
import { speakKo, speakSegments } from '@/lib/csat/lecture/speakable'
import type { LectureCue, LectureRole, LectureSegment } from '@/lib/csat/lecture/types'
import { withComputedTimes } from '@/lib/csat/lecture/validate'

import { DEFAULT_SCENE_WORDS, type BundleDef, type ContrastReveal, type FragmentKind, type FragmentPart, type FragmentPause, type FragmentPayload, type ItemReveal, type PublicBundle, type PublicBundleItem, type TaskGrade } from './model'
import type { BundleEntry, StandaloneEntry } from './progress'
import blank01 from './blank-01.json'
import blank01Lecture from './blank-01.lecture.json'
import gist01 from './gist-01.json'
import gist01Lecture from './gist-01.lecture.json'
import grammar01 from './grammar-01.json'
import grammar01Lecture from './grammar-01.lecture.json'
import insert01 from './insert-01.json'
import insert01Lecture from './insert-01.lecture.json'
import irrelevant01 from './irrelevant-01.json'
import irrelevant01Lecture from './irrelevant-01.lecture.json'
import imply01 from './imply-01.json'
import imply01Lecture from './imply-01.lecture.json'
import order01 from './order-01.json'
import order01Lecture from './order-01.lecture.json'
import purpose01 from './purpose-01.json'
import purpose01Lecture from './purpose-01.lecture.json'
import summary01 from './summary-01.json'
import summary01Lecture from './summary-01.lecture.json'
import vocab01 from './vocab-01.json'
import vocab01Lecture from './vocab-01.lecture.json'
import fact01 from './fact-01.json'
import fact01Lecture from './fact-01.lecture.json'
import claim01 from './claim-01.json'
import claim01Lecture from './claim-01.lecture.json'
import topic01 from './topic-01.json'
import topic01Lecture from './topic-01.lecture.json'
import title01 from './title-01.json'
import title01Lecture from './title-01.lecture.json'
import xtitle01 from './xtitle-01.json'
import xtitle01Lecture from './xtitle-01.lecture.json'
import mood01 from './mood-01.json'
import mood01Lecture from './mood-01.lecture.json'
import xblank01 from './xblank-01.json'
import xblank01Lecture from './xblank-01.lecture.json'
import blank201 from './blank2-01.json'
import blank201Lecture from './blank2-01.lecture.json'
import xvocab01 from './xvocab-01.json'
import xvocab01Lecture from './xvocab-01.lecture.json'
import refer01 from './refer-01.json'
import refer01Lecture from './refer-01.lecture.json'
import xrefer01 from './xrefer-01.json'
import xrefer01Lecture from './xrefer-01.lecture.json'
import xorder01 from './xorder-01.json'
import xorder01Lecture from './xorder-01.lecture.json'
import notice01 from './notice-01.json'
import notice01Lecture from './notice-01.lecture.json'
import xfact01 from './xfact-01.json'
import xfact01Lecture from './xfact-01.lecture.json'
import chart01 from './chart-01.json'
import chart01Lecture from './chart-01.lecture.json'
import purpose02 from './purpose-02.json'
import purpose02Lecture from './purpose-02.lecture.json'
import claim02 from './claim-02.json'
import claim02Lecture from './claim-02.lecture.json'
import gist02 from './gist-02.json'
import gist02Lecture from './gist-02.lecture.json'
import topic02 from './topic-02.json'
import topic02Lecture from './topic-02.lecture.json'
import title02 from './title-02.json'
import title02Lecture from './title-02.lecture.json'
import summary02 from './summary-02.json'
import summary02Lecture from './summary-02.lecture.json'
import grammar02 from './grammar-02.json'
import grammar02Lecture from './grammar-02.lecture.json'
import grammar03 from './grammar-03.json'
import grammar03Lecture from './grammar-03.lecture.json'
import vocab02 from './vocab-02.json'
import vocab02Lecture from './vocab-02.lecture.json'
import imply02 from './imply-02.json'
import imply02Lecture from './imply-02.lecture.json'
import irrelevant02 from './irrelevant-02.json'
import irrelevant02Lecture from './irrelevant-02.lecture.json'
import order02 from './order-02.json'
import order02Lecture from './order-02.lecture.json'
import order03 from './order-03.json'
import order03Lecture from './order-03.lecture.json'
import order04 from './order-04.json'
import order04Lecture from './order-04.lecture.json'
import insert02 from './insert-02.json'
import insert02Lecture from './insert-02.lecture.json'
import insert03 from './insert-03.json'
import insert03Lecture from './insert-03.lecture.json'
import insert04 from './insert-04.json'
import insert04Lecture from './insert-04.lecture.json'
import blank02 from './blank-02.json'
import blank02Lecture from './blank-02.lecture.json'
import blank03 from './blank-03.json'
import blank03Lecture from './blank-03.lecture.json'
import blank04 from './blank-04.json'
import blank04Lecture from './blank-04.lecture.json'
import blank05 from './blank-05.json'
import blank05Lecture from './blank-05.lecture.json'
import blank06 from './blank-06.json'
import blank06Lecture from './blank-06.lecture.json'
import blank07 from './blank-07.json'
import blank07Lecture from './blank-07.lecture.json'
import blank08 from './blank-08.json'
import blank08Lecture from './blank-08.lecture.json'
import { optionOrder, shownAccept } from './option-order'
import { ITEM_FLOW_ID, itemFlowDef, itemFlowId, itemFlowIds, itemFlowLecture, itemV1Of } from '@/lib/csat/items/flow'

// ── 강의 조각 원본(규격 v2 §4) ───────────────────────────────────────

/** 약식 큐 — 한국어 문자열 안의 ` // ` 는 짧은 쉼(약 500ms, TTS 에서는 SSML break). tip = 요령 문장(규격 v2.1 ⑧ — 이 큐나 다음 큐에 「단,」) */
/** `{ to: 'sentence:k' }` = 큐 안 시점 표시(규격 v2.2 §3) — 그 자리부터 화면 타깃이 바뀐다(엔진에는 쉼 0 의 큐로 나뉘어 간다) */
export type CueSeg = string | { en: string } | { to: string }
export interface ShortCue { r: LectureRole; t: string; p?: number; s: CueSeg[]; tip?: boolean }
/** punch = 조각의 한 방(규격 v2.1 ① — 조각 마지막 문장, 후렴이 붙는 조각은 후렴 바로 앞 문장) */
export interface RawFragment { cues: ShortCue[]; pauses?: FragmentPause[]; punch?: string }
export interface BundleLectureData {
  bundle: string
  spec: string
  /** 묶음 후렴(규격 v2.1 ⑦) — 공부 문항 transform 끝 · contrast 끝에 글자 그대로 */
  refrain?: string
  items: Record<string, { open?: RawFragment; transform?: RawFragment; lures?: Record<string, { long?: RawFragment; short?: RawFragment }> }>
  contrast?: RawFragment
}

/** 강의 자료가 규격 모양인지(작성 중인 자료는 null — 화면은 강의 없이 판단 · 대조로 간다) */
function lectureOf(raw: unknown): BundleLectureData | null {
  const r = raw as Partial<BundleLectureData> | null
  return r && typeof r === 'object' && r.items && typeof r.items === 'object' ? (r as BundleLectureData) : null
}

/** 묶음 등록부 — id → 정의 · 강의. 새 묶음은 여기 한 줄 */
const BUNDLES: Record<string, { def: BundleDef; lecture: BundleLectureData | null }> = Object.fromEntries(
  [
    { def: purpose01 as BundleDef, lecture: lectureOf(purpose01Lecture) },
    { def: blank01 as BundleDef, lecture: lectureOf(blank01Lecture) },
    { def: insert01 as BundleDef, lecture: lectureOf(insert01Lecture) },
    { def: gist01 as unknown as BundleDef, lecture: lectureOf(gist01Lecture) },
    { def: irrelevant01 as unknown as BundleDef, lecture: lectureOf(irrelevant01Lecture) },
    { def: grammar01 as unknown as BundleDef, lecture: lectureOf(grammar01Lecture) },
    { def: order01 as unknown as BundleDef, lecture: lectureOf(order01Lecture) },
    { def: imply01 as unknown as BundleDef, lecture: lectureOf(imply01Lecture) },
    { def: summary01 as unknown as BundleDef, lecture: lectureOf(summary01Lecture) },
    { def: vocab01 as unknown as BundleDef, lecture: lectureOf(vocab01Lecture) },
    { def: fact01 as unknown as BundleDef, lecture: lectureOf(fact01Lecture) },
    { def: claim01 as unknown as BundleDef, lecture: lectureOf(claim01Lecture) },
    { def: topic01 as unknown as BundleDef, lecture: lectureOf(topic01Lecture) },
    { def: title01 as unknown as BundleDef, lecture: lectureOf(title01Lecture) },
    { def: xtitle01 as unknown as BundleDef, lecture: lectureOf(xtitle01Lecture) },
    { def: mood01 as unknown as BundleDef, lecture: lectureOf(mood01Lecture) },
    { def: xblank01 as unknown as BundleDef, lecture: lectureOf(xblank01Lecture) },
    { def: blank201 as unknown as BundleDef, lecture: lectureOf(blank201Lecture) },
    { def: xvocab01 as unknown as BundleDef, lecture: lectureOf(xvocab01Lecture) },
    { def: refer01 as unknown as BundleDef, lecture: lectureOf(refer01Lecture) },
    { def: xrefer01 as unknown as BundleDef, lecture: lectureOf(xrefer01Lecture) },
    { def: xorder01 as unknown as BundleDef, lecture: lectureOf(xorder01Lecture) },
    { def: notice01 as unknown as BundleDef, lecture: lectureOf(notice01Lecture) },
    { def: xfact01 as unknown as BundleDef, lecture: lectureOf(xfact01Lecture) },
    { def: chart01 as unknown as BundleDef, lecture: lectureOf(chart01Lecture) },
    { def: purpose02 as unknown as BundleDef, lecture: lectureOf(purpose02Lecture) },
    { def: claim02 as unknown as BundleDef, lecture: lectureOf(claim02Lecture) },
    { def: gist02 as unknown as BundleDef, lecture: lectureOf(gist02Lecture) },
    { def: topic02 as unknown as BundleDef, lecture: lectureOf(topic02Lecture) },
    { def: title02 as unknown as BundleDef, lecture: lectureOf(title02Lecture) },
    { def: summary02 as unknown as BundleDef, lecture: lectureOf(summary02Lecture) },
    { def: grammar02 as unknown as BundleDef, lecture: lectureOf(grammar02Lecture) },
    { def: grammar03 as unknown as BundleDef, lecture: lectureOf(grammar03Lecture) },
    { def: vocab02 as unknown as BundleDef, lecture: lectureOf(vocab02Lecture) },
    { def: imply02 as unknown as BundleDef, lecture: lectureOf(imply02Lecture) },
    { def: irrelevant02 as unknown as BundleDef, lecture: lectureOf(irrelevant02Lecture) },
    { def: order02 as unknown as BundleDef, lecture: lectureOf(order02Lecture) },
    { def: order03 as unknown as BundleDef, lecture: lectureOf(order03Lecture) },
    { def: order04 as unknown as BundleDef, lecture: lectureOf(order04Lecture) },
    { def: insert02 as unknown as BundleDef, lecture: lectureOf(insert02Lecture) },
    { def: insert03 as unknown as BundleDef, lecture: lectureOf(insert03Lecture) },
    { def: insert04 as unknown as BundleDef, lecture: lectureOf(insert04Lecture) },
    { def: blank02 as unknown as BundleDef, lecture: lectureOf(blank02Lecture) },
    { def: blank03 as unknown as BundleDef, lecture: lectureOf(blank03Lecture) },
    { def: blank04 as unknown as BundleDef, lecture: lectureOf(blank04Lecture) },
    { def: blank05 as unknown as BundleDef, lecture: lectureOf(blank05Lecture) },
    { def: blank06 as unknown as BundleDef, lecture: lectureOf(blank06Lecture) },
    { def: blank07 as unknown as BundleDef, lecture: lectureOf(blank07Lecture) },
    { def: blank08 as unknown as BundleDef, lecture: lectureOf(blank08Lecture) },
  ].map((b) => [b.def.id, b]),
)

export const BUNDLE_IDS = Object.keys(BUNDLES)

/** 묶음 id — 이름에 숫자가 들 수 있다(blank2-01). 단독 흐름 id(item-2017-42)와는 마디 수로 갈린다 */
export const BUNDLE_ID = /^[a-z][a-z0-9]*-\d{2}$/

/** 기능 스위치 — 꺼져 있으면 화면 · 라우트 모두 404. 개발 환경은 기본 켜짐(지시 10 P5), '0' 이면 끈다. 그 밖은 '1' 일 때만 */
export const bundlesSwitch = (v: string | undefined, nodeEnv: string | undefined) => v === '1' || (v !== '0' && nodeEnv === 'development')
export const bundlesEnabled = () => bundlesSwitch(process.env.CSAT_BUNDLE_SAMPLES, process.env.NODE_ENV)

/** 묶음 id 이거나 단독 문항 흐름 id(item-<slug> · items/flow.ts)인가 — 판단 제출의 bundle 값 검사 */
export const isFlowId = (id: string) => BUNDLE_ID.test(id) || ITEM_FLOW_ID.test(id)

/** 단독 문항 흐름 정의 — 역할 이름은 같은 유형 묶음의 것을 빌린다(없으면 빈 이름 · 화면은 역할 띠 없이 간다) */
function itemFlowOf(id: string): BundleDef | null {
  const def = itemFlowDef(id)
  if (!def) return null
  const same = Object.values(BUNDLES).find((b) => b.def.typeId === def.typeId)?.def
  return same ? { ...def, roleLabels: { ...same.roleLabels }, scene: same.scene } : def
}

export function getBundle(id: string): BundleDef | null {
  if (ITEM_FLOW_ID.test(id)) return itemFlowOf(id)
  return BUNDLE_ID.test(id) ? BUNDLES[id]?.def ?? null : null
}
/** 스위치가 켜져 있고 그 묶음이 이 문항을 담는가 — 묶음 경로 채점 예외의 조건 */
export function bundleHasItem(bundleId: string | null, itemId: string): boolean {
  if (!bundleId || !bundlesEnabled()) return false
  return getBundle(bundleId)?.items.some((x) => x.id === itemId) ?? false
}

/** 묶음 경로의 추가 허용 근거 — 스위치가 켜져 있고 그 묶음이 이 문항을 담을 때만. 아니면 빈 배열 */
export function bundleAcceptEvidence(bundleId: string | null, itemId: string): number[] {
  if (!bundleId || !bundlesEnabled()) return []
  const def = getBundle(bundleId)
  if (!def || !def.items.some((x) => x.id === itemId)) return []
  return [...(def.acceptEvidence?.[itemId] ?? [])]
}

/** 묶음 목록(지시문 8 §3) — 유형 이름 · 회차 · 시험지 회차만. 한 줄 · 정답 · 근거는 싣지 않는다 */
export function bundleEntries(): BundleEntry[] {
  return Object.values(BUNDLES).map(({ def }) => {
    const papers: BundleEntry['papers'] = []
    for (const it of def.items) {
      const [examId, no] = it.id.split('#')
      const hit = papers.find((x) => x.examId === examId)
      if (hit) hit.nos.push(Number(no))
      else papers.push({ examId, nos: [Number(no)] })
    }
    return { id: def.id, typeId: def.typeId, typeLabel: teachingModelOf(def.typeId)?.label ?? def.title, exams: papers.map((p) => examLabelOf(p.examId) ?? p.examId), papers }
  })
}

/** 이 문항을 담은 묶음(스위치가 켜졌을 때만) — 서가에서 단독으로 연 문항 머리의 한 줄 */
export function bundleForItem(itemId: string): { id: string; typeLabel: string } | null {
  if (!bundlesEnabled()) return null
  const hit = Object.values(BUNDLES).find(({ def }) => def.items.some((x) => x.id === itemId))
  return hit ? { id: hit.def.id, typeLabel: teachingModelOf(hit.def.typeId)?.label ?? hit.def.title } : null
}

export function getBundleLecture(id: string): BundleLectureData | null {
  if (ITEM_FLOW_ID.test(id)) return lectureOf(itemFlowLecture(id))
  return BUNDLE_ID.test(id) ? BUNDLES[id]?.lecture ?? null : null
}

/** 이 문항에 단독 새 과정 자료(item-v1)가 있으면 그 흐름 id(스위치가 켜졌을 때만) */
export function itemFlowFor(itemId: string): string | null {
  return bundlesEnabled() && itemV1Of(itemId) ? itemFlowId(itemId) : null
}

/** 묶음 안 문항인가 — slug 를 받아 id 로 */
export function bundleItemOf(def: BundleDef, slug: string): BundleDef['items'][number] | null {
  return def.items.find((x) => toItemSlug(x.id) === slug) ?? null
}

// ── ① 첫 응답 ────────────────────────────────────────────────────────

export interface ItemServerInfo {
  label: string
  analysisVersion: number | null
  sentences: number[] | null
  judgeable: boolean
}

/** 정답을 담은 칸을 하나도 옮기지 않는다 — 명시한 칸만 새 객체로 만든다(전개 연산자 금지) */
export function publicBundleOf(def: BundleDef, info: Record<string, ItemServerInfo>, relationLabel: string): PublicBundle {
  const items: PublicBundleItem[] = def.items.map((ref) => {
    const i = info[ref.id]
    const roleCount = def.itemNotes[ref.id]?.roles?.length ?? 0
    return {
      id: ref.id,
      slug: toItemSlug(ref.id),
      role: ref.role,
      label: i?.label ?? ref.id,
      analysisVersion: i?.analysisVersion ?? null,
      // 지도 문장 길이가 없으면 문장 수만큼 같은 폭 — 문장 수는 정답이 아니다
      sentences: i?.sentences?.length ? i.sentences : Array.from({ length: roleCount }, () => 1),
      // 묶음 메모는 특정 분석 판본의 문장 번호에 묶여 있다 — 판본이 바뀌었으면 받지 않는다(fail-closed)
      judgeable: Boolean(i?.judgeable && i.analysisVersion === ref.analysisVersion),
      srcSlug: ref.src ? toItemSlug(ref.src) : null,
      underlines: def.underlines?.[ref.id] ? [...def.underlines[ref.id]] : null,
    }
  })
  const out: PublicBundle = { id: def.id, title: def.title, typeId: def.typeId, relationLabel, task: { prompt: def.task.prompt, options: optionOrder(def.task.prompt, def.task.options).map((i) => def.task.options[i]!) }, items, criteria: criteriaSliceOf(def.typeId) }
  const more = def.more && itemV1Of(def.more.item) ? { href: `/csat/item/${toItemSlug(def.more.item)}`, label: def.more.label } : null
  if (more) out.more = more
  return out
}

/** 묶음이 없는 유형의 단독 문항(지시 10) — 목록 화면이 유형 줄 아래에 따로 보인다. 스위치가 꺼지면 빈 배열 */
export function standaloneEntries(): StandaloneEntry[] {
  if (!bundlesEnabled()) return []
  const covered = new Set(Object.values(BUNDLES).map(({ def }) => def.typeId))
  return itemFlowIds()
    .filter((id) => !covered.has(itemV1Of(id)!.type_id))
    .map((id) => {
      const typeId = itemV1Of(id)!.type_id
      const [examId, no] = id.split('#')
      return { id, href: `/csat/item/${toItemSlug(id)}`, typeId, typeLabel: teachingModelOf(typeId)?.label ?? typeId, exam: `${examLabelOf(examId) ?? examId} ${no}번` }
    })
}

export function gradeTask(def: BundleDef, pick: number): TaskGrade {
  const accept = shownAccept(optionOrder(def.task.prompt, def.task.options), def.task.accept)
  return { correct: pick === accept, accept, why: def.task.why }
}

// ── ② 공개 뒤 ────────────────────────────────────────────────────────

/** 전이 문항 메모에 장면 자료가 없으면 같은 문항의 단독 자료(item-v1 · 같은 분석 판본)에서 빌린다 — 빈 장면(「0개 자리」)을 내지 않는다 */
function noteWithScene(def: BundleDef, itemId: string): BundleDef['itemNotes'][string] | undefined {
  const n = def.itemNotes[itemId]
  if (!n || n.typeScene || n.gate || n.pairs?.answer?.length) return n
  const v = itemV1Of(itemId)
  if (!v || v.analysis_version !== def.items.find((x) => x.id === itemId)?.analysisVersion) return n
  return { ...n, pairs: v.note.pairs, gate: v.note.gate, typeScene: v.note.typeScene, lureSpots: n.lureSpots ?? v.note.lureSpots, lureHow: n.lureHow ?? v.note.lureHow }
}

export function itemRevealOf(def: BundleDef, itemId: string): ItemReveal | null {
  const n = noteWithScene(def, itemId)
  if (!n) return null
  return { itemId, roles: n.roles ?? [], roleLabels: def.roleLabels, evidence: n.evidence, support: n.support ?? [], lureSpots: n.lureSpots ?? {}, lureHow: n.lureHow ?? {}, frame: n.frame ?? n.speechAct ?? null, cue: n.cue ?? '', pairs: { answer: n.pairs?.answer ?? [], lures: n.pairs?.lures ?? {} }, gate: n.gate ?? null, typeScene: n.typeScene ?? null, scene: def.scene ?? DEFAULT_SCENE_WORDS, ledger: lureBundleOf(def.typeId), ...(def.noStamp ? { noStamp: true } : {}) }
}

export function studyItemIds(def: BundleDef): string[] {
  return def.items.filter((x) => x.role === 'study').map((x) => x.id)
}

export function contrastRevealOf(def: BundleDef): ContrastReveal {
  return {
    contrast: def.contrast,
    criterion: def.criterion,
    roleLabels: def.roleLabels,
    maps: studyItemIds(def).map((id) => ({ itemId: id, roles: def.itemNotes[id]?.roles ?? [], evidence: def.itemNotes[id]?.evidence ?? [], frame: def.itemNotes[id]?.frame ?? def.itemNotes[id]?.speechAct ?? null })),
    scene: def.scene ?? DEFAULT_SCENE_WORDS,
    refrain: BUNDLES[def.id]?.lecture?.refrain ?? null,
  }
}

/** 이 학습자가 이 문항들 모두에 정답 노출(answer_direct)을 원장에 남겼나 — 조회 실패는 「없음」(fail-closed) */
export async function hasAnswerExposure(db: SupabaseClient, userId: string, itemIds: readonly string[]): Promise<boolean> {
  for (const id of itemIds) {
    const { data, error } = await db.from('learning_exposures').select('id').eq('user_id', userId).eq('item_ref', id).eq('kind', 'answer_direct').limit(1)
    if (error || !Array.isArray(data) || data.length === 0) return false
  }
  return true
}

// ── 강의 조각 ────────────────────────────────────────────────────────

/** ` // ` 쉼 표시 — 화면 음성(브라우저)은 토막을 나눠 읽는다(토막 사이 짧은 틈). 서버 TTS 는 같은 자리에 SSML break */
export function splitBreaks(text: string): string[] {
  return text.split('//').map((x) => x.trim()).filter(Boolean)
}

const DEFAULT_PAUSE: Partial<Record<LectureRole, number>> = { intro: 500, evidence: 800, eliminate: 400, trap: 600, wrapup: 900 }

/** 약식 큐 → 엔진 큐(id c1…) · 멈춤 자리에서 토막을 나눈다. reveal=false 면 멈춤의 accept 를 지운다 */
/** 큐 하나를 시점 표시 자리에서 나눈다 — [타깃, 토막들][] (표시가 없으면 한 덩어리) */
export function splitAtMarks(c: ShortCue, typeId?: string): { t: string; segs: LectureSegment[] }[] {
  const out: { t: string; segs: LectureSegment[] }[] = [{ t: c.t, segs: [] }]
  for (const x of c.s) {
    if (typeof x === 'string') out.at(-1)!.segs.push(...splitBreaks(x).map((text) => {
      const show = captionText(text, typeId)
      return { lang: 'ko-KR' as const, text, ...(show !== speakKo(text) ? { show } : {}) }
    }))
    else if ('en' in x) out.at(-1)!.segs.push({ lang: 'en-US', text: x.en })
    else if (out.at(-1)!.segs.length) out.push({ t: x.to, segs: [] })
    else out.at(-1)!.t = x.to
  }
  return out.filter((p) => p.segs.length)
}

/** 되묻기 보기를 정해진 순서로 섞고 정답 자리도 따라 옮긴다 */
function shuffledPause(p: FragmentPause): FragmentPause {
  if (!p.options) return p
  const order = optionOrder(p.prompt, p.options)
  return { ...p, options: order.map((i) => p.options![i]!), ...(p.accept != null ? { accept: shownAccept(order, p.accept) } : {}) }
}

export function fragmentParts(f: RawFragment, reveal: boolean, idPrefix = '', typeId?: string): FragmentPart[] {
  /** 원 큐 번호(c1…) → 나뉜 마지막 엔진 큐 번호 — 멈춤 after 는 원 큐 번호로 적는다 */
  const lastOf = new Map<string, number>()
  const cues: LectureCue[] = []
  f.cues.forEach((c, i) => {
    const pieces = splitAtMarks(c, typeId)
    pieces.forEach((p, j) => {
      const n = cues.length + 1
      cues.push({
        id: `${idPrefix}c${n}`,
        order: n,
        role: c.r,
        target: p.t.startsWith('sentence:') ? { kind: 'anchor' as const, id: p.t } : { kind: 'analysis' as const, id: p.t },
        segments: speakSegments(p.segs),
        est_sec: 0,
        pause_after_ms: j < pieces.length - 1 ? 0 : c.p ?? DEFAULT_PAUSE[c.r] ?? 500,
      })
    })
    lastOf.set(`c${i + 1}`, cues.length)
  })
  const timed = withComputedTimes({ item_id: 'bundle', version: 1, total_sec_est: 0, generated_by: 'bundle-v2', rubric_score: 0, cues }).cues
  // 섞은 뒤에 표기를 바꾼다 — 섞는 차례는 원고 글자로 정한다
  const shownPause = (p: FragmentPause): FragmentPause => ({ ...p, prompt: captionText(p.prompt, typeId), ...(p.options ? { options: p.options.map((o) => captionText(o, typeId)) } : {}) })
  const pauses = (f.pauses ?? []).map(shuffledPause).map(shownPause).map((p) => (reveal ? { ...p } : { after: p.after, ask: p.ask, prompt: p.prompt, ...(p.options ? { options: [...p.options] } : {}) }))
  const parts: FragmentPart[] = []
  let buf: LectureCue[] = []
  timed.forEach((c, i) => {
    buf.push(c)
    const pause = pauses.find((p) => lastOf.get(p.after) === i + 1) ?? null
    if (pause) {
      parts.push({ cues: buf, pause })
      buf = []
    }
  })
  if (buf.length) parts.push({ cues: buf, pause: null })
  return parts
}

/**
 * 조각 하나를 고른다. 열 수 없거나 없으면 null.
 *   open      — 언제든(멈춤 accept 는 reveal 일 때만)
 *   transform — 공개 뒤
 *   lure      — 공개 뒤 · choice 가 있으면 그 선지의 size 판, 없으면 모든 선지의 짧은 판
 *   contrast  — 두 공부 문항 공개 뒤
 * 노출 판단은 호출부(라우트)가 한다 — 여기는 `reveal` 만 받는다.
 */
export function pickFragment(lec: BundleLectureData, o: { kind: FragmentKind; itemId: string | null; choice: number | null; size: 'long' | 'short' | null; reveal: boolean; typeId?: string }): FragmentPayload | null {
  if (o.kind === 'contrast') {
    if (!o.reveal || !lec.contrast) return null
    return { kind: 'contrast', choice: null, size: null, parts: fragmentParts(lec.contrast, true, '', o.typeId) }
  }
  const it = o.itemId ? lec.items[o.itemId] : null
  if (!it) return null
  if (o.kind === 'open') return it.open ? { kind: 'open', choice: null, size: null, parts: fragmentParts(it.open, o.reveal, '', o.typeId) } : null
  if (!o.reveal) return null
  if (o.kind === 'transform') return it.transform ? { kind: 'transform', choice: null, size: null, parts: fragmentParts(it.transform, true, '', o.typeId) } : null
  const lures = it.lures ?? {}
  if (o.choice != null) {
    const size = o.size ?? 'long'
    const f = lures[String(o.choice)]?.[size]
    return f ? { kind: 'lure', choice: o.choice, size, parts: fragmentParts(f, true, '', o.typeId) } : null
  }
  const shorts = Object.keys(lures).sort().flatMap((n) => {
    const f = lures[n]?.short
    return f ? fragmentParts(f, true, `l${n}-`, o.typeId) : []
  })
  return shorts.length ? { kind: 'lure', choice: null, size: 'short', parts: shorts } : null
}
