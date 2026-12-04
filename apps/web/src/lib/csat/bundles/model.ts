// apps/web/src/lib/csat/bundles/model.ts
//
// **기출 묶음(문항 2 + 전이 1) — 순수 모델.** 클라이언트 · 서버가 같이 쓴다(아무 서버 모듈도 import 하지 않는다).
// 근거: docs/csat-learner/CSAT_LEARNER_SAMPLE_TASK.md §2 · docs/csat-lecture/SPEC_V2.md.
//
// 정답 보호 경계: 묶음 정의 JSON 의 `itemNotes` · `contrast` · `criterion` · `task.accept/why` 는 정답을 담는다.
// 화면의 첫 응답에는 `PublicBundle`(문항 id · 문장 길이 · 과제 보기)만 싣고, 나머지는 노출 원장 확인 뒤
// `/api/csat/bundle/[id]/*` 가 보낸다(`load.ts`). 이 파일은 모양과 판정 규칙만 안다.

import type { LectureCue } from '@/lib/csat/lecture/types'

// ── 묶음 정의(서버 원본) ─────────────────────────────────────────────

export interface BundleItemRef {
  id: string
  role: 'study' | 'transfer'
  analysisVersion: number
  /** 전이 문항이 출발하는 공부 문항 id */
  src?: string
}

export interface BundleItemNote {
  /** 문장별 역할 키(0부터) — roleLabels 로 이름을 붙인다 */
  roles: string[]
  /** 근거 문장(0부터) */
  evidence: number[]
  /** 오답 번호 → 그 오답이 비튼 자리(문장, 0부터) */
  lureSpots: Record<string, number[]>
  /** 오답 번호 → 어떻게 비틀었나 */
  lureHow: Record<string, string>
  speechAct?: string
  /** 이 문항 고유 단서 — 유형 관계의 「이번 사례」 */
  cue: string
}

export interface BundleCriterion {
  rule: string
  condition: string
  shortcut: string
  breaks: string
  fallback: string
}

export interface BundleContrast {
  same: string[]
  different: string[]
}

export interface BundleDef {
  id: string
  version: number
  typeId: string
  title: string
  items: BundleItemRef[]
  task: { prompt: string; options: string[]; accept: number; why: string }
  roleLabels: Record<string, string>
  itemNotes: Record<string, BundleItemNote>
  contrast: BundleContrast
  criterion: BundleCriterion
}

// ── 첫 응답(정답 없음) ───────────────────────────────────────────────

export interface PublicBundleItem {
  id: string
  slug: string
  role: 'study' | 'transfer'
  /** 「2026 수능 18번」 같은 이름 */
  label: string
  analysisVersion: number | null
  /** 문장 지도 막대 — 글자 수만 */
  sentences: number[]
  /** 이 문항을 지금 판단으로 받을 수 있나(보류 · 판본 불일치 · 채점 불가면 false) */
  judgeable: boolean
  /** 전이 문항의 출발 문항 slug */
  srcSlug: string | null
}

export interface PublicBundle {
  id: string
  title: string
  typeId: string
  /** 유형 관계 이름(「글의 목적」) — 정답과 무관 */
  relationLabel: string
  task: { prompt: string; options: string[] }
  items: PublicBundleItem[]
}

// ── 공개 뒤 자료(노출 원장 확인 뒤) ──────────────────────────────────

export interface ItemReveal {
  itemId: string
  roles: string[]
  roleLabels: Record<string, string>
  evidence: number[]
  lureSpots: Record<string, number[]>
  lureHow: Record<string, string>
  speechAct: string | null
  cue: string
}

export interface ContrastReveal {
  contrast: BundleContrast
  criterion: BundleCriterion
  roleLabels: Record<string, string>
  /** 두 공부 문항의 역할 지도 — 겹쳐 보기 */
  maps: { itemId: string; roles: string[]; evidence: number[] }[]
}

export interface TaskGrade {
  correct: boolean
  accept: number
  why: string
}

// ── 강의 조각(규격 v2) ───────────────────────────────────────────────

export type FragmentKind = 'open' | 'transform' | 'lure' | 'contrast'

export interface FragmentPause {
  after: string
  ask: 'pick-sentence' | 'pick-option'
  prompt: string
  /** 공개 전에는 서버가 지운다(undefined) */
  accept?: number | number[]
  options?: string[]
}

/** 재생 한 토막 — 큐 묶음 뒤에 멈춤이 하나 올 수 있다 */
export interface FragmentPart {
  cues: LectureCue[]
  pause: FragmentPause | null
}

export interface FragmentPayload {
  kind: FragmentKind
  /** 오답 조각이면 선지 번호(짧은 판 묶음이면 각 조각에 붙는다) */
  choice: number | null
  size: 'long' | 'short' | null
  parts: FragmentPart[]
}

// ── 갈래 길 ──────────────────────────────────────────────────────────

export type BundlePath = 'fast' | 'contrast' | 'guided'
export type Confidence = 'sure' | 'unsure' | 'guess'

/**
 * 첫 판단 → 갈래 길(SAMPLE_TASK §2-2).
 *   건너뜀 · 찍음 → 같이 가는 길 / 맞음 + 확실 → 빠른 길 / 틀림 · 헷갈림 → 대조 길.
 *   맞혔지만 확신도를 고르지 않았으면 확실한지 모른다 — 같이 가는 길(본보기)로 보낸다.
 *   틀렸으면 확신도와 무관하게 대조 길 — 고른 오답이 비튼 자리를 짚는 것이 이 길의 일이다.
 * `recommendGuided` — 유형을 처음 만나는 첫 문항은 판단 전에 같이 가는 길을 권한다(학습자는 그래도 혼자 판단할 수 있다).
 */
export function pathOf(o: { isCorrect: boolean | null; confidence: Confidence | null; skipped: boolean; firstOfType: boolean }): { path: BundlePath; recommendGuided: boolean } {
  const recommendGuided = o.firstOfType
  if (o.skipped || o.isCorrect == null || o.confidence === 'guess') return { path: 'guided', recommendGuided }
  if (!o.isCorrect) return { path: 'contrast', recommendGuided }
  if (o.confidence === 'sure') return { path: 'fast', recommendGuided }
  if (o.confidence === 'unsure') return { path: 'contrast', recommendGuided }
  return { path: 'guided', recommendGuided }
}

/** 대조 길의 짚기 — 고른 오답의 비튼 자리 중 하나를 짚었나. 비튼 자리 자료가 없으면 null(짚기 없이 공개) */
export function lureTapHit(spots: readonly number[] | undefined, tapped: number): boolean | null {
  if (!spots || spots.length === 0) return null
  return spots.includes(tapped)
}

/** 멈춤 지점의 응답 판정 — 사전 구축 accept 만 쓴다(자유 서술 없음) */
export function pauseHit(pause: FragmentPause, answer: number): boolean | null {
  if (pause.accept == null) return null
  return Array.isArray(pause.accept) ? pause.accept.includes(answer) : pause.accept === answer
}

/** 멈춤 정답을 펼친 목록 */
export function pauseAccepts(pause: FragmentPause): number[] {
  if (pause.accept == null) return []
  return Array.isArray(pause.accept) ? pause.accept : [pause.accept]
}

/** 전이 결과 — 점수 말 없이 「기준이 통했나」 세 갈래 */
export type TransferOutcome = 'held' | 'answer_only' | 'missed'
export function transferOutcome(isCorrect: boolean, evidenceMatch: boolean | null): TransferOutcome {
  if (isCorrect && evidenceMatch !== false) return 'held'
  if (isCorrect) return 'answer_only'
  return 'missed'
}

// ── 기준 문안 검사(수용 기준 #4) ─────────────────────────────────────

/** 문항 사실(「여섯 번째 문장이 근거」 · 「6번 문장」)을 잡는다 */
export const ITEM_FACT = /\d+\s*번(째)?\s*문장|[일이삼사오육칠팔구십]+\s*번째\s*문장|(?:첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*번째\s*문장/

/** 기준이 다섯 칸(규칙 · 조건 · 단축 · 깨지는 경우 · 돌아갈 원리)을 모두 채우고 문항 사실을 담지 않았나 */
export function criterionIssues(c: BundleCriterion): string[] {
  const out: string[] = []
  for (const k of ['rule', 'condition', 'shortcut', 'breaks', 'fallback'] as const) {
    if (!c[k]?.trim()) out.push(`${k} 비어 있음`)
    else if (ITEM_FACT.test(c[k])) out.push(`${k} 에 문항 사실`)
  }
  return out
}

// ── 화면 도움 ────────────────────────────────────────────────────────

/** 정답 근거 이름표 — 역할 키를 사람 말로(없으면 빈 문자열) */
export function roleLabelOf(labels: Record<string, string>, key: string | undefined): string {
  return key ? labels[key] ?? '' : ''
}

/** 두 지도에서 역할이 같은 자리(겹쳐 보기의 「같았던 것」) — 용건 문장끼리 줄을 맞춘다 */
export function speechActIndex(roles: readonly string[]): number {
  return roles.indexOf('speech_act')
}

export const CIRCLED_N = ['', '①', '②', '③', '④', '⑤'] as const
