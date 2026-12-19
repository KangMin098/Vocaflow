// scripts/play/curation/runs/20261219-replace/find.mjs
// 읽기 전용 — 교체 검토 대상(제목 목록)을 활성 선정표에서 찾아 본문·삽화 URL·꾸러미를 targets.json 으로 적는다.
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261219-replace/find.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const D = path.resolve('scripts/play/curation/runs/20261219-replace')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// [id 접두, 묶음, 요청 사유]
const T = [
  ['289b569d', 's4', 'The Lottery'], ['b3326127', 's4', 'THE LIFE CHANGING LESSONS'], ['dc8d4101', 's4', 'ACT OF AMENDS'],
  ['4aa98a6f', 's4', 'Myriad of Possibilities'], ['328f98f6', 's4', 'Elemental Master'], ['69814471', 's4', 'The Voyage for the Sea Beast'],
  ['42070e98', 's4', 'In the End, She is Dead'], ['486237fd', 's4', 'Otium : A sacrifice'], ['3688f9f0', 's4', 'Not a dream'],
  ['96ee90d7', 's4', 'LONE WARRIOR'], ['52ac5857', 's4', 'The Deviants'], ['e4a0f22b', 's4', 'The Abominable'],
  ['6f012016', 's4', 'The Weird Storyteller'], ['bb0bd7fd', 's4', 'Ruthless king, Jake'], ['4a7d0990', 's4', 'Where the Grass Is Red'],
  ['ed59866c', 's4', 'THE KING OF THE GOLDEN MOUNTAIN'], ['e18f8c0b', 's4', 'One Summer Afternoon'], ['d0fd637b', 's4', 'The Vindicate'],
  ['b5c1341c', 's4', 'All the Darkness that We See'],
  ['03cb7789', 's2a', 'Akatope'], ['6485f1e5', 's2a', 'Cockroaches Fighting Humans'], ['50f7823d', 's2a', 'The Journalist'],
  ['85a09f29', 's2b', 'CHOCOLATE COMPETION'], ['e4887731', 's2b', 'Mango Lick!'],
  ['0caed661', 'review', 'Why Frog is so ugly'], ['377135ae', 'review', 'Samoosas!'],
  ['81f30f9e', 'longpage', 'City of Stories'], ['4922e16a', 'longpage', 'Inside the World Wide Web'],
  ['ab0ae0d8', 's4', 'Dum Dum-a-Dum Biryani!'],
  ['f560ced9', 'later', 'Sakura Sato…Wonder Pets'], ['a09fa07e', 'later', 'Ann interviews AI'], ['ab37f9a3', 'later', 'Manimaala'],
  ['5d893a79', 'review-s3', 'Ama and the Golden River'], ['ce7fe65c', 'review-s3', 'The Boink Mystery'],
  ['58ea5bac', 'fix-s1a', 'Monkey business'], ['6aa8efc9', 'fix-s1a', 'How to Tame a Monster'], ['25abd9d1', 'fix-s1a', 'Bathtub Safari'],
  ['38ceb721', 'fix-s1a', 'Dudu’s Hat'], ['26a80bc5', 'fix-s2a', 'One, Three, Five, HELP!'],
  ['074b7827', 'review-s4', 'Why are flamingos pink?'], ['2cc5ebe1', 'review-s4', 'How Hen Got Her Cluck'], ['6a96ff7a', 'review-s4', 'Three Gifts'],
]
const all = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('library_books').select('id,title,source,source_url,status,age_band,license,word_count,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 499)
  if (error) throw new Error(error.message)
  all.push(...data); if (data.length < 500) break
}
const active = all.filter((b) => !('excluded' in b.curation_metadata.play_slate_p500))
const { data: bun, error: e1 } = await db.from('play_book_bundles').select('id,book_id,status,revision,edition_id').in('book_id', active.map((b) => b.id).filter((id) => T.some(([p]) => id.startsWith(p))))
if (e1) throw new Error(e1.message)
const out = []
for (const [pre, group, name] of T) {
  const b = active.find((x) => x.id.startsWith(pre))
  if (!b) { out.push({ pre, group, name, missing: true }); continue }
  const ills = [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))
  out.push({
    id: b.id, group, title: b.title, source: b.source, source_url: b.source_url, status: b.status, age_band: b.age_band, license: b.license,
    word_count: b.word_count, slate: b.curation_metadata.play_slate_p500, rights: b.curation_metadata.rights ?? null,
    kid_judge: b.curation_metadata.kid_judge_ai ?? b.curation_metadata.kid_judge_quality ?? null,
    bundles: bun.filter((x) => x.book_id === b.id),
    pages: ills.map((i, k) => ({ k: k + 1, url: i.url ?? i.src ?? i.image_url ?? null, text: (i.alt ?? '').trim() })),
  })
}
fs.writeFileSync(path.join(D, 'targets.json'), JSON.stringify({ active: active.length, targets: out }, null, 1) + '\n')
const g = {}; for (const b of active) { const s = b.curation_metadata.play_slate_p500; const k = `${s.stage}:${s.type}${s.stem ? ':stem' : ''}`; g[k] = (g[k] ?? 0) + 1 }
console.log('active', active.length, JSON.stringify(g))
for (const t of out) console.log(t.missing ? `MISSING ${t.pre} ${t.name}` : `${t.id.slice(0, 8)} ${t.group} ${t.status} st${t.slate.stage} ${t.slate.type}${t.slate.stem ? '/stem' : ''} ${t.source} lic=${t.license} pages=${t.pages.length} bundles=${t.bundles.map((x) => x.status + 'r' + x.revision).join(',')} | ${t.title}`)
