// apps/web/src/components/library/vocab/__tests__/subscribe-outcome.test.ts
// 담기 실패 응답의 화면 판정 — 부분 성공(subscribed:true)만 「구독은 됐지만 단어를 담지 못했어요 · 다시 담기」, 그 밖은 호출부 문구 그대로.
import { describe, expect, it } from 'vitest'

import { IMPORT_PENDING_COPY, describeSubscribeFailure, isImportPending } from '../subscribe-outcome'

describe('describeSubscribeFailure', () => {
  it('부분 성공 → 고정 문구 · importPending(서버 원문은 쓰지 않는다)', () => {
    const r = describeSubscribeFailure({ ok: false, reason: 'error', message: 'duplicate key …', subscribed: true }, '잠시 후 다시 시도해 주세요')
    expect(r).toEqual({ message: IMPORT_PENDING_COPY, importPending: true })
    expect(r.message).toContain('구독은 됐지만')
    expect(r.message).toContain('다시 담기')
  })

  it('일반 실패 · 로그인 필요 · 미게시 → 호출부 문구 그대로 · importPending 아님', () => {
    expect(describeSubscribeFailure({ ok: false, reason: 'error', message: '서버가 거절했어요' }, '서버가 거절했어요')).toEqual({ message: '서버가 거절했어요', importPending: false })
    expect(describeSubscribeFailure({ ok: false, reason: 'unauthenticated' }, '로그인이 필요해요')).toEqual({ message: '로그인이 필요해요', importPending: false })
    expect(describeSubscribeFailure({ ok: false, reason: 'not_published' }, '게시되지 않은 세트예요').importPending).toBe(false)
  })

  it('isImportPending 은 reason error + subscribed true 에서만', () => {
    expect(isImportPending({ ok: false, reason: 'error', subscribed: true })).toBe(true)
    expect(isImportPending({ ok: false, reason: 'error' })).toBe(false)
    expect(isImportPending({ ok: false, reason: 'unauthenticated' })).toBe(false)
  })
})
