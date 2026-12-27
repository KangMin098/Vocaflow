// scripts/play/own-stories/picture-packet-isl5-6.mts
// 29차(2026-12-27) — 섬 5·6 유닛 맞춤 이야기 글쓴이·검수자가 볼 그림 꾸러미(저장소 밖 out-dir). picture-packet-isl4.mts 와 같은 방식, 통합 가지 그림.
//   words/<word>.png : 섬 6 끝까지 배운 낱말 가운데 앱이 실제로 보여 주는 그림 칸(시트 webp 의 한 칸)이 있고 그 시트 파일이 디스크에 있는 것.
//     차례: 섬 3 phonicsIslandWordArt · 섬 2 letterIslandWordArt · 섬 1 PLAY_WORDS · 섬 4 WORD_ISLAND_ART_ORDER(words-NN.webp · 29차 섬 4 꾸러미 뒤에 161 그림이 들어왔다)
//     · 섬 5 SENTENCE_ISLAND_ART_ORDER · 섬 6 STORY_ISLAND_ART_ORDER.
//   빈 칸(거의 한 색인 칸)은 null 로 둔다(blank_cells 로 출력 · 그 PNG 는 지운다).
//   섬 5·6 그림(public/kids/media/sentence-island · story-island)은 아직 없다(build-status.json: 그림 163 · 459 모두 없음) → 시트 파일이 없어 null 이 되고,
//   섬 5·6 새 낱말은 그림 없이(생각·마음 말로) 쓴다. 그림이 들어오면 다시 돌리면 자동으로 잡힌다.
// 실행(Vocaflow-play-integration/apps/web): node <tsx cli> --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/picture-packet-isl5-6.mts <out-dir>
// 읽기만(저장소) · 재실행 안전(덮어씀).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { PLAY_WORDS } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/words'
import { letterIslandWordArt } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/letter-island'
import { phonicsIslandWordArt } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/phonics-island'
import { WORD_ISLAND_ART_ORDER, WORD_ISLAND_MEDIA } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/word-island.draft'
import { SENTENCE_ISLAND_ART_ORDER, SENTENCE_ISLAND_MEDIA } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/sentence-island.draft'
import { STORY_ISLAND_ART_ORDER, STORY_ISLAND_MEDIA } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/story-island.draft'

type Cell = { src: string; x: number; y: number; columns: number; rows: number }
const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const out = process.argv[2]
if (!out) throw new Error('사용: picture-packet-isl5-6.mts <out-dir>')
const PUB = path.resolve('public')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl5-6.json'), 'utf8')) as { units: { island: number; unitInIsland: number; unit: string; title: string; frame: string | null; new_words: string[]; learned_through: string[] }[] }
fs.mkdirSync(path.join(out, 'words'), { recursive: true })
const all = [...new Set(S.units.at(-1)!.learned_through)]
// 초안의 그림 칸 공식과 같다(16칸 4×4 시트 words-NN.webp · 유닛 순 그림 받을 낱말 차례).
const sheet = (order: readonly string[], media: string): Record<string, Cell> => Object.fromEntries(order.map((w, i) => [w, { src: `${media}/words-${String(Math.floor(i / 16) + 1).padStart(2, '0')}.webp`, x: i % 4, y: Math.floor((i % 16) / 4), columns: 4, rows: 4 }]))
const SOURCES: [string, Record<string, unknown>][] = [
  ['phonics-island', phonicsIslandWordArt() as Record<string, unknown>],
  ['letter-island', letterIslandWordArt() as Record<string, unknown>],
  ['island-one', Object.fromEntries(Object.entries(PLAY_WORDS).filter(([, v]) => v.picture).map(([k, v]) => [k, v.picture]))],
  ['word-island', sheet(WORD_ISLAND_ART_ORDER, WORD_ISLAND_MEDIA)],
  ['sentence-island', sheet(SENTENCE_ISLAND_ART_ORDER, SENTENCE_ISLAND_MEDIA)],
  ['story-island', sheet(STORY_ISLAND_ART_ORDER, STORY_ISLAND_MEDIA)],
]
const words: Record<string, string | null> = {}
const from: Record<string, string> = {}
const noFile: Record<string, number> = {}
const blank: string[] = []
for (const w of all) {
  words[w] = null
  for (const [name, art] of SOURCES) {
    const pic = art[w] as Cell | undefined
    if (!pic) continue
    const file = path.join(PUB, pic.src)
    if (!fs.existsSync(file)) { noFile[name] = (noFile[name] ?? 0) + 1; continue }
    const { width = 0, height = 0 } = await sharp(file).metadata()
    const cw = Math.floor(width / pic.columns), ch = Math.floor(height / pic.rows)
    const to = path.join(out, 'words', `${w}.png`)
    await sharp(file).extract({ left: pic.x * cw, top: pic.y * ch, width: cw, height: ch }).resize({ width: 384 }).png().toFile(to)
    // 빈 칸(시트에 그림이 없는 자리 — 거의 한 색)은 그림 없음으로 둔다(29차: 섬 3 cook 칸이 흰 칸이었다).
    const { channels } = await sharp(to).stats()
    if (Math.max(...channels.slice(0, 3).map((c) => c.stdev)) < 4) { blank.push(w); fs.rmSync(to); continue }
    words[w] = to
    from[w] = name
    break
  }
}
const units = S.units.map((u) => ({ island: u.island, unitInIsland: u.unitInIsland, unit: u.unit, title: u.title, frame: u.frame, new_words: u.new_words, new_with_picture: u.new_words.filter((w) => words[w]) }))
const bySource = Object.values(from).reduce<Record<string, number>>((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {})
fs.writeFileSync(path.join(out, 'packet.json'), JSON.stringify({ words, from, scenes: {}, units }, null, 1))
console.log(JSON.stringify({ words: all.length, with_picture: Object.values(words).filter(Boolean).length, by_source: bySource, sheet_missing: noFile, blank_cells: blank, island56_new_with_picture: units.reduce((a, u) => a + u.new_with_picture.length, 0) }))
