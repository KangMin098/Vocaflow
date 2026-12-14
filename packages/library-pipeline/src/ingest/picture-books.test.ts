// packages/library-pipeline/src/ingest/picture-books.test.ts
// 그림책 소스 ingester(GDL · Book Dash · Bloom) — 녹화한 실제 원천 자료(__fixtures__, 2026-12-04)로 본문·라이선스·표기를 본다.
// Bloom 은 API 키가 없어 실제 피드를 녹화하지 못했다 — OPDS 1.2 형식 합성 자료로 본다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { gdlRawBook, ingestFromGdl, type GdlListBook } from './gdl'
import { bookDashLicense, bookDashRawBook, ingestFromBookDash, pickBookDashLink, type BookDashPost } from './book-dash'
import { bloomRawBook, ingestFromBloom, parseBloomEntries } from './bloom'
import { mergeAttributionMetadata, parseEpubFiles, readZip, tidyText } from './_picture-book'

const FIX = join(__dirname, '__fixtures__')
const NOW = new Date('2026-12-04T00:00:00Z')
const gdlFix = JSON.parse(readFileSync(join(FIX, 'gdl-i-love-my-mom.json'), 'utf8')) as {
  item: GdlListBook
  files: Record<string, string>
}
const bdFix = JSON.parse(readFileSync(join(FIX, 'book-dash-lets-go-looking.json'), 'utf8')) as {
  post: BookDashPost
  pdf_pages: string[]
}
const gdlEpub = () => parseEpubFiles(new Map(Object.entries(gdlFix.files)))

describe('GDL', () => {
  it('표지·표기 쪽을 빼고 본문 쪽만 문단으로, 표기는 attribution 으로', () => {
    const raw = gdlRawBook(gdlFix.item, gdlEpub(), NOW)
    expect(raw.source).toBe('gdl')
    expect(raw.license).toBe('CC-BY-4.0')
    expect(raw.fetched_at).toEqual(NOW)
    const paras = raw.raw_content.split('\n\n')
    expect(paras[0]).toMatch(/^My mom’s name is Lee\./)
    expect(paras.length).toBeGreaterThanOrEqual(8)
    expect(raw.raw_content).not.toMatch(/Attribution|Creative Commons|StoryWeaver/)
    expect(raw.author).toBe('Fongsamay Phommaxay')
    expect(raw.attribution).toMatch(/translated by Stephanie Wei/)
    expect(raw.attribution).toMatch(/Global Digital Library .* CC-BY-4\.0$/)
    expect(raw.cover_image_url).toMatch(/coverImage\./)
  })
  it('목록 라이선스가 NC 면 EPUB 를 받기 전에 멈춘다', async () => {
    const item = { ...gdlFix.item, license: [{ name: 'CC-BY-NC-4.0', slug: 'cc-by-nc-4-0' }] }
    let fetched = false
    await expect(
      ingestFromGdl(item.post_name, {
        listBooks: async () => [item],
        fetchEpub: async () => {
          fetched = true
          return gdlEpub()
        },
      }),
    ).rejects.toThrow(/CC BY·CC0 만/)
    expect(fetched).toBe(false)
  })
  it('목록이 CC BY 여도 책 안 표기가 NonCommercial 이면 멈춘다', () => {
    const epub = gdlEpub()
    epub.pages[epub.pages.length - 1] = ['Released under CC BY-NC 4.0 license. NonCommercial.']
    expect(() => gdlRawBook(gdlFix.item, epub, NOW)).toThrow(/NC·ND/)
  })
  it('라이선스 표기가 없으면 멈춘다 · 목록에 없는 책은 오류', async () => {
    expect(() => gdlRawBook({ ...gdlFix.item, license: [] }, gdlEpub(), NOW)).toThrow(/라이선스 표기 없음/)
    await expect(ingestFromGdl('nope', { listBooks: async () => [gdlFix.item] })).rejects.toThrow(/목록에 없는/)
  })
})

describe('Book Dash', () => {
  it('판권면에서 CC BY 4.0·크레디트를 읽고, 표지·「belongs to」·판권 쪽은 본문에서 뺀다', () => {
    const raw = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW)
    expect(raw.source).toBe('book_dash')
    expect(raw.license).toBe('CC BY 4.0')
    expect(raw.author).toBe('Hlumela Ngaba')
    expect(raw.attribution).toMatch(/Written by Hlumela Ngaba/)
    expect(raw.attribution).toMatch(/Illustrated by Rebecca Potterton/)
    expect(raw.raw_content).not.toMatch(/belongs to|Creative Commons|ISBN/)
    expect(raw.raw_content.split('\n\n')[0]).toMatch(/playtime/)
    expect(raw.raw_content).toMatch(/slowly\./)
    expect(raw.title).toMatch(/Go Looking/)
  })
  it('판권면이 NC 거나 없으면 멈춘다', () => {
    const nc = bdFix.pdf_pages.map((p) =>
      p.replace(/Creative Commons Attribution 4\.0/, 'Creative Commons Attribution-NonCommercial 4.0'),
    )
    expect(() => bookDashRawBook(bdFix.post, nc, NOW)).toThrow(/CC BY·CC0 만/)
    const none = bdFix.pdf_pages.filter((p) => !/Creative Commons/.test(p))
    expect(() => bookDashRawBook(bdFix.post, none, NOW)).toThrow(/판권면/)
  })
  it('라이선스 문장 해석 · 파일 목록 링크 고르기', () => {
    expect(bookDashLicense('This work is licensed under a Creative Commons Attribution 4.0 Licence')).toBe('CC BY 4.0')
    expect(bookDashLicense('no license here')).toBeNull()
    const html = '<a href="?book=x&amp;folder=/e-book/_no-text">a</a><a href="?book=x&amp;folder=/e-book/en_english">b</a>'
    expect(pickBookDashLink(html, 'folder')).toBe('?book=x&folder=/e-book/en_english')
    // 책마다 폴더 이름이 `/ebook` 인 경우도 있다(fifi-and-teddy)
    expect(pickBookDashLink('<a href="?book=y&amp;folder=/ebook/af_afrikaans">a</a><a href="?book=y&amp;folder=/ebook/en_english">e</a>', 'folder')).toBe(
      '?book=y&folder=/ebook/en_english',
    )
    expect(pickBookDashLink('<a href="?download=x%2Fe-book%2Fen_english%2Fx_en.pdf&amp;_bdsf=1">p</a>', 'pdf')).toMatch(
      /_en\.pdf&_bdsf=1$/,
    )
  })
  it('주입한 원천으로 ingest 전체 경로', async () => {
    const raw = await ingestFromBookDash('lets-go-looking', {
      getPost: async () => bdFix.post,
      getPdfPages: async () => bdFix.pdf_pages,
      now: () => NOW,
    })
    expect(raw.source_url).toBe('https://bookdash.org/books/lets-go-looking/')
  })
})

// 합성 OPDS — 실제 피드 미녹화(키 없음)
const opds = (license: string) => `<feed xmlns="http://www.w3.org/2005/Atom"><entry>
<id>urn:bloom:book:abc123</id><title>The Red Hen</title><author><name>Ana Lee</name></author>
<dcterms:license>${license}</dcterms:license><summary>A hen bakes bread.</summary>
<link rel="http://opds-spec.org/acquisition/open-access" type="application/epub+zip" href="https://example.org/abc123.epub"/>
<link rel="alternate" type="text/html" href="https://bloomlibrary.org/book/abc123"/>
</entry></feed>`
const bloomEpub = () =>
  parseEpubFiles(
    new Map([
      ['META-INF/container.xml', '<rootfile full-path="c/p.opf"/>'],
      [
        'c/p.opf',
        '<dc:title>The Red Hen</dc:title><item id="a" href="1.xhtml"/><item id="b" href="2.xhtml"/><item id="c" href="3.xhtml"/><itemref idref="a"/><itemref idref="b"/><itemref idref="c"/>',
      ],
      ['c/1.xhtml', '<html><body><p>The Red Hen</p></body></html>'],
      ['c/2.xhtml', '<html><body><p>The hen found some wheat.</p></body></html>'],
      ['c/3.xhtml', '<html><body><p>© 2020 Ana Lee. Creative Commons Attribution 4.0.</p></body></html>'],
    ]),
  )

describe('Bloom', () => {
  it('BLOOM_API_KEY 없으면 무엇이 필요한지 말하고 멈춘다', async () => {
    await expect(ingestFromBloom('abc123', { apiKey: () => undefined })).rejects.toThrow(/BLOOM_API_KEY 미설정/)
  })
  it('피드 entry + EPUB → 본문(판권 쪽 제외) · 표기', async () => {
    const [e] = parseBloomEntries(opds('cc-by'))
    expect(e).toMatchObject({ id: 'abc123', license: 'CC BY 4.0', epubUrl: 'https://example.org/abc123.epub' })
    const raw = await ingestFromBloom('abc123', {
      apiKey: () => 'k',
      getFeed: async () => opds('cc-by'),
      fetchEpub: async () => bloomEpub(),
      now: () => NOW,
    })
    expect(raw.raw_content).toBe('The hen found some wheat.')
    expect(raw.attribution).toMatch(/Ana Lee.*Bloom Library .* CC BY 4\.0$/)
  })
  it('cc-by-nc 는 적재하지 않는다 · cc0 는 통과', () => {
    expect(() => bloomRawBook(parseBloomEntries(opds('cc-by-nc'))[0]!, bloomEpub(), NOW)).toThrow(/CC BY·CC0 만/)
    expect(bloomRawBook(parseBloomEntries(opds('cc0'))[0]!, bloomEpub(), NOW).license).toBe('CC0')
  })
})

describe('공용', () => {
  it('readZip — 정상 zip 과 끝 레코드가 잘린 zip(GDL 실측) 모두 읽는다', async () => {
    const name = Buffer.from('a.txt')
    const data = deflateRawSync(Buffer.from('hello'))
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(5, 22)
    local.writeUInt16LE(name.length, 26)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(8, 10)
    cd.writeUInt32LE(data.length, 20)
    cd.writeUInt16LE(name.length, 28)
    const cdOff = local.length + name.length + data.length
    const eocd = Buffer.alloc(22)
    eocd.writeUInt32LE(0x06054b50, 0)
    eocd.writeUInt16LE(1, 10)
    eocd.writeUInt32LE(cdOff, 16)
    const zip = Buffer.concat([local, name, data, cd, name, eocd])
    const dec = (m: Map<string, Uint8Array>) => Buffer.from(m.get('a.txt')!).toString()
    expect(dec(await readZip(new Uint8Array(zip)))).toBe('hello')
    expect(dec(await readZip(new Uint8Array(zip.subarray(0, zip.length - 5))))).toBe('hello')
  })
  it('tidyText — 자간 벌린 낱말만 붙이고 정상 문장은 둔다', () => {
    expect(tidyText('Some wandered s l o w l y.')).toBe('Some wandered slowly.')
    expect(tidyText('I saw a cat')).toBe('I saw a cat')
  })
  it('mergeAttributionMetadata — 기존 키를 두고 attribution 만 더한다 · 표기 없으면 null', () => {
    const raw = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW)
    const m = mergeAttributionMetadata({ age_band: 'child' }, raw)!
    expect(m['age_band']).toBe('child')
    expect(m['attribution']).toMatchObject({ license: 'CC BY 4.0', source: 'book_dash', fetched_at: NOW.toISOString() })
    expect(m['publication_attribution']).toMatchObject({ schema: 'vocaflow/book-attribution@1', license: 'CC BY 4.0', publisher: 'Book Dash' })
    expect(mergeAttributionMetadata({}, { ...raw, attribution: undefined, publication_attribution: undefined })).toBeNull()
  })
})
