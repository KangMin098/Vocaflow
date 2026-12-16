// scripts/lcp/sourcing/runs/20261217-play-s4info-asb/drive.mts
// Play stage 4 정보·STEM 보강 — 원천별 plan → selection.json (묶음: asb · gdl · lr · bd).
//   pnpm exec tsx --env-file=apps/web/.env.local scripts/lcp/sourcing/runs/20261217-play-s4info-asb/drive.mts <asb|gdl|lr|bd>
// 후보 = library_seed_catalog rights=pass · 대표 판본 · 미보유 · 같은 제목 library_books 없음 · 원천 수준 stage 4
//   (ASB Level 5 · GDL Level 4 · Let's Read 4/5 · Book Dash 는 낱말 수 기준 — 적재 뒤 확인). 이야기·민담 제외, 정보·STEM 만.
// 중복 판: Share it Fair(ASB 채택·GDL 제외) · The Cat in the Ghat(Let's Read 채택·GDL 제외) · Jungle Brew/Long Live Friendship(>2,000단어 제외).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const SETS: Record<string, { source: string; ids: string[]; note: string }> = {
  asb: { source: 'african_storybook', note: 'ASB Level 5 → Play stage 4', ids: ['21453', '47073', '49411', '37129', '15732', '19183', '2549', '19285', '53218', '32606', '16510', '22194', '21452', '36038', '36026'] },
  gdl: { source: 'gdl', note: 'GDL Level 4 → Play stage 4', ids: ['turtle-story', 'the-dollhouse'] },
  lr: { source: 'lets_read', note: "Let's Read Level 4/5 → Play stage 4", ids: ['a501558d-e131-40e8-b422-41a3689dd138', 'b99d9212-a223-454f-9ebc-5a1a1b1b986e'] },
  bd: { source: 'book_dash', note: 'Book Dash 인물·환경 정보책 — 단계는 적재 뒤 낱말 수', ids: ['together-were-strong', 'singing-the-truth', 'miss-helens-magical-world', 'whats-happened-to-our-water'] },
}
const letter = process.argv[2] ?? 'asb'
const set = SETS[letter]
const ids = new Set(set.ids)
const DIR = `scripts/lcp/sourcing/runs/20261217-play-s4info-${letter}/`
mkdirSync(DIR, { recursive: true })

const db = createClient(process.env['NEXT_PUBLIC_SUPABASE_URL']!, process.env['SUPABASE_SERVICE_ROLE_KEY']!)
const rows: Array<{ source_id: string; title: string }> = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_seed_catalog').select('source_id,title').eq('source', set.source).range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...data)
  if (data.length < 1000) break
}
const keep = new Set(rows.filter((r) => ids.has(r.source_id)).map((r) => r.title.toLowerCase()))
const titles = rows.filter((r) => !ids.has(r.source_id) && !keep.has(r.title.toLowerCase())).map((r) => r.title)
const tmpl = JSON.parse(readFileSync('scripts/lcp/sourcing/runs/20261217-open-stage123-african_storybook-a/request.json', 'utf8'))
const req = {
  ...tmpl,
  utterance: `Play stage 4 정보·STEM 그림책 보강 묶음 ${letter}(${set.note}) — 2026-12-17`,
  count: set.ids.length,
  sources: [set.source],
  exclude: { alreadyInLibrary: true, authors: [], titles },
}
writeFileSync(DIR + 'request.in.json', JSON.stringify(req, null, 2) + '\n')
execFileSync('pnpm', ['dlx', 'tsx', 'scripts/lcp/sourcing/request.mjs', 'plan', '--request', DIR + 'request.in.json', '--out', DIR, '--refresh'], { stdio: 'inherit', shell: true })

const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const picks: unknown[] = []
const missing: string[] = []
for (const id of set.ids) {
  const w = cand.ranked.find((x: { text_edition: { source: string; source_id: string } }) => x.text_edition.source === set.source && String(x.text_edition.source_id) === id)
  if (!w) { missing.push(id); continue }
  const e = w.text_edition
  picks.push({
    key: w.key,
    why: `[정보·STEM · ${set.note}] ${w.appeal ?? e.title} · 카탈로그 책별 라이선스 판정 pass`,
    rights_basis: { author: w.author ?? e.author ?? `${set.source} contributors`, author_death_year: null, death_year_source_url: '', license: w.license ?? w.rights?.licenseClass, source_url: e.source_url },
    cautions: ['AI 선정(ai_review) — 사람 검수 아님', 'Play 500 stage 4 정보책 9권 보강 — 이야기·민담 제외'],
  })
}
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks, runners_up: missing.map((id) => ({ key: `${set.source}:${id}`, title: id, reason: '후보 풀에 없음(권리·대표 판본·보유 조건)' })), overrode_rank: true,
  override_reason: 'Play 500 선정표의 stage 4 정보책이 9권뿐 — 인기 순위 대신 원천 수준 stage 4 · 정보·STEM 내용만 골랐다(이야기·민담·2,000단어 초과 제외).',
}, null, 2) + '\n')
console.log(`\n묶음 ${letter}: 선정 ${picks.length} · 후보에 없음 ${missing.length} ${missing.join(' ')}`)
