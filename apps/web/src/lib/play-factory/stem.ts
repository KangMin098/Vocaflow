// apps/web/src/lib/play-factory/stem.ts
//
// STEM 색인·주제 지도·탐험 유닛(PLAY_STORYWEAVER_STEM_DESIGN §4·§5·§6·§7.1·§7.4). 어드민 소유, 순수 함수.
// 수업안 문장은 여기 어디에도 없다 — 색인(stem-index.json)은 주제·과목·학년·번호·연결 책·칸별 개수·낱말만 담는다.
// 수업안과의 유사도는 검수 때 호출자가 원천에서 읽은 문장으로 계산해 결과(점수·통과)만 검수 기록에 남긴다.
// 검수 기록·계정 분리·유사도 계산은 이끎 꾸러미 관문(guide-review.ts)을 그대로 쓴다.

import { bannedPhrases, canReview, currentApprovals, reviewSeparation, type AbilityTag, type GuideLoop, type GuideReview, type PlayGuidePack, type ReviewRole } from './guide-pack'
import type { SimilarityResult } from './guide-review'
import stemIndexJson from './stem-index.json'

// ── 색인 ────────────────────────────────────────────────────────────────
export type StemSubject = 'math' | 'science'
export type StemBookRole = 'activity' | 'more'
export interface StemPlan {
  id: number
  doc: string
  topic: string
  subject: string
  grade: number | null
  books: { id: string; role: StemBookRole }[]
  counts: Record<'learnings' | 'activity' | 'vocabulary' | 'project' | 'misconception' | 'discussion' | 'hots' | 'everyday', number>
  /** 낱말만 — 뜻풀이 없음. */
  words: string[]
}
export interface StemIndex { source: string; rights: 'reference_only'; note: string; synced_at: string; plans: StemPlan[] }

export const STEM_INDEX = stemIndexJson as StemIndex
/** 수업안 참고 링크(문장은 원천에서만 읽는다). */
export const stemPlanUrl = (p: Pick<StemPlan, 'id'>) => `https://storyweaver.org.in/en/stem-literacy-programme/lesson-plans/${p.id}`

// ── 주제 지도(§6) ───────────────────────────────────────────────────────
export interface TopicRow {
  key: string
  ko: string
  /** 수업안 주제 이름에 대는 소문자 열쇠말 — 하나라도 들어 있으면 이 줄. */
  match: readonly string[]
  /** 섬 1~3 칸(그 섬 고리로 정식) — 없으면 null. */
  early: { island: number; ko: string } | null
  /** 섬 4~6 칸(까닭부터). */
  late: { island: number; ko: string } | null
}

export const TOPIC_MAP: readonly TopicRow[] = [
  { key: 'numbers', ko: '수 다루기', match: ['number'], early: { island: 1, ko: '1~10 세기' }, late: { island: 4, ko: '11~20, 많다·적다' } },
  { key: 'patterns', ko: '규칙 찾기', match: ['pattern'], early: { island: 2, ko: '색·모양 줄 잇기' }, late: { island: 6, ko: '규칙' } },
  { key: 'measure', ko: '어림과 측정', match: ['measure', 'estimat'], early: { island: 3, ko: '길다·짧다·크다' }, late: { island: 5, ko: '무게·길이 견주기' } },
  { key: 'time', ko: '시간·요일·날짜·달력', match: ['time', 'calendar', 'day', 'date', 'month'], early: { island: 3, ko: '요일·달' }, late: { island: 4, ko: '시간' } },
  { key: 'addition', ko: '덧셈', match: ['addition'], early: { island: 3, ko: '더 세기' }, late: { island: 4, ko: '덧셈' } },
  { key: 'subtraction', ko: '뺄셈', match: ['subtraction'], early: null, late: { island: 5, ko: '뺄셈' } },
  { key: 'shapes', ko: '모양과 물건', match: ['shape'], early: { island: 2, ko: '동그란 것 찾기' }, late: { island: 5, ko: '모양' } },
  { key: 'multiplication', ko: '곱셈', match: ['multiplication'], early: null, late: { island: 6, ko: '같은 묶음 세기까지만' } },
  { key: 'animals', ko: '동물과 새', match: ['animal', 'bird'], early: { island: 1, ko: '동물 이름·소리' }, late: { island: 4, ko: '어디에 살까' } },
  { key: 'family', ko: '가족과 관계', match: ['family', 'relationship'], early: { island: 1, ko: '가족' }, late: { island: 4, ko: '가족' } },
  { key: 'food', ko: '음식과 영양', match: ['food', 'nutrition'], early: { island: 2, ko: '먹을 것' }, late: { island: 5, ko: '음식' } },
  { key: 'home', ko: '집과 이웃', match: ['house', 'household', 'neighbour', 'neighbor', 'shelter'], early: { island: 2, ko: '집·동네' }, late: { island: 4, ko: '집' } },
  { key: 'plants', ko: '식물', match: ['plant', 'tree'], early: { island: 3, ko: '꽃·나무' }, late: { island: 4, ko: '씨앗에서 잎까지' } },
  { key: 'weather', ko: '날씨와 기후', match: ['weather', 'climate', 'season'], early: { island: 3, ko: '날씨' }, late: { island: 5, ko: '날씨' } },
  { key: 'sports', ko: '운동과 놀이', match: ['sport', 'game', 'play'], early: { island: 3, ko: '놀이' }, late: { island: 5, ko: '운동' } },
  { key: 'transport', ko: '교통과 통신', match: ['transport', 'communication', 'travel'], early: { island: 2, ko: '탈것' }, late: { island: 5, ko: '교통' } },
  { key: 'work', ko: '직업과 생계', match: ['work', 'occupation', 'livelihood', 'job'], early: { island: 2, ko: '직업' }, late: { island: 5, ko: '직업' } },
  { key: 'classify', ko: '비교와 분류', match: ['compar', 'classif', 'sort'], early: { island: 2, ko: '같은 것 모으기' }, late: { island: 4, ko: '분류' } },
  { key: 'health', ko: '건강과 위생', match: ['health', 'hygiene', 'body'], early: null, late: { island: 5, ko: '건강' } },
  { key: 'water', ko: '우리 주변의 물', match: ['water'], early: null, late: { island: 6, ko: '물' } },
  { key: 'maps', ko: '지형·지도·기초 지리', match: ['map', 'landform', 'geograph', 'direction'], early: { island: 2, ko: '산·강' }, late: { island: 6, ko: '지도' } },
  { key: 'observe', ko: '관찰 과학', match: ['observ', 'experiment', 'science'], early: null, late: { island: 6, ko: '관찰' } },
] as const

/** Play 후보: 수학 1~2학년, 과학 3학년(§6). 나머지는 다음 앱 몫 — 색인만. */
export const isPlayCandidate = (p: Pick<StemPlan, 'subject' | 'grade'>) =>
  (p.subject === 'math' && (p.grade ?? 9) <= 2) || (p.subject === 'science' && p.grade === 3)

/** 수업안 하나가 들어가는 주제 줄(앞에서부터 첫 일치). 없으면 null. */
export function topicOf(p: Pick<StemPlan, 'topic'>): TopicRow | null {
  const t = p.topic.toLowerCase()
  return TOPIC_MAP.find((r) => r.match.some((m) => t.includes(m))) ?? null
}

export interface TopicCell {
  row: TopicRow
  plans: StemPlan[]
  /** 연결 책 번호(StoryWeaver) — 역할 합침, 겹침 제거. */
  books: { id: string; roles: StemBookRole[] }[]
}

/** 주제 지도 — 줄마다 Play 후보 수업안과 연결 책. 줄에 못 든 Play 후보는 unmatched. */
export function buildTopicMap(index: StemIndex = STEM_INDEX): { cells: TopicCell[]; unmatched: StemPlan[]; later: StemPlan[] } {
  const cells: TopicCell[] = TOPIC_MAP.map((row) => ({ row, plans: [], books: [] }))
  const unmatched: StemPlan[] = []
  const later: StemPlan[] = []
  for (const p of index.plans) {
    if (!isPlayCandidate(p)) { later.push(p); continue }
    const row = topicOf(p)
    const cell = row ? cells.find((c) => c.row.key === row.key) : undefined
    if (!cell) { unmatched.push(p); continue }
    cell.plans.push(p)
    for (const b of p.books) {
      const have = cell.books.find((x) => x.id === b.id)
      if (have) { if (!have.roles.includes(b.role)) have.roles.push(b.role) } else cell.books.push({ id: b.id, roles: [b.role] })
    }
  }
  return { cells, unmatched, later }
}

// ── 카탈로그 키(curation_meta.storyweaver_stem) ───────────────────────────
export interface StoryweaverStemMeta {
  plans: { id: number; topic: string; subject: string; grade: number | null; role: StemBookRole }[]
  skills: string[]
  rights: 'reference_only'
  synced_at: string
}

/** StoryWeaver 책 번호 하나의 storyweaver_stem 값 — 연결 수업안이 없으면 null. skills 는 원천이 로그인 없이 내주지 않아 빈 배열. */
export function stemMetaForBook(swBookId: string, index: StemIndex = STEM_INDEX): StoryweaverStemMeta | null {
  const plans = index.plans.flatMap((p) => p.books.filter((b) => b.id === swBookId).map((b) => ({ id: p.id, topic: p.topic, subject: p.subject, grade: p.grade, role: b.role })))
  return plans.length ? { plans, skills: [], rights: 'reference_only', synced_at: index.synced_at } : null
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
/** curation_meta 에 storyweaver_stem 키 하나만 바꿔 넣는다 — storyweaver_teacher·play_usage 등 다른 키는 그대로. */
export function withStoryweaverStem(meta: unknown, stem: StoryweaverStemMeta): Record<string, unknown> {
  return { ...(isObj(meta) ? meta : {}), storyweaver_stem: stem }
}
/** 카탈로그 source_id 앞 숫자(StoryWeaver 책 번호). */
export const swBookIdOf = (sourceId: string | null | undefined) => String(sourceId ?? '').match(/^(\d+)/)?.[1] ?? null

// ── 탐험 유닛(§5·§7.4) ───────────────────────────────────────────────────
export const EXPLORATION_STEPS = ['wonder', 'story', 'find_out', 'really', 'say_write'] as const
export type ExplorationStepKey = (typeof EXPLORATION_STEPS)[number]
export const EXPLORATION_STEP_KO: Record<ExplorationStepKey, string> = { wonder: '1 궁금해요', story: '2 이야기', find_out: '3 알아봐요', really: '4 정말일까', say_write: '5 말하고 써요' }
/** 걸음별 모습과 채점(§5.1) — 걸음 1은 채점 없음, 3~5만 스스로 근거. */
export const STEP_RULES: Record<ExplorationStepKey, { skills: readonly ('listen' | 'read' | 'speak' | 'write')[]; scored: boolean; selfEvidence: boolean }> = {
  wonder: { skills: ['listen'], scored: false, selfEvidence: false },
  story: { skills: ['listen', 'read'], scored: true, selfEvidence: false },
  find_out: { skills: ['listen', 'read'], scored: true, selfEvidence: true },
  really: { skills: ['read'], scored: true, selfEvidence: true },
  say_write: { skills: ['speak', 'write'], scored: true, selfEvidence: true },
}

export interface ExplorationStep {
  /** 아이에게 가는 영어(새로 씀 — 책 본문·일반 지식). */
  en: string
  /** 근거 쪽(책). */
  pages?: number[]
  /** 고를 그림 보기(쪽 번호) 또는 허용 문장. */
  options?: (number | string)[]
  answer?: number | string | (number | string)[]
}

export interface ExplorationParent {
  learnKo: string
  questionsKo: string[] // 2개
  homeTryKo: string
  materialsKo: string
  findAtHomeKo: string
  misconceptionKo: string
  abilities: AbilityTag[]
}

export interface ExplorationUnit {
  version: 1
  id: string
  topicKey: string
  island: number // 4~6(섬 1~3은 오늘의 책·이끎 꾸러미로)
  centerBook: { id: string; title: string; source: string }
  loop: GuideLoop
  steps: Partial<Record<ExplorationStepKey, ExplorationStep>>
  parent: Partial<ExplorationParent>
  status: 'draft' | 'reviewed' | 'published'
  producer?: string
  editors?: string[]
  reviews?: GuideReview[]
  contentRevision: number
  /** 수업안 유사도 측정 결과만(문장 없음) — 그 개정의 unitTexts 로 잰 값. */
  similarityCheck?: StemSimilarityCheck
  /** 근거 쪽 그림 확인(AI 는 ai_review). */
  evidenceChecks?: StemEvidenceCheck[]
}

export interface StemSimilarityCheck { revision: number; score: number; ok: boolean; flagged: number; plans: number[]; at: string; by: string }
export interface StemEvidenceCheck { page: number; decision: 'confirmed' | 'rejected'; actor: string; review: 'ai_review' | 'human'; ai_model?: string; at: string; revision: number; note: string }

/** 섬별 고리(§4.2) — 섬 4 까닭, 5 견주어 말하기, 6 알아보기. */
export const ISLAND_LOOP: Record<4 | 5 | 6, GuideLoop['kind']> = { 4: 'why', 5: 'compare_explain', 6: 'investigate' }

/** 초안 생성 입력 — 책 본문, 주제 이름, 대상 섬의 낱말뿐(§7.4). 수업안의 어떤 값도 받지 않는다. */
export interface UnitDraftInput { bookPages: { page: number; text: string }[]; topic: string; islandWords: string[] }
export function unitDraftInput(x: { bookPages: { page: number; text: string }[]; topic: string; islandWords: readonly string[] }): UnitDraftInput {
  return { bookPages: x.bookPages.map((p) => ({ page: p.page, text: p.text })), topic: x.topic, islandWords: [...x.islandWords] }
}

const nonEmpty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0

/** 사람이 읽는 모든 문장 — 유사도·금지 문구 검사 대상. */
export function unitTexts(u: ExplorationUnit): string[] {
  const p = u.parent
  return [u.loop.question_en, ...EXPLORATION_STEPS.map((k) => u.steps[k]?.en), ...EXPLORATION_STEPS.flatMap((k) => (u.steps[k]?.options ?? []).filter((o): o is string => typeof o === 'string')),
    p.learnKo, ...(p.questionsKo ?? []), p.homeTryKo, p.materialsKo, p.findAtHomeKo, p.misconceptionKo].filter(nonEmpty)
}

// 이끎 꾸러미 linkHazards 와 같은 낱말(「이불」·「불편」은 위험 아님).
const HAZARD = /(?<!이)불(?!편)|성냥|라이터|촛불|칼|가위|바늘|구슬|단추|동전|건전지|콩|약|세제|표백|락스|가스|fire|flame|lighter|match|candle|knife|scissors|needle|bead|marble|button|coin|battery|medicine|pill|bleach|chemical|gas/i
/** 집에서 해 보기 안전 — 불·칼·삼킬 수 있는 작은 물건·약품. */
export function homeTryHazards(p: Partial<ExplorationParent>): string[] {
  const text = [p.homeTryKo, p.materialsKo, p.findAtHomeKo].filter(nonEmpty).join(' ')
  const out: string[] = []
  if (HAZARD.test(text)) out.push('hazard_word')
  if (/끈|줄넘기|노끈|리본|string|rope|ribbon/i.test(text)) out.push('cord')
  return out
}

/** 검수 기록·계정 분리를 이끎 꾸러미 함수로 돌리기 위한 얇은 겉(내용 칸은 비움). */
function reviewSubject(u: ExplorationUnit): PlayGuidePack {
  return { version: 1, grade: 'A', island: u.island, learnKo: '', producer: u.producer, editors: u.editors, reviews: u.reviews }
}
export const canReviewUnit = (u: ExplorationUnit, actor: string, role: ReviewRole) => canReview(reviewSubject(u), actor, role, u.contentRevision)

/** 검수 하나를 덧붙인다(AI 검수는 reviewer_kind 'ai_review' + ai_model 로만 — 관문의 사람 검수로 세지 않는다). */
export function appendUnitReview(u: ExplorationUnit, r: Omit<GuideReview, 'revision'>): { unit: ExplorationUnit } | { error: string } {
  if (r.reviewer_kind !== 'ai_review') {
    const why = canReviewUnit(u, r.actor, r.role)
    if (why) return { error: why }
  } else if (!r.ai_model) return { error: 'AI 검수는 ai_model 이 필요합니다' }
  return { unit: { ...u, reviews: [...(u.reviews ?? []), { ...r, revision: u.contentRevision }] } }
}

export interface UnitGateInput {
  unit: ExplorationUnit
  rightsOk: boolean
  /** 수업안과의 문장 유사도(검수 때 원천 문장으로 계산한 결과). null 이면 미검사. */
  similarity: SimilarityResult | null
}

/** 발행 관문(§7.4): 다섯 걸음 완비, 네 기능 스스로 과제, 영어·사실 검수(사람, 계정 분리), 유사도, 안전, 금지 문구, 권리. */
export function unitPublishGate({ unit: u, rightsOk, similarity }: UnitGateInput): { ok: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (u.island < 4 || u.island > 6) reasons.push('island')
  for (const k of EXPLORATION_STEPS) if (!nonEmpty(u.steps[k]?.en)) reasons.push(`step.${k}`)
  if (u.loop.kind !== ISLAND_LOOP[u.island as 4 | 5 | 6]) reasons.push('loop_kind')
  if (u.loop.estimate_scored !== false) reasons.push('estimate_scored')
  const skills = new Set(EXPLORATION_STEPS.filter((k) => STEP_RULES[k].selfEvidence && nonEmpty(u.steps[k]?.en)).flatMap((k) => STEP_RULES[k].skills))
  for (const s of ['listen', 'read', 'speak', 'write'] as const) if (!skills.has(s)) reasons.push(`self_task.${s}`)
  const p = u.parent
  if (!nonEmpty(p.learnKo) || (p.questionsKo ?? []).filter(nonEmpty).length < 2 || !nonEmpty(p.homeTryKo) || !nonEmpty(p.findAtHomeKo) || !nonEmpty(p.misconceptionKo)) reasons.push('parent')
  if (homeTryHazards(p).length) reasons.push('home_safety')
  if (unitTexts(u).some((t) => bannedPhrases(t).length)) reasons.push('banned_phrase')
  if (!similarity) reasons.push('similarity_unchecked')
  else if (!similarity.ok) reasons.push('similarity')
  if (!rightsOk) reasons.push('rights')
  if (!u.producer) reasons.push('producer')
  const ap = currentApprovals(reviewSubject(u), u.contentRevision)
  if (!ap.some((r) => r.role === 'english')) reasons.push('review.english')
  if (!ap.some((r) => r.role === 'fact')) reasons.push('review.fact')
  if (!ap.some((r) => r.role === 'tone_safety' && r.safetyChecklist)) reasons.push('review.tone_safety')
  reasons.push(...reviewSeparation(reviewSubject(u), u.contentRevision))
  return { ok: reasons.length === 0, reasons }
}

/** 승인용 SQL — 연결 책마다 curation_meta.storyweaver_stem 키 하나만 넣는다(다른 키 보존 · 재실행 안전: 같은 값으로 덮음). */
export function stemCatalogSql(index: StemIndex = STEM_INDEX): { apply: string; rollback: string; rows: number } {
  const ids = [...new Set(index.plans.flatMap((p) => p.books.map((b) => b.id)))].sort((a, b) => Number(a) - Number(b))
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`
  const values = ids.map((id) => `  (${q(id)}, ${q(JSON.stringify(stemMetaForBook(id, index)))}::jsonb)`).join(',\n')
  const apply = `update public.library_seed_catalog c\nset curation_meta = coalesce(c.curation_meta, '{}'::jsonb) || jsonb_build_object('storyweaver_stem', v.stem)\nfrom (values\n${values}\n) as v(sw, stem)\nwhere c.source = 'storyweaver' and substring(c.source_id from '^(\d+)') = v.sw;`
  const rollback = `update public.library_seed_catalog\nset curation_meta = curation_meta - 'storyweaver_stem'\nwhere source = 'storyweaver' and curation_meta ? 'storyweaver_stem';`
  return { apply, rollback, rows: ids.length }
}

// ── 탐험 유닛 저장(중심 책 library_books.curation_metadata.play_stem_unit — jsonb 키 하나, 마이그레이션 없음) ──
export const STEM_UNIT_KEY = 'play_stem_unit'

/** curation_metadata 에서 유닛을 읽는다 — 모양이 맞지 않으면 null. */
export function readStemUnit(meta: unknown): ExplorationUnit | null {
  const v = isObj(meta) ? meta[STEM_UNIT_KEY] : null
  if (!isObj(v) || v.version !== 1 || typeof v.id !== 'string' || !isObj(v.steps) || !isObj(v.parent) || !isObj(v.loop) || typeof v.contentRevision !== 'number') return null
  return v as unknown as ExplorationUnit
}
/** 다른 키(storyweaver_teacher·play_loop·kid_judge…)는 그대로 두고 play_stem_unit 하나만 바꾼다. */
export function withStemUnit(meta: unknown, unit: ExplorationUnit): Record<string, unknown> {
  return { ...(isObj(meta) ? meta : {}), [STEM_UNIT_KEY]: unit }
}

/** 작업대에서 고칠 수 있는 칸 — 걸음 영어와 보호자 한국어. 근거 쪽·보기·정답·고리·능력은 검수 수정용(작업대 요청 본문 parseUnitEdit 로는 받지 않는다). */
export interface UnitEdit {
  steps?: Partial<Record<ExplorationStepKey, string>>
  parent?: Partial<Pick<ExplorationParent, 'learnKo' | 'homeTryKo' | 'materialsKo' | 'findAtHomeKo' | 'misconceptionKo'>> & { questionsKo?: string[] }
  stepFields?: Partial<Record<ExplorationStepKey, Pick<ExplorationStep, 'pages' | 'options' | 'answer'>>>
  loop?: Partial<Pick<GuideLoop, 'question_en' | 'options' | 'evidence_page' | 'check' | 'reason'>>
  abilities?: AbilityTag[]
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const PARENT_EDIT_KEYS = ['learnKo', 'homeTryKo', 'materialsKo', 'findAtHomeKo', 'misconceptionKo'] as const

/** 편집을 적용한다. 내용이 바뀌면 contentRevision +1(앞 개정의 검수·유사도는 그 개정에만 묶여 관문에서 다시 요구된다), 편집자 기록. */
export function applyUnitEdit(u: ExplorationUnit, edit: UnitEdit, editor: string): { unit: ExplorationUnit; changed: string[] } {
  const changed: string[] = []
  const steps = { ...u.steps }
  for (const k of EXPLORATION_STEPS) {
    const en = edit.steps?.[k]
    if (typeof en !== 'string') continue
    const t = en.trim()
    if (t === (u.steps[k]?.en ?? '')) continue
    steps[k] = { ...(u.steps[k] ?? {}), en: t }
    changed.push(`steps.${k}`)
  }
  const parent = { ...u.parent }
  for (const k of PARENT_EDIT_KEYS) {
    const v = edit.parent?.[k]
    if (typeof v !== 'string' || v.trim() === (u.parent[k] ?? '')) continue
    parent[k] = v.trim()
    changed.push(`parent.${k}`)
  }
  for (const k of EXPLORATION_STEPS) {
    const f = edit.stepFields?.[k]
    if (!f) continue
    for (const key of ['pages', 'options', 'answer'] as const) {
      if (f[key] === undefined || same(f[key], steps[k]?.[key])) continue
      steps[k] = { ...(steps[k] ?? { en: '' }), [key]: f[key] }
      changed.push(`steps.${k}.${key}`)
    }
  }
  let loop = u.loop
  for (const key of ['question_en', 'options', 'evidence_page', 'check', 'reason'] as const) {
    const v = edit.loop?.[key]
    if (v === undefined || same(v, loop[key])) continue
    loop = { ...loop, [key]: v }
    changed.push(`loop.${key}`)
  }
  const q = edit.parent?.questionsKo
  if (Array.isArray(q)) {
    const nq = q.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean).slice(0, 2)
    if (JSON.stringify(nq) !== JSON.stringify(u.parent.questionsKo ?? [])) { parent.questionsKo = nq; changed.push('parent.questionsKo') }
  }
  if (edit.abilities && !same(edit.abilities, u.parent.abilities ?? [])) { parent.abilities = [...edit.abilities]; changed.push('parent.abilities') }
  if (!changed.length) return { unit: u, changed }
  const editors = u.editors?.includes(editor) ? u.editors : [...(u.editors ?? []), editor]
  return { unit: { ...u, loop, steps, parent, editors, contentRevision: u.contentRevision + 1, status: 'draft' }, changed }
}

/** 요청 본문 → UnitEdit(문자열 칸만, 길이 제한). */
export function parseUnitEdit(body: unknown): { id: string; baseRevision: number; edit: UnitEdit } {
  const b = isObj(body) ? body : {}
  if (typeof b.id !== 'string' || !b.id) throw new Error('유닛 id 가 없습니다.')
  if (typeof b.baseRevision !== 'number') throw new Error('기준 개정이 없습니다.')
  const str = (v: unknown) => (typeof v === 'string' && v.length <= 600 ? v : undefined)
  const steps: UnitEdit['steps'] = {}
  const rs = isObj(b.steps) ? b.steps : {}
  for (const k of EXPLORATION_STEPS) { const v = str(rs[k]); if (v !== undefined) steps[k] = v }
  const rp = isObj(b.parent) ? b.parent : {}
  const parent: NonNullable<UnitEdit['parent']> = {}
  for (const k of PARENT_EDIT_KEYS) { const v = str(rp[k]); if (v !== undefined) parent[k] = v }
  if (Array.isArray(rp.questionsKo)) parent.questionsKo = rp.questionsKo.map(str).filter((x): x is string => x !== undefined)
  return { id: b.id, baseRevision: b.baseRevision, edit: { steps, parent } }
}

/** 승인용 SQL — 유닛마다 중심 책 curation_metadata 에 play_stem_unit 키 하나(다른 키 보존 · 키가 이미 있으면 건너뜀). */
export function stemUnitSeedSql(units: readonly ExplorationUnit[]): { apply: string; rollback: string; rows: number } {
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`
  const values = units.map((u) => `  (${q(u.centerBook.id)}::uuid, ${q(JSON.stringify(u))}::jsonb)`).join(',\n')
  const apply = `update public.library_books b
set curation_metadata = coalesce(b.curation_metadata, '{}'::jsonb) || jsonb_build_object('${STEM_UNIT_KEY}', v.unit)
from (values
${values}
) as v(book_id, unit)
where b.id = v.book_id and not (coalesce(b.curation_metadata, '{}'::jsonb) ? '${STEM_UNIT_KEY}');`
  const rollback = `update public.library_books
set curation_metadata = curation_metadata - '${STEM_UNIT_KEY}'
where id in (${units.map((u) => `${q(u.centerBook.id)}::uuid`).join(', ')}) and curation_metadata ? '${STEM_UNIT_KEY}';`
  return { apply, rollback, rows: units.length }
}
