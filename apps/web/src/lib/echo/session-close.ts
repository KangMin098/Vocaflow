// apps/web/src/lib/echo/session-close.ts
//
// EchoMatch 세션 마감 beacon 본문의 모양 — 보내는 쪽(save-attempt.ts)과 받는 쪽(app/api/echo/session-close) 이 같은 정의를 본다.
// route.ts 는 Next 가 HTTP 메서드 외의 export 를 금지하므로 검증 함수는 여기에 둔다.

export interface EchoSessionClosePatch {
  completed_sentences: number
  total_sentences: number | null
  avg_pitch_score: number | null
  avg_energy_score: number | null
  avg_timing_score: number | null
  avg_overall_score: number | null
  best_sentence_score: number | null
  worst_sentence_score: number | null
  retried_sentence_ids: string[]
  ended_at: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MAX_RETRIED = 500

const numberOrNull = (v: unknown): v is number | null => v === null || (typeof v === 'number' && Number.isFinite(v))
const countLike = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000

/** 본문 → 검증된 마감 payload. 하나라도 어긋나면 null(버린다). 값은 숫자·null·문자열 배열·ISO 시각만. */
export function parseSessionClose(body: unknown): { sessionId: string; patch: EchoSessionClosePatch } | null {
  if (typeof body !== 'object' || body === null) return null
  const { sessionId, patch } = body as { sessionId?: unknown; patch?: unknown }
  if (typeof sessionId !== 'string' || !UUID.test(sessionId)) return null
  if (typeof patch !== 'object' || patch === null) return null
  const p = patch as Record<string, unknown>
  if (!countLike(p.completed_sentences)) return null
  if (!(p.total_sentences === null || countLike(p.total_sentences))) return null
  for (const k of ['avg_pitch_score', 'avg_energy_score', 'avg_timing_score', 'avg_overall_score', 'best_sentence_score', 'worst_sentence_score'] as const) {
    if (!numberOrNull(p[k])) return null
  }
  const retried = p.retried_sentence_ids
  if (!Array.isArray(retried) || retried.length > MAX_RETRIED || !retried.every((id) => typeof id === 'string' && id.length <= 64)) return null
  if (typeof p.ended_at !== 'string' || Number.isNaN(Date.parse(p.ended_at))) return null
  return {
    sessionId,
    patch: {
      completed_sentences: p.completed_sentences,
      total_sentences: p.total_sentences as number | null,
      avg_pitch_score: p.avg_pitch_score as number | null,
      avg_energy_score: p.avg_energy_score as number | null,
      avg_timing_score: p.avg_timing_score as number | null,
      avg_overall_score: p.avg_overall_score as number | null,
      best_sentence_score: p.best_sentence_score as number | null,
      worst_sentence_score: p.worst_sentence_score as number | null,
      retried_sentence_ids: retried as string[],
      ended_at: new Date(p.ended_at).toISOString(),
    },
  }
}
