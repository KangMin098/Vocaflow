// scripts/play/own-stories/picture-packet.mts
// 섬 1 자체 이야기 새 본문(열리는 책 3차) — 글쓴이·검수자가 볼 그림 꾸러미를 저장소 밖(out-dir)에 만든다. 원본 그림은 건드리지 않는다.
//   words/<word>.png  : 섬 1 낱말마다 앱이 실제로 보여 주는 그림 칸(PLAY_WORDS picture — 4×4 시트에서 그 칸만 잘라 냄)
//   scenes/<id>-<n>.png : 극장 이야기 원화 아틀라스(2×2)를 장면 넷으로 자른 것 · 단원 그림책·해와 달 원화는 통째로
//   packet.json : 유닛별 낱말·그림 파일, 이야기별 장면 파일
// 실행(apps/web): node <tsx cli> --tsconfig tsconfig.json ../../scripts/play/own-stories/picture-packet.mts <out-dir>
// 읽기만(저장소) · 재실행 안전(덮어씀).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { PLAY_WORDS } from '../../../apps/web/src/lib/play-content/words'
import { ISLAND1_UNITS, knownThrough } from './known-ratio.mjs'

// sharp 는 apps/web 쪽에서 풀린다(이 스크립트는 apps/web 에서 실행)
const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const out = process.argv[2]
if (!out) throw new Error('사용: picture-packet.mts <out-dir>')
const PUB = path.resolve('public')
fs.mkdirSync(path.join(out, 'words'), { recursive: true })
fs.mkdirSync(path.join(out, 'scenes'), { recursive: true })

const bundle = JSON.parse(fs.readFileSync(path.resolve('../../scripts/kids/letter-island/letter-island-release.bundle.json'), 'utf8'))
const words: Record<string, string | null> = {}
for (const id of ISLAND1_UNITS) for (const w of bundle.units.find((u: { id: string }) => u.id === id)?.wordIds ?? []) {
  if (w in words) continue
  const pic = PLAY_WORDS[w]?.picture as { src: string; x: number; y: number; columns: number; rows: number } | undefined
  if (!pic) { words[w] = null; continue }
  const file = path.join(PUB, pic.src)
  if (!fs.existsSync(file)) { words[w] = null; continue }
  const img = sharp(file)
  const { width = 0, height = 0 } = await img.metadata()
  const cw = Math.floor(width / pic.columns), ch = Math.floor(height / pic.rows)
  const to = path.join(out, 'words', `${w}.png`)
  await sharp(file).extract({ left: pic.x * cw, top: pic.y * ch, width: cw, height: ch }).resize({ width: 384 }).png().toFile(to)
  words[w] = to
}

const atlas: Record<string, string> = { 'pip-picnic': 'kids/media/expansion/story-picnic.webp', 'pip-snack': 'kids/media/expansion/story-snack-v1.webp' }
const whole: Record<string, string> = { 'sun-moon-story': 'kids/media/sun-moon/story.png', 'curriculum-things': 'kids/media/curriculum/things.webp', 'curriculum-colors': 'kids/media/curriculum/colors.webp', 'curriculum-numbers': 'kids/media/curriculum/numbers.webp', 'curriculum-animals': 'kids/media/curriculum/animals.webp' }
const scenes: Record<string, string[]> = {}
for (const [id, rel] of Object.entries(atlas)) {
  const file = path.join(PUB, rel)
  if (!fs.existsSync(file)) { scenes[id] = []; continue }
  const { width = 0, height = 0 } = await sharp(file).metadata()
  const w = Math.floor(width / 2), h = Math.floor(height / 2)
  scenes[id] = []
  for (let n = 0; n < 4; n++) {
    const to = path.join(out, 'scenes', `${id}-${n + 1}.png`)
    await sharp(file).extract({ left: (n % 2) * w, top: Math.floor(n / 2) * h, width: w, height: h }).resize({ width: 768 }).png().toFile(to)
    scenes[id].push(to)
  }
}
for (const [id, rel] of Object.entries(whole)) {
  const file = path.join(PUB, rel)
  if (!fs.existsSync(file)) { scenes[id] = []; continue }
  const to = path.join(out, 'scenes', `${id}.png`)
  await sharp(file).resize({ width: 1024, withoutEnlargement: true }).png().toFile(to)
  scenes[id] = [to]
}

const units = ISLAND1_UNITS.map((id) => ({ unit: id, words: bundle.units.find((u: { id: string }) => u.id === id)?.wordIds ?? [], known_through: [...knownThrough(id)].sort() }))
fs.writeFileSync(path.join(out, 'packet.json'), JSON.stringify({ made_at: new Date().toISOString(), words, scenes, units }, null, 1))
console.log(JSON.stringify({ words: Object.keys(words).length, missing: Object.entries(words).filter(([, v]) => !v).map(([k]) => k), scenes: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, v.length])) }))
