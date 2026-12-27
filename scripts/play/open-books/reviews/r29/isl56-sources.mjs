// scripts/play/open-books/reviews/r29/isl56-sources.mjs
// 섬 5·6 코스 소리 + 게시판 §64(D2 · 12-27) 놀이 녹음 23 → 한 목록 isl56-sources.json({ audio:[{id,path,lang,role,text}] }).
// 원본: 통합 가지 sentence-island · story-island missing-assets.json(읽기만). 바람 철길 셋은 섬 3 낱말 그대로라 넣지 않는다.
import fs from 'node:fs'
const APP = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration'
const read = (f) => JSON.parse(fs.readFileSync(`${APP}/${f}`, 'utf8'))
const audio = [...read('scripts/kids/sentence-island/missing-assets.json').audio, ...read('scripts/kids/story-island/missing-assets.json').audio]
const market = [['two-pears', 'I want two pears.'], ['more-pears', 'I want more pears.'], ['two-strawberries', 'I want two strawberries.'], ['more-strawberries', 'I want more strawberries.'], ['eleven', 'Eleven beans, please.'], ['twelve', 'Twelve beans, please.'], ['thirteen', 'Thirteen beans, please.']]
for (const [k, t] of market) audio.push({ id: `word-island-game-market-${k}`, path: `/kids/media/word-island/games/market-${k}.wav`, lang: 'en', role: 'book', text: t })
for (const v of ['give', 'show']) for (const o of ['letter', 'box']) for (const p of ['him', 'them']) {
  const V = v[0].toUpperCase() + v.slice(1)
  audio.push({ id: `sentence-island-game-post-${v}-${o}-to-${p}`, path: `/kids/media/sentence-island/games/post-${v}-${o}-to-${p}.wav`, lang: 'en', role: 'book', text: `${V} the ${o} to ${p}.` })
  audio.push({ id: `sentence-island-game-post-${v}-${p}-${o}`, path: `/kids/media/sentence-island/games/post-${v}-${p}-${o}.wav`, lang: 'en', role: 'book', text: `${V} ${p} the ${o}.` })
}
fs.writeFileSync(new URL('./isl56-sources.json', import.meta.url), JSON.stringify({ made_by: 'r29/isl56-sources.mjs', audio }, null, 1) + '\n')
console.log(audio.length)
