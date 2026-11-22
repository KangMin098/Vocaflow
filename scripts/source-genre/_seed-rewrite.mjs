// scripts/source-genre/_seed-rewrite.mjs
//
// 재작업 길(P4R · 주문 종류 seed_rewrite)의 순수 함수 — 씨앗 카드 + 자리 규격 → 집필 조각 · 집필 결과 꼴 검사 · 보유 행.
// 원문은 다루지 않는다: 원문을 읽는 것은 seed-rewrite-import.mjs 의 유사도 검사 순간뿐(메모리 · 저장 · 로그 없음).
//   보유 = library_articles(source='original' · 기존 집필 적재 길 write-drain-import 와 같은 꼴) — source_id 가 유일키라 재실행 안전.

import crypto from 'node:crypto'
import fs from 'node:fs'

export const ROUTE = 'P4R'
export const WRITTEN_BY = 'claude_code_seed_rewrite'
export const MIN_SENTENCES = 5
export const TITLE_MAX = 120

export const sha256 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex')
export const wordCount = (t) => (String(t).match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) ?? []).length
export const sentenceCount = (t) => String(t).split(/(?<=[.!?]["')\]]?)\s+/).filter((s) => s.trim().length > 1).length

/** 자리 키 — 카드 하나 · 자리 하나에 글 하나. */
export const slotKey = (spec) => `${spec.demand_source}.${spec.band}.${spec.item_type}`
/** 보유 행 유일키 — 같은 카드 · 같은 자리는 한 번만 들어간다. */
export const sourceIdOf = (cardId, spec) => `original:seed-${cardId}-${spec.band}-${spec.item_type}`

/**
 * 띠 맞춤 목표 — 기출 산문 지문의 실측 범위(작업 G BANDS.json · 2026-11-18 · 5개 시험 띠 산문 지문 백분위)에서 띠마다 25~50 백분위 쪽을 잡는다.
 * 왜(rewrite-01 · 2026-11-22): hak2 목표 19편이 잣대 2.1 에서 top 14 · hak2 4 · hak1 1. 낱말 수준(vl_avg 중앙 2.92 · 6+ 비율 0.12)은 hak2 중앙보다 낮았고,
 *   밀어 올린 것은 추상 명사 비율(top 14편 중앙 0.43 > hak2 75백분위 0.35) · 문장당 절 0.9(> 0.83) · 수동 0.29(= 75백분위) · 문장 길이 22.4(≈ 75백분위)
 *   그리고 판정 축 추상도 3.58(hak2 판정 평균 2.54 · top 3.87) · 추론 3.32(2.51 · 3.64) — 학문 용어(a priori · onomastics · calque …)와 「개념을 정의하고 구분하는」 뼈대.
 * 값: 낱말 수준은 shared_dictionary v_level(평균 · 6 이상 비율) · 나머지는 BANDS.md 와 같은 측정.
 */
export const BAND_TARGETS = Object.freeze({
  hak1: { sent_mean: [15, 18], clauses_per_sent: [0.3, 0.5], passive_per_sent: [0, 0.13], abstract_ratio: [0.15, 0.25], concepts_per_sent: [3.5, 4.7], vl_avg: [2.4, 2.75], hard_ratio: [0.07, 0.12] },
  hak2: { sent_mean: [16, 20], clauses_per_sent: [0.33, 0.57], passive_per_sent: [0, 0.14], abstract_ratio: [0.17, 0.26], concepts_per_sent: [3.7, 4.7], vl_avg: [2.67, 3.03], hard_ratio: [0.1, 0.16] },
  top: { sent_mean: [17, 21], clauses_per_sent: [0.36, 0.57], passive_per_sent: [0, 0.14], abstract_ratio: [0.18, 0.28], concepts_per_sent: [4.0, 5.1], vl_avg: [2.83, 3.2], hard_ratio: [0.13, 0.19] },
})

/**
 * 유형 × 띠 집필 맞춤 표 — scripts/source-genre/writing-band-fit.table.json(writing-band-fit.mjs 가 만든다 · 정본 설명 docs/source-admin/WRITING_BAND_FIT.md).
 * 칸마다 목표 범위(그 유형 · 띠 기출 IQR) · 올릴 축(raise) · 내릴 축(lower — judge_* 는 잣대 2.1 판정 축).
 * 표가 없거나 칸이 없으면 BAND_TARGETS(띠 전체 범위)로 물러선다.
 */
let WRITING_TABLE = null
try { WRITING_TABLE = JSON.parse(fs.readFileSync(new URL('./writing-band-fit.table.json', import.meta.url), 'utf8')) } catch { WRITING_TABLE = null }
export const writingTable = () => WRITING_TABLE
export const setWritingTable = (t) => { WRITING_TABLE = t } // 시험용

const AXIS_EN = { sent_mean: 'mean sentence length (words)', vl_avg: 'mean word level (V-Level)', hard_ratio: 'share of words at V-Level 6+', clauses_per_sent: 'clauses per sentence', passive_per_sent: 'passives per sentence', abstract_ratio: 'abstract-noun share of nouns', concepts_per_sent: 'distinct concepts (nouns) per sentence' }
/** 축 · 방향 → 지시 한 줄(집필자가 읽는 꼴). 「수능 문체」는 낱말 수준은 올리고 추상도 · 추론 부담은 내리는 조합으로 맞춘다(표 실측 — 설명문 유형 거의 전부). */
const AXIS_LINES = {
  up: {
    vl_avg: 'Vocabulary up: use exam-level general academic words (e.g. sustain, perceive, inevitable, constrain, alter) where a plain word would repeat — not discipline jargon.',
    hard_ratio: 'Include roughly one harder word (V-Level 6+) in every 7–10 words, spread across the text; gloss none of them.',
    sent_mean: 'Sentences a little longer: join closely linked short sentences with a participle or relative clause rather than adding new ideas.',
    clauses_per_sent: 'Use a subordinate or relative clause in about every other sentence.',
    passive_per_sent: 'Allow an occasional passive where the agent is unimportant (about one in five sentences).',
    abstract_ratio: 'Name the idea behind the events with a few abstract nouns (e.g. tension, relief, intention, responsibility) instead of only concrete actions.',
    concepts_per_sent: 'Give each sentence one more concrete noun detail (who, where, with what).',
    judge_abstraction: 'Let the text rise from the concrete situation to one general point about people or society, stated in a sentence.',
    judge_syntax: 'Vary sentence openings and structures (fronted adverbials, participle phrases, a cleft or inversion once).',
    judge_vocab: 'Choose more precise, less frequent words for key verbs and adjectives (exam vocabulary, not jargon).',
    judge_inference: 'Leave one step for the reader to infer (e.g. the feeling or purpose is shown by actions, not named outright).',
  },
  down: {
    vl_avg: 'Vocabulary down: swap rare words for common ones except key_terms.',
    hard_ratio: 'Keep V-Level 6+ words to about one in twelve.',
    sent_mean: 'Shorter sentences: split any sentence over about 25 words.',
    clauses_per_sent: 'At most one subordinate or relative clause per sentence.',
    passive_per_sent: 'Prefer active voice; at most one passive in five sentences.',
    abstract_ratio: 'No more than two abstract nouns (-tion/-ity/-ism/-ness) per sentence; anchor general claims in one concrete everyday case.',
    concepts_per_sent: 'Fewer new nouns per sentence: keep one idea per sentence and reuse terms instead of adding new ones.',
    judge_abstraction: 'Lower abstraction: show the idea through one ordinary, concrete case; do not build the text as definitions or a contrast of theories; avoid Latin/academic labels (a priori, onomastics, calque, hegemony).',
    judge_syntax: 'Simpler structure: one main clause plus at most one dependent clause; no stacked prepositional phrases.',
    judge_vocab: 'Plainer vocabulary for non-key words.',
    judge_inference: 'Lower inference load: state the main point plainly once (topic or final sentence) and mark each logical link with a simple connective (but, so, because, for example); no metaphors that must be decoded.',
  },
}
const GROUP_LINES = {
  expository: 'CSAT style for exposition/argument: exam vocabulary density with explicit, step-by-step reasoning — richer words, plainer logic.',
  narrative: 'CSAT style for narrative: a single scene with one character, past tense, the inner state shown through actions and perception, with some exam-level descriptive vocabulary.',
  practical: 'CSAT style for letters/notices: a formal letter or notice to a named group, polite register (we are writing to…, we would appreciate…), with exam-level vocabulary and one clear request.',
}

/** 띠 × 유형 집필 지시. 유형 칸이 표에 있으면 그 칸의 목표 범위 · 올릴/내릴 축 지시 · 갈래 줄, 없으면 띠 전체 범위와 기본 줄. */
export function bandGuidance(band, type = null) {
  const cell = type ? WRITING_TABLE?.table?.[type]?.[band] : null
  if (cell) {
    const fmt = (v) => (Math.abs(v) >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000)
    const targets = Object.fromEntries(Object.entries(cell.targets).filter(([k]) => AXIS_EN[k]).map(([k, [lo, hi]]) => [AXIS_EN[k], `${fmt(lo)}–${fmt(hi)}`]))
    const lines = [GROUP_LINES[cell.group] ?? GROUP_LINES.expository, ...cell.raise.map((k) => AXIS_LINES.up[k]).filter(Boolean), ...cell.lower.map((k) => AXIS_LINES.down[k]).filter(Boolean)]
    return { band, type, source: `writing-band-fit table (${cell.exam_src} · our ${cell.n} drafts hit ${Math.round(cell.hit_rate * 100)}%)`, targets, raise: cell.raise, lower: cell.lower, instructions: lines }
  }
  const t = BAND_TARGETS[band]
  if (!t) return null
  const r = (k) => `${t[k][0]}–${t[k][1]}`
  const easier = band === 'top' ? [] : [
    AXIS_LINES.down.judge_abstraction,
    AXIS_LINES.down.judge_inference,
    'Vocabulary: keep exam-level general words, but use only key_terms as technical words and gloss each in plain words the first time; prefer verbs over nominalisations.',
    AXIS_LINES.down.judge_syntax,
  ]
  return {
    band, type, source: 'band-wide targets (BAND_TARGETS)',
    targets: { 'mean sentence length (words)': r('sent_mean'), 'clauses per sentence': r('clauses_per_sent'), 'passives per sentence': r('passive_per_sent'), 'abstract-noun share of nouns': r('abstract_ratio'), 'distinct concepts (nouns) per sentence': r('concepts_per_sent'), 'mean word level (V-Level)': r('vl_avg'), 'share of words at V-Level 6+': r('hard_ratio') },
    instructions: easier,
  }
}

/** 자리 규격 → 집필 규칙(사람이 읽는 꼴). length_window 가 없으면 null(쓰지 않는다). */
export function specRules(spec) {
  const lw = spec?.length_window
  if (!lw || !Number.isInteger(Number(lw.min)) || !Number.isInteger(Number(lw.max))) return null
  return {
    slot: slotKey(spec),
    words: [Number(lw.min), Number(lw.max)],
    min_sentences: MIN_SENTENCES,
    structure_req: spec.structure_req ?? [],
    genre_mix: spec.genre_mix ?? null,
    edit_rules_ref: spec.edit_rules_ref ?? null,
    band_fit: bandGuidance(spec.band, spec.item_type),
  }
}

export const WRITE_RULES = [
  '원문은 청크에 없다 — 카드(주제 · 핵심 개념어 · 논지 뼈대의 「종류」)만 보고 새 글을 쓴다. 원천 주소를 열어 읽지 않는다(표현이 끌려온다).',
  '카드 한 장에 글 한 편. 낱말 수는 words 창 안 · 문장 MIN 이상 · structure_req 의 구조 요건을 글 안에 세운다(어느 문장인지 structure_notes 에).',
  '고유한 사례 · 비유 · 수치 배열 · 인용을 지어내거나 옮기지 않는다 — 뼈대의 「종류」에 맞는 자기 예를 쓴다. 실존 인물 이름 · 지어낸 연구 · 수치는 쓰지 않는다.',
  '적재 전 검사: 원문과 8낱말 이상 같은 줄 · 겹친 낱말 5% 이상 · 원문 문장 틀을 따른 문장 20% 이상이면 들어가지 않는다(다시 쓴다).',
]

/** 카드 + 규칙 → 집필 조각 항목(원문 없음). */
export const chunkItem = (card, spec) => ({
  card_id: card.id, source_id: sourceIdOf(card.id, spec),
  topic: card.topic, key_terms: card.key_terms, thesis_skeleton: card.thesis_skeleton,
  mode: card.mode, register: card.register, field: card.field,
})

/** 집필 결과 한 편의 꼴 문제(없으면 null). */
export function draftProblem(p, rules, cardIds) {
  if (!p || typeof p !== 'object') return 'not_object'
  if (!cardIds.has(p.card_id)) return 'unknown_card'
  const title = String(p.title ?? '').trim()
  if (!title || title.length > TITLE_MAX) return 'bad_title'
  const content = String(p.content ?? '').trim()
  if (!content) return 'empty'
  const w = wordCount(content)
  if (w < rules.words[0] || w > rules.words[1]) return 'words_out_of_window'
  if (sentenceCount(content) < rules.min_sentences) return 'too_few_sentences'
  return null
}

/** 원문 페이지(HTML) → 본문 글(메모리 안에서만). */
export function htmlToText(html) {
  return String(html)
    .replace(/<(script|style|noscript|nav|header|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ').trim()
}

/** 유사도 결과 → 보유 행에 남길 수(겹친 글 · 원문 없음). */
export const similaritySummary = (r) => ({
  verdict: r.verdict, reasons: r.reasons, longest_run: r.longestRun,
  covered: Math.round(r.covered * 1000) / 1000, structure_share: Math.round(r.structure.share * 1000) / 1000, new_words: r.newWords,
})

/** 통과 글 → library_articles 행(write-drain-import 와 같은 꼴 · ready · 발행은 사람 판단). */
export function holdingRow({ draft, card, spec, rules, sim, batchId, run, checkedAt }) {
  const content = String(draft.content).trim()
  return {
    source: 'original', source_id: sourceIdOf(card.id, spec), compose_batch_id: batchId, source_url: '',
    title: String(draft.title).trim(), language: 'en', license: 'CC0-1.0 (Vocaflow Original)', copyright_safe_in_kr: true,
    content, content_hash: sha256(content), status: 'ready', display_only: false, llm_cost_usd: 0,
    composed_spec: {
      track: 'csat_korean', written_by: WRITTEN_BY, route: ROUTE, run,
      seed_card_id: card.id, seed_origin_id: card.origin_ref, rights_bundle: card.rights_bundle,
      slot: { demand_source: spec.demand_source, band: spec.band, item_type: spec.item_type },
      words_min: rules.words[0], words_max: rules.words[1], structure_req: rules.structure_req,
      structure_notes: draft.structure_notes ?? null,
      similarity: { ...similaritySummary(sim), checked_at: checkedAt },
    },
  }
}

/** 띠 이름 → BANDS.json(작업 G 기출 범위표)의 띠 열쇠. top = 고3 학평 · 모의 · 수능 → 고3 학평(hak3) 열을 자로 쓴다. */
export const BANDS_KEY = Object.freeze({ hak1: 'hak1', hak2: 'hak2', top: 'hak3' })
/** 띠 맞춤 보고에 쓰는 축 — G 의 MODEL_KEYS 와 같은 열(길이 · 낱말 수는 유형에 끌려 뺀다 — BANDS.md). */
export const FIT_AXES = ['sent_mean', 'vl_avg', 'vl_p90', 'hard_ratio', 'clauses_per_sent', 'passive_per_sent', 'nominal_ratio', 'abstract_ratio', 'connective_per100', 'concepts_per_sent']

/**
 * 측정값 하나하나를 목표 띠의 기출 산문 백분위 [p5, p25, p50, p75, p95] 에 대 본다(보고만 · 거르지 않음).
 *   축: p25~p75 안 = in · p5~p95 안 = edge · 그 밖 = out(높음 high · 낮음 low).
 *   글: 축 하나라도 out → out · edge 가 하나라도 → edge · 모두 in → in.
 */
export function bandFit(measured, prose, axes = FIT_AXES) {
  const off = []
  let worst = 'in'
  for (const k of axes) {
    const v = measured?.[k]
    const p = prose?.[k]
    if (typeof v !== 'number' || !Array.isArray(p) || p.length < 5) continue
    const [p5, p25, , p75, p95] = p
    const fit = v >= p25 && v <= p75 ? 'in' : v >= p5 && v <= p95 ? 'edge' : 'out'
    if (fit === 'in') continue
    off.push({ axis: k, value: Math.round(v * 1000) / 1000, fit, dir: v > p75 ? 'high' : 'low', range_p25_p75: [Math.round(p25 * 1000) / 1000, Math.round(p75 * 1000) / 1000] })
    if (fit === 'out' || worst === 'in') worst = fit === 'out' ? 'out' : worst === 'out' ? 'out' : 'edge'
  }
  return { band_fit: worst, off_axes: off }
}
