// scripts/lcp/sourcing/runs/20261214-play-initial/export-pool.mjs
// 원천마다 candidates.json(카탈로그 후보) → 선정 에이전트가 읽을 작은 pool.json.
// 레벨·설명·분류는 library_seed_catalog 에서 다시 읽어 붙인다(읽기만). StoryWeaver 는 영어 Level 1·2·Emergent 만,
// 교사용 안내(storyweaver_teacher.kinds)가 있으면 함께 싣는다.
//   pnpm dlx tsx scripts/lcp/sourcing/runs/20261214-play-initial/export-pool.mjs
import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve('apps/web/.env.local')
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ROOT = 'scripts/lcp/sourcing/runs/20261214-play-initial'
const SOURCES = ['african_storybook', 'gdl', 'lets_read', 'book_dash', 'storyweaver']

for (const src of SOURCES) {
  const cand = JSON.parse(fs.readFileSync(`${ROOT}/${src}/candidates.json`, 'utf8'))
  let pool = [...cand.ranked, ...cand.held].filter((w) => w.text_edition?.source === src && w.rights?.verdict !== 'reject')
  if (src === 'storyweaver') {
    pool = pool.filter((w) => /^[\x20-\x7e’‘“”—–]+$/.test(w.title) && /^(Level [12]|Emergent)/i.test(w.genre ?? ''))
  }
  const ids = pool.map((w) => String(w.text_edition.source_id))
  const meta = new Map()
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await db.from('library_seed_catalog').select('source_id,description,word_count,subjects,curation_meta').eq('source', src).in('source_id', ids.slice(i, i + 300))
    if (error) throw new Error(error.message)
    for (const r of data) meta.set(r.source_id, r)
  }
  if (src === 'storyweaver') {
    // 어린이 창작(Created by Children)은 빼고, 실제 읽힌 수(curation_meta.storyweaver.reads) 순 상위 700 — popularity_raw 는 순위라 쓰지 않는다.
    const reads = (w) => meta.get(String(w.text_edition.source_id))?.curation_meta?.storyweaver?.reads ?? 0
    const kids = (w) => (meta.get(String(w.text_edition.source_id))?.curation_meta?.storyweaver?.categories ?? []).includes('Created by Children')
    pool = pool.filter((w) => !kids(w)).sort((a, b) => reads(b) - reads(a)).slice(0, 700)
  }
  const out = pool.map((w) => {
    const r = meta.get(String(w.text_edition.source_id)) ?? {}
    const cm = r.curation_meta ?? {}
    const sw = cm.storyweaver ?? {}
    return {
      source_id: w.text_edition.source_id,
      title: w.title,
      author: w.author,
      level: cm.reading_level_label ?? cm.reading_level ?? w.genre ?? null,
      words: r.word_count ?? null,
      subjects: [...new Set([...(r.subjects ?? []), ...(sw.categories ?? [])])].filter((s) => !/^(storyweaver|picture-book|children|book-dash|gdl|level-\d)$/.test(s)).slice(0, 10),
      reads: sw.reads ?? null,
      appeal: w.appeal ?? cm.value?.appeal ?? null,
      desc: (r.description ?? '').slice(0, 220) || null,
      teacher: cm.storyweaver_teacher?.kinds ?? null,
      rights: w.rights?.verdict ?? null,
      cautions: w.cautions?.length ? w.cautions : undefined,
    }
  })
  fs.writeFileSync(`${ROOT}/${src}/pool.json`, JSON.stringify(out, null, 0).replace(/},{/g, '},\n{') + '\n')
  console.log(src, out.length, 'with level', out.filter((x) => x.level).length, 'teacher', out.filter((x) => x.teacher).length)
}
