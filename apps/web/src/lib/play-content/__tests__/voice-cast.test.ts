// apps/web/src/lib/play-content/__tests__/voice-cast.test.ts
import { describe, expect, it } from 'vitest'
import { bookRoles, castProblems, isCastRole, narrBookOf } from '../voice-cast.mjs'

const n = (book: string, s: string, role?: string, voice = 'cedar') => ({ key: `narr/${book}/${s}-clear`, role, source: { voice } })

describe('voice cast', () => {
  it('accepts teacher · tier1~3 · open-sea-N only', () => {
    for (const r of ['teacher', 'tier1', 'tier2', 'tier3', 'open-sea-1', 'open-sea-12']) expect(isCastRole(r)).toBe(true)
    for (const r of ['tier4', 'open-sea-0', 'open-sea', 'narrator', '']) expect(isCastRole(r)).toBe(false)
  })

  it('reads the book of a narration key', () => {
    expect(narrBookOf('narr/abc/p01s1-clear')).toBe('abc')
    expect(narrBookOf('narr/own-r34/own-cast-zig/p02s3-clear')).toBe('own-r34/own-cast-zig')
    expect(narrBookOf('word/cat')).toBeNull()
  })

  it('passes maps without roles (current cedar maps) and one narrator per book', () => {
    expect(castProblems([n('a', 'p01s1'), n('a', 'p01s2'), { key: 'word/cat' }])).toEqual([])
    expect(castProblems([n('a', 'p01s1', 'tier2'), n('a', 'p02s1', 'tier2'), n('b', 'p01s1', 'open-sea-3', 'marin'), { key: 'word/cat', role: 'teacher' }])).toEqual([])
  })

  it('flags two narrators or two voices in one book', () => {
    expect(castProblems([n('a', 'p01s1', 'tier1'), n('a', 'p02s1', 'tier2')])).toContain('book_roles:a:tier1,tier2')
    expect(castProblems([n('a', 'p01s1', 'tier1', 'cedar'), n('a', 'p02s1', 'tier1', 'marin')])).toContain('book_voices:a:cedar,marin')
    expect(castProblems([n('a', 'p01s1', 'tier1'), n('a', 'p02s1')])).toContain('book_role_partial:a')
  })

  it('flags unknown roles, teacher narration and narrators on lesson lines', () => {
    const p = castProblems([n('a', 'p01s1', 'teacher'), { key: 'word/cat', role: 'tier1' }, { key: 'word/dog', role: 'host' }])
    expect(p).toEqual(expect.arrayContaining(['narr_teacher:narr/a/p01s1-clear', 'lesson_narrator:word/cat:tier1', 'role_unknown:word/dog:host']))
  })

  it('maps each book to its narrator role', () => {
    expect(bookRoles([n('a', 'p01s1', 'tier3'), n('b', 'p01s1'), { key: 'word/cat', role: 'teacher' }])).toEqual({ a: 'tier3' })
  })
})
