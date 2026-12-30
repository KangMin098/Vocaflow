// scripts/play/sound/cast/cast-scope-friends.mjs
// 40차 06:50 ② 친구 서른의 한마디(ROSTER friends[].lines · 150줄)와 등대지기 영어 대사(STORY 의 `[EN …] <등대지기>: "…"`)를
// 섬의 이야기꾼 목소리로 임시 배정한 scope. 섬 1~3 → tier1(coral · 핍 말투). 섬 4~6 은 판정이 올 때까지 rows 에 넣지 않고 waiting 으로만 센다.
// 읽기만 한다(네트워크 없음 · 재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/sound/cast/cast-scope-friends.mjs <out.json>
import fs from 'node:fs'
const [out] = process.argv.slice(2)
if (!out) throw new Error('out 경로가 필요하다')
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const story = fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORY.md', 'utf8').replace(/\r\n/g, '\n')
const KEEPERS = { Tam: 1, Gus: 2, Wen: 3, Lok: 4, Zin: 5, Pem: 6 }
// 41차 ②: 목소리 정함(Codex 권고 · AI 판정) — 섬 4~5 tier2(ash) · 섬 6 tier3(ballad). --islands 1-3 이면 앞 판(40차)과 같다.
const UPTO = Number((process.argv.find((a) => a.startsWith('--upto=')) ?? '--upto=6').split('=')[1])
const ROLE = (island) => (island > UPTO ? null : island <= 3 ? 'tier1' : island <= 5 ? 'tier2' : 'tier3')
const rows = [], waiting = { friend: 0, keeper: 0, by_island: {} }
const add = (kind, island, key, text, who) => {
  const role = ROLE(island)
  if (!role) { waiting[kind]++; waiting.by_island[island] = (waiting.by_island[island] ?? 0) + 1; return }
  rows.push({ key, text, kind: 'sentence', role, island, group: kind, who, note: island <= 3 ? 'temporary — island narrator voice (40차)' : 'island narrator voice — Codex 권고(AI 판정 · 41차)' })
}
for (const f of roster.friends) f.lines.forEach((t, i) => add('friend', f.island, `friend/${f.name.toLowerCase()}/${i + 1}`, t, f.name))
const seen = new Set()
for (const m of story.matchAll(/\[EN (i(\d)-[a-z0-9]+)\] (\w+): "([^"]+)"/g)) {
  const [, at, isl, who, text] = m
  if (!(who in KEEPERS) || seen.has(`${who}|${text}`)) continue
  seen.add(`${who}|${text}`)
  add('keeper', Number(isl), `keeper/${who.toLowerCase()}/${at}/${seen.size}`, text, who)
}
const res = { made: '2026-12-29 41차 ②', voice_rule: '섬 1~3 tier1(coral) · 섬 4~5 tier2(ash) · 섬 6 tier3(ballad) — 섬의 이야기꾼 목소리', counts: { rows: rows.length, friend: rows.filter((r) => r.group === 'friend').length, keeper: rows.filter((r) => r.group === 'keeper').length, waiting }, rows }
fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n')
console.log(JSON.stringify(res.counts))
