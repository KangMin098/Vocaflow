// scripts/lcp/sourcing/runs/20261217-play500-gdl-a/drive.mts
// Play 500권 — GDL 몫 최대 60권을 묶음(a 12 · b,c 20 · d 나머지)으로 plan → selection.json 작성.
//   pnpm exec tsx --env-file=apps/web/.env.local scripts/lcp/sourcing/runs/20261217-play500-gdl-a/drive.mts <a|b|c|d|e>
// GDL 카탈로그에는 인기 신호가 없다(popularity 0행) — 순위 대신 slate 12 → Level 3–4 STEM·정보 → 이야기(md5 고정 순서).
// 묶음 밖 적격 제목은 request.exclude.titles 로 빼서 후보 풀에 정확히 그 20권만 남긴다.
// 제외: sister-sister-why-dont-things-fall-up · my-hero-is-you — 후보 풀에 없음(대표 판본 아님/중복 판).
// Play 단계 = openSeaStageFromSourceLevel('gdl', Level) (apps/web/src/lib/play-factory/open-sea-stage.ts).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { openSeaStageFromSourceLevel } from '../../../../../apps/web/src/lib/play-factory/open-sea-stage.ts'

const LIST =
  'i-am-not-afraid|0|T,peters-peanuts|1|S,keeping-clean|1|S,leaves|1|S,we-are-all-nepali|1|S,coding-is-everywhere|4|S,creatures-of-old|4|S,kakapo-wants-to-fly|4|S,lost-in-the-internet|4|S,the-journalist|4|S,under-the-invisibility-cloak|4|S,sister-sister-why-is-the-sky-so-blue|4|S,how-hen-got-her-cluck|4|S,gul-in-space|4|S,sister-sister-where-does-the-sun-go-at-night|4|S,the-golden-bird|4|S,animal-hide-and-seek|4|S,a-walk-among-trees|4|S,a-quest-to-find-the-sun|4|S,big-eyed-bee|3|S,the-jealous-cloud|3|S,brave-bird|3|S,why-wont-it-come-loose|3|S,sister-where-does-the-sun-go-at-night|3|S,counting-on-moru|3|S,why-hippos-have-no-hair|3|S,we-are-all-animals|3|S,count-your-chickens|3|S,3-earth-tales|3|S,how-heavy-is-heavy|3|S,the-white-elephant|3|S,i-love-my-planet|3|S,tara-finds-her-stars|3|S,why-do-bees-buzz|3|S,how-did-the-rat-snake-lose-its-poison|3|S,the-moon-and-the-cap|3|S,the-brave-little-bird|3|S,thembi-and-the-singing-tree|3|S,my-friends-palm-plantation|4|T,the-auto-that-flew|4|T,tine-and-the-faraway-mountain|4|T,the-hares-story|4|T,the-boy-without-a-name|4|T,the-humanitarian|4|T,sour-fruits-sweet-friends|3|T,clingy-the-virus|3|T,dolly-and-her-little-red-umbrella|3|T,clock|3|T,the-greedy-little-octopus|3|T,the-beard-of-young-goad|3|T,stage-fright|3|T,nawawala-si-pluto|3|T,is-this-my-home|3|T,muttu-and-the-big-peanut|3|T,garden-of-medicines|3|T,devi-and-bonda|3|T'
const ALL = LIST.split(',').map((s) => { const [id, lv, k] = s.split('|'); return { id, lv: Number(lv), stem: k === 'S' } })
// 묶음 a = 조정자 slate 의 GDL 미보유 12행 중 11(i-am-not-afraid-2 → 대표 판 i-am-not-afraid · Makeba 는 대표 판이 book_dash 라 제외) · b~d = GDL Level 3–4, 정보·STEM 먼저(총 60 상한)
const letter = process.argv[2] ?? 'a'
const bi = 'abcde'.indexOf(letter)
const BATCH = bi === 0 ? ALL.slice(0, 11) : ALL.slice(11 + (bi - 1) * 20, 11 + bi * 20)
const ids = new Set(BATCH.map((b) => b.id))
const DIR = `scripts/lcp/sourcing/runs/20261217-play500-gdl-${letter}/`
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
// 같은 제목의 다른 판(예: i-am-not-afraid / -2)을 빼려다 선정 판까지 빠지지 않게 선정 제목은 제외 목록에 넣지 않는다
const titles = rows.filter((r) => !ids.has(r.source_id) && !keep.has(r.title.toLowerCase())).map((r) => r.title)
const tmpl = JSON.parse(readFileSync('scripts/lcp/sourcing/runs/20261217-open-stage123-african_storybook-a/request.json', 'utf8'))
const req = {
  ...tmpl,
  utterance: `Play 500권 — GDL 영어 CC BY/BY-SA 그림책 묶음 ${letter}(20권 · 과학·자연 우선 + 이야기 · 원천 Level → Play 단계) — 2026-12-17`,
  count: BATCH.length,
  sources: ['gdl'],
  exclude: { alreadyInLibrary: true, authors: [], titles },
}
writeFileSync(DIR + 'request.in.json', JSON.stringify(req, null, 2) + '\n')
execFileSync('pnpm', ['dlx', 'tsx', 'scripts/lcp/sourcing/request.mjs', 'plan', '--request', DIR + 'request.in.json', '--out', DIR, '--refresh'], { stdio: 'inherit', shell: true })

const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const picks: unknown[] = []
const missing: string[] = []
for (const b of BATCH) {
  const w = cand.ranked.find((x: { text_edition: { source: string; source_id: string } }) => x.text_edition.source === 'gdl' && String(x.text_edition.source_id) === b.id)
  if (!w) { missing.push(b.id); continue }
  const e = w.text_edition
  const stage = openSeaStageFromSourceLevel('gdl', b.lv)
  picks.push({
    key: w.key,
    why: `[${b.stem ? 'STEM·자연' : '이야기'} · GDL Level ${b.lv} → Play stage ${stage}] ${w.appeal ?? e.title} · 카탈로그 책별 라이선스 판정 pass`,
    rights_basis: { author: w.author ?? e.author ?? 'GDL contributors', author_death_year: null, death_year_source_url: '', license: w.license ?? w.rights?.licenseClass, source_url: e.source_url },
    cautions: ['AI 선정(ai_review) — 사람 검수 아님', 'GDL 카탈로그 인기 신호 없음 — 인기 순위가 아닌 slate·STEM 우선 선정'],
  })
}
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks, runners_up: [{ key: 'singing the truth|', title: 'Singing the Truth: The Story of Miriam Makeba', reason: '대표 판본이 book_dash(다른 담당 소스) — GDL 판(primary=false)은 넣지 않는다' }, ...missing.map((id) => ({ key: 'gdl:' + id, title: id, reason: '후보 풀에 없음(권리·대표 판본·보유 조건)' })), { key: 'gdl:level-1-2', title: 'GDL Level 1–2 적격 행', reason: '조정자 지시 — slate 뒤에는 stage 3–4 만, 60권 상한' }], overrode_rank: true,
  override_reason: 'GDL 카탈로그에 인기 신호가 없어(popularity 0행) 점수가 동률 — 조정자 slate(GDL 미보유 12) 먼저, 이어 Level 3–4 STEM·정보 우선 이야기 순으로 60권 상한까지 묶음으로 나눴다.',
}, null, 2) + '\n')
console.log(`\n묶음 ${letter}: 선정 ${picks.length} · 후보에 없음 ${missing.length} ${missing.join(' ')}`)
