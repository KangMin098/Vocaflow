// scripts/play/own-stories/picture-packet-isl4.mts
// 29차(2026-12-27) — 섬 4 유닛 맞춤 이야기 글쓴이·검수자가 볼 그림 꾸러미(저장소 밖 out-dir). picture-packet-isl3.mts 와 같은 방식, 통합 가지 그림.
//   words/<word>.png : 섬 4 끝까지 배운 낱말 가운데 앱이 실제로 보여 주는 그림 칸이 있는 것 — 섬 1 PLAY_WORDS · 섬 2 letterIslandWordArt · 섬 3 phonicsIslandWordArt.
//   섬 4 그림(word-island/pics)은 아직 없다 → 섬 4 새 낱말은 그림 없이(생각·마음 말로) 쓴다.
// 실행(Vocaflow-play-integration/apps/web): node <tsx cli> --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/picture-packet-isl4.mts <out-dir>
// 읽기만(저장소) · 재실행 안전(덮어씀).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { PLAY_WORDS } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/words'
import { letterIslandWordArt } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/letter-island'
import { phonicsIslandWordArt } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/phonics-island'

const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const out = process.argv[2]
if (!out) throw new Error('사용: picture-packet-isl4.mts <out-dir>')
const PUB = path.resolve('public')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl4.json'), 'utf8')) as { units: { unitInIsland: number; unit: string; title: string; new_words: string[]; learned_through: string[] }[] }
fs.mkdirSync(path.join(out, 'words'), { recursive: true })
const all = [...new Set(S.units.at(-1)!.learned_through)]
const art3 = phonicsIslandWordArt() as Record<string, unknown>
const art2 = letterIslandWordArt() as Record<string, unknown>
const words: Record<string, string | null> = {}
const from: Record<string, string> = {}
for (const w of all) {
  const pic = (art3[w] ?? art2[w] ?? PLAY_WORDS[w]?.picture) as { src: string; x: number; y: number; columns: number; rows: number } | undefined
  if (!pic) { words[w] = null; continue }
  const file = path.join(PUB, pic.src)
  if (!fs.existsSync(file)) { words[w] = null; continue }
  const { width = 0, height = 0 } = await sharp(file).metadata()
  const cw = Math.floor(width / pic.columns), ch = Math.floor(height / pic.rows)
  const to = path.join(out, 'words', `${w}.png`)
  await sharp(file).extract({ left: pic.x * cw, top: pic.y * ch, width: cw, height: ch }).resize({ width: 384 }).png().toFile(to)
  words[w] = to
  from[w] = art3[w] ? 'phonics-island' : art2[w] ? 'letter-island' : 'island-one'
}
const units = S.units.map((u) => ({ unitInIsland: u.unitInIsland, unit: u.unit, title: u.title, new_words: u.new_words }))
fs.writeFileSync(path.join(out, 'packet.json'), JSON.stringify({ words, from, scenes: {}, units }, null, 1))
console.log(JSON.stringify({ words: all.length, with_picture: Object.values(words).filter(Boolean).length }))
