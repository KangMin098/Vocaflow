// apps/web/src/lib/scriptquiz/submit-contract.ts
// T-0195 — 도서 챕터 퀴즈 제출의 앱 쪽 계약(T0195_MINIMUM_SECURITY_PLAN.md §2.5·§2.7).
// DB 의 submit_book_chapter_quiz_answer 도 같은 검사를 따로 한다 — 이 파일은 그 앞의 첫 관문이고,
// 직접 RPC 호출을 막는 근거는 DB 쪽이다. 'use server' 밖에 둬야 순수 함수로 시험할 수 있다.

import type { ScriptQuizGrade } from './grade-actions'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface BookSubmission {
  bookId: string
  chapterIdx: number
  questionId: string
  selectedIndex: number
}

/**
 * 제출 입력을 엄격히 읽는다. 런타임 값은 타입을 믿지 않는다(server action 인자는 직렬화돼 들어온다).
 * selectedIndex: 0 이상 안전 정수(실제 선지 수 범위는 DB 가 그 문항의 배열로 다시 본다), 또는 명시 미응답 -1.
 */
export function readBookSubmission(
  source: unknown,
  questionId: unknown,
  selectedIndex: unknown,
): BookSubmission | null {
  if (!source || typeof source !== 'object') return null
  const s = source as { kind?: unknown; bookId?: unknown; chapterIdx?: unknown }
  if (s.kind !== 'book') return null
  if (typeof s.bookId !== 'string' || !UUID.test(s.bookId)) return null
  if (typeof s.chapterIdx !== 'number' || !Number.isSafeInteger(s.chapterIdx) || s.chapterIdx < 1) return null
  if (typeof questionId !== 'string' || !UUID.test(questionId)) return null
  if (typeof selectedIndex !== 'number' || !Number.isSafeInteger(selectedIndex) || selectedIndex < -1) return null
  return { bookId: s.bookId, chapterIdx: s.chapterIdx, questionId, selectedIndex }
}

/**
 * 제출 RPC 응답 → 화면 DTO. 정확히 그 문항 한 행이고 모양이 맞을 때만 성공.
 * 0행·여러 행·다른 id·모양 불일치는 전부 「채점 불가」 — 오답으로 바꾸지 않는다.
 */
export function mapSubmitResult(data: unknown, questionId: string): ScriptQuizGrade {
  const rows = Array.isArray(data) ? data : []
  if (rows.length !== 1) return { ok: false, error: '채점하지 못했어요. 다시 시도해 주세요.' }
  const raw = rows[0]
  if (!raw || typeof raw !== 'object') return { ok: false, error: '채점하지 못했어요. 다시 시도해 주세요.' }
  const r = raw as { id?: unknown; correct?: unknown; correct_index?: unknown; source_snippet?: unknown }
  if (r.id !== questionId || typeof r.correct !== 'boolean' || typeof r.correct_index !== 'number' || !Number.isSafeInteger(r.correct_index) || r.correct_index < 0) {
    return { ok: false, error: '채점하지 못했어요. 다시 시도해 주세요.' }
  }
  return {
    ok: true,
    correct: r.correct,
    correctIndex: r.correct_index,
    sourceSnippet: typeof r.source_snippet === 'string' ? r.source_snippet : '',
  }
}
