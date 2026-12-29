// scripts/play/friends-scenes-from-story.mjs
// 62차 6 · 63차 5 — 말벗 장면 자리 42개(섬 여는 6 · 레벨 만남 30 · 섬 마침 6)를 스토리보드
// docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORYBOARD.json(42 장면 · 173 컷)에서 뽑아
// apps/web/src/lib/play-world/friends/scenes.json 을 만든다. 아이 화면용 영어 대사만 싣는다(한국어 줄 · 빈 줄은 버린다).
// media: 이미 채운 값은 그대로 두고(재실행 안전), 없으면 public/kids/friends-scenes/<id>.mp4 · <id>.webp 가 실제로 있을 때만 채운다.
// 파일이 없으면 media 가 없다 → 그 장면은 뜨지 않는다.
// 쓰기: node scripts/play/friends-scenes-from-story.mjs        확인만: --check (다르면 exit 1)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const boardPath = join(root, 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORYBOARD.json')
const outPath = join(root, 'apps/web/src/lib/play-world/friends/scenes.json')
const publicDir = join(root, 'apps/web/public')
const HANGUL = /[ㄱ-ㆎ가-힣]/
const KIND = { open: 'island-open', meet: 'level-finish', close: 'island-finish' }

const board = JSON.parse(readFileSync(boardPath, 'utf8'))
const old = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : { scenes: [] }
const kept = new Map((old.scenes ?? []).filter(s => s.media).map(s => [s.id, s.media]))

function foundMedia(id) {
  const video = `/kids/friends-scenes/${id}.mp4`, still = `/kids/friends-scenes/${id}.webp`
  const m = {}
  if (existsSync(join(publicDir, video))) m.video = video
  if (existsSync(join(publicDir, still))) m.still = still
  return Object.keys(m).length ? m : null
}

const scenes = []
for (const s of board.scenes ?? []) {
  const kind = KIND[s.kind]
  if (!kind || !/^i[1-6]-(open|close|l[1-5])$/.test(s.id)) continue
  const island = s.island
  const level = kind === 'level-finish' ? (island - 1) * 5 + Number(s.id.slice(-1)) : undefined
  const lines = []
  for (const c of s.cuts ?? []) for (const l of c.lines ?? []) {
    const speaker = String(l.who ?? '').trim(), text = String(l.en ?? '').trim()
    if (!speaker || !text || HANGUL.test(speaker + text)) continue
    lines.push({ speaker, text })
  }
  const row = { id: s.id, kind, island, ...(level ? { level } : {}), seconds: s.seconds, cuts: (s.cuts ?? []).length, lines }
  const media = kept.get(s.id) ?? foundMedia(s.id)
  if (media) row.media = media
  scenes.push(row)
}

const out = JSON.stringify({ source: 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORYBOARD.json', scenes }, null, 2) + '\n'
if (process.argv.includes('--check')) {
  const same = existsSync(outPath) && readFileSync(outPath, 'utf8') === out
  console.log(same ? 'scenes.json up to date' : 'scenes.json differs')
  process.exit(same ? 0 : 1)
}
writeFileSync(outPath, out)
console.log(`scenes ${scenes.length} · cuts ${scenes.reduce((n, s) => n + s.cuts, 0)} · with lines ${scenes.filter(s => s.lines.length).length} · with media ${scenes.filter(s => s.media).length}`)
