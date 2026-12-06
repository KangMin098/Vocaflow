// apps/web/src/lib/library/book-attribution.ts
import { publicSourceHref } from '@/lib/reader/public-source-href'

export const BOOK_LICENSE_URLS = {
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
} as const

type BookLicense = keyof typeof BOOK_LICENSE_URLS

export interface BookAttributionData {
  schema: 'vocaflow/book-attribution@1'
  credit: string
  license: BookLicense
  changes: string
  illustrationLicense?: BookLicense
  sources: { title: string; url: string }[]
}

function isBookLicense(value: unknown): value is BookLicense {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(BOOK_LICENSE_URLS, value)
}

/** Display stored notices only. Parsing never grants publication or clears a rights hold. */
export function parseBookAttribution(value: unknown): BookAttributionData | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const text = (input: unknown, max: number) => typeof input === 'string' && input.trim().length > 0 && input.length <= max ? input.trim() : null
  const credit = text(record.credit, 4000), changes = text(record.changes, 2000)
  const { license, illustrationLicense } = record
  if (record.schema !== 'vocaflow/book-attribution@1' || !isBookLicense(license) || !credit || !changes || !Array.isArray(record.sources) || record.sources.length < 1 || record.sources.length > 48) return null
  if (illustrationLicense !== undefined && !isBookLicense(illustrationLicense)) return null
  const sources = record.sources.map(source => {
    if (!source || typeof source !== 'object') return null
    const item = source as Record<string, unknown>, title = text(item.title, 300)
    let url = typeof item.url === 'string' ? publicSourceHref(item.url) : null
    if (url) {
      const parsed = new URL(url)
      if (parsed.username || parsed.password || [...parsed.searchParams.keys()].some(key => /^(?:access[_-]?token|token|api[_-]?key|secret|signature|auth)$/i.test(key))) url = null
    }
    return title && url ? { title, url } : null
  })
  if (sources.some(source => !source)) return null
  return { schema: 'vocaflow/book-attribution@1', credit, license, changes,
    ...(illustrationLicense === undefined ? {} : { illustrationLicense }),
    sources: sources as BookAttributionData['sources'] }
}

export function bookAttributionFromMetadata(value: unknown) {
  return value && typeof value === 'object' ? parseBookAttribution((value as Record<string, unknown>).publication_attribution) : null
}
