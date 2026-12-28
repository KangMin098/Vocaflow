// scripts/play/friends-scenes-from-story.mjs
// 62차 6 — PLAY_WORD_FRIENDS_STORY.md(§1 이야기 대본)에서 장면 자리 42개(섬 여는 6 · 레벨 만남 30 · 섬 마침 6)를 뽑아
// apps/web/src/lib/play-world/friends/scenes.json 을 만든다. 이미 채운 media 는 그대로 둔다(재실행 안전).
// 아이 화면용 영어 대사만 싣는다(`[EN <자리>] 말하는 이: "..."`). 「틀」 줄(아이 글 자리)과 §3 주인공별 줄은 싣지 않는다.
// 쓰기: node scripts/play/friends-scenes-from-story.mjs        확인만: --check (다르면 exit 1)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const storyPath = join(root, 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORY.md')
const outPath = join(root, 'apps/web/src/lib/play-world/friends/scenes.json')

const text = readFileSync(storyPath, 'utf8').replace(/\r\n/g, '\n')
const start = text.indexOf('## 1. 이야기 대본'), end = text.indexOf('## 2. 보호자용 줄거리')
const body = text.slice(start, end)

const lines = new Map()
for (const m of body.matchAll(/\[EN (i[1-6]-(?:open|close|l[1-5]))\] ([^:`]+): "([^"]+)"/g)) {
  const [, slot, speaker, line] = m
  if (speaker.trim() === '틀' || /[ㄱ-ㆎ가-힣]/.test(speaker + line)) continue
  if (!lines.has(slot)) lines.set(slot, [])
  lines.get(slot).push({ speaker: speaker.trim(), text: line.trim() })
}

const old = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : { scenes: [] }
const media = new Map((old.scenes ?? []).filter(s => s.media).map(s => [s.id, s.media]))

const scenes = []
for (let island = 1; island <= 6; island++) {
  const row = (id, kind, level) => {
    const s = { id, kind, island, ...(level ? { level } : {}), lines: lines.get(id) ?? [] }
    if (media.has(id)) s.media = media.get(id)
    scenes.push(s)
  }
  row(`i${island}-open`, 'island-open')
  for (let l = 1; l <= 5; l++) row(`i${island}-l${l}`, 'level-finish', (island - 1) * 5 + l)
  row(`i${island}-close`, 'island-finish')
}

const out = JSON.stringify({ source: 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORY.md §1', scenes }, null, 2) + '\n'
if (process.argv.includes('--check')) {
  const same = existsSync(outPath) && readFileSync(outPath, 'utf8') === out
  console.log(same ? 'scenes.json up to date' : 'scenes.json differs')
  process.exit(same ? 0 : 1)
}
writeFileSync(outPath, out)
console.log(`scenes ${scenes.length} · with lines ${scenes.filter(s => s.lines.length).length} · with media ${media.size}`)
