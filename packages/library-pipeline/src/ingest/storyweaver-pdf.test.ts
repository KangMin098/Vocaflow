// packages/library-pipeline/src/ingest/storyweaver-pdf.test.ts
import { describe, expect, it } from 'vitest'
import { repairPdfLigatures, storyweaverMirrorVia, storyweaverPdfImageKey, storyweaverPdfRawBook, type PdfPage } from './storyweaver-pdf'

const IMG = new Uint8Array([1, 2, 3])
const BACK =
  "This book was made possible by Pratham Books' StoryWeaver platform. Some rights reserved. This book is CC-BY-4.0 licensed. " +
  'Story Attribution: This story: The Pig With The Runaway Tail is written by Parinita Shetty . © Pratham Books , 2019. ' +
  'Some rights reserved. Released under CC BY 4.0 license. Other Credits: published on StoryWeaver by Pratham Books. ' +
  'Images Attributions: Cover page: A piglet, by Parvati Pillai © Pratham Books, 2018. Some rights reserved. Released under CC BY 4.0 license.'

function pages(back = BACK): PdfPage[] {
  return [
    { text: 'The Pig With The Runaway Tail Author: Parinita Shetty Illustrator: Parvati Pillai', image: IMG },
    { text: '2/4 Pongal the pig loves sleeping.', image: IMG },
    { text: '3/4 She looks for her tail.', image: IMG },
    { text: '4/4', image: IMG },
    { text: back },
    { text: 'This is a Level 2 book for children. (English) The Pig With The Runaway Tail Pongal has a problem.' },
    { text: 'Are you looking for more great free books like this one? FREE KIDS BOOKS', image: IMG },
  ]
}

const expected = { title: 'The Pig With The Runaway Tail', author: 'Parinita Shetty' }
const base = { sourceId: '56272-the-pig-with-the-runaway-tail', mirrorUrl: 'https://freekidsbooks.org/x.pdf', expected }

describe('storyweaverPdfRawBook', () => {
  it('builds a CC BY StoryWeaver book from story pages only', () => {
    const raw = storyweaverPdfRawBook({ ...base, pages: pages(), now: new Date('2026-12-17T00:00:00Z') })
    expect(raw.source).toBe('storyweaver')
    expect(raw.license).toMatch(/CC BY 4\.0/i)
    expect(raw.raw_content.split('\n\n')).toEqual(['Pongal the pig loves sleeping.', 'She looks for her tail.', ' '])
    expect(raw.illustrations?.map((i) => i.idx)).toEqual([0, 1, 2])
    expect(raw.cover_image_url).toBe(storyweaverPdfImageKey(base.sourceId, 1))
    expect(raw.image_bytes?.size).toBe(4)
    expect(raw.publication_attribution?.authors).toContain('Parinita Shetty')
    expect(raw.source_url).toBe('https://storyweaver.org.in/stories/56272-the-pig-with-the-runaway-tail')
  })

  it('reads titles ending in punctuation glued to "is written by"', () => {
    const back = BACK.replace('The Pig With The Runaway Tail is written', 'Why Not?is written')
    const raw = storyweaverPdfRawBook({ ...base, pages: pages(back), expected: { ...expected, title: 'Why Not?' } })
    expect(raw.title).toBe('Why Not?')
  })

  it('handles older layouts without n/N marks (bare page numbers)', () => {
    const ps = pages()
    ps[1] = { text: 'Pongal the pig loves sleeping.', image: IMG }
    ps[3] = { text: '4', image: IMG }
    const raw = storyweaverPdfRawBook({ ...base, pages: ps })
    expect(raw.raw_content.split('\n\n')).toEqual(['Pongal the pig loves sleeping.', 'She looks for her tail.', ' '])
  })

  it('rejects NC licenses', () => {
    const nc = BACK.replace(/CC BY 4\.0 license/g, 'CC BY-NC 4.0 license')
    expect(() => storyweaverPdfRawBook({ ...base, pages: pages(nc) })).toThrow()
  })

  it('rejects title mismatch', () => {
    expect(() => storyweaverPdfRawBook({ ...base, pages: pages(), expected: { ...expected, title: 'Another Book' } })).toThrow(/제목 불일치/)
  })

  it('rejects author mismatch', () => {
    expect(() => storyweaverPdfRawBook({ ...base, pages: pages(), expected: { ...expected, author: 'Someone Else' } })).toThrow(/작가 불일치/)
  })

  it('rejects PDFs without Pratham/StoryWeaver back matter', () => {
    const ps = pages().filter((p) => !p.text.startsWith('This book was made'))
    expect(() => storyweaverPdfRawBook({ ...base, pages: ps })).toThrow(/뒷장 없음/)
  })
})

describe('storyweaverMirrorVia', () => {
  it('maps mirror hosts and rejects unknown ones', () => {
    expect(storyweaverMirrorVia('https://archive.org/details/29919-teaching-pa')).toBe('internet_archive')
    expect(storyweaverMirrorVia('https://ia800.us.archive.org/x.pdf')).toBe('internet_archive')
    expect(storyweaverMirrorVia('https://freekidsbooks.org/a.pdf')).toBe('freekidsbooks')
    expect(() => storyweaverMirrorVia('https://notarchive.org/x')).toThrow()
  })
})

describe('repairPdfLigatures', () => {
  it('restores NUL ligatures and leaves no control characters', () => {
    const n = String.fromCharCode(0)
    expect(repairPdfLigatures(`di${n}cult ${n}rst con${n}dently o${n}er ${n}ower ${n}sh`)).toBe(
      'difficult first confidently offer flower fish',
    )
    expect(repairPdfLigatures(`a${String.fromCharCode(1)}b`)).toBe('ab')
  })
})
