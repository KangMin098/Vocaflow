// apps/web/src/lib/play-content/__tests__/original-books.test.ts
import { describe, expect, it } from 'vitest'
import { projectPlayOriginalBook } from '../original-books'

const url = (n: number) => `https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/storyweaver/x/${n}.jpg`
const meta = { publication_attribution: { credit: 'T, written by A, CC BY 4.0, StoryWeaver.', license: 'CC BY 4.0', changes: 'No changes to the text.', sources: [{ url: 'https://storyweaver.org.in/stories/1' }] } }

describe('projectPlayOriginalBook', () => {
  it('orders pages by idx and keeps original text and credit', () => {
    const book = projectPlayOriginalBook({ id: 'b', title: 'T', license: 'CC BY 4.0', curation_metadata: meta, illustrations: [{ idx: 1, url: url(1), alt: ' Two ' }, { idx: 0, url: url(0), alt: 'One' }] })
    expect(book?.pages).toEqual([{ image: url(0), text: 'One' }, { image: url(1), text: 'Two' }])
    expect(book?.credit).toContain('CC BY 4.0')
    expect(book?.sourceUrl).toBe('https://storyweaver.org.in/stories/1')
  })
  it('drops books without attribution', () => {
    expect(projectPlayOriginalBook({ id: 'b', title: 'T', license: null, curation_metadata: {}, illustrations: [{ idx: 0, url: url(0), alt: 'x' }] })).toBeNull()
  })
  it('drops books with an unarchived illustration', () => {
    expect(projectPlayOriginalBook({ id: 'b', title: 'T', license: null, curation_metadata: meta, illustrations: [{ idx: 0, url: url(0) }, { idx: 1, url: 'https://storage.googleapis.com/x.jpg' }] })).toBeNull()
  })
  it('reads band, shelf and source name from play_slate', () => {
    const book = projectPlayOriginalBook({ id: 'b', title: 'T', source: 'book_dash', license: 'CC BY 4.0', curation_metadata: { ...meta, play_slate: { band: 'B', shelf: '과학·자연' } }, illustrations: [{ idx: 0, url: url(0), alt: 'x' }] })
    expect(book).toMatchObject({ band: 'B', shelf: '과학·자연', sourceName: 'Book Dash', textInImage: true })
  })
  it('ignores unknown band and shelf values', () => {
    const book = projectPlayOriginalBook({ id: 'b', title: 'T', license: null, curation_metadata: { ...meta, play_slate: { band: 'Z', shelf: 'misc' } }, illustrations: [{ idx: 0, url: url(0) }] })
    expect(book).toMatchObject({ band: null, shelf: null, sourceName: 'StoryWeaver', textInImage: false })
  })
})
