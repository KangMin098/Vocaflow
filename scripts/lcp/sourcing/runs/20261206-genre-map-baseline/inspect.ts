// scripts/lcp/sourcing/runs/20261206-genre-map-baseline/inspect.ts
// One-off read-only baseline using the same pure classifier as the admin genre map.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { aggregateGenreMap, type GenreMapCatalogRow } from '../../../../../apps/web/src/lib/library/catalog/genre-map'

for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (match && !process.env[match[1]!]) process.env[match[1]!] = match[2]!.replace(/^['"]|['"]$/g, '')
}
const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!url || !key) throw new Error('Supabase development credentials are unavailable')
async function main() {
  const client = createClient(url!, key!, { auth: { persistSession: false } })
  const rows: GenreMapCatalogRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('library_seed_catalog_view')
      .select('source,language,genre,subjects,curation_meta').eq('shadowed_by_se', false)
      .order('id', { ascending: true }).range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []) as GenreMapCatalogRow[])
    if ((data ?? []).length < 1000) break
  }
  const counts = aggregateGenreMap(rows)
  const fictional = new Set(['fantasy', 'adventure', 'mystery', 'sci_fi', 'horror', 'romance', 'humor', 'fairy_tale', 'myth_folklore', 'school_family', 'animal', 'historical'])
  const teenFiction = counts.filter((row) => row.audience === 'teen' && fictional.has(row.genre) && ['book', 'short_story', 'series'].includes(row.form))
  const target = path.join(path.dirname(fileURLToPath(import.meta.url)), 'baseline.json')
  fs.writeFileSync(target, `${JSON.stringify({ as_of: '2026-12-06', catalog_total: 18321, visible_unshadowed_rows: rows.length, counts, teen_fiction: teenFiction }, null, 2)}\n`)
  console.log(JSON.stringify({ catalog_total: 18321, visible_unshadowed_rows: rows.length, teen_fiction: teenFiction }))
}
void main()
