// scripts/play/own-stories/picture-packet-isl3.mts
// 열리는 책 12차 §1 — 섬 3 유닛 맞춤 이야기 글쓴이·검수자가 볼 그림 꾸러미(저장소 밖 out-dir). 원본 그림은 건드리지 않는다(새 그림 0).
//   words/<word>.png : 섬 1~3 낱말마다 앱이 실제로 보여 주는 그림 칸 — 섬 1 PLAY_WORDS · 섬 2 letterIslandWordArt · 섬 3 phonicsIslandWordArt(4×4 시트에서 그 칸만)
//   packet.json      : words[<낱말>] = 파일(그림 없으면 null) · from[<낱말>] = 어느 섬 그림 · units[] = 섬 3 유닛별 새 낱말
// 실행(Vocaflow-play-method/apps/web): node <tsx cli> --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/picture-packet-isl3.mts <out-dir>
// 읽기만(저장소) · 재실행 안전(덮어씀).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { PLAY_WORDS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/words'
import { letterIslandWordArt } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/letter-island'
import { phonicsIslandWordArt } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/phonics-island'

const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const out = process.argv[2]
if (!out) throw new Error('사용: picture-packet-isl3.mts <out-dir>')
const PUB = path.resolve('public')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl23.json'), 'utf8')) as { units: { island: number; unitInIsland: number; unit: string; title: string; new_words: string[]; learned_through: string[] }[] }
fs.mkdirSync(path.join(out, 'words'), { recursive: true })
const isl3 = S.units.filter((u) => u.island === 3)
const all = [...new Set(isl3.at(-1)!.learned_through)]
const art3 = phonicsIslandWordArt()
const art2 = letterIslandWordArt()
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
const units = isl3.map((u) => ({ unitInIsland: u.unitInIsland, unit: u.unit, title: u.title, new_words: u.new_words }))
fs.writeFileSync(path.join(out, 'packet.json'), JSON.stringify({ words, from, scenes: {}, units }, null, 1))
console.log(JSON.stringify({ words: all.length, with_picture: Object.values(words).filter(Boolean).length, missing: Object.entries(words).filter(([, v]) => !v).map(([k]) => k) }))
