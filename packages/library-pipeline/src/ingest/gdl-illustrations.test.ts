// packages/library-pipeline/src/ingest/gdl-illustrations.test.ts
// GDL 쪽별 삽화 — EPUB zip 안 그림을 쪽 글과 맞춰 넘기고(image_bytes), archiveBookImages 가 그 바이트를 보관한다.
// 녹화 자료(__fixtures__/gdl-i-love-my-mom.json)는 텍스트만 있다 — 그림 바이트는 몇 바이트짜리 합성 서명으로 채운다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { gdlRawBook, ingestFromGdl, type GdlListBook } from './gdl'
import { parseEpub, parseEpubFiles, type EpubBook } from './_picture-book'
import { archiveBookImages } from './archive-images'

const NOW = new Date('2026-12-13T00:00:00Z')
const fix = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'gdl-i-love-my-mom.json'), 'utf8')) as {
  item: GdlListBook
  files: Record<string, string>
}
const EPUB = fix.item.epubUrl!
const jpg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n])
const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n])
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

/** 녹화 EPUB 텍스트 + manifest 의 그림 항목마다 합성 바이트(GDL 생성기는 jpeg 쪽 그림 · png 로고/표지). */
function epubWithImages(): EpubBook {
  const epub = parseEpubFiles(new Map(Object.entries(fix.files)))
  const images = new Map<string, Uint8Array>()
  for (const m of fix.files['OEBPS/package.opf']!.matchAll(/href="(item_[a-z_]+?(\d*)\.(jpeg|png))"/g)) {
    images.set(`OEBPS/${m[1]}`, m[3] === 'png' ? png(Number(m[2] || 0)) : jpg(Number(m[2])))
  }
  return { ...epub, images }
}

describe('GDL 쪽별 삽화', () => {
  it('본문 쪽마다 그 쪽 그림 — idx == 문단 · alt == 쪽 글 · 바이트는 image_bytes', () => {
    const raw = gdlRawBook(fix.item, epubWithImages(), NOW)
    const paras = raw.raw_content.split('\n\n')
    expect(paras).toHaveLength(11)
    expect(raw.illustrations).toHaveLength(11)
    raw.illustrations!.forEach((ill, i) => {
      expect(ill.idx).toBe(i)
      expect(ill.alt).toBe(paras[i])
      // 표지(1쪽 item_image_1 · 로고 item_image_2)는 건너뛰고 2쪽 그림 item_image_3 부터
      expect(ill.url).toBe(`${EPUB}#OEBPS/item_image_${i + 3}.jpeg`)
      expect(raw.image_bytes!.get(ill.url)).toEqual(jpg(i + 3))
    })
    expect(paras[0]).toMatch(/^My mom’s name is Lee\./)
    expect(raw.illustrations!.at(-1)!.alt).toBe('I love my mom so much!')
    // 표기 쪽의 StoryWeaver 로고는 삽화가 아니다
    expect(raw.illustrations!.some((x) => /item_image_1[4-8]/.test(x.url))).toBe(false)
    // h5p 공개 표지가 있으면 그것을 쓴다(바이트 없음)
    expect(raw.cover_image_url).toMatch(/h5p\/content\/17974\/images\/coverImage\.jpg$/)
    expect(raw.image_bytes!.has(raw.cover_image_url!)).toBe(false)
    // Map 이라 JSON 에 바이트가 실리지 않는다
    expect(JSON.stringify(raw.image_bytes)).toBe('{}')
  })

  it('그림 바이트가 없으면(텍스트 해석만) 예전과 같은 본문 · 삽화 없음', () => {
    const raw = gdlRawBook(fix.item, parseEpubFiles(new Map(Object.entries(fix.files))), NOW)
    expect(raw.raw_content.split('\n\n')).toHaveLength(11)
    expect(raw.illustrations).toBeUndefined()
    expect(raw.image_bytes).toBeUndefined()
  })

  it('그림만 있는 쪽은 " " 자리표시 · 로고만 있는 쪽과 빈 쪽은 뺀다', () => {
    const epub = epubWithImages()
    epub.pages[3] = [] // 4쪽: 글 없음, 그림 item_image_5
    epub.pages[5] = [] // 6쪽: 글 없음, 로고만
    epub.pageImages![5] = [{ path: 'OEBPS/item_image_2.png', alt: 'Room to Read logo. Screenshot' }]
    const raw = gdlRawBook(fix.item, epub, NOW)
    const paras = raw.raw_content.split('\n\n')
    expect(paras).toHaveLength(10)
    expect(paras[2]).toBe(' ')
    expect(raw.illustrations![2]).toEqual({
      idx: 2,
      url: `${EPUB}#OEBPS/item_image_5.jpeg`,
      alt: 'Mom and her daughter water the flowers. Illustration',
    })
    expect(raw.illustrations!.some((x) => x.url.endsWith('item_image_2.png') || x.url.endsWith('item_image_7.jpeg'))).toBe(false)
    expect(raw.illustrations!.map((x) => x.idx)).toEqual(paras.map((_, i) => i))
  })

  it('h5p 표지가 없으면 OPF cover-image 를 zip 바이트로', () => {
    const raw = gdlRawBook({ ...fix.item, h5pFiles: [] }, epubWithImages(), NOW)
    expect(raw.cover_image_url).toBe(`${EPUB}#OEBPS/item_cover_image.png`)
    expect(raw.image_bytes!.get(raw.cover_image_url!)).toEqual(png(0))
  })

  it('라이선스 거절은 그대로 — NC 목록은 EPUB 전에, 책 안 NC 표기는 그림이 있어도 멈춘다', async () => {
    const nc = { ...fix.item, license: [{ name: 'CC-BY-NC-4.0', slug: 'cc-by-nc-4-0' }] }
    const fetchEpub = vi.fn(async () => epubWithImages())
    await expect(ingestFromGdl(nc.post_name, { listBooks: async () => [nc], fetchEpub })).rejects.toThrow(/CC BY·CC0 만/)
    expect(fetchEpub).not.toHaveBeenCalled()
    const epub = epubWithImages()
    epub.pages[epub.pages.length - 1] = ['Released under CC BY-NC 4.0 license. NonCommercial.']
    expect(() => gdlRawBook(fix.item, epub, NOW)).toThrow(/NC·ND/)
  })

  it('archiveBookImages — 넘겨받은 바이트를 내려받지 않고 올리고, url 을 저장소 주소로 바꾼다', async () => {
    const raw = gdlRawBook(fix.item, epubWithImages(), NOW)
    const upload = vi.fn(async (key: string) => `https://cdn.example/${key}`)
    const fetchBytes = vi.fn(async (url: string) => {
      if (url === raw.cover_image_url) return jpg(99)
      throw new Error(`unexpected fetch ${url}`)
    })
    const out = await archiveBookImages(raw, { upload, fetchBytes })
    // 표지(h5p 공개 주소)만 내려받는다
    expect(fetchBytes.mock.calls.map((c) => c[0])).toEqual([raw.cover_image_url])
    expect(upload).toHaveBeenCalledTimes(12)
    expect(upload).toHaveBeenCalledWith(`gdl/i-love-my-mom-3/${sha(jpg(3))}.jpg`, jpg(3), 'image/jpeg')
    expect(out.illustrations[0]).toEqual({
      idx: 0,
      alt: raw.illustrations![0]!.alt,
      url: `https://cdn.example/gdl/i-love-my-mom-3/${sha(jpg(3))}.jpg`,
      sha256: sha(jpg(3)),
      source_url: `${EPUB}#OEBPS/item_image_3.jpeg`,
    })
    expect(out.illustrations.every((x) => x.url.startsWith('https://cdn.example/'))).toBe(true)
    expect(out.cover_image_url).toBe(`https://cdn.example/gdl/i-love-my-mom-3/${sha(jpg(99))}.jpg`)
  })

  it('archiveBookImages — 넘겨받은 바이트도 형식 검사는 한다(이미지 아님 → 책 전체 멈춤)', async () => {
    const raw = gdlRawBook({ ...fix.item, h5pFiles: [] }, epubWithImages(), NOW)
    const bad = new Map(raw.image_bytes!)
    bad.set(raw.illustrations![0]!.url, new TextEncoder().encode('<html>'))
    await expect(archiveBookImages({ ...raw, image_bytes: bad }, { upload: async (k) => k, fetchBytes: async () => jpg(1) })).rejects.toThrow(/형식/)
  })
})

// 옛 정적 EPUB(mr-maseleni 형식, 2026-12-13 실측): content/ 아래 해시 이름 그림 · alt 없음 · 그림 없는 글 쪽.
function storedZip(entries: [string, Uint8Array][]): Uint8Array {
  const locals: Buffer[] = []
  const cds: Buffer[] = []
  let off = 0
  for (const [n, data] of entries) {
    const name = Buffer.from(n)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt32LE(data.length, 20)
    cd.writeUInt32LE(data.length, 24)
    cd.writeUInt16LE(name.length, 28)
    cd.writeUInt32LE(off, 42)
    locals.push(local, name, Buffer.from(data))
    cds.push(cd, name)
    off += 30 + name.length + data.length
  }
  const cdBuf = Buffer.concat(cds)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(cdBuf.length, 12)
  eocd.writeUInt32LE(off, 16)
  return new Uint8Array(Buffer.concat([...locals, cdBuf, eocd]))
}

describe('GDL 정적 EPUB(zip 전체 경로)', () => {
  const t = (s: string) => new TextEncoder().encode(s)
  const page = (body: string) => t(`<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>${body}</body></html>`)
  const zip = storedZip([
    ['META-INF/container.xml', t('<container><rootfiles><rootfile full-path="content/book.opf"/></rootfiles></container>')],
    [
      'content/book.opf',
      t(
        '<package><metadata><dc:title>Mr. Maseleni</dc:title></metadata><manifest>' +
          '<item href="toc.xhtml" id="toc" properties="nav" /><item id="c1"href="chapter-1.xhtml"/><item id="c2" href="chapter-2.xhtml"/><item id="c3" href="chapter-3.xhtml"/>' +
          '<item id="c4" href="chapter-4.xhtml"/><item id="c5" href="chapter-5.xhtml"/><item id="cov" href="bd60.jpg" properties="cover-image"/>' +
          '</manifest><spine><itemref idref="toc" linear="no" /><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/><itemref idref="c4"/><itemref idref="c5"/></spine></package>',
      ),
    ],
    ['content/toc.xhtml', page('<nav epub:type="toc"><ol><li><a href="chapter-1.xhtml">Chapter 1</a></li></ol></nav>')],
    ['content/chapter-1.xhtml',page('<img src="bd60.jpg" /><img src="1088.png" /><p>Mr. Maseleni</p><p>Author: Upendo Maria</p>')],
    ['content/chapter-2.xhtml', page('<img src="9c08.jpg" /><p>Once upon a time, the land was fertile.</p><p>One year, there was a drought.</p>')],
    ['content/chapter-3.xhtml', page('<p>The villagers agreed.</p><p> </p><p>The monkeys knew.</p>')],
    ['content/chapter-4.xhtml', page('<img src="./sub/../2e94.jpg" /><p>Some monkeys call this guard Mr. Maseleni.</p>')],
    ['content/chapter-5.xhtml', page('<img src="1ce0.png" /><p>Story Attribution: Some rights reserved. Released under CC BY 4.0 license.</p>')],
    ['content/bd60.jpg', jpg(60)],
    ['content/1088.png', png(10)],
    ['content/9c08.jpg', jpg(9)],
    ['content/2e94.jpg', jpg(2)],
    ['content/1ce0.png', png(1)],
  ])
  const item: GdlListBook = { ...fix.item, post_name: 'mr-maseleni', epubUrl: 'https://gdl.example/21337.epub', h5pFiles: [] }

  it('parseEpub 이 쪽별 img 를 zip 경로로 풀고 그림 바이트를 둔다 → 글만 있는 쪽은 삽화 없이 문단만', async () => {
    const epub = await parseEpub(zip)
    expect(epub.pageImages![3]).toEqual([{ path: 'content/2e94.jpg', alt: null }])
    expect(epub.coverImagePath).toBe('content/bd60.jpg')
    expect(epub.images!.get('content/9c08.jpg')).toEqual(jpg(9))
    const raw = await ingestFromGdl('mr-maseleni', { listBooks: async () => [item], fetchEpub: async () => epub, now: () => NOW })
    expect(raw.raw_content.split('\n\n')).toEqual([
      'Once upon a time, the land was fertile. One year, there was a drought.',
      'The villagers agreed. The monkeys knew.',
      'Some monkeys call this guard Mr. Maseleni.',
    ])
    expect(raw.illustrations).toEqual([
      { idx: 0, url: 'https://gdl.example/21337.epub#content/9c08.jpg', alt: 'Once upon a time, the land was fertile. One year, there was a drought.' },
      { idx: 2, url: 'https://gdl.example/21337.epub#content/2e94.jpg', alt: 'Some monkeys call this guard Mr. Maseleni.' },
    ])
    expect(raw.cover_image_url).toBe('https://gdl.example/21337.epub#content/bd60.jpg')
    expect([...raw.image_bytes!.keys()].sort()).toEqual([raw.cover_image_url, ...raw.illustrations!.map((x) => x.url)].sort())
  })
})
