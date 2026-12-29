// scripts/lcp/sourcing/runs/20261228-play-r32-gdl/drive.mts
// 32차(12-27 23:05 조율 1) — 열린 바다 단계 4 를 40권 이상 · 단계 1 을 70 쪽으로: ASB 서버가 연결을 받지 않아(시간 초과 반복)
//   같은 권리 판정 기준(카탈로그 책별 rights.verdict pass · 삽화 제외 아님 · 대표 판 · 라이브러리 미보유 · 같은 제목 미보유)의 GDL 책을 들인다.
//   원천 Level = GDL content API 의 topic 「Level N」(2026-12-28 받은 목록) → openSeaStageFromSourceLevel('gdl', N).
//   골라 낸 기준: 이야기 책 · 카탈로그 cautions 없음 · 연극 대본·종교·명절·결혼·유령·무거운 주제·중복 판 뺌.
// 실행(저장소 뿌리): node --env-file=apps/web/.env.local --tls-max-v1.2 <tsx> scripts/lcp/sourcing/runs/20261228-play-r32-gdl/drive.mts <a|b|c|d>
//   → request.in.json · request.mjs plan(카탈로그 질의만 · 외부 호출 0) · selection.json. 적재는 request.mjs commit --dir (dry-run 먼저).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { openSeaStageFromSourceLevel } from '../../../../../apps/web/src/lib/play-factory/open-sea-stage.ts'

const L4 = ['a-message-in-the-envelope', 'little-spirits-journey', 'goat-the-false-king', 'nonkungu-and-the-imbulu', 'real-heroes']
const L5 = ['play-me-the-harmonica', 'the-cave-of-fireflies', 'the-silly-chicken', 'door-in-the-woods', 'the-new-neighbor', 'the-mouse-with-hats', 'mod-the-toad', 'the-golden-pig', 'the-blind-termites', 'look-closer', 'saving-the-moon', 'the-caterpillars-friend', 'the-journey-home', 'friends-from-another-world', 'the-magic-horse', 'mcgaiver-the-galactic-taxi-driver']
const L1 = ['helping-bird', 'half-for-you-half-for-me', 'tractor-gets-help', 'little-pig-shows-off', 'donkey-and-ox', 'tata-and-titi', 'cat-dog-and-the-rain', 'superhero-day', 'where-are-the-fruits', 'i-can-climb', 'my-garden', 'why-dont-they-sprout', 'the-visitors', 'crab-and-fish-are-friends', 'who-can-fly-without-wings', 'putu-and-gutu', 'a-sweet-apple', 'who-can-help-me', 'too-big-too-small', 'chunu-and-munu-read', 'my-pets', 'spider-spider', 'sani-and-suri', 'a-little-monkey-and-a-fish', 'bobo-gets-ready', 'the-peacock-who-wished-to-fly', 'i-am-not-scared-of-the-rain', 'the-lost-duckling', 'little-chick-and-little-duck', 'the-three-little-kittens', 'missing-a-friend', 'the-new-boy', 'wild-cat-wild-cat', 'one-big-cake', 'if-animals-could-dance', 'thambus-kite', 'grandmas-soup', 'can-i-eat-the-mango', 'the-observant-little-snake', 'puppys-story', 'poki-pig', 'who-will-help-me', 'the-rooster-and-the-sun', 'naughty-millipede']
const EVERY = [...L4.map((id) => ({ id, lv: 4 })), ...L5.map((id) => ({ id, lv: 5 })), ...L1.map((id) => ({ id, lv: 1 }))]
// request.mjs 는 count 1~20 — 20권씩 묶음 a·b·c·d(인자) · 묶음마다 하위 폴더.
const letter = process.argv[2] ?? 'a'
const bi = 'abcd'.indexOf(letter)
if (bi < 0) throw new Error('묶음 a|b|c|d')
const ALL = EVERY.slice(bi * 20, bi * 20 + 20)
const ids = new Set(ALL.map((b) => b.id))
const DIR = `scripts/lcp/sourcing/runs/20261228-play-r32-gdl/${letter}/`
mkdirSync(DIR, { recursive: true })

const db = createClient(process.env['NEXT_PUBLIC_SUPABASE_URL']!, process.env['SUPABASE_SERVICE_ROLE_KEY']!)
const rows: Array<{ source_id: string; title: string }> = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_seed_catalog').select('source_id,title').eq('source', 'gdl').range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...data)
  if (data.length < 1000) break
}
const keep = new Set(rows.filter((r) => ids.has(r.source_id)).map((r) => r.title.toLowerCase()))
const titles = rows.filter((r) => !ids.has(r.source_id) && !keep.has(r.title.toLowerCase())).map((r) => r.title)
const tmpl = JSON.parse(readFileSync('scripts/lcp/sourcing/runs/20261217-open-stage123-african_storybook-a/request.json', 'utf8'))
const req = {
  ...tmpl,
  utterance: `Play 32차 — 열린 바다 단계 4(GDL Level 4·5) · 단계 1(GDL Level 1) 새 책 묶음 ${letter} ${ALL.length}권(CC BY · 권리 판정 그대로 · ASB 서버 시간 초과로 GDL) — 2026-12-28`,
  count: ALL.length,
  sources: ['gdl'],
  exclude: { alreadyInLibrary: true, authors: [], titles },
}
writeFileSync(DIR + 'request.in.json', JSON.stringify(req, null, 2) + '\n')
// tsx 는 TSX_CLI(cli.mjs 경로)로 — pnpm dlx 는 이 워크트리에서 실패했다(12-28).
execFileSync(process.execPath, ['--tls-max-v1.2', process.env['TSX_CLI']!, 'scripts/lcp/sourcing/request.mjs', 'plan', '--request', DIR + 'request.in.json', '--out', DIR, '--refresh'], { stdio: 'inherit' })

const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const picks: unknown[] = []
const missing: string[] = []
for (const b of ALL) {
  const w = cand.ranked.find((x: { text_edition: { source: string; source_id: string } }) => x.text_edition.source === 'gdl' && String(x.text_edition.source_id) === b.id)
  if (!w) { missing.push(b.id); continue }
  const e = w.text_edition
  const stage = openSeaStageFromSourceLevel('gdl', b.lv)
  picks.push({
    key: w.key,
    why: `[32차 열린 바다 · GDL Level ${b.lv} → Play stage ${stage ?? '글 수로'}] ${w.appeal ?? e.title} · 카탈로그 책별 라이선스 판정 pass`,
    rights_basis: { author: w.author ?? e.author ?? 'GDL contributors', author_death_year: null, death_year_source_url: '', license: w.license ?? w.rights?.licenseClass, source_url: e.source_url },
    cautions: ['AI 선정(ai_review) — 사람 검수 아님', '아이 적합·쪽 그림 맞음은 꾸러미 단계에서 Claude 한 번 판정'],
  })
}
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks,
  runners_up: [
    ...missing.map((id) => ({ key: `gdl:${id}`, title: id, reason: '후보 풀에 없음(카탈로그 질의 결과 밖)' })),
    { key: 'magozwe|', title: 'Magozwe', reason: 'GDL Level 4 · 카탈로그 cautions 무거운 주제(죽음·자살·전쟁 등)' },
    { key: 'my hero is you|', title: 'My Hero is You', reason: 'GDL Level 4 · 다른 판과 중복(앞 GDL 묶음에서도 대표 판 아님으로 뺌)' },
    { key: 'the absent boy|', title: 'The Absent Boy', reason: 'GDL Level 5 · 카탈로그 cautions 무거운 주제' },
  ],
  override_reason: 'GDL 카탈로그에 인기 신호가 없어 점수가 동률 — 원천 Level(단계 4 = Level 4·5, 단계 1 = Level 1) 과 이야기 책 기준으로 골랐다.',
}, null, 2) + '\n')
console.log(`\n선정 ${picks.length} · 후보에 없음 ${missing.length} ${missing.join(' ')}`)
