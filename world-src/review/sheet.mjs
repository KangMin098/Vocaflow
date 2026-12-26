// world-src/review/sheet.mjs
// 견본 한 장(지시 §3-2): 스무 물건(3D 낱말 카드 | 2D 낱말 원화) + 핍(기준 그림 | 3D 네 각도 · 자세) + 견본 장면(고정 렌더 | 2.5D 합성).
// 칸 아래에 판정 표시(두 모델 ai_review: ○ 통과 · × 불통과 · – 없음). 사람 검수 아님.
// 둘째 판정자는 Codex 가 주간 80% 에서 멈춰 Claude 하위 에이전트로 대신했다(만든 모델과 같은 계열 — PROGRESS 에 밝힘).
//   node world-src/review/sheet.mjs  → docs/vocaflow-2.0/play-world/g0-sheet.jpg
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadSharp } from './gemini.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(HERE, '..')
const REPO = path.join(ROOT, '..')
const OUT = path.join(REPO, 'docs/vocaflow-2.0/play-world/g0-sheet.jpg')
const WEB = path.join(REPO, 'apps/web/public/kids/world')
const MASTERS = 'D:/workspace/Vocaflow-play-papercut/art-src/game/story/masters'
const REF_PIP = 'D:/workspace/Vocaflow-play-papercut/art-src/game/ref/ref-pip.png'
const WORDS = ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'box', 'bed', 'bag', 'shoe', 'cat', 'dog', 'bird', 'fish', 'ball', 'cake', 'tree', 'door']
const sharp = loadSharp()
const BG = '#F6EDE3'

const esc = (s) => String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c])
const text = (w, h, s, size = 20, weight = 600, anchor = 'start') =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${anchor === 'middle' ? w / 2 : 6}" y="${Math.round(h * 0.72)}" font-family="Segoe UI, Malgun Gothic, sans-serif" font-size="${size}" font-weight="${weight}" fill="#2b2520" text-anchor="${anchor}">${esc(s)}</text></svg>`)

async function fit(file, w, h) {
  if (!file || !fs.existsSync(file)) {
    return sharp({ create: { width: w, height: h, channels: 3, background: '#e9e1d8' } }).composite([{ input: text(w, h, '없음', 18, 400, 'middle') }]).png().toBuffer()
  }
  return sharp(file).flatten({ background: '#ffffff' }).resize(w, h, { fit: 'contain', background: '#ffffff' }).png().toBuffer()
}

function mark(id, dir) {
  const out = []
  for (const who of ['gemini', 'claude']) {
    const f = path.join(HERE, dir, `${id}.${who}.json`)
    if (!fs.existsSync(f)) {
      out.push(`${who[0].toUpperCase()}–`)
      continue
    }
    const r = JSON.parse(fs.readFileSync(f, 'utf8'))
    const vals = Object.values(r.items)
    const bad = Object.entries(r.items).filter(([, v]) => v === false).map(([k]) => k.replace(/_ok$/, ''))
    out.push(`${who[0].toUpperCase()}${bad.length ? '×' + bad.join(',') : vals.length ? '○' : '–'}`)
  }
  return out.join('  ')
}

async function main() {
  const T = 230
  const cellW = T * 2 + 12
  const cellH = T + 58
  const cols = 5
  const rowsW = 4
  const W = cols * cellW + 40
  const parts = []
  let y = 16
  parts.push({ input: text(W, 40, 'Play 살아 있는 세계 · 관문 0 견본 — 왼쪽 3D(Blender 스크립트 조립) | 오른쪽 2D 낱말 원화(story/masters) · 판정 G=Gemini · C=Claude 하위 에이전트(Codex 주간 80% 정지의 대체) · ai_review, 사람 검수 아님', 22, 700), left: 20, top: y })
  y += 48
  for (let i = 0; i < WORDS.length; i++) {
    const w = WORDS[i]
    const x = 20 + (i % cols) * cellW
    const yy = y + Math.floor(i / cols) * cellH
    parts.push({ input: await fit(path.join(WEB, 'cards', `${w}.png`), T, T), left: x, top: yy })
    parts.push({ input: await fit(path.join(MASTERS, `${w}.png`), T, T), left: x + T + 4, top: yy })
    parts.push({ input: text(cellW - 8, 26, w, 20, 700), left: x, top: yy + T + 2 })
    parts.push({ input: text(cellW - 8, 24, mark(w, 'things'), 14, 400), left: x, top: yy + T + 28 })
  }
  y += rowsW * cellH + 16
  // 핍
  const P = 300
  parts.push({ input: text(W, 32, `핍 — 기준 그림 | 3D 네 각도 | 동작 열   ${mark('pip', 'pip')}`, 20, 700), left: 20, top: y })
  y += 36
  const pipDir = path.join(ROOT, 'build/pip')
  parts.push({ input: await fit(REF_PIP, P, P), left: 20, top: y })
  const views = ['front', 'side', 'top', 'back']
  for (let i = 0; i < 4; i++) parts.push({ input: await fit(path.join(pipDir, `${views[i]}.png`), P, P), left: 20 + (i + 1) * (P + 6), top: y })
  y += P + 6
  const clips = ['idle', 'walk', 'listen', 'tilt', 'point', 'cheer', 'sit', 'sleep', 'receive', 'talk']
  const C = Math.floor((W - 40 - 9 * 4) / 10)
  for (let i = 0; i < clips.length; i++) {
    parts.push({ input: await fit(path.join(pipDir, `pose-${clips[i]}.png`), C, C), left: 20 + i * (C + 4), top: y })
    parts.push({ input: text(C, 22, clips[i], 14, 400, 'middle'), left: 20 + i * (C + 4), top: y + C })
  }
  y += C + 30
  // 장면
  const sceneDir = path.join(WEB, 'scenes/island1.my-room')
  const SW = Math.floor((W - 46) / 2)
  const SH = Math.round((SW * 2) / 3)
  parts.push({ input: text(W, 32, '견본 장면 island1.my-room — 고정 카메라 렌더 | 같은 처음 상태의 2.5D 조각 합성', 20, 700), left: 20, top: y })
  y += 36
  parts.push({ input: await fit(path.join(sceneDir, 'render.png'), SW, SH), left: 20, top: y })
  parts.push({ input: await fit(path.join(sceneDir, 'composite-start.png'), SW, SH), left: 26 + SW, top: y })
  y += SH + 20
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  await sharp({ create: { width: W, height: y, channels: 3, background: BG } }).composite(parts).jpeg({ quality: 86 }).toFile(OUT)
  console.log(`RESULT ${JSON.stringify({ sheet: path.relative(REPO, OUT), width: W, height: y })}`)
}

main()
