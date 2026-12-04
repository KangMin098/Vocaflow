// packages/library-pipeline/src/ingest/__fixtures__/record-picture-books.ts
// 그림책 ingester 고정 자료 녹화 — 실제 원천에서 한 권씩 받아 텍스트 층만 JSON 으로 저장한다(이미지 제외).
//   pnpm exec tsx packages/library-pipeline/src/ingest/__fixtures__/record-picture-books.ts
// 재실행 안전(덮어쓴다). 원천이 바뀌면 시험의 기대값도 함께 본다.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { GDL_BOOKS_URL, type GdlListBook } from '../gdl'
import { fetchBytes, readZip } from '../_picture-book'

const DIR = join(process.cwd(), 'packages/library-pipeline/src/ingest/__fixtures__')
const GDL_ID = 'i-love-my-mom-3'
const BOOK_DASH_SLUG = 'lets-go-looking'

async function gdl() {
  const res = await fetch(GDL_BOOKS_URL)
  const books = ((await res.json()) as { books: GdlListBook[] }).books
  const item = books.find((b) => b.post_name === GDL_ID)
  if (!item?.epubUrl) throw new Error('gdl fixture: 책 없음')
  const zip = await readZip(await fetchBytes(item.epubUrl))
  const dec = new TextDecoder()
  const files: Record<string, string> = {}
  for (const [n, d] of zip) if (/\.(?:xml|opf|xhtml)$/i.test(n)) files[n] = dec.decode(d)
  const keep = ['post_name', 'title', 'description', 'postLink', 'epubUrl', 'publisher', 'language', 'license', 'h5pFiles'] as const
  const slim = Object.fromEntries(keep.map((k) => [k, k === 'language' || k === 'license' ? (item[k] ?? []).map((t) => ({ name: t.name, slug: t.slug })) : item[k]]))
  writeFileSync(join(DIR, 'gdl-i-love-my-mom.json'), JSON.stringify({ recorded_at: new Date().toISOString(), item: slim, files }, null, 1) + '\n')
}

async function bookDash() {
  const { ingestFromBookDash } = await import('../book-dash')
  let post: unknown = null
  let pages: string[] = []
  await ingestFromBookDash(BOOK_DASH_SLUG, {
    getPost: async (slug) => {
      const r = await fetch(`https://bookdash.org/wp-json/wp/v2/books?slug=${slug}&_embed=wp:featuredmedia&_fields=slug,link,title,excerpt,_embedded,_links`)
      const arr = (await r.json()) as Array<Record<string, unknown>>
      const p = arr[0]!
      const media = (p['_embedded'] as { 'wp:featuredmedia'?: Array<{ source_url?: string }> } | undefined)?.['wp:featuredmedia']
      post = { slug: p['slug'], link: p['link'], title: p['title'], excerpt: p['excerpt'], _embedded: { 'wp:featuredmedia': (media ?? []).map((m) => ({ source_url: m.source_url })) } }
      return post as never
    },
    getPdfPages: async (slug) => {
      const mod = await import('../book-dash')
      // 기본 경로(원본 파일 목록 → 302 → CloudFront + Referer)를 그대로 탄다
      pages = await mod.fetchBookDashPdfPages(slug)
      return pages
    },
  })
  writeFileSync(join(DIR, 'book-dash-lets-go-looking.json'), JSON.stringify({ recorded_at: new Date().toISOString(), post, pdf_pages: pages }, null, 1) + '\n')
}

await gdl()
await bookDash()
console.log('recorded')
