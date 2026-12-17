// scripts/play/curation/runs/20261217-quality/apply-c.mjs
// 제3 판정(judge-c.json) — Claude=all · Codex=kids 로 갈린 2권. 2:1 다수가 kids 면 age_band(빈 값일 때만) = kids,
// curation_metadata.kid_judge_quality.third 키만 더한다(낙관적 비교). 삭제·status 변경 없음. 재실행 안전.
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261217-quality/apply-c.mjs [--dry]
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/curation/runs/20261217-quality')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const dry = process.argv.includes('--dry')
for (const c of JSON.parse(fs.readFileSync(path.join(D, 'judge-c.json'), 'utf8'))) {
  const { data, error } = await db.from('library_books').select('id,title,age_band,curation_metadata').eq('id', c.id).single()
  if (error) throw new Error(error.message)
  const cur = data.curation_metadata ?? {}
  const prev = cur.kid_judge_quality
  const votes = [prev?.claude?.verdict, prev?.codex?.verdict, c.verdict]
  const majority = votes.filter((v) => v === 'kids').length >= 2 ? 'kids' : null
  console.log(data.title, data.age_band, votes, '→', majority)
  if (!prev || prev.third) { console.log('  skip (no prior record or third exists)'); continue }
  const next = structuredClone(cur)
  next.kid_judge_quality = { ...prev, third: { actor: 'ai:claude-subagent:kid-judge-third', ai_model: 'claude-opus', review: 'ai_review', verdict: c.verdict, reasons: c.reasons, flag_pages: c.flag_pages ?? [], majority, decided_at: '2026-12-17' } }
  if (dry) continue
  const { data: u, error: e } = await db.from('library_books').update({ curation_metadata: next }).eq('id', c.id).eq('curation_metadata', JSON.stringify(cur)).select('id')
  if (e) throw new Error(e.message)
  console.log('  meta', u.length ? 'written' : 'conflict')
  if (majority === 'kids' && data.age_band == null) {
    const { data: u2, error: e2 } = await db.from('library_books').update({ age_band: 'kids' }).eq('id', c.id).is('age_band', null).select('id')
    if (e2) throw new Error(e2.message)
    console.log('  age_band', u2.length ? 'kids written' : 'conflict')
  }
}
