// apps/web/src/lib/play-factory/book-bundle.ts
// 책 꾸러미(설계서 3.1) — 책 한 권을 일곱 요소로 쓴다. 순수 검사·해시만(쓰기 없음).
// 꾸러미 글(질문·미션·카드)은 자체 집필한다. 수업안 문장은 가져오지 않는다. 원문 책 글은 바꾸지 않는다.

import type { BookMaterials, BookQuestion } from '@/lib/play-content/motto'
import type { PlayGuidePack } from './guide-pack'
import type { PremeetMaterial } from './story-words'
import { stems } from './guide-words'
import { checkPremeetSplit } from './premeet-split'
import { knowledgeWords } from '../play-content/word-tokens'

export const BUNDLE_SCHEMA = 'vocaflow/play-book-bundle@1'
export const TRY_KINDS = ['hidden_picture', 'order', 'repeat'] as const
export type TryKind = (typeof TRY_KINDS)[number]

export interface BundleQuestion {
  /** 보호자·안내 음성용 한국어 질문 */
  prompt_ko: string
  /** 고를 그림(원문 삽화 번호) 2~3개 */
  choices: number[]
  /** choices 안의 정답 위치 */
  answer: number
}

export interface PlayBookBundleElements {
  schema: typeof BUNDLE_SCHEMA
  /** 여는 장면 — Pip 가 가렸다가 보여 줄 책 속 물건(삽화 번호 + 낱말) */
  opening: { illustration: number; word: string }
  /** 이야기 — 원문 그대로(edition 이 있으면 승인된 판) */
  story: { source: 'original' | 'edition' }
  /** 낱말 — 책에 나온 Play 범위 낱말 3~6개 */
  words: string[]
  /** 이해 질문 2~3개 */
  questions: BundleQuestion[]
  /** 해 보기 */
  try: { kind: TryKind; note_ko: string }
  /** 우리 집에서 — 보호자 화면 한 줄 미션 */
  home_mission_ko: string
  /** 대화 카드 — 보호자 한국어 질문 + 아이가 답할 영어 한 문장 */
  talk_card: { question_ko: string; answer_en: string }
  // ── 네 기능 재료(PLAY_MOTTO_DESIGN §6, 선택 — DB 변경 없이 elements jsonb 에 더한다) ──
  narration?: BookMaterials['narration']
  page_words?: BookMaterials['page_words']
  /** 내용 질문 3개(그림 선택지). 기존 이해 질문 `questions`(삽화 번호)와 이름이 겹쳐 motto_questions 로 둔다. */
  motto_questions?: BookQuestion[]
  retell?: BookMaterials['retell']
  patterns?: BookMaterials['patterns']
  allowed_sentences?: BookMaterials['allowed_sentences']
  guardian?: BookMaterials['guardian']
  /** 섬(1~6) — 레벨 열이 없어 elements 안에 둔다(PROGRESS R5). */
  level?: number
  /** 이끎 꾸러미(PLAY_GUIDE_PACK_CURATION_DESIGN §2) — 선택. bundleTemplate 에 넣지 않는다(옛 해시 보존). */
  guide?: PlayGuidePack
  /** 계약 판 3 — 미리 만날 낱말·이름·층 표시(story-words.ts readPremeet) — 선택. bundleTemplate 에 넣지 않는다. */
  premeet?: PremeetMaterial
  /**
   * 계약 판 4 — 「다음 앱 층」 자리(PLAY_SCOPE_KR_DESIGN §6.3). 겹치는 2~3단계 책은 꾸러미를 한 번 만들어 Play 층과
   * 다음 앱 층을 같이 둔다. 내용(다시 읽기·줄여 쓰기 모범·낱말)은 다음 앱 설계가 정한다 — 지금은 빈 자리만. Play 는 읽지 않는다.
   * bundleTemplate 에 넣지 않는다(옛 해시 보존).
   */
  next_app?: NextAppLayer | null
  /**
   * 계약 판 7 — 글 없는 그림책(0단계). 책에 쪽 글이 없으므로 낱말 근거를 본문 대신 「그림 설명」(삽화를 실제로 보고 쓴 짧은 영어 문장)에 둔다.
   * 있으면 checkBookBundle 이 쪽 글 자리에 장면 설명을 쓴다(opening·words·questions 근거). 글 있는 책에는 쓰지 않는다. bundleTemplate 에 넣지 않는다.
   */
  wordless?: WordlessLayer
  /**
   * 계약 판 8 — 본문 낱말 수(제목·판권 쪽 제외). 쉬운 책 판정·단계별 재고에 쓴다. 두 번 세어 일치한 값만 넣는다.
   * 카탈로그 성질이라 검수 대상 내용이 아니다 — bundleSha256 에서 뺀다(BUNDLE_HASH_EXCLUDED_KEYS, 옛 해시·검수 결속 보존).
   */
  word_count?: number
  /** 계약 판 8 — word_count 를 어떻게 셌는가(근거). word_count 와 함께 해시에서 뺀다. */
  word_count_basis?: WordCountBasis
  /**
   * 계약 판 8 — 묶음(같은 주인공·글쓴이·주제). 두 AI 가 따로 판정해 일치한 것만 넣는다. 일치하지 않으면 칸을 두지 않는다.
   * 해시에서 뺀다.
   */
  series?: BundleSeries
  /**
   * 계약 판 9 — 모든 문장에 클립이 있는 낭독 벌. ['clear'] = 또렷한 벌만(듣기도 또렷한 벌로), ['clear','story'] = 두 벌.
   * 칸이 없거나 빈 배열이면 열림 조건의 낭독이 아직 안 된 책이다. narration_v2 에서 셈하는 표시라 해시에서 뺀다.
   */
  narration_sets?: NarrationSet[]
  /**
   * 계약 판 15 — 들으며 읽기 「눌러 들을 낱말」. 판 14 listenReadChoice 의 pressWords 를 발행 때 미리 적어 둔 값.
   * 있으면 앱은 이 목록을 쓰고, 없으면 listenReadChoice 계산값을 쓴다. 아는 낱말 목록·이름 판정에서 셈한 파생 표시라 해시에서 뺀다.
   */
  listen_read?: ListenReadLayer
}

export type NarrationSet = 'clear' | 'story'

/** 해시(bundleSha256)에서 빼는 최상위 칸 — 검수 대상 내용이 아닌 카탈로그 성질·파생 표시. 판 8(낱말 수·묶음)·판 9(narration_sets)·판 15(listen_read). */
export const BUNDLE_HASH_EXCLUDED_KEYS = ['word_count', 'word_count_basis', 'series', 'narration_sets', 'listen_read'] as const

/** 판 15 들으며 읽기 칸 — press_words 는 소문자 낱말(쪽 글 꼴 또는 원형) · 중복 없음 · 쪽 글에 실제 있는 낱말만. */
export interface ListenReadLayer {
  version: 1
  press_words: string[]
  /** 셈 근거 — words = 아는 낱말 목록(예 'r16 frequent-300-final') · names = 이름 목록(예 'names-v14') · threshold = 들으며 읽기 문턱 */
  basis: { words: string; names: string; threshold: number; [key: string]: unknown }
}

const PRESS_WORD = /^[a-z]+(?:'[a-z]+)?$/

/** listen_read 칸을 너그럽게 읽는다 — 판 1 모양이 아니면 null(앱은 listenReadChoice 계산값). 낱말은 소문자·앞뒤 공백 뺌·중복 없음. */
export function readListenRead(e: unknown): string[] | null {
  const v = (e as { listen_read?: Partial<ListenReadLayer> } | null)?.listen_read
  if (!v || typeof v !== 'object' || v.version !== 1 || !Array.isArray(v.press_words)) return null
  const out = v.press_words.filter((w): w is string => typeof w === 'string').map((w) => w.trim().toLowerCase()).filter((w) => PRESS_WORD.test(w))
  return [...new Set(out)]
}

/**
 * 쪽 글에 나온 낱말 꼴 — 쪽 글 꼴 그대로 + 굴절 뗀 꼴(bookWordSet) + 원형 후보(-ies·-ied→-y · -ed·-d · -ing(+e) · 겹자음 -bbed→-b).
 * 판 15 press_words 는 16차 셈의 원형이라 barked→bark · replied→reply · scared→scare · grabbed→grab 처럼 쪽 글 꼴과 다를 수 있다.
 * 후보는 넉넉히 만든다(형식 검사용 — 틀린 원형 tiled→til 도 통과하므로 원형이 맞는지는 만드는 쪽이 본다).
 */
export function pageWordForms(texts: readonly string[]): Set<string> {
  const out = bookWordSet(texts)
  for (const t of texts) for (const raw of String(t).toLowerCase().replace(/[’']/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []) {
    out.add(raw)
    if (raw.length > 4 && /(ies|ied)$/.test(raw)) out.add(raw.slice(0, -3) + 'y')
    for (const suf of ['ed', 'ing']) {
      if (raw.length <= suf.length + 2 || !raw.endsWith(suf)) continue
      const stem = raw.slice(0, -suf.length)
      out.add(stem)
      out.add(stem + 'e')
      if (/([b-df-hj-np-tv-z])\1$/.test(stem)) out.add(stem.slice(0, -1))
    }
  }
  return out
}

/** 판 15 listen_read 형식 검사 — texts = 그 책 쪽 글. 빈 배열 = 통과. */
export function checkListenRead(x: unknown, texts: readonly string[]): string[] {
  const v = x as Partial<ListenReadLayer> | null
  if (!v || typeof v !== 'object' || v.version !== 1) return ['들으며 읽기: 판 1(version 1)']
  const issues: string[] = []
  const ws = Array.isArray(v.press_words) ? v.press_words : null
  if (!ws) issues.push('들으며 읽기: press_words 배열')
  else {
    const bad = ws.filter((w) => typeof w !== 'string' || !PRESS_WORD.test(w))
    if (bad.length) issues.push(`들으며 읽기: 소문자 낱말만 ${bad.map(String).join(',')}`)
    const dup = ws.filter((w, i) => ws.indexOf(w) !== i)
    if (dup.length) issues.push(`들으며 읽기: 중복 ${[...new Set(dup)].join(',')}`)
    const inBook = pageWordForms(texts)
    const off = ws.filter((w) => typeof w === 'string' && PRESS_WORD.test(w) && !inBook.has(w))
    if (off.length) issues.push(`들으며 읽기: 쪽 글에 없는 낱말 ${off.join(',')}`)
  }
  const b = v.basis
  if (!b || typeof b !== 'object' || !len(b.words, 1, 120) || !len(b.names, 1, 120) || !(typeof b.threshold === 'number' && b.threshold > 0 && b.threshold <= 1)) issues.push('들으며 읽기: basis(words · names · threshold 0~1)')
  return issues
}

/** narration_sets 칸을 너그럽게 읽는다 — 'clear' 가 없으면 빈 배열(이야기 벌만으로는 열리지 않는다). */
export function readNarrationSets(e: unknown): NarrationSet[] {
  const v = (e as { narration_sets?: unknown } | null)?.narration_sets
  if (!Array.isArray(v) || !v.includes('clear')) return []
  return v.includes('story') ? ['clear', 'story'] : ['clear']
}

export interface WordCountBasis {
  /** 셈 규칙 판 — 'pages@1' = 삽화 쪽 글(illustrations[].alt)에서 판권·제목 쪽을 빼고 셈 */
  method: 'pages@1'
  /** 센 쪽 수 · 뺀 쪽 번호(0부터, 판권·제목) */
  pages: number
  excluded: number[]
  /** 글 없는 책은 0 — 그림 설명(wordless)은 세지 않는다 */
  wordless?: boolean
  /** 두 셈(서로 다른 구현)의 값 — 같아야 넣는다 */
  counts: [number, number]
  counted_at: string
}

export const SERIES_KINDS = ['hero', 'author', 'theme'] as const
export type SeriesKind = (typeof SERIES_KINDS)[number]

export interface BundleSeries {
  /** 묶음 id — 'hero:<slug>' · 'author:<slug>' · 'theme:<slug>' */
  id: string
  kind: SeriesKind
  /** 묶음 안 차례(1부터) — 원천의 차례가 있으면 그것, 없으면 판정이 정한 읽을 차례 */
  order: number
  /** 화면·어드민용 이름(영어) */
  name: string
  /** 두 AI 판정 기록(ai_review) — 사람 판정이 아니다 */
  judged: { model: string; at: string }[]
}

/** word_count 칸을 너그럽게 읽는다 — 정수 0 이상이 아니면 null(모름). */
export function readWordCount(e: unknown): number | null {
  const v = (e as { word_count?: unknown } | null)?.word_count
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null
}

/** series 칸을 너그럽게 읽는다 — 모양이 아니면 null. */
export function readSeries(e: unknown): BundleSeries | null {
  const s = (e as { series?: Partial<BundleSeries> } | null)?.series
  if (!s || typeof s.id !== 'string' || !s.id || !SERIES_KINDS.includes(s.kind as SeriesKind)) return null
  if (!(Number.isInteger(s.order) && (s.order as number) >= 1) || typeof s.name !== 'string') return null
  return { id: s.id, kind: s.kind as SeriesKind, order: s.order as number, name: s.name, judged: Array.isArray(s.judged) ? s.judged : [] }
}

/** 글 없는 책의 그림 설명 — 장면마다 삽화 번호·영어 설명 한 줄·그 그림에서 가리킬 낱말. */
export interface WordlessScene {
  /** 원문 삽화 번호(0부터) */
  illustration: number
  /** 그림을 보고 쓴 영어 설명 한 문장(3~160자) — 아이 화면 글이 아니라 낱말 근거 */
  describe_en: string
  /** 이 그림에서 손으로 가리켜 말할 낱말 1~4개 — describe_en 안에 있어야 한다 */
  words: string[]
}
export interface WordlessJudgement {
  kind: 'human' | 'ai_review'
  /** ai_review 면 모델 이름 필수 */
  ai_model?: string
  /** 삽화 이미지를 실제로 열어 보았는지 — true 여야 한다 */
  images_viewed: true
  /** 판정 시각(ISO) */
  at: string
  by?: string
}
export interface WordlessLayer {
  version: 1
  scenes: WordlessScene[]
  judged: WordlessJudgement
}

/** 글 없는 책 판정 — 글이 있는 쪽이 1쪽 이하(표지 크레디트 한 쪽 정도)면 글 없는 책으로 본다. */
export function isWordlessBook(bookTexts: readonly string[]): boolean {
  return bookTexts.filter((t) => /[a-z]/i.test(t ?? '')).length <= 1
}

/** 장면 설명을 삽화 번호 자리에 둔 「근거 글」 — 설명 없는 삽화는 빈 글. */
export function wordlessTexts(w: WordlessLayer | undefined, pageCount: number): string[] {
  const out = Array.from({ length: Math.max(0, pageCount) }, () => '')
  for (const s of Array.isArray(w?.scenes) ? w.scenes : []) {
    if (Number.isInteger(s?.illustration) && s.illustration >= 0 && s.illustration < pageCount && typeof s.describe_en === 'string') out[s.illustration] = s.describe_en
  }
  return out
}

/** 글 없는 책 층 형식 검사. */
export function checkWordlessLayer(w: unknown, ctx: { pageCount: number; bookTexts: readonly string[] }): string[] {
  if (!isWordlessBook(ctx.bookTexts)) return ['글 없는 책: 쪽 글이 있는 책에는 wordless 를 쓰지 않는다']
  const x = w as Partial<WordlessLayer> | null
  if (!x || typeof x !== 'object' || x.version !== 1) return ['글 없는 책: 판 1(version 1)']
  const issues: string[] = []
  const scenes = Array.isArray(x.scenes) ? x.scenes : []
  if (scenes.length < 3) issues.push('글 없는 책: 그림 설명 3장 이상')
  const seen = new Set<number>()
  scenes.forEach((s, i) => {
    const n = s?.illustration
    if (!Number.isInteger(n) || n < 0 || n >= ctx.pageCount) issues.push(`그림 설명 ${i + 1}: 삽화 번호가 범위 밖`)
    else if (seen.has(n)) issues.push(`그림 설명 ${i + 1}: 삽화 ${n} 중복`)
    else seen.add(n)
    if (!len(s?.describe_en, 3, 160)) issues.push(`그림 설명 ${i + 1}: 영어 설명 3~160자`)
    const ws = Array.isArray(s?.words) ? s.words : []
    if (ws.length < 1 || ws.length > 4) issues.push(`그림 설명 ${i + 1}: 가리킬 낱말 1~4개`)
    else {
      const inScene = bookWordSet([typeof s?.describe_en === 'string' ? s.describe_en : ''])
      const off = ws.filter((v) => typeof v !== 'string' || !inScene.has(v.trim().toLowerCase()))
      if (off.length) issues.push(`그림 설명 ${i + 1}: 설명에 없는 낱말 ${off.join(',')}`)
    }
  })
  const j = x.judged
  if (!j || (j.kind !== 'human' && j.kind !== 'ai_review') || j.images_viewed !== true || !len(j.at, 10, 40)) issues.push('글 없는 책: 판정 기록(kind human|ai_review · images_viewed true · at)')
  else if (j.kind === 'ai_review' && !len(j.ai_model, 2, 80)) issues.push('글 없는 책: ai_review 는 ai_model 필요')
  return issues
}

/** 다음 앱 층 — 모양은 아직 정하지 않았다. 판(schema)만 두고 나머지 키는 다음 앱 설계가 더한다. */
export interface NextAppLayer { schema?: string; [key: string]: unknown }

/** elements 에서 다음 앱 층을 읽는다 — 없거나 객체가 아니면 null(빈 자리). Play 화면·관문은 이 값을 보지 않는다. */
export function readNextAppLayer(e: unknown): NextAppLayer | null {
  const v = e && typeof e === 'object' && !Array.isArray(e) ? (e as Record<string, unknown>).next_app : null
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as NextAppLayer) : null
}

/** 꾸러미 → 공용 계약 BookMaterials(materialReadiness 입력). 이해 질문 칸은 motto_questions 를 쓴다. */
export function bundleMaterials(e: Partial<PlayBookBundleElements>): BookMaterials {
  return { narration: e.narration, page_words: e.page_words, questions: e.motto_questions, retell: e.retell, patterns: e.patterns, allowed_sentences: e.allowed_sentences, guardian: e.guardian, level: e.level }
}

/** 선택 재료 형식 검사 — 없으면 통과(재료가 일부만 있어도 발행 가능, §6). */
export function checkBookMaterials(e: Partial<PlayBookBundleElements>, pageCount: number): string[] {
  const issues: string[] = []
  const str = (v: unknown, max = 500) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
  const page = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < pageCount
  // 낭독·쪽 글의 page 는 1부터(계약 판 2 · 오늘의 책 ills[page - 1] · 연출표 p + 1) — 삽화 번호(0부터)와 다르다.
  const bookPage = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= pageCount
  if (e.level !== undefined && !(Number.isInteger(e.level) && e.level >= 1 && e.level <= 6)) issues.push('섬(level): 1~6 정수')
  if (e.narration !== undefined) {
    if (!Array.isArray(e.narration) || e.narration.some(n => !bookPage(n?.page) || !str(n?.audio))) issues.push('낭독 소리: 쪽 번호와 소리 주소')
    else if (e.narration.some(n => /readalong|storyweaver/i.test(n.audio))) issues.push('낭독 소리: StoryWeaver Readalong 음성은 쓰지 않는다(자체 음성만)')
  }
  if (e.page_words !== undefined && (!Array.isArray(e.page_words) || e.page_words.some(p => !bookPage(p?.page) || !str(p?.text, 2000) || !Array.isArray(p?.words) || !p.words.every(w => str(w, 40))))) issues.push('쪽별 글: 쪽 번호·글·낱말 목록')
  if (e.motto_questions !== undefined) {
    if (!Array.isArray(e.motto_questions) || e.motto_questions.length !== 3) issues.push('내용 질문: 3개')
    else e.motto_questions.forEach((q, i) => {
      const c = Array.isArray(q?.choices) ? q.choices : []
      if (!str(q?.promptAudio)) issues.push(`내용 질문 ${i + 1}: 질문 소리 필요`)
      if (c.length < 2 || c.length > 4 || !c.every(x => str(x?.image) && str(x?.imageAlt, 80))) issues.push(`내용 질문 ${i + 1}: 그림 선택지 2~4개(대체 글 포함)`)
      else if (!c.some(x => x.image === q.answer)) issues.push(`내용 질문 ${i + 1}: 정답이 선택지에 없다`)
    })
  }
  if (e.retell !== undefined && (!Array.isArray(e.retell) || e.retell.length !== 3 || e.retell.some(x => !str(x?.image) || !str(x?.imageAlt, 80) || !Array.isArray(x?.keywords) || x.keywords.length === 0))) issues.push('다시 말하기: 그림 3장과 장면별 핵심 낱말')
  if (e.patterns !== undefined && (!Array.isArray(e.patterns) || e.patterns.length < 1 || e.patterns.length > 2 || e.patterns.some(p => !str(p?.frame, 120) || !p.frame.includes('___') || !Array.isArray(p?.slot) || p.slot.length === 0))) issues.push('문형: 1~2개, 빈칸(___)과 자리 낱말')
  if (e.allowed_sentences !== undefined && (!Array.isArray(e.allowed_sentences) || e.allowed_sentences.length === 0 || !e.allowed_sentences.every(x => str(x, 120)))) issues.push('허용 문장: 1개 이상')
  if (e.guardian !== undefined && (typeof e.guardian !== 'object' || e.guardian === null || (e.guardian.talkKo !== undefined && !str(e.guardian.talkKo, 120)) || (e.guardian.missionKo !== undefined && !str(e.guardian.missionKo, 120)))) issues.push('보호자 한 줄: 120자 이내')
  if (e.guide !== undefined) {
    const g = e.guide
    if (typeof g !== 'object' || g === null || g.version !== 1 || !['A', 'B', 'C'].includes(g.grade)) issues.push('이끎: 판 1·등급 A/B/C')
    else {
      if (!(Number.isInteger(g.island) && g.island >= 1 && g.island <= 6)) issues.push('이끎: 섬 1~6')
      const pages = [...(g.question?.pictures ?? []), ...(g.question?.evidencePages ?? []), ...(g.misconception?.evidencePages ?? [])]
      if (!pages.every(page)) issues.push('이끎: 그림·근거 쪽 번호가 책 범위 밖')
    }
  }
  // 미리 만날 낱말(가르치는 낱말 최대 8 · 만나는 낱말 met 형식·겹침) — 없으면 통과
  issues.push(...checkPremeetSplit(e))
  return issues
}

export interface BundleContext {
  /** 원문 삽화 수 */
  pageCount: number
  /** 책 본문(쪽 글) — 낱말이 실제로 책에 나오는지 본다 */
  bookTexts: readonly string[]
  /** Play 범위 낱말(핵심 + 사전 V1 이하 kid_safe) */
  allowed: ReadonlySet<string>
  hasApprovedEdition: boolean
  /** 이야기 낱말 관문(dictionary_kid_core)을 통과한 책 낱말(loadStoryWords) — `words` 검사에서만 Play 범위 대신 인정한다. */
  storyWords?: readonly string[]
}

export interface BundleCheck {
  passed: boolean
  issues: string[]
}

const len = (s: unknown, min: number, max: number) => typeof s === 'string' && s.trim().length >= min && s.trim().length <= max

export function bookWordSet(texts: readonly string[]): Set<string> {
  const out = new Set<string>()
  // 앎 판정(knowledgeWords) — 책에 있는 낱말인가: 줄임꼴은 풀어 부분마다(don't → do·not, Pip's → pip), 굽은 따옴표도 같게.
  for (const t of texts) for (const base of knowledgeWords(t)) {
    out.add(base)
    if (base.endsWith('s')) out.add(base.slice(0, -1))
    if (base.endsWith('es')) out.add(base.slice(0, -2))
  }
  return out
}

export function checkBookBundle(e: PlayBookBundleElements, ctx: BundleContext): BundleCheck {
  const issues: string[] = []
  const inPages = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < ctx.pageCount
  // 글 없는 책(판 7): 쪽 글 자리에 그림 설명을 근거로 쓴다. 낱말은 그림에서 가리킬 낱말(scenes[].words) 안에서만.
  const wordless = e?.wordless !== undefined
  if (wordless) issues.push(...checkWordlessLayer(e.wordless, ctx))
  const texts = wordless ? wordlessTexts(e.wordless, ctx.pageCount) : ctx.bookTexts
  const sceneWords = wordless ? new Set((e.wordless?.scenes ?? []).flatMap((s) => (Array.isArray(s?.words) ? s.words : []).map((v) => String(v).trim().toLowerCase()))) : null
  const inBook = bookWordSet(texts)
  if (e?.schema !== BUNDLE_SCHEMA) issues.push(`schema 는 ${BUNDLE_SCHEMA}`)
  if (!e?.opening || !inPages(e.opening.illustration)) issues.push('여는 장면: 원문 삽화 번호가 범위 밖')
  if (!e?.opening || !len(e.opening.word, 1, 30)) issues.push('여는 장면: 낱말 필요')
  else {
    const w = e.opening.word.trim().toLowerCase()
    if (!inBook.has(w)) issues.push(`여는 장면: "${w}" 는 책에 없는 낱말`)
    // 가렸다 보여 줄 낱말은 그 삽화 쪽 글에 있어야 한다(책 어딘가에 있는 것만으로는 장면과 어긋난다)
    else if (inPages(e.opening.illustration) && !bookWordSet([texts[e.opening.illustration] ?? '']).has(w)) issues.push(`여는 장면: "${w}" 는 삽화 ${e.opening.illustration} ${wordless ? '그림 설명' : '쪽 글'}에 없다`)
    if (!ctx.allowed.has(w)) issues.push(`여는 장면: "${w}" 는 Play 범위 밖`)
  }
  if (e?.story?.source !== 'original' && e?.story?.source !== 'edition') issues.push('이야기: original 또는 edition')
  if (e?.story?.source === 'edition' && !ctx.hasApprovedEdition) issues.push('이야기: 승인된 판이 없다')
  const words = Array.isArray(e?.words) ? e.words.map((w) => String(w).trim().toLowerCase()) : []
  if (words.length < 3 || words.length > 6) issues.push('낱말: 3~6개')
  if (new Set(words).size !== words.length) issues.push('낱말: 중복')
  // 관문 통과 낱말은 굴절(-s/-es/-ies)을 걷어 맞춘다 — 책의 mangoes ↔ 꾸러미 mango.
  const gated = new Set((ctx.storyWords ?? []).flatMap((s) => stems(s.trim().toLowerCase())))
  for (const w of words) {
    if (!inBook.has(w)) issues.push(`낱말: "${w}" 는 책에 없는 낱말`)
    else if (sceneWords && !sceneWords.has(w)) issues.push(`낱말: "${w}" 는 그림에서 가리킬 낱말(scenes.words)이 아니다`)
    if (!ctx.allowed.has(w) && !stems(w).some((s) => gated.has(s))) issues.push(`낱말: "${w}" 는 Play 범위 밖`)
  }
  const qs = Array.isArray(e?.questions) ? e.questions : []
  if (qs.length < 2 || qs.length > 3) issues.push('이해 질문: 2~3개')
  qs.forEach((q, i) => {
    if (!len(q?.prompt_ko, 4, 80)) issues.push(`이해 질문 ${i + 1}: 질문 4~80자`)
    const c = Array.isArray(q?.choices) ? q.choices : []
    if (c.length < 2 || c.length > 3 || !c.every(inPages) || new Set(c).size !== c.length) issues.push(`이해 질문 ${i + 1}: 서로 다른 삽화 2~3개`)
    if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer >= c.length) issues.push(`이해 질문 ${i + 1}: 정답 위치`)
    // 고를 그림(정답 포함)은 글이 있는 쪽이어야 한다 — 글 빈 쪽(표지·뒤표지·빈 그림)은 질문 근거가 못 된다
    const blank = c.filter((n) => inPages(n) && !(texts[n] ?? '').trim())
    if (blank.length) issues.push(`이해 질문 ${i + 1}: ${wordless ? '그림 설명 없는' : '글 빈 쪽'} 삽화 ${blank.join(',')}`)
  })
  if (!TRY_KINDS.includes(e?.try?.kind as TryKind)) issues.push(`해 보기: ${TRY_KINDS.join('·')}`)
  if (!len(e?.try?.note_ko, 4, 120)) issues.push('해 보기: 설명 4~120자')
  if (!len(e?.home_mission_ko, 4, 80)) issues.push('우리 집에서: 한 줄 4~80자')
  if (!len(e?.talk_card?.question_ko, 4, 80)) issues.push('대화 카드: 한국어 질문 4~80자')
  if (!len(e?.talk_card?.answer_en, 2, 60)) issues.push('대화 카드: 영어 한 문장 2~60자')
  else {
    // 앎 판정(knowledgeWords) — Play 범위: 줄임꼴은 부분마다 범위 안이어야 한다(don't → do·not).
    const off = knowledgeWords(e.talk_card.answer_en).filter((w) => !ctx.allowed.has(w) && !ctx.allowed.has(w.replace(/s$/, '')))
    if (off.length) issues.push(`대화 카드: Play 범위 밖 낱말 ${[...new Set(off)].join(', ')}`)
  }
  issues.push(...checkBookMaterials(e ?? {}, ctx.pageCount))
  // 판 15 들으며 읽기(선택) — 글 있는 책만. 낱말은 원문 쪽 글에 있어야 한다.
  if (e?.listen_read !== undefined) issues.push(...(wordless ? ['들으며 읽기: 글 없는 책에는 listen_read 를 쓰지 않는다'] : checkListenRead(e.listen_read, ctx.bookTexts)))
  return { passed: issues.length === 0, issues }
}

export function bundleTemplate(): PlayBookBundleElements {
  return {
    schema: BUNDLE_SCHEMA,
    opening: { illustration: 0, word: '' },
    story: { source: 'original' },
    words: [],
    questions: [{ prompt_ko: '', choices: [0, 1], answer: 0 }, { prompt_ko: '', choices: [0, 1], answer: 0 }],
    try: { kind: 'repeat', note_ko: '' },
    home_mission_ko: '',
    talk_card: { question_ko: '', answer_en: '' },
  }
}
