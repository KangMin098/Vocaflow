// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/snapshot.mjs
// Read-only catalog metadata snapshot. Never selects book/chapter body columns.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url?.includes('jajenrevcbmrpaliomxv') || !key) throw new Error('Expected dev configuration unavailable')
const client = createClient(url, key, { auth: { persistSession: false } })
const columns = 'id,source,source_id,source_url,title,author,language,published_year,imported_book_id,curation_meta'
const rows = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await client.from('library_seed_catalog').select(columns).order('id').range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...data)
  if (data.length < 1000) break
}
// Persist only the audit's bibliographic/path/rights fields, never descriptions.
const auditKeys = ['rights','work','body_source','body_lookup','hathitrust','book','openlibrary','original_story','original_publication','original_language','is_translation','license','license_url','license_evidence','rights_hold_reason','content_type','faded_page_legal_name']
const safeRows = rows.map(r => ({...r,curation_meta:Object.fromEntries(auditKeys.filter(k => Object.hasOwn(r.curation_meta??{},k)).map(k=>[k,r.curation_meta[k]])),not_a_work:Boolean(r.curation_meta?.value?.not_a_work)}))
fs.writeFileSync(path.join(dir, 'catalog-metadata.json'), JSON.stringify(safeRows, null, 2) + '\n')
const hathi = rows.filter(r => r.source === 'hathitrust')
console.log(JSON.stringify({ rows: rows.length, hathi: hathi.length, hathiPass: hathi.filter(r => r.curation_meta?.rights?.verdict === 'pass').length, keys: [...new Set(rows.flatMap(r => Object.keys(r.curation_meta ?? {})))].sort(), sha256: crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex') }))
