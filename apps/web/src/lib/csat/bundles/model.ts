// apps/web/src/lib/csat/bundles/model.ts
//
// **기출 묶음(문항 2 + 전이 1) — 순수 모델.** 클라이언트 · 서버가 같이 쓴다(아무 서버 모듈도 import 하지 않는다).
// 근거: docs/csat-learner/CSAT_LEARNER_SAMPLE_TASK.md §2 · docs/csat-lecture/SPEC_V2.md.
//
// 정답 보호 경계: 묶음 정의 JSON 의 `itemNotes` · `contrast` · `criterion` · `task.accept/why` 는 정답을 담는다.
// 화면의 첫 응답에는 `PublicBundle`(문항 id · 문장 길이 · 과제 보기)만 싣고, 나머지는 노출 원장 확인 뒤
// `/api/csat/bundle/[id]/*` 가 보낸다(`load.ts`). 이 파일은 모양과 판정 규칙만 안다.

import type { LectureCue } from '@/lib/csat/lecture/types'
import { makeLureNames, OTHER_BRANCH } from '../method/lure-names-core'
import lureSayTable from '../method/lure-say.json'
import type { CriteriaSlice, LureBundle } from '../method/ledger-core'

// ── 묶음 정의(서버 원본) ─────────────────────────────────────────────

export interface BundleItemRef {
  id: string
  role: 'study' | 'transfer'
  analysisVersion: number
  /** 전이 문항이 출발하는 공부 문항 id */
  src?: string
}

export interface BundleItemNote {
  /** 문장별 역할 키(0부터) — 묶음의 roleLabels 로 이름을 붙인다(유형마다 키가 다르다) */
  roles?: string[]
  /** 결정 근거 문장(0부터) — 서버 판정(문항 분석본 정답 앵커)이 받는 문장의 부분집합이어야 한다(검사기) */
  evidence: number[]
  /** 뒷받침 문장(0부터) — 근거를 거드는 문장. 판정에는 쓰지 않는다 */
  support?: number[]
  /** 오답 번호 → 그 오답이 비튼 자리(문장, 0부터) */
  lureSpots?: Record<string, number[]>
  /** 오답 번호 → 어떻게 비틀었나 */
  lureHow?: Record<string, string>
  /** 이 문항의 틀 — 유형마다 쓰는 말(예: 목적의 화행 · 빈칸의 글 구조). 옛 이름 speechAct 도 읽는다 */
  frame?: string
  speechAct?: string
  /** 이 문항 고유 단서 — 유형 관계의 「이번 사례」 */
  cue?: string
  /** 무엇이 무엇으로 옮겨졌나 — 공개 뒤에만 내려간다(원문 문장 없음 · 한국어 뜻 조각 또는 6낱말 이하 영어 조각) */
  pairs?: BundlePairs
  /** 빈칸의 틀 통과 장면(지시문 7 §3) — 쌓인 방향 → 틀 → 조각 통과 */
  gate?: BlankGate
  /** 유형 고유 정답 장면(지시문 9 §4) — 어휘 방향 · 내용 일치 성분 맞대기 · 주장 판단 건너가기 */
  typeScene?: TypeScene
}

/**
 * 유형 고유 정답 장면 재료(지시문 9 §4). 박자 셋. 영어 조각은 6낱말 이하, 원문 문장은 싣지 않는다.
 * - vocab: 문맥 단서(clues)가 요구하는 방향(need) ↔ 밑줄 낱말(word)이 가리키는 방향(says) → 반대말(swap)로 바꾸면 맞는다
 * - fact: 선지 성분이 지문의 같은 성분 자리에 맞대진다. off 인 성분 하나만 어긋난다. content = 선지 내용의 참 · 거짓, pick = 발문이 찾는 것
 * - claim: 문제(problem) → 판단 문장(judge)의 방향(dir)이 선지(choice)로 건너간다. other = 필자 쪽이 아닌 말(회색)
 */
export type TypeScene =
  | { kind: 'vocab'; clues: string[]; need: string; word: string; says: string; swap: string }
  /** 어휘 — 선지 줄 꼴(2025#30 · 2025#42 note.typeScene): 문맥 방향 하나 + 선지마다 낱말 · 맞음 · 까닭 */
  | { kind: 'vocab'; dir: string; rows: { choice: string; word: string; fit: boolean; why: string }[] }
  | { kind: 'fact'; rows: { k: string; choice: string; text: string; off?: boolean }[]; content: string; pick: string }
  | { kind: 'claim'; problem: string; judge: string; dir: string; choice: string; other?: { who: string; says: string } }
  | MoodScene
  | ReferScene
  | Blank2Scene
  | ChainScene
  | CalcScene

/** 심경(지시 10 P5): 전환점(turn) 앞뒤 감정 근거. clues 는 6낱말 이하 영어 조각 또는 한국어 뜻 */
export type MoodScene = { kind: 'mood'; before: { feel: string; clues: string[] }; turn: string; after: { feel: string; clues: string[] } }
/** 지칭(지시 10 P5): 밑줄마다 행동(act)과 그 주인(owner). odd = 주인이 다른 하나 */
export type ReferScene = { kind: 'refer'; marks: { n: string; word: string; act: string; owner: string; odd?: boolean }[] }

/** 빈칸 두 개(지시 10 P5): 칸마다 조건(cond)이 걸려 그 칸 낱말이 맞는 선지(keep)만 남고, 두 칸을 다 지난 한 쌍이 정답. pairs = 선지 번호별 (A) · (B) 낱말 */
export type Blank2Scene = { kind: 'blank2'; slots: { label: string; cond: string; keep: number[] }[]; pairs: { n: number; a: string; b: string }[] }
/** 장문 순서(지시 10 P5): 단락 끝(tail)과 다음 단락 머리(head)가 사건 · 인물 · 때(by)로 걸려 사슬이 된다. 영어 조각은 6낱말 이하 */
export type ChainScene = { kind: 'chain'; links: { from: string; to: string; by: '사건' | '인물' | '때'; tail: string; head: string }[] }

/**
 * 도표 · 안내문(지시 10 P5): 선지(choice)가 범주(cat)에 가서 단위 · 조건(unit)과 값(value)을 꺼내 계산(how)된다. off = 계산이 어긋난 줄.
 * 도표 원본을 확인하지 못했으면 value 를 null 로 두고 how 만 쓴다 — 값을 지어내지 않는다.
 */
export type CalcScene = { kind: 'calc'; source: 'chart' | 'notice'; rows: { choice: string; cat: string; unit: string; value: string | null; how: string; off?: boolean }[]; content: string; pick: string }

export const TYPE_SCENE_BEATS = 3

/** 선지 조각 하나가 틀을 지나며 생기는 뜻. agree = 쌓인 방향과 맞물리나 · vocab = 지문과 같은 낱말을 쓴 함정 */
export interface GatePass {
  piece: string
  through: string
  agree: boolean
  vocab?: boolean
}

/** stack = 앞 문장들이 쌓은 방향 · frame = 빈칸을 둘러싼 틀(남색) · flips = 틀이 뜻을 뒤집나 */
export interface BlankGate {
  stack: string
  frame: string
  flips: boolean
  note: string
  answer: GatePass
  lures?: Record<string, GatePass>
}

/**
 * 근거 → 정답 짝 하나. from = 지문 쪽 조각, to = 선지 쪽 조각, k = 그 조각의 자리(서술어 · 목적어 · 틀 · 고리).
 *   lid  — 빈칸: from 조각에 씌워지는 틀(cannot be · But). 씌워지면 from 의 방향이 뒤집혀 to 와 나란해진다
 *   hook — 삽입: back = 주어진 문장(from)이 앞 문장(to)에서 받는 고리 · fwd = 뒤 문장(from)이 주어진 문장(to)에서 받는 고리
 */
export interface BundlePair {
  from: string
  to: string
  k: string
  lid?: string
  hook?: 'back' | 'fwd'
  /** 순서: 단락 이음매 — cue = 머리 단서(지시어 · 연결어 · 정관사)가 앞 단락 꼬리에 걸린다 · bare = 걸 고리가 없어 내용으로 잇는다 */
  link?: 'cue' | 'bare'
}

/** 오답이 근거에서 어긋나는 짝 — keep 은 그대로 따라간 부분, from → to 는 갈라져 바뀐 부분, kind 는 무엇이 바뀌었나 */
export interface LurePair {
  from: string
  to: string
  k: string
  kind: string
  keep?: string
}

export interface BundlePairs {
  answer: BundlePair[]
  lures?: Record<string, LurePair[]>
}

/** 대조 장 지도 위에 찍는 「깨지는 경우」 — 두 문항에서 실제로 본 자리만(문장 0부터) */
export interface ContrastMark {
  item: string
  at: number
  note: string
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
  /** 지도 위 그 자리에 표시하는 깨지는 경우(1~2가지) — 나머지는 기준의 breaks 를 눌러서 본다 */
  marks?: ContrastMark[]
}

/**
 * 장면의 세 색 이름(지시문 6 §1-2) — 뜻은 셋뿐: ask = 근거(남색) · past = 이미 놓인 말(회색) · twist = 바뀐 곳(주황).
 * 유형마다 관계 낱말로 이름만 바뀐다(빈칸: 틀 / 누적된 말 / 뒤집힌 방향). 정오 색이 아니다.
 */
export interface SceneWords {
  ask: string
  past: string
  twist: string
}

export const DEFAULT_SCENE_WORDS: SceneWords = { ask: '근거', past: '이미 놓인 말', twist: '바뀐 곳' }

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
  /** 어법 — 밑줄 ①~⑤ 가 놓인 문장(0부터). 근거 단위가 문장이 아니라 밑줄이라 판단 칸이 밑줄 다섯을 보인다(지시문 5 §5). 지문에 보이는 사실이라 정답이 아니다 */
  underlines?: Record<string, number[]>
  /**
   * 묶음 경로에서만 서버 허용 근거에 더해 받는 문장(문항 id → 0부터 문장 번호).
   * 분석본 앵커가 좁은 유형(삽입의 앞 고리 등)을 DB 를 건드리지 않고 묶음 안에서만 넓힌다(지시문 5 §3). 문항 화면 채점은 그대로다.
   */
  acceptEvidence?: Record<string, number[]>
  /** 장면의 세 색 이름 */
  scene?: SceneWords
  /**
   * 함정 이름 도장을 찍지 않는 묶음(지시 10 · 도표). 분석본 오답에 함정 이름이 없는 유형에만 켠다 —
   * 켜면 화면은 함정 이름을 보이지 않고, 검사기는 오답 조각에 함정 이름을 요구하는 대신 금지한다. 다른 묶음은 그대로다.
   */
  noStamp?: boolean
  /** 마침 화면의 이어 하기 — 묶음이 없는 유형의 단독 문항(지시 10 · 장문 빈칸 두 개). 그 문항에 단독 자료가 없으면 내려가지 않는다 */
  more?: { item: string; label: string }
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
  /** 어법 — 밑줄 ①~⑤ 의 문장(0부터). 없으면 문장 막대로 짚는다 */
  underlines: number[] | null
}

export interface PublicBundle {
  id: string
  title: string
  typeId: string
  /** 유형 관계 이름(「글의 목적」) — 정답과 무관 */
  relationLabel: string
  task: { prompt: string; options: string[] }
  items: PublicBundleItem[]
  /** 마침 화면의 단독 문항 이어 하기(정답 없음) */
  more?: { href: string; label: string }
  /** 판단 전 걸음 조각(들머리 · 걸음 · 갈래 물음만 · 서버 `criteriaSliceOf`) — 원장 원본은 클라이언트에 싣지 않는다(#16) */
  criteria?: CriteriaSlice | null
}

// ── 공개 뒤 자료(노출 원장 확인 뒤) ──────────────────────────────────

export interface ItemReveal {
  itemId: string
  roles: string[]
  roleLabels: Record<string, string>
  evidence: number[]
  support: number[]
  lureSpots: Record<string, number[]>
  lureHow: Record<string, string>
  /** 이 문항의 틀(유형 중립 · 없으면 null) */
  frame: string | null
  cue: string
  /** 근거 → 정답 · 오답 어긋남 짝(없으면 빈 목록) */
  pairs: BundlePairs
  /** 빈칸 틀 통과 장면 재료(없으면 null) */
  gate: BlankGate | null
  /** 유형 고유 정답 장면(없으면 null) */
  typeScene?: TypeScene | null
  /** 장면의 세 색 이름 */
  scene: SceneWords
  /** 함정 이름 도장 없음(묶음 noStamp) */
  noStamp?: boolean
  /** 공개 뒤 원장 묶음(reveal 응답이 붙인다 · 판단 전에는 없다) */
  ledger?: LureBundle | null
}

const LURE_SAY = (lureSayTable as { say: Record<string, string> }).say
/** 오답 갈래 이름 → 소리 내어 부르는 말(강의 조각이 부르는 말과 같다 · `method/lure-say.json`). 표에 없으면 받은 이름 그대로 */
export const lureSay = (branch: string): string => LURE_SAY[branch] ?? branch

/** 화면에 찍을 함정 이름 — 도장 없는 묶음이면 비운다 */
export function stampedTraps(reveal: Pick<ItemReveal, 'noStamp' | 'ledger'> | null | undefined, traps: Record<string, string>): Record<string, string> {
  // 도장 이름은 원장 오답 갈래 한 벌로(함정 이름 한 벌) — 이름표는 공개 뒤 reveal.ledger.names 로 온다(#16). 없으면 받은 이름 그대로
  if (reveal?.noStamp) return {}
  const label = reveal?.ledger?.names ? makeLureNames(reveal.ledger.names).trapLabel : null
  // 갈래 이름은 다시 부르는 말로 바꿔 찍는다 — 강의가 부르는 말과 도장이 같아야 한다(2026-12-23)
  // 갈래가 「기타」인 이름은 도장을 찍지 않는다 — 강의도 그 오답은 이름 없이 풀어서 말한다(「기타」라는 도장은 아무것도 가르치지 않는다)
  return Object.fromEntries(
    Object.entries(traps).flatMap(([k, v]) => {
      if (!label) return [[k, v]]
      const branch = label(v) ?? v
      return branch === OTHER_BRANCH ? [] : [[k, lureSay(branch)]]
    }),
  )
}

export interface ContrastReveal {
  contrast: BundleContrast
  criterion: BundleCriterion
  roleLabels: Record<string, string>
  /** 두 공부 문항의 역할 지도 — 겹쳐 보기 */
  maps: { itemId: string; roles: string[]; evidence: number[]; frame: string | null }[]
  scene: SceneWords
  /** 강의 후렴 — 겹친 뒤 크게 뜬다(없으면 기준 문장) */
  refrain: string | null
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

/** 전이 결과 — 점수 말 없이 「기준이 통했나」 네 갈래 */
export type TransferOutcome = 'held' | 'answer_only' | 'no_evidence' | 'missed'
export function transferOutcome(isCorrect: boolean, evidenceMatch: boolean | null): TransferOutcome {
  if (isCorrect && evidenceMatch === true) return 'held'
  // 문장을 짚지 않았으면 「짚은 근거와 이어졌다」 고 말하지 않는다
  if (isCorrect && evidenceMatch == null) return 'no_evidence'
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

// ── 대조 장 겹침 ─────────────────────────────────────────────────────

/** 역할 줄을 같은 역할 덩어리로 접는다 — [배경, 배경, 용건] → [{배경, [0,1]}, {용건, [2]}] */
export function roleRuns(roles: readonly string[]): { role: string; at: number[] }[] {
  const out: { role: string; at: number[] }[] = []
  roles.forEach((r, i) => {
    const last = out[out.length - 1]
    if (last && last.role === r) last.at.push(i)
    else out.push({ role: r, at: [i] })
  })
  return out
}

export interface SpineRow {
  role: string
  /** 그 문항에서 이 덩어리의 문장들(없으면 null — 한쪽에만 있는 덩어리) */
  a: number[] | null
  b: number[] | null
}

/**
 * 두 문항의 역할 덩어리를 겹친다(최장 공통 부분열). 양쪽에 같은 순서로 있는 역할은 한 줄로 합쳐지고,
 * 한쪽에만 있는 덩어리는 그 자리에 갈라진 채 남는다 — 「같은 역할은 하나로, 다른 것은 갈라져」.
 */
export function overlaySpine(ra: readonly string[], rb: readonly string[]): SpineRow[] {
  const A = roleRuns(ra)
  const B = roleRuns(rb)
  const L: number[][] = Array.from({ length: A.length + 1 }, () => Array<number>(B.length + 1).fill(0))
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i].role === B[j].role ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const rows: SpineRow[] = []
  let i = 0
  let j = 0
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i].role === B[j].role) {
      rows.push({ role: A[i].role, a: A[i].at, b: B[j].at })
      i++
      j++
    } else if (j >= B.length || (i < A.length && L[i + 1][j] >= L[i][j + 1])) {
      rows.push({ role: A[i].role, a: A[i].at, b: null })
      i++
    } else {
      rows.push({ role: B[j].role, a: null, b: B[j].at })
      j++
    }
  }
  return rows
}

// ── 화면 도움 ────────────────────────────────────────────────────────

/** 정답 근거 이름표 — 역할 키를 사람 말로(없으면 빈 문자열) */
export function roleLabelOf(labels: Record<string, string>, key: string | undefined): string {
  return key ? labels[key] ?? '' : ''
}

export const CIRCLED_N = ['', '①', '②', '③', '④', '⑤'] as const
