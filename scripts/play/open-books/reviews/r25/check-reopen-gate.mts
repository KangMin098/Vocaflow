// scripts/play/open-books/reviews/r25/check-reopen-gate.mts — 25차: 24차에 다시 연 12권을 지금 꾸러미 + 판정 기록으로 관문(narrationAuditGate)에 넣어 본다. 읽기만.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { narrationAuditGate } from '../../../../../apps/web/src/lib/play-factory/narration-audit'
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ids = fs.readFileSync('../../scripts/play/open-books/reviews/r24/reopen-12.txt', 'utf8').split(/\r?\n/).filter(Boolean)
let ok = 0
for (const id of ids) {
  const { data } = await db.from('play_book_bundles').select('id,revision,elements,elements_sha256').eq('book_id', id).order('revision', { ascending: false }).limit(1)
  const b = data![0]
  const f = `../../scripts/play/open-books/audit-records/${b.id}.json`
  const rec = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
  const g = narrationAuditGate(rec, b.elements, b.elements_sha256)
  if (g.ok) ok++
  console.log(g.ok ? '✓' : '✗', id.slice(0, 8), `r${b.revision}`, b.elements?.release ?? '-', g.reasons.join(','))
}
console.log(JSON.stringify({ books: ids.length, pass: ok }))
