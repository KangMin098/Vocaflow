// apps/web/src/components/book-reading-scenes/__tests__/dev-fixture.test.ts
import { describe, expect, it } from 'vitest'
import { ALICE_FIXTURE_BOOK_ID, isAliceFixtureRequest, parseAliceChapterOne } from '../dev-fixture'
import { readAliceFixture } from '../alice-fixture-loader'
import { resolveReadingScene } from '../catalog'

const exact = { preview: '1', readingScene: '1', readerFixture: 'alice-gutenberg-11-ch1' }
describe('development-only Alice Chapter I fixture', () => {
  it('accepts only the exact opt-in and book in development', () => {
    expect(isAliceFixtureRequest(ALICE_FIXTURE_BOOK_ID, exact, 'development')).toBe(true)
    for (const env of ['production', 'test', undefined]) expect(isAliceFixtureRequest(ALICE_FIXTURE_BOOK_ID, exact, env)).toBe(false)
    expect(isAliceFixtureRequest('b7706416-107f-4758-9402-f90603c7310c', exact, 'development')).toBe(false)
    for (const field of Object.keys(exact)) {
      expect(isAliceFixtureRequest(ALICE_FIXTURE_BOOK_ID, { ...exact, [field]: undefined }, 'development')).toBe(false)
      expect(isAliceFixtureRequest(ALICE_FIXTURE_BOOK_ID, { ...exact, [field]: [exact[field as keyof typeof exact]] }, 'development')).toBe(false)
    }
  })
  it('reads the exact repository chapter boundaries and resolves both scene cues', async () => {
    const data = await readAliceFixture(exact, 'development', process.env.VF_READER_FIXTURE_TEST_ROOT ?? process.cwd())
    const { chapter, provenance } = data
    expect(chapter.content).toMatch(/^CHAPTER I\.\r?\nDown the Rabbit-Hole/)
    expect(chapter.content).toContain('Which was very likely true.')
    expect(chapter.content).not.toContain('CHAPTER II.')
    expect(data.chapters).toHaveLength(1)
    expect(chapter.paragraph_offsets.length).toBeGreaterThan(10)
    expect(chapter.sentence_offsets.length).toBeGreaterThan(20)
    expect(provenance.rawEnd).toBeGreaterThan(provenance.rawStart)
    expect(resolveReadingScene(ALICE_FIXTURE_BOOK_ID, 1, chapter.content, true)?.id).toBe('alice-hole')
  })
  it('rejects production before attempting file access', async () => {
    await expect(readAliceFixture(exact, 'production', '/missing-fixture-root')).rejects.toThrow('request disabled')
  })
  it('rejects another work and ambiguous boundaries', () => {
    const header = "Title: Alice's Adventures in Wonderland\nAuthor: Lewis Carroll\n[eBook #11]\n"
    const body = 'CHAPTER I.\nDown the Rabbit-Hole\n\nbody\n\nCHAPTER II.\nThe Pool of Tears\n'
    expect(() => parseAliceChapterOne(header.replace('Wonderland', 'Alice Adams') + body)).toThrow('Unexpected Alice fixture')
    expect(() => parseAliceChapterOne(header + body + body)).toThrow('boundaries')
    const data = parseAliceChapterOne(header + body.replace(/\n/g, '\r\n'))
    expect(data.chapter.content).toContain('\r\n')
  })
})
