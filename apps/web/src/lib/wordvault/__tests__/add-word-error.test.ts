// apps/web/src/lib/wordvault/__tests__/add-word-error.test.ts
// addWordToVault 서버 액션 응답의 error 에 DB 오류 원문(HTML 응답 · 긴 Postgres 문장)이 실리지 않는가.
//   호출자(ComicReader)는 고정 문구만 그리지만 서버 액션 반환값은 네트워크 응답에 그대로 실린다 — humanDbError 규칙으로 걸러 보낸다.
//   원문은 로그(console.error)에만 남고, 실패 사실(ok:false)은 삼키지 않는다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'

let insertError: { code: string; message: string } | null = null

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u-1' } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
      insert: async () => ({ error: insertError }),
    }),
  }),
}))

import { addWordToVault } from '../add-word'

const INPUT = { word: 'Harbor', meaning: '항구', pronunciation: null, pos: 'n.', cefrLevel: 'B1', exampleSentence: null, textId: 't-1' }

describe('addWordToVault — 오류 응답', () => {
  let errorSpy: MockInstance<Parameters<typeof console.error>, void>
  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
    insertError = null
  })

  it('HTML 오류 응답은 사람의 문장으로 바꾼다 — 원문은 로그에만', async () => {
    const html = '<!DOCTYPE html>\n<html><body>502 Bad Gateway</body></html>'
    insertError = { code: '502', message: html }
    const res = await addWordToVault(INPUT)
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.error).not.toContain('<')
    expect(res.error).toMatch(/다시 시도/)
    expect(errorSpy).toHaveBeenCalledWith('[addWordToVault] insert failed:', html)
  })

  it('긴 Postgres 원문은 대체 문장으로 — 실패 사실은 남는다', async () => {
    const long = 'new row violates row-level security policy for table "vocabularies" ' + 'x'.repeat(200)
    insertError = { code: '42501', message: long }
    const res = await addWordToVault(INPUT)
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.error).not.toContain('vocabularies')
    expect(res.error).toBe('단어를 담지 못했어요 — 잠시 후 다시 시도해 주세요')
  })

  it('UNIQUE 충돌(23505)은 이미 있음으로 — 오류가 아니다', async () => {
    insertError = { code: '23505', message: 'duplicate key value violates unique constraint "vocabularies_user_id_word_key"' }
    expect(await addWordToVault(INPUT)).toEqual({ ok: true, alreadyExists: true })
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('오류 없으면 추가됨', async () => {
    expect(await addWordToVault(INPUT)).toEqual({ ok: true, alreadyExists: false })
  })
})
