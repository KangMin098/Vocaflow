// scripts/play/curation/runs/20261219-fill/drive.mts
// 2026-12-19 사용자 승인 (A) — 20261219-sourcing/plan.json approval_request 39권(primary)만 /book-source 경로로 적재.
// 원천별 plan → selection.json(scripts/lcp/sourcing/runs/20261219-play-fill-<asb-a|asb-b|gdl|lr>/). 목록 밖 책은 고르지 않는다.
// 형식은 20261217-play-s4info-asb/drive.mts 와 같다(다른 seed 제목을 exclude.titles 로 막아 후보를 승인 목록으로 좁힌다).
//   pnpm exec tsx --env-file=apps/web/.env.local scripts/play/curation/runs/20261219-fill/drive.mts <asb-a|asb-b|gdl|lr>
// 그다음: pnpm dlx tsx scripts/lcp/sourcing/request.mjs commit --dir <run> --commit → process.sh(reprocess-book --commit, 6초 간격)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const plan = JSON.parse(readFileSync('scripts/play/curation/runs/20261219-sourcing/plan.json', 'utf8'))
const primary = plan.candidates.filter((c: { tier: string }) => c.tier === 'primary') as { source: string; source_id: string; title: string; slot: string; source_level: number; stage_rule: number }[]
if (primary.length !== 39) throw new Error(`primary ${primary.length} ≠ 39`)
// 요청 명세 count 한도(1~20) 때문에 ASB 26권은 두 묶음(asb-a 앞 13 · asb-b 뒤 13)으로 나눈다.
const SRC: Record<string, string> = { 'asb-a': 'african_storybook', 'asb-b': 'african_storybook', gdl: 'gdl', lr: 'lets_read' }
const letter = process.argv[2] ?? 'asb-a'
const source = SRC[letter]
if (!source) throw new Error('asb-a | asb-b | gdl | lr')
// 권리 보류(받지 않음): 같은 작품의 다른 판이 CC BY-NC-SA — 원 출판처 표기 우선(plan.json side_findings 「GDL 라이선스 미러 충돌」).
const RIGHTS_HOLD: Record<string, string> = {
  'gdl:my-hero-is-you': '같은 작품(work key "my hero is you|")의 Let\'s Read 판 8c1b0998 · GDL 판 my-hero-is-you-how-kids-can-fight-covid-19 가 CC BY-NC-SA 4.0(시드 reject) — GDL ekitabu 판의 CC BY 표기만으로는 원 출판처 라이선스 근거 부족, 받지 않음',
}
const all = primary.filter((c) => c.source === source)
const held = all.filter((c) => RIGHTS_HOLD[`${source}:${c.source_id}`])
const mine = (letter === 'asb-a' ? all.slice(0, 13) : letter === 'asb-b' ? all.slice(13) : all).filter((c) => !held.includes(c))
const ids = new Set(mine.map((c) => String(c.source_id)))
const DIR = `scripts/lcp/sourcing/runs/20261219-play-fill-${letter}/`
mkdirSync(DIR, { recursive: true })

const db = createClient(process.env['NEXT_PUBLIC_SUPABASE_URL']!, process.env['SUPABASE_SERVICE_ROLE_KEY']!)
const rows: Array<{ source_id: string; title: string }> = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_seed_catalog').select('source_id,title').eq('source', source).range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...data)
  if (data.length < 1000) break
}
// 「… (Colour-in)」 같은 변형 판 제목은 작품 키가 같아 승인 책까지 막으므로 exclude 에서 뺀다(변형 판은 승인 목록 밖이라 선정 안 됨).
const base = (t: string) => t.toLowerCase().replace(/\\'/g, "'").replace(/\s*\([^)]*\)\s*$/, '').replace(/[^a-z0-9]+/g, ' ').trim()
const keep = new Set(rows.filter((r) => ids.has(String(r.source_id))).map((r) => base(r.title)))
const titles = rows.filter((r) => !ids.has(String(r.source_id)) && !keep.has(base(r.title))).map((r) => r.title)
const tmpl = JSON.parse(readFileSync('scripts/lcp/sourcing/runs/20261217-open-stage123-african_storybook-a/request.json', 'utf8'))
const req = {
  ...tmpl,
  utterance: `Play 500 선정표 빈 칸·4단계 보충 — 20261219-sourcing plan.json 승인 목록 ${source} ${mine.length}권 — 2026-12-19`,
  count: mine.length,
  sources: [source],
  exclude: { alreadyInLibrary: true, authors: [], titles },
}
writeFileSync(DIR + 'request.in.json', JSON.stringify(req, null, 2) + '\n')
execFileSync('pnpm', ['dlx', 'tsx', 'scripts/lcp/sourcing/request.mjs', 'plan', '--request', DIR + 'request.in.json', '--out', DIR, '--refresh'], { stdio: 'inherit', shell: true })

const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const picks: unknown[] = []
const missing: { id: string; title: string }[] = []
for (const c of mine) {
  const w = cand.ranked.find((x: { text_edition: { source: string; source_id: string } }) => x.text_edition.source === source && String(x.text_edition.source_id) === String(c.source_id))
  if (!w) { missing.push({ id: String(c.source_id), title: c.title }); continue }
  const e = w.text_edition
  picks.push({
    key: w.key,
    why: `[Play 500 보충 · ${c.slot} · 원천 수준 ${c.source_level} → stage ${c.stage_rule}] ${w.appeal ?? e.title} · 카탈로그 책별 라이선스 판정 pass`,
    rights_basis: { author: w.author ?? e.author ?? `${source} contributors`, author_death_year: null, death_year_source_url: '', license: w.license ?? w.rights?.licenseClass, source_url: e.source_url },
    cautions: ['AI 선정(ai_review) — 사람 검수 아님', '2026-12-19 사용자 승인 목록(20261219-sourcing plan.json approval_request) — 적재 뒤 그림·본문 직접 검토와 두 AI kids 판정 통과분만 선정표에 넣는다'],
  })
}
const reserve = plan.candidates.filter((c: { tier: string; source: string }) => c.tier !== 'primary' && c.source === source).slice(0, 3)
const runnersUp = [
  ...missing.map((m) => ({ key: `${source}:${m.id}`, title: m.title, reason: '후보 풀에 없음(권리·대표 판본·보유 조건)' })),
  ...held.map((c) => ({ key: `${source}:${c.source_id}`, title: c.title, reason: RIGHTS_HOLD[`${source}:${c.source_id}`] })),
  ...reserve.map((c: { source_id: string; title: string; tier: string }) => ({ key: `${source}:${c.source_id}`, title: c.title, reason: `plan.json ${c.tier} — 사용자 승인 목록(primary 39) 밖이라 받지 않음` })),
]
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks, runners_up: runnersUp, overrode_rank: true,
  override_reason: 'Play 500 선정표 빈 칸(4단계 이야기·STEM, 3단계 이야기)과 4단계 비율 보충 — 인기 순위 대신 사용자 승인 목록(plan.json primary)만 골랐다.',
}, null, 2) + '\n')
console.log(`\n묶음 ${letter}: 선정 ${picks.length} · 후보에 없음 ${missing.length} ${missing.map((m) => `${m.id}(${m.title})`).join(' ')}`)
