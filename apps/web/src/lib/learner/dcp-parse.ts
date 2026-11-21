// apps/web/src/lib/learner/dcp-parse.ts
//
// DCP 문항 한 행 → DcpItem(순수). dcp-actions('use server')에서 그대로 옮겼다 — 학습지도의 교재 꼭지 화면도 같은 검증을 쓴다(검증을 두 벌 두지 않는다).

import type { DcpItem } from './dcp'
import type { DcpChoicePayload, DcpInsertPayload } from './dcp'
import { ledgerInsertSlots, parseReferentMarks } from './dcp-referents'
import { isBankChoiceDcpType, isBankGradedOnlyType, isChoiceDcpType, isPlayableDcpType } from './dcp-types'
import { isUnderlineChoiceDcpType, parseUnderlinePayload } from './dcp-underline'

/**
 * prescribe_today practice 블록의 raw 문항 하나를 DcpItem 으로 검증·정규화. 부적격이면 null.
 *
 * ⚠️ `csat_dcp_items` 에는 **교재(인쇄물)에만 쓰는 유형도 함께 저장된다**
 *   (`irrelevant`·`word_order`·`vocab_choice`). 처방이 그것을 뽑아 오면 여기서 `null` 이
 *   되어 학습자가 조용히 문항을 잃는다 — 2026-08-21 에 실제로 그랬다(발행 카탈로그 안
 *   42.5%). 막는 쪽은 `prescribe_today` 의 허용 목록이고, 여기서는 **어느 갈래인지 먼저
 *   확인해** 의도를 코드에 남긴다.
 */
export function parseItem(raw: unknown): DcpItem | null {
  // 은행 채점만 받는 유형(order_choice)은 일반 채점이 모른다 — 처방 · 공장 연습에 내보내면 「채점 못 함」 이 된다.
  if (isBankGradedOnlyType((raw as Record<string, unknown> | null)?.type)) return null
  return parsePlayable(raw)
}

function parsePlayable(raw: unknown): DcpItem | null {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r.id !== 'string') return null
  const type = r.type
  // 교재용 유형은 화면이 그리지 못한다 — 여기서 걸러 낸 것이 곧 처방이 새고 있다는 뜻이다.
  if (!isPlayableDcpType(type)) return null
  const payload = r.payload as Record<string, unknown> | null
  if (!payload) return null

  if (type === 'order') {
    const presented = (payload as { presented?: unknown }).presented
    if (!Array.isArray(presented) || presented.length < 2) return null
    return {
      id: r.id,
      type: 'order',
      paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0,
      payload: { presented: presented.map((s) => String(s)) },
    }
  }
  if (type === 'insert') {
    const remaining = (payload as { remaining?: unknown }).remaining
    const insertSentence = (payload as { insert_sentence?: unknown }).insert_sentence
    const gapCount = (payload as { gap_count?: unknown }).gap_count
    if (!Array.isArray(remaining) || typeof insertSentence !== 'string') return null
    return {
      id: r.id,
      type: 'insert',
      paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0,
      payload: {
        remaining: remaining.map((s) => String(s)),
        insert_sentence: insertSentence,
        gap_count: typeof gapCount === 'number' ? gapCount : remaining.length + 1,
      },
    }
  }

  // ── 선택지 9종 ────────────────────────────────────────────────
  // 아홉이 한 갈래인 이유는 **모양이 같아서**다(payload·answer_key 실측 동일).
  // 유형마다 분기를 두면 아홉 벌이 조금씩 어긋난 채 남는다.
  if (isChoiceDcpType(type)) {
    const passage = (payload as { passage?: unknown }).passage
    const choices = (payload as { choices?: unknown }).choices
    const stemKo = (payload as { stem_ko?: unknown }).stem_ko
    // 선택지가 5개가 아니면 문항이 성립하지 않는다 — 그리면 학습자가 못 푸는 화면이 된다.
    if (typeof passage !== 'string' || !passage.trim()) return null
    if (!Array.isArray(choices) || choices.length !== 5) return null
    if (typeof stemKo !== 'string' || !stemKo.trim()) return null
    const underline = (payload as { underline?: unknown }).underline
    const summarySentence = (payload as { summary_sentence?: unknown }).summary_sentence
    return {
      id: r.id,
      type,
      paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0,
      payload: {
        passage,
        choices: choices.map((c) => String(c)),
        stemKo,
        underline: typeof underline === 'string' && underline.trim() ? underline : null,
        summarySentence: typeof summarySentence === 'string' && summarySentence.trim() ? summarySentence : null,
      },
    }
  }
  return null
}

/**
 * 교재 은행 꼭지(bank_lesson_items)의 문항 — parseItem 에 **밑줄 고르기(vocab_choice)** 를 더한 것.
 *
 * 은행 채점(`bank_grade_item`)은 vocab_choice 를 받는다(마이그레이션 20261119060000). 일반 연습 채점(`grade_dcp_item`)은
 * 아직 받지 않으므로 parseItem(처방 · 공장 연습)은 그대로 두고, 은행 꼭지 화면만 이 함수를 쓴다.
 */
export function parseBankItem(raw: unknown): DcpItem | null {
  const item = parsePlayable(raw)
  const r = raw as Record<string, unknown> | null
  if (item) return bankView(item, r)
  if (r && typeof r.id === 'string' && isBankChoiceDcpType(r.type)) {
    const payload = parseIrrelevantPayload(r.payload)
    return payload ? { id: r.id, type: r.type, paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0, payload } : null
  }
  if (!r || typeof r.id !== 'string' || !isUnderlineChoiceDcpType(r.type)) return null
  const payload = parseUnderlinePayload(r.type, r.payload)
  if (!payload) return null
  return { id: r.id, type: r.type, paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0, payload }
}

/**
 * 은행 꼭지에서만 시험지 꼴로 바꾼다(처방 · 공장 연습 화면은 그대로) — 채점 계약은 바꾸지 않는다.
 * · 넣기(원장 길 문단 900): 정답 자리 1~5 뿐 → ①~⑤ 다섯 자리만 연다(뒷자리를 열면 「답이 아닌 자리」 가 드러난다).
 * · 지칭(long_reference · 짧은 글 refer + referents): 지문 속 지칭어에 (a)~(e) 를 붙이고 선택지는 「(a) her」 꼴 — 표시가 성립 안 하면 예전 그대로.
 */
function bankView(item: DcpItem, r: Record<string, unknown> | null): DcpItem {
  if (item.type === 'insert') {
    const p = item.payload as DcpInsertPayload
    const slots = ledgerInsertSlots(item.paragraphIdx, p.remaining.length)
    return slots ? { ...item, payload: { ...p, slots } } : item
  }
  if (item.type === 'long_reference' || item.type === 'refer') {
    const p = item.payload as DcpChoicePayload
    const marks = parseReferentMarks(p.passage, p.choices, (r?.payload as { referents?: unknown } | null)?.referents)
    return marks ? { ...item, payload: { ...p, marks, choices: marks.map((m) => `${m.label} ${m.expression}`) } } : item
  }
  return item
}

const CIRCLED = ['①', '②', '③', '④', '⑤'] as const
/** 무관한 문장의 묻는 말 — 저장 payload 에는 없다(수능 35번 꼴) */
export const IRRELEVANT_STEM_KO = '다음 글에서 전체 흐름과 관계 없는 문장은?'

/**
 * 무관한 문장(irrelevant) 저장 꼴 `{intro, sentences[5]}` → 선택지 화면 꼴.
 * 지문 = intro + ①~⑤ 를 붙인 다섯 문장(한 문단) · 선택지 = 다섯 문장. 다섯이 아니거나 빈 문장이 있으면 null.
 */
export function parseIrrelevantPayload(raw: unknown): DcpChoicePayload | null {
  const p = raw as { intro?: unknown; sentences?: unknown } | null
  if (!p || typeof p.intro !== 'string' || !p.intro.trim()) return null
  if (!Array.isArray(p.sentences) || p.sentences.length !== 5) return null
  if (!p.sentences.every((s) => typeof s === 'string' && s.trim().length > 0)) return null
  const sentences = (p.sentences as string[]).map((s) => s.trim())
  return {
    passage: `${p.intro.trim()} ${sentences.map((s, i) => `${CIRCLED[i]} ${s}`).join(' ')}`,
    choices: sentences,
    stemKo: IRRELEVANT_STEM_KO,
    underline: null,
    summarySentence: null,
  }
}
