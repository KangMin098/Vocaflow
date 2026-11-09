// apps/web/src/lib/csat/lecture/__tests__/load-error.test.ts
//
// 강의 불러오기 실패 문구 — 서버 원문(`unauthenticated` · 슬러그 검사 문구 · DB 오류) · JSON 파싱 오류 메시지가 학습자에게 가지 않는다.
//   이전 LectureStage 는 `json.error ?? …` 와 `e.message` 를 그대로 화면(AnalysisTheater 설명 판 머리)에 그렸다.
import { describe, expect, it } from 'vitest'

import { LECTURE_LOAD_TEXT, lectureLoadFailure, lectureLoadMessage } from '../load-error'

describe('lectureLoadFailure — 상태 코드로만 닫힌 사유', () => {
  it('401 · 403 → auth(서버 본문 unauthenticated 는 보이지 않는다)', () => {
    expect(lectureLoadFailure(401, { ok: false, error: 'unauthenticated' })).toBe('auth')
    expect(lectureLoadFailure(403, null)).toBe('auth')
    expect(lectureLoadMessage(401, { ok: false, error: 'unauthenticated' })).not.toContain('unauthenticated')
  })
  it('423 → held · 404 → missing', () => {
    expect(lectureLoadFailure(423, { held: 'exam_embargo' })).toBe('held')
    expect(lectureLoadFailure(404, { ok: false, error: '이 문항에는 아직 강의가 없어요' })).toBe('missing')
  })
  it('409 는 disclosure.verified === false 일 때만 unverified, 아니면 fetch', () => {
    expect(lectureLoadFailure(409, { ok: false, disclosure: { scope: 'until', verified: false, reason: 'no_data' } })).toBe('unverified')
    expect(lectureLoadFailure(409, { ok: false, error: 'something else' })).toBe('fetch')
  })
  it('400 · 5xx · 본문 없음(비-JSON) · 2xx 모양 불일치 → fetch, 원문 미노출', () => {
    const raw = 'item 이 문항 슬러그 모양이 아니다'
    expect(lectureLoadMessage(400, { ok: false, error: raw })).not.toContain(raw)
    expect(lectureLoadMessage(400, { ok: false, error: raw })).toBe(LECTURE_LOAD_TEXT.fetch)
    expect(lectureLoadFailure(502, null)).toBe('fetch')
    expect(lectureLoadFailure(500, { ok: false, error: 'relation "x" does not exist' })).toBe('fetch')
    expect(lectureLoadFailure(200, { ok: true })).toBe('fetch')
  })
  it('모든 문구는 해요체 한 문장이며 영어 원문 토큰이 없다', () => {
    for (const text of Object.values(LECTURE_LOAD_TEXT)) {
      expect(text).toMatch(/요\.$/)
      expect(text).not.toMatch(/[A-Za-z]{4,}/)
    }
  })
})
