// apps/web/src/lib/learner/dcp-parse.ts
//
// DCP 문항 한 행 → DcpItem(순수). dcp-actions('use server')에서 그대로 옮겼다 — 학습지도의 교재 꼭지 화면도 같은 검증을 쓴다(검증을 두 벌 두지 않는다).

import type { DcpItem } from './dcp'
import { isChoiceDcpType, isPlayableDcpType } from './dcp-types'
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
  const item = parseItem(raw)
  if (item) return item
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r.id !== 'string' || !isUnderlineChoiceDcpType(r.type)) return null
  const payload = parseUnderlinePayload(r.type, r.payload)
  if (!payload) return null
  return { id: r.id, type: r.type, paragraphIdx: typeof r.paragraph_idx === 'number' ? r.paragraph_idx : 0, payload }
}
