// apps/web/src/lib/play-content/__tests__/voice-cast.test.ts
import { describe, expect, it } from 'vitest'
import { assertCast, bookRoles, castProblems, isCastRole, isStoryLineKey, narrBookOf, splitByBase } from '../voice-cast.mjs'
import cast from '../voice-openai-cast.json'
import g12 from '../voice-openai-g12.json'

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

  it('lets the island storyteller speak story lines (hello · friend · keeper) but not lessons', () => {
    expect(isStoryLineKey('cast/hello-g1')).toBe(true)
    expect(isStoryLineKey('friend/pip/1')).toBe(true)
    expect(isStoryLineKey('keeper/tam/i1-a/3')).toBe(true)
    expect(isStoryLineKey('word/cat')).toBe(false)
    expect(castProblems([{ key: 'friend/pip/1', role: 'tier1' }, { key: 'keeper/tam/i1-a/1', role: 'tier1' }, { key: 'cast/hello-g1', role: 'tier1' }])).toEqual([])
    expect(castProblems([{ key: 'word/cat', role: 'tier1' }])).toEqual(['lesson_narrator:word/cat:tier1'])
  })

  it('cast index: teacher = marin, islands 1-3 storyteller = coral', () => {
    expect(cast.voices).toEqual({ teacher: 'marin', tier1: 'coral' })
    for (const [, v] of Object.entries(cast.lines as Record<string, { role: string; clip: string; island: number }>)) {
      expect(v.role).toBe('tier1')
      expect(v.island).toBeLessThanOrEqual(3)
    }
    expect(Object.keys(cast.lines).length).toBeGreaterThan(0)
    expect(Object.keys(cast.swap).length).toBeGreaterThan(0)
  })

  it('maps each book to its narrator role', () => {
    expect(bookRoles([n('a', 'p01s1', 'tier3'), n('b', 'p01s1'), { key: 'word/cat', role: 'teacher' }])).toEqual({ a: 'tier3' })
  })

  it('stops hard on two narrators in one book (build-override gate)', () => {
    expect(() => assertCast('g12', [n('a', 'p01s1', 'tier1'), n('a', 'p02s1', 'tier2')])).toThrow(/g12 배역 검사: book_roles:a:tier1,tier2/)
    expect(() => assertCast('g12', [n('a', 'p01s1', undefined, 'cedar'), n('a', 'p02s1', undefined, 'coral')])).toThrow(/book_voices:a/)
    expect(() => assertCast('c3', [n('a', 'p01s1'), n('a', 'p02s1')])).not.toThrow()
  })

  it('splits map lines outside the cedar path and keeps them out of the dev index', () => {
    const base = 'https://x/play-book-audio/openai/cedar/'
    const { inside, outside } = splitByBase([{ clip: 'a1', url: base + 'a1.wav' }, { clip: 'b2', url: 'https://x/play-book-audio/openai/cedar-rt/b2.wav' }, { clip: 'c3' }], base)
    expect(inside.map(e => e.clip)).toEqual(['a1'])
    expect(outside.map(e => e.clip)).toEqual(['b2', 'c3'])
    const idx = g12 as unknown as { base: string; swap: Record<string, string>; outside_cedar?: { key: string; url: string }[] }
    for (const o of idx.outside_cedar ?? []) {
      expect(o.url.startsWith(idx.base)).toBe(false)
      expect(idx.swap[`/kids/media/${o.key}.wav`]).toBeUndefined()
    }
  })
})
