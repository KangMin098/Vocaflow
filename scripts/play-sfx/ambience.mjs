// scripts/play-sfx/ambience.mjs
//
// everyEn Play 장면 환경음(PLAY_SOUND_DESIGN §2 「장면 환경」 · 6-1 E10) — 외부 소재 없이 자체 합성한다.
//  meadow : 정원·펫 마당·낮의 집 — 산들바람 + 드문드문 작은 새 두세 종(C장조 5음 근처)
//  hearth : 밤의 집 — 장작 타닥 + 따뜻한 방 공기 + 창밖 귀뚜라미
// 앱은 아주 작게 깔고(효과음의 약 −15dB), 영어 음성이 나오면 더 낮춘다. 반복 이음새는 앱이 겹쳐 재생해 가린다.
// 출력: apps/web/public/audio/play-ambience/<kind>.m4a + LEDGER.json · 재실행 안전(같은 레시피면 건너뜀, --force 로 다시)
//
// 실행: node scripts/play-sfx/ambience.mjs [--force]

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = join(ROOT, 'apps/web/public/audio/play-ambience')
const LEDGER = join(OUT, 'LEDGER.json')
const SR = 48000
const LEN = 16
const VERSION = 1
const force = process.argv.includes('--force')

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

/** 한 극 저역 통과 + 고역 통과로 색을 입힌 잡음(바람·방 공기) */
function airy(buf, rand, { lo, hi, g, sway, swayRate }) {
  const a = Math.exp(-2 * Math.PI * hi / SR), b = Math.exp(-2 * Math.PI * lo / SR)
  let lp = 0, hpIn = 0, hp = 0
  const p1 = rand() * 6.28, p2 = rand() * 6.28
  for (let n = 0; n < buf.length; n++) {
    const t = n / SR
    lp = (1 - a) * (rand() * 2 - 1) + a * lp
    hp = b * (hp + lp - hpIn); hpIn = lp
    const env = 1 - sway + sway * (0.5 + 0.3 * Math.sin(2 * Math.PI * swayRate * t + p1) + 0.2 * Math.sin(2 * Math.PI * swayRate * 2.7 * t + p2))
    buf[n] += g * env * hp
  }
}

/** 짧게 오르내리는 새 소리 한 마디: 음 하나 = f0→f1 으로 미끄러지는 사인(살짝 배음) */
function chirp(buf, at, f0, f1, d, g) {
  const start = Math.round(at * SR), len = Math.min(buf.length - start, Math.round(d * SR))
  let phase = 0
  for (let n = 0; n < len; n++) {
    const x = n / len, f = f0 + (f1 - f0) * Math.sin(x * Math.PI / 2)
    phase += 2 * Math.PI * f / SR
    const env = Math.sin(Math.PI * x) ** 1.5
    buf[start + n] += g * env * (Math.sin(phase) + 0.12 * Math.sin(2 * phase))
  }
}

/** 새 세 종: 맑은 두 음 휘파람 · 빠른 세 번 짹 · 길게 떨리는 지저귐 */
function bird(buf, rand, at, kind, g) {
  if (kind === 0) { chirp(buf, at, 1760, 2093, 0.12, g); chirp(buf, at + 0.16, 2350, 1975, 0.16, g * 0.9) }
  else if (kind === 1) for (let i = 0; i < 3; i++) chirp(buf, at + i * 0.075, 2637, 3136, 0.045, g * (1 - i * 0.15))
  else { const base = 1975 + rand() * 300; for (let i = 0; i < 6; i++) chirp(buf, at + i * 0.05, base * (i % 2 ? 1.12 : 1), base * (i % 2 ? 1 : 1.12), 0.045, g * 0.7) }
}

/** 귀뚜라미: 4.2kHz 짧은 펄스를 초당 30번, 0.3~0.5초 묶음 */
function cricket(buf, at, g, pulses) {
  for (let p = 0; p < pulses; p++) {
    const start = Math.round((at + p / 30) * SR), len = Math.min(buf.length - start, Math.round(0.016 * SR))
    for (let n = 0; n < len; n++) { const x = n / len; buf[start + n] += g * Math.sin(Math.PI * x) * Math.sin(2 * Math.PI * 4200 * n / SR) }
  }
}

/** 장작 타닥: 2~6ms 로 꺼지는 대역 잡음 딸깍 */
function crackle(buf, rand, at, g) {
  const start = Math.round(at * SR), len = Math.min(buf.length - start, Math.round((0.002 + rand() * 0.004) * SR))
  const hz = 1600 + rand() * 1800, w = 2 * Math.PI * hz / SR
  let y1 = 0, y2 = 0
  for (let n = 0; n < len; n++) {
    const x = (rand() * 2 - 1) * Math.exp(-n / (len * 0.35))
    const y = x + 1.85 * Math.cos(w) * 0.96 * y1 - 0.92 * y2
    y2 = y1; y1 = y
    buf[start + n] += g * y * 0.08
  }
}

const KINDS = {
  meadow(buf, rand) {
    airy(buf, rand, { lo: 220, hi: 1400, g: 0.5, sway: 0.7, swayRate: 0.09 })
    let t = 0.6 + rand()
    while (t < LEN - 0.6) { bird(buf, rand, t, Math.floor(rand() * 3), 0.05 + rand() * 0.04); t += 1.4 + rand() * 2.8 }
  },
  hearth(buf, rand) {
    airy(buf, rand, { lo: 300, hi: 900, g: 0.35, sway: 0.35, swayRate: 0.21 })
    let t = 0.05
    while (t < LEN - 0.05) { crackle(buf, rand, t, 0.2 + rand() * 0.45); t += rand() < 0.15 ? 0.02 + rand() * 0.04 : 0.08 + rand() * 0.5 }
    let c = 0.4 + rand()
    while (c < LEN - 0.6) { cricket(buf, c, 0.012, 9 + Math.floor(rand() * 6)); c += 1.1 + rand() * 1.6 }
  },
}

function render(kind) {
  const buf = new Float64Array(LEN * SR)
  KINDS[kind](buf, rng(4242 + Object.keys(KINDS).indexOf(kind) * 97))
  // 양 끝 0.25초 페이드 — 앱이 1초 겹쳐 이어 붙인다
  const edge = Math.round(0.25 * SR)
  for (let n = 0; n < edge; n++) { const k = n / edge; buf[n] *= k; buf[buf.length - 1 - n] *= k }
  // 평균 음량 −24dBFS 로 두 장면을 맞추고 피크는 −3dBFS 를 넘기지 않는다 — 실제 크기는 앱의 환경 층 음량이 정한다
  let peak = 0, sum = 0; for (const v of buf) { peak = Math.max(peak, Math.abs(v)); sum += v * v }
  const rms = Math.sqrt(sum / buf.length)
  const scale = peak > 0 ? Math.min(0.708 / peak, 0.0631 / rms) : 1
  const f32 = new Float32Array(buf.length)
  for (let n = 0; n < buf.length; n++) f32[n] = buf[n] * scale
  return Buffer.from(f32.buffer)
}

mkdirSync(OUT, { recursive: true })
const ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : { version: 1, entries: [] }
const self = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 16)
let made = 0, skipped = 0
for (const kind of Object.keys(KINDS)) {
  const file = `${kind}.m4a`, path = join(OUT, file)
  const recipe = `${VERSION}:${self}`
  const prev = ledger.entries.find(e => e.file === file)
  if (!force && prev?.recipe === recipe && existsSync(path)) { skipped++; continue }
  const pcm = render(kind)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=160', '-c:a', 'aac', '-b:a', '64k', path], { input: pcm })
  const entry = {
    file, name: kind, layer: 'ambience', seconds: LEN,
    source: 'Vocaflow self-synthesis', license: 'Vocaflow original (no third-party material)',
    original_sha256: createHash('sha256').update(pcm).digest('hex'),
    processed_sha256: createHash('sha256').update(readFileSync(path)).digest('hex'),
    tool_plan: 'scripts/play-sfx/ambience.mjs 합성 + ffmpeg highpass/aac', recipe, editor: 'claude',
  }
  ledger.entries = [...ledger.entries.filter(e => e.file !== file), entry]
  made++
}
writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n')
writeFileSync(join(OUT, 'CREDITS.txt'), 'everyEn Play scene ambience — original synthesis by Vocaflow (scripts/play-sfx/ambience.mjs). No third-party recordings.\n')
console.log(`made ${made} · skipped ${skipped} · total ${Object.keys(KINDS).length}`)
