// scripts/play/curation/runs/20261219-replace/cand.mjs — 읽기 전용: 보충 후보(cand-input.json)와 선정표 shelf·stem_loop 어휘
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261219-replace/cand.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/curation/runs/20261219-replace')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const pool = JSON.parse(fs.readFileSync(path.join(D, 'pool.json'), 'utf8'))
// 판정 kids 합의 + 권리·글 통과 + 제목 중복 없음
const ok = pool.filter((p) => !p.rightsIssues.length && !p.dupTitle && p.textOk && p.textWords >= 20 && p.maxSentence <= 400)
// 합의 없는 kids/미정 후보(두 AI 새 판정 필요) — 제목 중복판(A Friend for Little Goat lets_read 11906e36)은 gdl 판과 같은 책이라 뺀다
// The Doctor · Drones in our Modern World · The Magic Block · Devi and Bonda · The Baby Book · The Time-Travelling River
const EXTRA = ['89e1a2e9', '9345746f', 'e61f2d27', 'a31185db', '82a84042', '530d524a']
const { data: outside, error: e0 } = await db.from('library_books').select('id').in('status', ['ready', 'published']).in('source', ['storyweaver', 'lets_read', 'book_dash', 'african_storybook', 'gdl']).is('curation_metadata->play_slate_p500', null)
if (e0) throw new Error(e0.message)
const ids = [...new Set([...ok.map((p) => p.id).filter((id) => !id.startsWith('11906e36')), ...outside.map((x) => x.id).filter((id) => EXTRA.some((e) => id.startsWith(e)))])]
const { data, error } = await db.from('library_books').select('id,title,source,source_url,status,age_band,license,word_count,illustrations,curation_metadata').in('id', ids)
if (error) throw new Error(error.message)
const BOUNDS = [145, 320, 740]
const wcStage = (wc) => (typeof wc !== 'number' ? null : wc <= 0 ? 0 : (() => { const i = BOUNDS.findIndex((b) => wc < b); return i < 0 ? 4 : i + 1 })())
const items = data.sort((a, c) => a.word_count - c.word_count).map((b) => {
  const j = b.curation_metadata.kid_judge_ai ?? b.curation_metadata.kid_judge_quality ?? null
  return {
    id: b.id, title: b.title, source: b.source, status: b.status, age_band: b.age_band, license: b.license, word_count: b.word_count, wc_stage: wcStage(b.word_count),
    judge_agree: j?.agree ?? null, judge_verdicts: j ? [j.claude?.verdict, j.subagent?.verdict] : null,
    pages: [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i, k) => ({ k: k + 1, url: i.url ?? null, text: (i.alt ?? '').trim() })),
  }
})
fs.writeFileSync(path.join(D, 'cand-input.json'), JSON.stringify({ items }, null, 1) + '\n')
console.log(items.length, items.map((x) => `${x.id.slice(0, 8)} wc${x.word_count} st${x.wc_stage} ${x.judge_agree} ${x.age_band} ${x.title}`).join('\n'))
const sl = []
for (let from = 0; ; from += 500) {
  const { data: s } = await db.from('library_books').select('curation_metadata->play_slate_p500').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 499)
  sl.push(...s); if (s.length < 500) break
}
const cnt = (f) => { const c = {}; for (const x of sl) { const v = f(x.play_slate_p500); c[v] = (c[v] ?? 0) + 1 } return c }
console.log(cnt((s) => s.shelf), cnt((s) => s.stem_loop))
