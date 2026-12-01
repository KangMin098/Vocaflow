import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { getBookCast } from '@/lib/library/book-cast'
import anne from '../books/anne-of-green-gables.json'
import { resolveReviewedBookIllustrations, reviewedIllustratedChapterEdges } from '../reviewed-book-illustrations'

const root = 'data/reading-illustrations/anne-of-green-gables'
const data = (name: string) => JSON.parse(readFileSync(resolve('../..', root, name), 'utf8'))
const digest = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')

describe('Anne source recovery remains separate from the registered Reader source', () => {
  it('keeps the first chapter on Rachel and registers all current-hash chapters', () => {
    const verifiedChapters = Array.from({ length: 38 }, (_, index) => index + 1)
      .filter(chapter => ![7, 17, 32].includes(chapter))
    expect(anne.chapters.map(chapter => chapter.chapter)).toEqual(verifiedChapters)
    expect(anne.chapters[0]!.pages[0]!.castIds).toEqual(['rachel-lynde', 'matthew-cuthbert'])
    expect(anne.chapters[0]!.pages[0]!.alt).toContain('레이철')
    const edges = reviewedIllustratedChapterEdges(anne.bookId)
    expect(edges.map(edge => edge.chapterIdx)).toEqual(verifiedChapters)
    expect(edges.slice(0, 2)).toEqual([
      { chapterIdx: 1, first: 1, last: 5 },
      { chapterIdx: 2, first: 1, last: 9 },
    ])
    expect(edges.at(-1)).toEqual({ chapterIdx: 38, first: 1, last: 5 })
  })

  it.each([7, 17, 32])('preserves chapter %i recovery with a new hash, without exposing it as current DB text', chapter => {
    const source = data(`recovered-sources/chapter-${String(chapter).padStart(2, '0')}.json`)
    const recovery = data('source-recovery.json').checks.find((item: { chapter: number }) => item.chapter === chapter)
    expect(digest(source.content)).toBe(recovery.recovered_local_sha256)
    expect(recovery.old_db_sha256).not.toBe(recovery.recovered_local_sha256)
    expect(source.source_binding.database_applied).toBe(false)
    expect(recovery.original_ingester_replays_stored_bytes).toBe(true)
    expect(recovery.reverse_without_footers_matches_old_sha).toBe(true)
    expect(recovery.independent_official_body_equal).toBe(true)
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    for (const hash of [recovery.old_db_sha256, recovery.recovered_local_sha256]) {
      expect(resolveReviewedBookIllustrations(anne.bookId, chapter, source.content, hash, paragraphs)).toEqual([])
    }
  })

  it('retains the recovered prayer closing and letter postscript', () => {
    expect(data('recovered-sources/chapter-07.json').content).toContain('Yours respectfully,\n\nAnne Shirley.')
    expect(data('recovered-sources/chapter-17.json').content).toContain('I shall sleep with your letter under my pillow tonight.')
    expect(data('recovered-sources/chapter-32.json').content).toContain('Yours devotedly,')
  })

  it('preserves all accepted assets, cast introductions and recovered-source holds', () => {
    const production = data('production.json')
    expect(production.assets).toHaveLength(424)
    expect(production.complete_book).toBe(true)
    expect(production.reader_complete).toBe(false)
    expect(production.ready_scenes).toBe(170)
    expect(production.staged_scenes).toBe(11)
    expect(production.reader_chapters).toEqual(anne.chapters.map(chapter => chapter.chapter))
    for (const asset of production.assets) {
      const file = readFileSync(resolve('../..', asset.file))
      expect(digest(file)).toBe(asset.sha256)
      expect(file.toString('ascii', 0, 4)).toBe('RIFF')
      expect(file.toString('ascii', 8, 12)).toBe('WEBP')
      expect(asset.height * 2).toBe(asset.width * 3)
      expect(file.length).toBeLessThanOrEqual((asset.width === 480 ? 52 : 100) * 1024)
    }
    const cast = getBookCast(anne.bookId)!
    expect(cast.characters.map(([id]) => id)).toEqual(['anne-shirley', 'matthew-cuthbert', 'marilla-cuthbert', 'rachel-lynde', 'diana-barry', 'gilbert-blythe', 'josephine-barry', 'mrs-allan', 'mr-allan', 'muriel-stacy', 'lucilla-harris', 'ruby-gillis', 'jane-andrews'])
    for (const [id, name, originalName, role] of cast.characters) {
      expect(name && originalName && role).toBeTruthy()
      expect(readFileSync(resolve(`public/reading-illustrations/cast/${cast.slug}/${id}.webp`)).length).toBeGreaterThan(1000)
    }
  })
})
