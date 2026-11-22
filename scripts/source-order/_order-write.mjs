// scripts/source-order/_order-write.mjs
//
// 집필 주문 다리(order-write.mjs)의 순수 함수 — 공용 E/G 도구(_h/write)는 읽지도 고치지도 않고, 그 꼴만 따른다.
//   집필 조각(write-chunk) = 주문 한 건의 자리 count 개 + 유형 설계 규칙(옛 e8 PLAN target_requirement 꼴) + 낱말 수.
//   결과(E8_RESULT) = 옛 e8-batches assess 와 같은 탈락 규칙: 글 없음 · 되읽기 없음/낡음 · 되읽기 use 아님 · 수준 차 2 이상
//                    · 직접 검토 깃발 · 본문 겹침. 여기에 주문 꼴 검사(낱말 수 · 문장 수 · 순서 설계)를 더한다.

import crypto from 'node:crypto'
import { bandGuidance } from '../source-genre/_seed-rewrite.mjs'

/** 수준별 낱말 수 — e8-orders-r5.mjs WORDS 와 같은 값(order/insert · compose-unit CSAT_ITEM_WORDS 90..200 안). */
export const LEVEL_WORDS = Object.freeze({ H1: [130, 170], H2: [150, 190], H3: [140, 168], M2: [110, 150] })
/** e8-orders-r5 ORDER_ANSWERS — 정답 차례를 자리마다 돌린다(A-B-C 는 원문 차례라 뺀다). */
export const ORDER_ANSWERS = Object.freeze(['A-C-B', 'B-A-C', 'B-C-A', 'C-A-B', 'C-B-A'])
export const LINKS = Object.freeze(['cause', 'contrast', 'time', 'general_specific', 'example', 'problem_solution', 'observation_interpretation', 'belief_rebuttal'])
const DEMONSTRATIVE = /^(this|these|that|those|such|it|they|the same)(\s|$)/i

/** 공장 유형 → 옛 e8 target_type. 다리가 규칙을 가진 유형만. */
export const WRITE_KIND = Object.freeze({ order_choice: 'order', insert: 'insertion', mood: 'mood', purpose: 'purpose', refer: 'reference', long_reference: 'long_reference' })
/** 장문(43~45) 낱말 · 문장 수 — 수준과 무관하게 고정(기출 장문 길이). */
export const LONG_WORDS = Object.freeze([260, 320])
/** 지칭 — 다른 인물을 가리키는 밑줄(a..e)을 자리마다 돌린다. */
export const REFER_ANSWERS = Object.freeze(['c', 'e', 'b', 'd', 'a'])
const GENDER = Object.freeze({ he: 'm', him: 'm', his: 'm', she: 'f', her: 'f', hers: 'f' })
/** 심경 · 목적 — 정답 표시(선지는 출제 몫)는 돌리지 않는다. 문장 수는 범위. */
export const FREE_SENTENCES = Object.freeze({ mood: [8, 12], purpose: [7, 11] })
/** 넣기 정답(①..⑤)을 자리마다 돌린다. */
export const INSERT_ANSWERS = Object.freeze([3, 5, 2, 4, 1])

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex')

export function typeRules(kind, level) {
  const [lo, hi] = LEVEL_WORDS[level] ?? []
  if (kind === 'insertion') return {
    kind,
    words: [lo, hi],
    sentences: 10,
    shape: 'one sentence k = assigned_answer + 1 (2..6) is lifted out as the given sentence · the bank puts gap p right after sentence p of the remaining text (p = 1..5) · the true gap = p = k-1',
    requirement: [
      `Write one original paragraph of ${lo}-${hi} words and exactly 10 sentences, in true order.`,
      'Sentence k = assigned_answer + 1 (so 2 to 6) will be lifted out as the given sentence; record insert_plan.given_sentence = k.',
      'insert_plan.gaps = bankInsertGaps(k): the five original sentence numbers that the bank gaps sit before (gap p is after sentence p of the text without sentence k); insert_plan.answer = assigned_answer. Both neighbour gaps of the answer must break when the sentence is put there (quote the breaking words in target_evidence).',
      'The given sentence must contain exactly one backward cue (a referring word or connector; record insert_plan.cue.word) whose referent is in sentence k-1 only (insert_plan.cue.refers_to = k-1), and sentence k+1 must contain a forward link that needs the given sentence (insert_plan.forward.word inside sentence k+1; if k = 10 use an empty string).',
      'Without the given sentence there must be a visible break between k-1 and k+1 (a jump in logic or a reference with no antecedent); at every other gap the text must flow so the sentence cannot fit there.',
      'Do not echo a noun from sentence k-1 as a X then that X in the given sentence (surface-repetition giveaway); the pronoun or demonstrative of the given sentence must have only ONE possible antecedent in the whole text.',
      'No real people, names, numbers, invented research, news or quotations. Unnamed roles only. Original prose only.',
      'Cite the cue, its referent and the forward link in target_evidence (sentence number + exact quote + role).',
    ].join(' '),
    links: LINKS,
  }
  if (kind === 'long_reference') return {
    kind,
    words: [...LONG_WORDS],
    sentences: [16, 26],
    shape: 'long story in four paragraphs (A)(B)(C)(D) separated by blank lines · true order A-B-C-D · two same-gender characters · five underlined pronouns a..e (one per paragraph at least in B, C, D) · one refers to the other character',
    requirement: [
      `Write one original third-person story of ${LONG_WORDS[0]}-${LONG_WORDS[1]} words, 16-26 sentences, in exactly four paragraphs separated by a blank line (true order), for a CSAT long-passage set (order of (B)(C)(D), reference, content match).`,
      'Paragraph 1 opens the situation; paragraphs 2-4 each open with a sentence that can only follow the paragraph before it (time and cause links that are not mere ordinals).',
      'Two unnamed main characters of the SAME gender; refer_plan as in the reference rules: characters {A,B}, pronouns a..e in text order with sentence numbers counted over the whole text, all he/him/his or all she/her, exactly one refers to the minority character and its label = assigned_answer; long_plan = { paragraph_first_sentences: [n1, n2, n3, n4] }.',
      'Include at least four concrete facts about events (for content-match options) without numbers or names. No first person outside quotations, no role-noun label beside an underlined pronoun, no third same-gender person.',
      'Original prose, no real people or quotations.',
    ].join(' '),
    links: [],
  }
  if (kind === 'reference') return {
    kind,
    words: [lo, hi],
    sentences: [8, 12],
    shape: 'one-scene third-person story · two unnamed characters of the SAME gender · five underlined pronouns (a)..(e) · exactly one refers to the other character',
    requirement: [
      `Write one original one-scene third-person story of ${lo}-${hi} words and 8-12 sentences with exactly two unnamed main characters of the same gender (both he or both she), introduced by role nouns in sentence 1 or 2.`,
      'Record refer_plan = { characters: { A: role noun, B: role noun }, pronouns: [{ label: "a".."e", sentence: n, word: he|him|his|she|her, refers_to: "A"|"B" }], answer: the label referring to the other character }. Labels a..e appear in text order; answer = assigned_answer.',
      'Each pronoun must be the first occurrence of that word in its sentence and point to its character only from the action and logic of the scene (who did what), never from a nearby role-noun label like "the clerk said" in the same clause.',
      'No first-person narrator (no I/me/my outside quotations), no third character of the same gender, no names. K1 failures were: only one character had that gender · I/she person cues · role-noun labels next to the pronoun.',
      'Original prose, no real people, numbers or quotations. Cite each pronoun and its referent in target_evidence.',
    ].join(' '),
    links: [],
  }
  if (kind === 'mood') return {
    kind,
    words: [lo, hi],
    sentences: FREE_SENTENCES.mood,
    shape: 'one-scene first- or third-person story · one emotional shift from feeling A to feeling B',
    requirement: [
      `Write one original one-scene story of ${lo}-${hi} words and ${FREE_SENTENCES.mood[0]}-${FREE_SENTENCES.mood[1]} sentences about one unnamed character (I/she/he).`,
      'The character feels A at first and B at the end (a clear turn caused by one event in the scene). Record mood_plan = { before: one English emotion adjective, after: one English emotion adjective, turn_sentence: n, before_evidence: [sentence numbers], after_evidence: [sentence numbers] }.',
      'Show feelings through actions, body reactions and thoughts; do NOT name the emotion words A or B (or their synonyms) in the text.',
      'Each side needs at least two evidence sentences that point to ONE emotion only: a near-synonym pair (e.g. nervous vs anxious) must not both fit — the K1 failure was that two option emotions looked right.',
      'No real people, names, numbers, quotations, news. Original prose.',
      'Cite evidence in target_evidence (sentence number + exact quote + role before|turn|after).',
    ].join(' '),
    links: [],
  }
  if (kind === 'purpose') return {
    kind,
    words: [lo, hi],
    sentences: FREE_SENTENCES.purpose,
    shape: 'a letter, email or notice from an unnamed writer to an unnamed reader or group · one purpose (request, apology, notice, complaint, suggestion, thanks, invitation …)',
    requirement: [
      `Write one original letter/email/notice of ${lo}-${hi} words and ${FREE_SENTENCES.purpose[0]}-${FREE_SENTENCES.purpose[1]} sentences (greeting "Dear ..." line and sign-off like "Sincerely, ..." are inside text as sentences only if they end with punctuation — prefer putting them as part of the first/last sentence).`,
      'Record purpose_plan = { purpose: one closed verb (request | apology | notice | complaint | suggestion | thanks | invitation | inquiry | confirmation | encouragement), purpose_sentence: n, background_sentences: [n…] }.',
      'The purpose sentence must NOT be the last sentence and must not paraphrase the purpose word literally (the K1 failure was the purpose exposed at the end and matched on surface). Build up background first; one or two sentences after the purpose sentence give details.',
      'Avoid content that would make a second purpose equally plausible (e.g. both thanking and requesting strongly).',
      'Use unnamed roles only (a club leader, the residents, a librarian); no real organisations, names, phone numbers, dates or prices.',
      'Cite the purpose sentence and background in target_evidence.',
    ].join(' '),
    links: [],
  }
  if (kind !== 'order') throw new Error(`유형 규칙 없음: ${kind}`)
  return {
    kind,
    words: [lo, hi],
    sentences: 10,
    shape: 'intro = sentence 1 · three blocks = 2,3,4 | 5,6,7 | 8,9,10 in true order',
    requirement: [
      `Write one original paragraph of ${lo}-${hi} words and exactly 10 sentences following your own sentence plan.`,
      'It will be cut into an intro (sentence 1) and three blocks: 2,3,4 | 5,6,7 | 8,9,10.',
      'Each block opens with a cue that points back to content in the block right before it (record it in order_plan.cues with link type); only one order of the blocks reads coherently.',
      'Do not chain demonstratives (This/That/Such/It/They) — at most one block may open with one. Use at least two different link types.',
      'No block may open with a self-standing topic sentence. Labels A/B/C read in true order must spell the assigned answer.',
      'No real people, names, numbers, invented research, news or quotations. Unnamed roles only. Original prose only.',
      'Cite each cue and its referent in target_evidence (sentence number + exact quote + role).',
    ].join(' '),
    links: LINKS,
  }
}

/** WRITE_REQUEST → 집필 조각. example 은 옛 e8 PLAN 의 같은 꼴 자리 하나(있으면 · 참고용). */
export function buildWriteChunk(req, { example = null } = {}) {
  const kind = WRITE_KIND[req.target_type]
  if (!kind) throw new Error(`이 다리는 ${req.target_type} 집필 규칙이 없다(지금 ${Object.keys(WRITE_KIND).join(' · ')})`)
  const count = Number(req.count)
  if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error(`count ${req.count} — 1..50 만`)
  // 유형 × 띠 집필 맞춤 표(S · WRITING_BAND_FIT) — 목표 띠 축 범위 · 올릴/내릴 축 지시를 규격에 붙인다.
  const rules = { ...typeRules(kind, req.level), band_fit: bandGuidance(req.band, req.target_type) }
  const slots = Array.from({ length: count }, (_, i) => ({
    slot_id: `${req.group}-${String(i + 1).padStart(2, '0')}`,
    level: req.level,
    target_type: kind,
    assigned_answer: kind === 'insertion' ? INSERT_ANSWERS[i % INSERT_ANSWERS.length] : kind === 'order' ? ORDER_ANSWERS[i % ORDER_ANSWERS.length] : kind === 'reference' || kind === 'long_reference' ? REFER_ANSWERS[i % REFER_ANSWERS.length] : null,
    bounds: { words: rules.words, sentences: rules.sentences },
  }))
  return {
    group: req.group, order_id: req.order_id, band: req.band, level: req.level,
    factory_type: req.target_type, target_type: kind, count, rules, slots,
    example: example ? { id: example.id, target_requirement: example.target_requirement, order_plan: example.order_plan } : null,
    article_schema: {
      file: 'articles/<slot_id>.article.json',
      shape: { article: { slot_id: '', title: '', text: '', thesis_en: '', thesis_ko: '', structure: '', target_type: kind, target_evidence: [{ sentence: 1, quote: '', role: '' }], key_vocab: [{ word: '', meaning_ko: '' }], self_check: { no_fabricated_facts: { ok: true, note: '' }, no_real_people: { ok: true, note: '' }, no_copied_sentences: { ok: true, note: '' } }, ...(kind === 'insertion'
        ? { insert_plan: { answer: 0, given_sentence: 0, gaps: [0, 0, 0, 0, 0], cue: { word: '', refers_to: 0 }, forward: { word: '' } } }
        : kind === 'long_reference' ? { refer_plan: { characters: { A: '', B: '' }, pronouns: [{ label: 'a', sentence: 0, word: '', refers_to: 'A' }], answer: '' }, long_plan: { paragraph_first_sentences: [1, 0, 0, 0] } }
        : kind === 'reference' ? { refer_plan: { characters: { A: '', B: '' }, pronouns: [{ label: 'a', sentence: 0, word: '', refers_to: 'A' }], answer: '' } }
        : kind === 'mood' ? { mood_plan: { before: '', after: '', turn_sentence: 0, before_evidence: [0], after_evidence: [0] } }
        : kind === 'purpose' ? { purpose_plan: { purpose: '', purpose_sentence: 0, background_sentences: [0] } }
        : { order_plan: { answer: '', intro: [1], segments: [[2, 3, 4], [5, 6, 7], [8, 9, 10]], labels: ['', '', ''], cues: [{ segment: 1, sentence: 2, word: '', link: '', points_back_to: '' }] } }), review_flags: [] }, provenance: { writer: '', at: '' } },
    },
    judge_schema: {
      file: 'JUDGE.json',
      note: 'blinded separate reader (not the writer). text_sha256 = sha256(article.text).',
      shape: { group: req.group, mode: 'blinded separate AI call', results: [{ slot_id: '', text_sha256: '', target_level: req.level, judged_level: '', level_gap: 0, judgment: { level: '', decision: 'use | fix | drop', order_unique: true, insert_unique: true, chosen_gap: null, reason_ko: '' } }] },
    },
  }
}

export function splitSentences(text) {
  return String(text ?? '').trim().split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z"“‘(])/).filter(Boolean)
}
export const wordCount = (text) => (String(text ?? '').match(/[A-Za-z0-9’'-]+/g) ?? []).length

/** 순서 설계 검사 — e8-orders-r5 orderErrors 의 핵심(블록 · 라벨 · 단서 · 지시어 사슬 · 연결 종류). */
export function orderPlanErrors(plan, answer) {
  const e = []
  if (!plan) return ['order_plan 없음']
  const seg = plan.segments
  if (JSON.stringify(plan.intro) !== '[1]') e.push('intro 는 1문장')
  if (JSON.stringify(seg) !== '[[2,3,4],[5,6,7],[8,9,10]]') e.push('블록은 2-4 · 5-7 · 8-10')
  if (!Array.isArray(plan.labels) || [...plan.labels].sort().join('') !== 'ABC') e.push('라벨은 A·B·C 순열')
  else if (plan.labels.join('-') !== answer) e.push(`라벨이 정답 ${answer} 와 다름`)
  if (plan.answer !== answer) e.push(`answer ${plan.answer} ≠ 배정 ${answer}`)
  const cues = Array.isArray(plan.cues) ? plan.cues : []
  for (const k of [1, 2, 3]) {
    const c = cues.find((x) => x?.segment === k)
    if (!c || !String(c.word ?? '').trim() || !String(c.points_back_to ?? '').trim()) e.push(`블록 ${k} 단서 없음`)
    else if (Array.isArray(seg?.[k - 1]) && c.sentence !== seg[k - 1][0]) e.push(`블록 ${k} 단서는 첫 문장에`)
  }
  if (cues.filter((c) => DEMONSTRATIVE.test(String(c?.word ?? '').trim())).length > 1) e.push('지시어로 여는 블록 둘 이상')
  if (cues.some((c) => !LINKS.includes(c?.link))) e.push('연결 종류가 닫힌 값 밖')
  if (new Set(cues.map((c) => c?.link)).size < 2) e.push('연결 종류 둘 이상 필요')
  return e
}

/**
 * 은행 넣기 자리 — 주어진 문장 k 를 뺀 글에서 자리 p(1..5)는 p번 문장 바로 뒤.
 * 원문 문장 번호로 「그 앞에 자리가 놓이는 문장」 다섯을 돌려준다(정답 p = k-1 ↔ k+1 앞).
 */
export function bankInsertGaps(k) {
  return [1, 2, 3, 4, 5].map((p) => (p + 1 < k ? p + 1 : p + 2))
}

/** 넣기 설계 검사 — 주어진 문장 k = 정답+1(2..6) · 자리는 은행 자리 · 뒤 단서는 k 에 · 앞 연결은 k+1 에. */
export function insertPlanErrors(plan, answer, sents) {
  const e = []
  if (!plan) return ['insert_plan 없음']
  const k = plan.given_sentence
  if (!Number.isInteger(k) || k < 2 || k > 6) e.push('given_sentence 는 2..6(은행 정답 1..5)')
  else if (k - 1 !== answer) e.push(`given_sentence ${k} — 배정 정답 ${answer} 이면 ${answer + 1}`)
  const gaps = plan.gaps
  if (Number.isInteger(k) && JSON.stringify(gaps) !== JSON.stringify(bankInsertGaps(k))) e.push(`gaps 는 은행 자리 ${bankInsertGaps(k).join(',')}`)
  if (plan.answer !== answer) e.push(`answer ${plan.answer} ≠ 배정 ${answer}`)
  const cue = String(plan.cue?.word ?? '').trim()
  if (!cue) e.push('뒤 단서 없음')
  else if (sents[k - 1] && !sents[k - 1].toLowerCase().includes(cue.toLowerCase())) e.push(`단서 「${cue}」 가 ${k}번 문장에 없다`)
  if (plan.cue?.refers_to !== k - 1) e.push('단서가 가리키는 문장은 k-1')
  const fw = String(plan.forward?.word ?? '').trim()
  if (k < 10) {
    if (!fw) e.push('앞 연결(k+1) 없음')
    else if (sents[k] && !sents[k].toLowerCase().includes(fw.toLowerCase())) e.push(`앞 연결 「${fw}」 가 ${k + 1}번 문장에 없다`)
  }
  return e
}

/** 지칭 설계 — 같은 성 두 인물 · 밑줄 다섯(a..e 차례) · 다른 인물 하나 = 정답 · 1인칭 없음. */
export function referPlanErrors(plan, answer, sents, text) {
  const e = []
  if (!plan) return ['refer_plan 없음']
  if (!plan.characters?.A || !plan.characters?.B) e.push('인물 둘(A · B) 필요')
  const ps = Array.isArray(plan.pronouns) ? plan.pronouns : []
  if (ps.length !== 5 || ps.map((p) => p.label).join('') !== 'abcde') e.push('밑줄 다섯 a..e 차례')
  const g = new Set(ps.map((p) => GENDER[String(p.word ?? '').toLowerCase()]))
  if (g.has(undefined) || g.size !== 1) e.push('밑줄은 같은 성의 he/him/his 또는 she/her')
  let last = 0
  for (const p of ps) {
    const s = sents[(p.sentence ?? 0) - 1]
    if (!s || !new RegExp(`\\b${String(p.word).toLowerCase()}\\b`).test(s.toLowerCase())) e.push(`밑줄 ${p.label} 「${p.word}」 가 ${p.sentence}번 문장에 없다`)
    if (p.sentence < last) e.push('밑줄이 글 차례가 아니다')
    last = p.sentence ?? last
  }
  const counts = { A: 0, B: 0 }
  for (const p of ps) if (p.refers_to in counts) counts[p.refers_to] += 1
  const minority = counts.A === 1 ? 'A' : counts.B === 1 ? 'B' : null
  if (!minority || counts.A + counts.B !== 5) e.push('다른 인물을 가리키는 밑줄은 정확히 하나')
  else if (ps.find((p) => p.refers_to === minority)?.label !== answer) e.push(`정답 밑줄 ≠ 배정 ${answer}`)
  if (plan.answer !== answer) e.push(`answer ${plan.answer} ≠ 배정 ${answer}`)
  const outside = String(text ?? '').replace(/["“][^"”]*["”]/g, ' ')
  if (/\b(I|me|my|mine)\b/.test(outside)) e.push('1인칭(I · me · my)이 따옴표 밖에 있다')
  return e
}

/** 심경 설계 — 앞뒤 감정 · 전환 문장 · 양쪽 근거 둘 이상 · 감정어를 본문에 쓰지 않음. */
export function moodPlanErrors(plan, text, n) {
  const e = []
  if (!plan) return ['mood_plan 없음']
  const before = String(plan.before ?? '').trim().toLowerCase()
  const after = String(plan.after ?? '').trim().toLowerCase()
  if (!before || !after || before === after) e.push('앞뒤 감정이 달라야 한다')
  const words = new Set((String(text).toLowerCase().match(/[a-z]+/g) ?? []))
  for (const w of [before, after]) if (w && words.has(w)) e.push(`감정어 「${w}」 가 본문에 그대로 나온다`)
  const t = plan.turn_sentence
  if (!Number.isInteger(t) || t < 2 || t > n - 1) e.push('전환 문장은 2..n-1')
  const ok = (a) => Array.isArray(a) && a.length >= 2 && a.every((x) => Number.isInteger(x) && x >= 1 && x <= n)
  if (!ok(plan.before_evidence) || !ok(plan.after_evidence)) e.push('앞 · 뒤 근거 문장 둘 이상씩')
  else if (Number.isInteger(t) && (plan.before_evidence.some((x) => x > t) || plan.after_evidence.some((x) => x < t))) e.push('근거 문장이 전환 앞뒤에 맞지 않는다')
  return e
}

export const PURPOSES = Object.freeze(['request', 'apology', 'notice', 'complaint', 'suggestion', 'thanks', 'invitation', 'inquiry', 'confirmation', 'encouragement'])
/** 목적 설계 — 닫힌 목적 · 목적 문장은 끝이 아님 · 배경 문장이 목적 문장보다 앞. */
export function purposePlanErrors(plan, n) {
  const e = []
  if (!plan) return ['purpose_plan 없음']
  if (!PURPOSES.includes(plan.purpose)) e.push('목적이 닫힌 값 밖')
  const p = plan.purpose_sentence
  if (!Number.isInteger(p) || p < 2 || p >= n) e.push('목적 문장은 2..n-1(끝 문장 금지)')
  const b = plan.background_sentences
  if (!Array.isArray(b) || !b.length || b.some((x) => !Number.isInteger(x) || x >= p)) e.push('배경 문장은 목적 문장 앞에')
  return e
}

/** 한 편의 주문 꼴 검사 — 낱말 수 · 문장 수 · 단서가 블록 첫 문장 안에 있는가(옛 e8 규칙 · 첫머리일 필요 없음) · 순서 설계. */
export function articleErrors(article, slot) {
  const e = []
  if (!article?.text) return ['본문 없음']
  if (article.slot_id !== slot.slot_id) e.push('slot_id 다름')
  const w = wordCount(article.text)
  const [lo, hi] = slot.bounds.words
  if (w < lo || w > hi) e.push(`낱말 ${w} — ${lo}..${hi} 밖`)
  const sents = splitSentences(article.text)
  const sb = slot.bounds.sentences
  if (Array.isArray(sb) ? sents.length < sb[0] || sents.length > sb[1] : sents.length !== sb) e.push(`문장 ${sents.length} — ${Array.isArray(sb) ? sb.join('..') : sb} 이어야`)
  if (slot.target_type === 'mood') e.push(...moodPlanErrors(article.mood_plan, article.text, sents.length))
  if (slot.target_type === 'long_reference') {
    e.push(...referPlanErrors(article.refer_plan, slot.assigned_answer, sents, article.text))
    const paras = String(article.text).trim().split(/\n\s*\n/)
    if (paras.length !== 4) e.push(`문단 ${paras.length} — 넷이어야`)
  }
  if (slot.target_type === 'reference') e.push(...referPlanErrors(article.refer_plan, slot.assigned_answer, sents, article.text))
  if (slot.target_type === 'purpose') e.push(...purposePlanErrors(article.purpose_plan, sents.length))
  if (slot.target_type === 'insertion') e.push(...insertPlanErrors(article.insert_plan, slot.assigned_answer, sents))
  if (slot.target_type === 'order') {
    e.push(...orderPlanErrors(article.order_plan, slot.assigned_answer))
    for (const c of article.order_plan?.cues ?? []) {
      const s = sents[(c?.sentence ?? 0) - 1]
      if (s && c?.word && !s.toLowerCase().includes(String(c.word).toLowerCase())) e.push(`단서 「${c.word}」 가 ${c.sentence}번 문장에 없다`)
    }
  }
  return e
}

/** 같은 무리 안 본문 겹침 — 낱말 3-gram 자카드 ≥ 0.5 면 뒤의 것을 겹침으로. */
export function duplicateIds(articles) {
  const grams = (t) => { const w = String(t).toLowerCase().match(/[a-z']+/g) ?? []; return new Set(w.slice(2).map((_, i) => w.slice(i, i + 3).join(' '))) }
  const seen = []
  const dup = new Set()
  for (const a of articles) {
    const g = grams(a.text)
    for (const p of seen) {
      const inter = [...g].filter((x) => p.g.has(x)).length
      const j = inter / (g.size + p.g.size - inter || 1)
      if (j >= 0.5) dup.add(a.slot_id)
    }
    seen.push({ id: a.slot_id, g })
  }
  return dup
}

/** 결과 — 옛 e8 assess 와 같은 탈락 이유 + 주문 꼴 검사. E8_RESULT 꼴 { group, planned, passed, rate, failures, passed_ids }. */
export function assessOrder(chunk, articlesById, judge) {
  const dup = duplicateIds([...articlesById.values()].filter(Boolean))
  const failures = []
  const passedIds = []
  for (const slot of chunk.slots) {
    const a = articlesById.get(slot.slot_id)
    const reasons = []
    if (!a) reasons.push('글 없음')
    else {
      const j = (judge?.results ?? []).find((r) => r.slot_id === slot.slot_id)
      if (!j || j.text_sha256 !== sha256(a.text)) reasons.push('되읽기 없음 또는 낡음')
      else {
        if (j.judgment?.decision !== 'use') reasons.push(`되읽기 ${j.judgment?.decision}: ${j.judgment?.reason_ko ?? ''}`)
        if (Number(j.level_gap) > 1) reasons.push('수준 차 2 이상')
        if (j.judgment?.order_unique === false) reasons.push('되읽기: 순서가 하나로 정해지지 않음')
        if (j.judgment?.insert_unique === false) reasons.push('되읽기: 넣을 자리가 하나로 정해지지 않음')
        if (j.judgment?.purpose_unique === false) reasons.push('되읽기: 목적이 하나로 정해지지 않음')
        if (slot.target_type === 'purpose' && j.judgment?.chosen_purpose && j.judgment.chosen_purpose !== a.purpose_plan?.purpose) reasons.push(`되읽기: 다른 목적(${j.judgment.chosen_purpose})으로 읽음`)
        if (j.judgment?.refer_unique === false) reasons.push('되읽기: 다른 인물 밑줄이 하나로 정해지지 않음')
        if (slot.target_type === 'reference' && j.judgment?.chosen_label && j.judgment.chosen_label !== slot.assigned_answer) reasons.push(`되읽기: 다른 밑줄(${j.judgment.chosen_label})을 고름`)
        if (j.judgment?.mood_unique === false) reasons.push('되읽기: 심경이 하나로 정해지지 않음')
        if (slot.target_type === 'mood' && j.judgment?.chosen_after && j.judgment.chosen_after !== a.mood_plan?.after && j.judgment.mood_match === false) reasons.push(`되읽기: 다른 심경(${j.judgment.chosen_before}→${j.judgment.chosen_after})으로 읽음`)
        if (slot.target_type === 'insertion' && j.judgment?.chosen_gap != null && j.judgment.chosen_gap !== slot.assigned_answer) reasons.push(`되읽기: 다른 자리(${j.judgment.chosen_gap})를 고름`)
      }
      if (a.review_flags?.some((f) => f?.action === 'Direct reviewer must resolve before use')) reasons.push('직접 검토 깃발')
      if (dup.has(slot.slot_id)) reasons.push('본문 겹침')
      reasons.push(...articleErrors(a, slot))
    }
    if (reasons.length) failures.push({ id: slot.slot_id, level: slot.level, reasons })
    else passedIds.push(slot.slot_id)
  }
  const planned = chunk.slots.length
  return { group: chunk.group, order_id: chunk.order_id, planned, passed: passedIds.length, rate: planned ? passedIds.length / planned : null, passed_ids: passedIds, failures }
}

/** 판정자용 조각 — 정답 · 설계(assigned_answer · order_plan · 예)를 뺀다. 판정자는 글의 text 만 받아야 블라인드다. */
export function buildJudgeChunk(chunk) {
  return {
    group: chunk.group, level: chunk.level, factory_type: chunk.factory_type, target_type: chunk.target_type,
    slots: chunk.slots.map((s) => ({ slot_id: s.slot_id, level: s.level, text_sha256: null })),
    instruction: chunk.target_type === 'insertion'
      ? 'Read only article.text and article.insert_plan.given_sentence / gaps (to build the item: lift out the given sentence, mark the five gaps 1..5). Do not open write-chunk.json, insert_plan.answer/cue/forward, target_evidence or other design fields. Without knowing the answer, decide level, use|fix|drop, chosen_gap (1..5) and insert_unique = whether the given sentence fits exactly one gap.'
      : 'Read each article text only (articles/<slot_id>.article.json → article.text). Do not open write-chunk.json or any design/evidence fields of the article. Decide level, use|fix|drop, and whether exactly one block order (after the intro) reads coherently.',
    judge_schema: chunk.judge_schema,
  }
}
