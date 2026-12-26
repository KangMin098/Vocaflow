// apps/web/src/lib/library/story/classic-art.ts
import 'server-only'
import { createHash } from 'node:crypto'
import data from './classic-art.generated.json'
import layouts from './classic-reviewed-layouts.json'
import altCorrections from './classic-alt.json'
import type { ClassicSource } from './classic-source'

interface Placement {
  chapterIndex: number
  pageNumber: number
  unit: number
  after: number
}

interface InheritedAsset {
  unit_ids?: readonly string[]
  origin: string
  illustration?: { stage?: string; after_paragraph?: number; sha256: string; alt_ko: string; width: number; height: number } | null
}

type Edition = typeof data.editions[number]

// scripts/books/generate-classic-art.py verifies the actual WebP bytes against Reader.
// Per page: three big-endian uint16 values, then SHA-256 of 720 WebP, pair and alt.
// Keep the manifest text and delivery fixtures out of the runtime bundle.
const stride = 102
const altHash = (text: string) => createHash('sha256').update(text).digest('hex')

// 원화는 보존하고 원문 대조로 확인한 설명 오류만 도서 ID와 원본 설명 해시에 묶어 교정한다.
const corrections = new Map(Object.entries(altCorrections).map(([id, entries]) => [id, new Map(Object.entries(entries))]))
function correctedAlt(bookId: string, hash: string) {
  return corrections.get(bookId)?.get(hash)
}

function pagesOf(edition: Edition) {
  return (edition.chapters as [number, string, string][]).flatMap(([chapterIndex, sourceHash, packed]) => {
    const bytes = Buffer.from(packed, 'base64')
    if (bytes.length % stride) throw new Error('원서 삽화 색인이 손상되었습니다.')
    return Array.from({ length: bytes.length / stride }, (_, index) => {
      const i = index * stride
      return {
        chapterIndex, sourceHash, pageNumber: bytes.readUInt16BE(i),
        width: bytes.readUInt16BE(i + 2), height: bytes.readUInt16BE(i + 4),
        sha256: bytes.toString('hex', i + 6, i + 38),
        digest: bytes.toString('hex', i + 38, i + 70),
        altHash: bytes.toString('hex', i + 70, i + stride),
      }
    })
  })
}

function buildIndex() {
  const pairs = new Map<string, string>()
  const small = new Set<string>()
  const bytes = Buffer.from(data.smallHashes, 'base64')
  for (let i = 0; i < bytes.length; i += 32) small.add(bytes.toString('hex', i, i + 32))
  for (const edition of data.editions) {
    for (const page of pagesOf(edition)) {
      if (pairs.has(page.sha256) && pairs.get(page.sha256) !== page.digest) throw new Error('원서 삽화 경로가 중복됩니다.')
      pairs.set(page.sha256, page.digest)
    }
  }
  return { pairs, small }
}

let index: ReturnType<typeof buildIndex> | undefined
const files = () => index ??= buildIndex()

/** 검수된 720px 이미지의 해시만 받는다. 요청에서 받은 주소로는 리다이렉트하지 않는다. */
export function classicArtUrl(sha: string): string | null {
  const digest = files().pairs.get(sha)
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '')
  if (!digest || !origin?.startsWith('https://')) return null
  try {
    if (new URL(origin).origin !== origin) return null
    return origin + '/storage/v1/object/public/book-reader-assets/reader-illustrations/' + digest + '-720.webp'
  } catch {
    return null
  }
}

/** 전체 자산 중 원서의 어느 규격이라도 새 제작물로 표시하면 상속 권리 확인이 빠지므로 거부한다.
 * 별도 제작한 그림은 상속 순서에서 제외한다. 상속분은 하나의 검수 판본과 전부 일치해야 한다.
 * 이용 권리와 판본 배치 검토는 별도로 필요하다. */
export function matchesClassicArt(bookId: string | null, assets: readonly InheritedAsset[]): boolean {
  if (!Array.isArray(assets)) return false
  const inherited: InheritedAsset[] = []
  for (const asset of assets) {
    if (asset?.origin === 'inherited_from_source') inherited.push(asset)
    else {
      if (asset?.origin !== 'newly_produced') return false
      if (asset.illustration) {
        if (typeof asset.illustration.sha256 !== 'string') return false
        const sha = asset.illustration.sha256.trim().toLowerCase()
        if (files().pairs.has(sha) || files().small.has(sha)) return false
      }
    }
  }
  if (!inherited.length) return true
  // 독립 검수로 확정한 재배치본은 책별로 회차·문단·순서·설명까지 일치해야 한다.
  // 원서 전체를 쓰는 기존 판본 및 신규 그림 검사는 유지한다.
  if (bookId && assets.length === inherited.length && Object.hasOwn(layouts, bookId)) {
    const positions = inherited.map(({ unit_ids, illustration: image }) => [
      unit_ids, image?.stage, image?.after_paragraph, image?.sha256, image?.width, image?.height, image?.alt_ko,
    ])
    if (altHash(JSON.stringify(positions)) === layouts[bookId as keyof typeof layouts]) {
      return data.editions.some(edition => {
        if (edition.bookId !== bookId) return false
        const pages = new Map(pagesOf(edition).map(page => [page.sha256, page]))
        return inherited.every(({ illustration: image }) => {
          const page = image && pages.get(image.sha256)
          return page && image && page.width === image.width && page.height === image.height
        })
      })
    }
  }
  return data.editions.some(edition => {
    if (edition.bookId !== bookId) return false
    const pages = pagesOf(edition)
    return inherited.length === pages.length && pages.every((page, position) => {
      const image = inherited[position]?.illustration
      return !!image && image.sha256 === page.sha256 && image.width === page.width && image.height === page.height &&
        typeof image.alt_ko === 'string' && altHash(image.alt_ko) === altHashForEdition(edition.bookId, page.altHash)
    })
  })
}

function altHashForEdition(bookId: string, hash: string) {
  const replacement = correctedAlt(bookId, hash)
  return replacement ? altHash(replacement) : hash
}

export function resolveClassicArt(source: ClassicSource, placements: readonly Placement[]) {
  if (!placements.length) return []
  const position = (item: Pick<Placement, 'chapterIndex' | 'pageNumber'>) => item.chapterIndex + ':' + item.pageNumber
  const chapters = new Map(source.chapters.map(chapter => [chapter.chapterIndex, chapter.sourceHash]))
  const images = new Map(source.illustrations.map(image => [position(image), image]))
  for (const edition of data.editions) {
    if (source.bookId !== edition.bookId) continue
    const art = new Map(pagesOf(edition).map(page => [position(page), page]))
    const resolved = []
    for (const placement of placements) {
      const { unit, after } = placement
      if (!Number.isSafeInteger(unit) || unit < 0 || !Number.isSafeInteger(after) || after < 0) {
        throw new Error('삽화의 회차와 문단 위치를 확인하세요.')
      }
      const page = art.get(position(placement))
      const image = images.get(position(placement))
      if (!page || chapters.get(page.chapterIndex) !== page.sourceHash || !image ||
        altHash(image.alt) !== page.altHash || image.imageUrl !== classicArtUrl(page.sha256) ||
        image.imageUrl !== image.imageBase + '-720.webp') break
      const alt = correctedAlt(source.bookId, page.altHash) ?? image.alt
      resolved.push({ unit, after, sha256: page.sha256, alt, width: page.width, height: page.height })
    }
    if (resolved.length === placements.length) return resolved
  }
  throw new Error('원서와 검수된 삽화 파일의 연결이 일치하지 않습니다.')
}
