// apps/web/src/lib/library/catalog/linked-body-rights.ts
// An alternate edition can reopen an inaccessible catalog source only with an exact work identity.
import type { CatalogRightsRow } from './rights-apply'

type Obj = Record<string, unknown>
const object = (x: unknown): Obj | null => x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Obj : null
export const LINKABLE_CATALOG_SOURCES = ['gutenberg_au', 'roy_glashan', 'hathitrust'] as const
export function exactWorkIdentity(title: string, author: string): string {
  const clean = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ')
  // Reordered catalogue names match; initials and expanded names are deliberately not guessed.
  const raw = author.replace(/\([^)]*\)/g, '').trim()
  const parts = raw.split(',').map(s => s.trim())
  const person = clean(parts.length === 2 ? parts[1] + ' ' + parts[0] : raw)
  return clean(title) + '|' + person
}
export function readLinkedBodyRightsRow(row: CatalogRightsRow): CatalogRightsRow | null {
  if (!(LINKABLE_CATALOG_SOURCES as readonly string[]).includes(row.source) || !row.title || !row.author) return null
  const meta = row.curation_meta ?? {}
  const link = object(meta['body_rights_edition'])
  const body = object(meta['body_source'])
  if (!link || !body || !['gutenberg', 'faded_page'].includes(String(link['source']))) return null
  const id = link['source_id']
  if (typeof id !== 'string' || !(link['source'] === 'gutenberg' ? /^\d+$/ : /^\d{8}$/).test(id)) return null
  if (body['source'] !== link['source'] || String(body['source_id']) !== String(link['source_id']) || body['url'] !== link['body_url']) return null
  if (typeof link['title'] !== 'string' || typeof link['author'] !== 'string' || !link['author'].trim()) return null
  const identity = exactWorkIdentity(row.title, row.author)
  if (identity.startsWith('|') || identity.endsWith('|') || identity !== exactWorkIdentity(link['title'], link['author'])) return null
  if (typeof link['body_url'] !== 'string' || typeof link['source_url'] !== 'string' || link['language'] !== 'en') return null
  try {
    const bodyUrl = new URL(link['body_url'])
    const sourceUrl = new URL(link['source_url'])
    const source = link['source']
    const hosts = source === 'gutenberg' ? ['www.gutenberg.org', 'gutenberg.org', 'aleph.pglaf.org', 'gutenberg.pglaf.org'] : ['www.fadedpage.com', 'fadedpage.com']
    if (bodyUrl.protocol !== 'https:' || sourceUrl.protocol !== 'https:' || !hosts.includes(bodyUrl.hostname) || !hosts.includes(sourceUrl.hostname)) return null
    if (bodyUrl.username || bodyUrl.password || sourceUrl.username || sourceUrl.password) return null
    if (source === 'gutenberg') {
      if (sourceUrl.pathname.replace(/\/$/, '') !== '/ebooks/' + id) return null
      if (!['/cache/epub/' + id + '/pg' + id + '.txt', '/cache/epub/' + id + '/pg' + id + '-images.html'].includes(bodyUrl.pathname)) return null
    } else {
      if (sourceUrl.pathname !== '/showbook.php' || sourceUrl.searchParams.get('pid') !== id) return null
      if (bodyUrl.pathname !== '/link.php' || ![id + '.txt', id + '.html'].includes(bodyUrl.searchParams.get('file') ?? '')) return null
    }
  } catch { return null }
  const basis = object(link['curation_meta'])
  if (!basis || typeof basis['license'] !== 'string') return null
  const death = link['author_death_year']
  const year = link['published_year']
  if (death != null && (typeof death !== 'number' || !Number.isInteger(death))) return null
  if (year != null && (typeof year !== 'number' || !Number.isInteger(year))) return null
  return {
    source: link['source'] as string, source_id: String(link['source_id']), title: link['title'],
    author: link['author'], author_death_year: death as number | null ?? null,
    published_year: year as number | null ?? null, source_url: link['source_url'],
    language: 'en', curation_meta: basis,
  }
}
