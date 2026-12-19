// scripts/play/curation/runs/20261219-replace/nullband.mjs — 읽기 전용: 선정표 밖 그림책 원천 중 age_band 없음/판정 없음 책
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { playLicenseOk } from '../../../../../apps/web/src/lib/play-factory/play-license.ts'
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data, error } = await db.from('library_books').select('id,title,source,status,age_band,license,word_count,illustrations,curation_metadata').in('status', ['ready', 'published']).in('source', ['storyweaver', 'lets_read', 'book_dash', 'african_storybook', 'gdl']).is('curation_metadata->play_slate_p500', null)
if (error) throw new Error(error.message)
for (const b of data) {
  const cm = b.curation_metadata ?? {}
  const j = cm.kid_judge_ai ?? cm.kid_judge_quality ?? cm.kid_judge ?? null
  if (b.age_band === 'kids' && j?.agree === 'kids') continue
  const pages = (b.illustrations ?? []).map((i) => (i.alt ?? '').trim())
  console.log([b.id.slice(0, 8), b.status, b.source, b.age_band, 'judge=' + JSON.stringify(j?.agree ?? (j ? Object.keys(j) : null)), 'lic=' + playLicenseOk(b.license), 'rights=' + (cm.rights?.candidate_verdict?.verdict ?? 'none'), 'att=' + !!cm.attribution?.text, 'wc' + b.word_count, 'pg' + pages.length + '/' + pages.filter(Boolean).length, b.title].join(' '))
}
