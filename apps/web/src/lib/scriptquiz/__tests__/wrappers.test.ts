// Offline proposed server wrappers; no actual Auth/DB.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'
const state = vi.hoisted(() => ({ client: null as unknown as SupabaseClient<Database> }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => state.client }))
import { gradeScriptQuizAnswer } from '../grade-actions'
import { fetchChapterQuizSession } from '../questions'
const B = '11111111-1111-4111-8111-111111111111'
const Q = '22222222-2222-4222-8222-222222222222'
const book = { kind: 'book' as const, bookId: B, chapterIdx: 3 }
type Response = { data: unknown; error: { message: string } | null }
type AuthResponse = { data: { user: { id: string } | null }; error: { message: string } | null }
let rpc: Mock<[string, Record<string, unknown>?], Promise<Response>>
let auth: Mock<[], Promise<AuthResponse>>
let profile: Response
let personal: Response
beforeEach(() => {
  profile = { data: { status: 'active' }, error: null }
  personal = { data: { id: Q, correct_index: 1, source_snippet: 'own' }, error: null }
  rpc = vi.fn<[string, Record<string, unknown>?], Promise<Response>>(async () => ({ data: [{ id: Q, correct: true, correct_index: 1, source_snippet: 'S' }], error: null }))
  auth = vi.fn<[], Promise<AuthResponse>>(async () => ({ data: { user: { id: 'own' } }, error: null }))
  state.client = { rpc, auth: { getUser: auth }, from(table: string) {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq']) chain[k] = vi.fn(() => chain)
    chain.maybeSingle = async () => table === 'user_profiles' ? profile : personal
    return chain
  } } as unknown as SupabaseClient<Database>
})
describe('proposed chapter wrapper', () => {
  it('public query exact args; malicious response extras never reach question DTO', async () => {
    rpc.mockImplementation(async (fn: string) => ({ data: fn === 'list_book_chapter_quiz_catalog' ? [] : [{ id: Q, type: 'multiple', question: 'Q', options: [{ id: 'a', text: 'A' }], correct_index: 0, source_snippet: 'secret' }], error: null }))
    const s = await fetchChapterQuizSession(state.client, B, 3)
    expect(rpc).toHaveBeenCalledWith('select_book_chapter_quiz_public', { p_book_id: B, p_chapter_idx: 3 })
    expect(s?.questions[0]).not.toHaveProperty('correct_index')
    expect(s?.questions[0]).not.toHaveProperty('source_snippet')
  })
  it('submits exact four arguments and maps one response', async () => {
    expect(await gradeScriptQuizAnswer(book, Q, 1)).toEqual({ ok: true, correct: true, correctIndex: 1, sourceSnippet: 'S' })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('submit_book_chapter_quiz_answer', { p_book_id: B, p_chapter_idx: 3, p_question_id: Q, p_selected_index: 1 })
  })
  it.each(['auth_error', 'nonnull_user_error', 'profile_error', 'suspended', 'deleted'])('%s admits no RPC', async kind => {
    if (kind === 'auth_error') auth.mockResolvedValue({ data: { user: null }, error: { message: 'bad' } })
    if (kind === 'nonnull_user_error') auth.mockResolvedValue({ data: { user: { id: 'own' } }, error: { message: 'bad' } })
    if (kind === 'profile_error') profile = { data: { status: 'active' }, error: { message: 'bad' } }
    if (kind === 'suspended' || kind === 'deleted') profile.data = { status: kind }
    expect((await gradeScriptQuizAnswer(book, Q, 1)).ok).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })
  it('invalid book input admits no RPC or Auth', async () => {
    expect((await gradeScriptQuizAnswer({ ...book, chapterIdx: 0 }, Q, 1)).ok).toBe(false)
    expect(rpc).not.toHaveBeenCalled(); expect(auth).not.toHaveBeenCalled()
  })
  it('missing new submit never falls back to old answer RPC', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'function missing' } })
    expect(await gradeScriptQuizAnswer(book, Q, 1)).toEqual({ ok: false, error: '지금은 채점할 수 없어요. 다시 시도해 주세요.' })
    expect(rpc.mock.calls.map(x => x[0])).toEqual(['submit_book_chapter_quiz_answer'])
  })
  it('missing new public query throws, no old answer fallback', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'function missing' } })
    await expect(fetchChapterQuizSession(state.client, B, 3)).rejects.toThrow('function missing')
    expect(rpc.mock.calls.map(x => x[0])).not.toContain('select_book_chapter_quiz')
  })
  it('personal branch remains own-table grading and no chapter RPC', async () => {
    expect(await gradeScriptQuizAnswer({ kind: 'text', textId: B }, Q, 1)).toEqual({ ok: true, correct: true, correctIndex: 1, sourceSnippet: 'own' })
    expect(rpc).not.toHaveBeenCalled()
  })
  it('sample branch preserves registered answer and makes no Auth or RPC', async () => {
    const r = await gradeScriptQuizAnswer({ kind: 'sample' }, 'q1', 0)
    expect(r).toMatchObject({ ok: true, correct: true, correctIndex: 0 })
    expect(auth).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled()
  })
  it.each(['auth', 'profile', 'submit'])('rejected %s read/request returns unavailable without fallback', async kind => {
    if (kind === 'auth') auth.mockRejectedValue(new Error('offline auth rejection'))
    if (kind === 'profile') state.client.from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { throw new Error('offline profile rejection') } }) }) })) as unknown as typeof state.client.from
    if (kind === 'submit') rpc.mockRejectedValue(new Error('offline submit rejection'))
    expect((await gradeScriptQuizAnswer(book, Q, 1)).ok).toBe(false)
    if (kind !== 'submit') expect(rpc).not.toHaveBeenCalled()
    else expect(rpc.mock.calls.map(x => x[0])).toEqual(['submit_book_chapter_quiz_answer'])
  })
})
