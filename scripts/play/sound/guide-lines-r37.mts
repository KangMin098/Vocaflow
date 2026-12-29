// scripts/play/sound/guide-lines-r37.mts
// 37차 19:15 조율 ① — 섬 1~6 코스의 활동 안내 소리(instructionAudio)를 모두 모아, 한국어 안내 대신 설
//   짧은 영어 한마디(활동 종류마다 한 줄 · 세 낱말 안쪽 · 섬 1 에서 배우는 말)를 붙인 표를 만든다. 읽기만.
//   표: 안내 경로 → { kind, ko(지금 글), en(새 한마디), clip } — clip = sha256("guide\n" + en) 앞 20자(openai-run-r37 과 같은 셈).
// 실행(통합 가지 apps/web 에서 — 코스 코드가 가장 새것): node <tsx> --conditions=react-server --tsconfig tsconfig.json <이 파일> <out.json> <inventory-out.json>
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildWordIsland } from '@/lib/play-content/word-island.draft'
import { buildSentenceIsland } from '@/lib/play-content/sentence-island.draft'
import { buildStoryIsland } from '@/lib/play-content/story-island.draft'

const [out, invOut] = process.argv.slice(2)
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
// 활동 종류 → 영어 한마디. 섬 1 낱말(listen · look · tap · say · find · match · pick · read · make · put · sing) 안에서, 세 낱말 안쪽.
const EN: Record<string, string> = {
  'listen': 'Listen and tap.', 'listen-find': 'Listen and find.', 'listen-move': 'Listen and move.', 'listen-order': 'Tap in order.',
  'word-find': 'Listen and find.', 'word-bingo': 'Listen and find.', 'picture-match': 'Listen and match.', 'picture-card': 'Look and tap.',
  'book': 'Look and listen.', 'chant': 'Clap and say.', 'repeat': 'Listen. Say it.', 'say-picture': 'Look. Say it.', 'say-frame': 'Say it.',
  'sound-compare': 'Same or different?', 'case-match': 'Find the pair.', 'initial': 'First letter?', 'final': 'Last letter?',
  'letter-tiles': 'Make the word.', 'missing-letter': 'Find the letter.', 'odd-one-out-initial': 'Odd one out.', 'odd-one-out-rime': 'Odd one out.',
  'read-match': 'Read and match.', 'read-pick': 'Read and pick.', 'rhyme-match': 'Find the rhyme.', 'sentence-blank': 'Fill it in.',
  'sentence-picture': 'Read and pick.', 'spell-pick': 'Pick the word.', 'word-change': 'Change one letter.', 'word-sort': 'Sort the words.',
  'trace': 'Trace the letter.', 'sight-pop': 'Listen and pop.', 'sentence-build': 'Make the sentence.', 'scene-order': 'Put in order.', 'retell': 'Look. Say it.', 'rewrite': 'Make the sentence.',
}
const manifests = { 1: buildIslandOne(), 2: buildLetterIsland(), 3: buildPhonicsIsland(), 4: buildWordIsland(), 5: buildSentenceIsland(), 6: buildStoryIsland() } as Record<number, { courses: { activities: { kind: string; instruction?: string; instructionAudio?: string }[] }[] }>
const rows = new Map<string, { path: string; kind: string; ko: string; islands: number[]; uses: number; en?: string }>()
for (const [island, m] of Object.entries(manifests)) for (const c of m.courses) for (const a of c.activities) {
  const p = a.instructionAudio
  if (!p || !/guide-|\/curriculum\//.test(p)) continue
  const r = rows.get(p) ?? { path: p, kind: a.kind, ko: a.instruction ?? '', islands: [], uses: 0 }
  if (!r.islands.includes(Number(island))) r.islands.push(Number(island))
  r.uses++
  rows.set(p, r)
}
const list = [...rows.values()].map((r) => {
  const key = (r.path.match(/guide-([a-z-]+)\.wav$/)?.[1] ?? r.kind)
  const en = EN[key] ?? EN[r.kind] ?? (key.startsWith('color-') ? `Find ${key.slice(6)}.` : undefined)
  return { ...r, key, en: en ?? null, clip: en ? sha(`guide\n${en}`).slice(0, 20) : null }
}).sort((a, b) => a.islands[0] - b.islands[0] || a.path.localeCompare(b.path))
const missing = list.filter((r) => !r.en)
const lines = [...new Set(list.filter((r) => r.en).map((r) => r.en!))]
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 37차 19:15 ① · 읽기만', rule: '한국어 안내 대신 영어 한마디 · 세 낱말 안쪽 · 섬 1 낱말', paths: list.length, lines: lines.length, missing: missing.map((m) => m.path), rows: list }, null, 1) + '\n')
fs.writeFileSync(invOut, JSON.stringify({ made: '37차 19:15 ① 안내 한마디', clips: lines.map((en) => ({ clip: sha(`guide\n${en}`).slice(0, 20), kind: 'guide', text: en, text_sha256: sha(en), group: 'guide-en' })) }, null, 1) + '\n')
console.log(JSON.stringify({ paths: list.length, lines: lines.length, missing: missing.map((m) => `${m.path} (${m.kind})`), by_island: [1, 2, 3, 4, 5, 6].map((i) => list.filter((r) => r.islands.includes(i)).length) }, null, 1))
