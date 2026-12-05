// scripts/lcp/sourcing/tools/detect-language.mjs
//
// 카탈로그 원문 언어 교정 — 소스가 언어를 안 주는 행(기본 'en')을 제목·소개·출판사 기능어로 다시 판별한다(⑪-2).
//   실행: pnpm dlx tsx scripts/lcp/sourcing/tools/detect-language.mjs [--source faded_page] [--commit]
//   기본 dry-run(분포·표본만). --commit 이면 영어가 아닌 행만 language 를 고치고
//   curation_meta.language_evidence 에 근거를 남긴다(키 하나만 더함 · 다른 키 불변). 외부 호출 없음 · 재실행 안전.
//   그 뒤 `catalog.mjs rights --commit` 이 language≠en 을 hold(「영어 원문 아님」)로 내린다.
import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve('apps/web/.env.local')
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const { guessLanguage } = await import('../../../../apps/web/src/lib/library/catalog/language.ts')

const commit = process.argv.includes('--commit')
const si = process.argv.indexOf('--source')
const only = si > 0 ? process.argv[si + 1] : null
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const rows = []
for (let from = 0; ; from += 1000) {
  let q = client.from('library_seed_catalog').select('id,source,title,description,language,curation_meta').order('id').range(from, from + 999)
  if (only) q = q.eq('source', only)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  rows.push(...data)
  if (data.length < 1000) break
}

const dist = {}
const changes = []
for (const r of rows) {
  const g = guessLanguage({ title: r.title, description: r.description, publisher: r.curation_meta?.faded_page_publisher ?? null })
  const key = `${r.source}:${g?.language ?? '?'}`
  dist[key] = (dist[key] ?? 0) + 1
  if (g && g.language !== 'en' && g.language !== r.language) changes.push({ r, g })
}
console.log(JSON.stringify(dist, null, 1))
console.log(`\n비영어로 바꿀 행 ${changes.length}`)
for (const { r, g } of changes.slice(0, 60)) console.log(`  ${g.language} ${g.confidence.padEnd(6)} ${r.source} | ${r.title.slice(0, 60)} | ${g.evidence}`)

if (commit) {
  let n = 0
  for (const { r, g } of changes) {
    const meta = { ...(r.curation_meta ?? {}), language_evidence: { from: r.language, to: g.language, confidence: g.confidence, evidence: g.evidence, by: 'detect-language' } }
    const { error } = await client.from('library_seed_catalog').update({ language: g.language, curation_meta: meta }).eq('id', r.id)
    if (error) throw new Error(error.message)
    n++
  }
  console.log(`[COMMIT] language 교정 ${n}행`)
} else console.log('[DRY-RUN] --commit 을 줘야 쓴다')
