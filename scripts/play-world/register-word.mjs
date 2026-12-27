#!/usr/bin/env node
// scripts/play-world/register-word.mjs — 등록표(motion/registry.json)에 낱말 장면을 한 줄씩 넣는다.
// 돌리기: node scripts/play-world/register-word.mjs <틀> <섬> <낱말…> [--pictures /kids/media/<섬 폴더>/pics] [--spec '{"gait":"walk","play":"jump","h":330}']
//   틀 = place · beast · ride · snack · wear · item · puppet(--spec '{"act":"lean"}' — 짓은 thing/puppet-scene.ts 의 ACTS). --pictures 가 없으면 그 수업이 그 낱말에 쓰는 그림을 쓴다. 이미 있는 낱말은 건너뛴다.
import { readFileSync, writeFileSync } from 'node:fs'
const file = new URL('../../apps/web/src/components/kids/papercut/motion/registry.json', import.meta.url), data = JSON.parse(readFileSync(file, 'utf8'))
const args = process.argv.slice(2), take = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1] }
const pictures = take('--pictures'), given = take('--spec'), [template, island, ...words] = args
const SPEC = { beast: { gait: 'walk', play: 'jump', h: 330 }, ride: { way: 'road', h: 330 }, wear: { on: 'body', x: 963, y: 1290, w: 900, z: 6.7 }, puppet: { act: 'sway' } }, MS = { place: 4200, beast: 4400, ride: 4200, snack: 4500, wear: 4000, item: 2500, puppet: 5000 }
if (!MS[template] || !/^[1-6]$/.test(island ?? '') || !words.length) { console.error('쓰는 법: register-word.mjs <place|beast|ride|snack|wear|item|puppet> <섬 1~6> <낱말…>'); process.exit(1) }
const have = new Set(data.entries.filter(e => e.kind === 'meaning').map(e => e.word)), spec = given ? JSON.parse(given) : SPEC[template], added = []
for (const word of words.map(w => w.toLowerCase())) {
  if (have.has(word)) { console.log(word, '이미 있다'); continue }
  have.add(word); added.push({ id: `${template}-${word}`, kind: 'meaning', island: +island, word, scene: 'slot', template, part: template === 'item' ? 'machine/MachineMoment#ItemMachine' : 'thing/ThingMoment#SlotWordScene', ms: MS[template], picture: pictures ? `${pictures.replace(/\/$/, '')}/${word}.webp` : 'word', rank: template === 'item' ? 4 : 3, ...(spec ? { spec } : {}) })
}
const at = data.entries.findLastIndex(e => e.kind === 'meaning') + 1; data.entries.splice(at, 0, ...added)
writeFileSync(file, `{\n  "version": ${data.version},\n  "entries": [\n${data.entries.map(e => '    ' + JSON.stringify(e)).join(',\n')}\n  ]\n}\n`)
console.log('넣은 낱말', added.length)
