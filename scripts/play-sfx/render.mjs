// scripts/play-sfx/render.mjs
//
// everyEn Play — VSCO CE recordings with original motion and room layers.
// 소리 정체성(PLAY_SOUND_DESIGN §1): 작은 나무 세계 — 마림바·칼림바·유리 종·나무·종이, C장조 5음.
// 방법: 원음 어택과 감쇠를 살린 리샘플링 + 종이와 방울 합성 + 짧은 방 울림.
// 출력: apps/web/public/audio/play-sfx/<name>-<n>.m4a (변주 3개: 0 · +30 · −30 센트, 어택 잡음 씨앗 다름) + LEDGER.json
// 재실행 안전: 같은 레시피 해시면 건너뛴다(--force 로 다시).
//
// 실행: node scripts/play-sfx/render.mjs [--force]

import { hit, sources } from './studio.mjs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = join(ROOT, 'apps/web/public/audio/play-sfx')
const LEDGER = join(OUT, 'LEDGER.json')
const SR = 48000
const VERSION = 6
const force = process.argv.includes('--force')

// 음 높이 — C장조 5음
const N = { G4: 392, C5: 523.25, D5: 587.33, E5: 659.26, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.5, G6: 1567.98, A6: 1760, C7: 2093 }

// 레시피: 층(ui·feedback·reward)과 사건 목록
//  { i: 악기, f: Hz, at: 초, g: 음량 }  ·  { noise: 'paper'|'thump', at, d, g, hz }
const RECIPES = {
  tap: { layer: 'ui', peak: -10, len: 0.14, ev: [] },
  open: { layer: 'ui', len: 0.32, ev: [{ i: 'kalimba', f: N.E5, at: 0, g: 0.7 }, { i: 'kalimba', f: N.A5, at: 0.07, g: 0.8 }] },
  flip: { layer: 'ui', len: 0.25, ev: [{ noise: 'paper', at: 0, d: 0.07, g: 0.55, hz: 3200, sweep: 1.8 }, { i: 'wood', f: 1600, at: 0.05, g: 0.3 }] },
  page: { layer: 'ui', len: 0.3, ev: [{ noise: 'paper', at: 0, d: 0.16, g: 0.6, hz: 2400, sweep: 0.7, grain: true }, { i: 'kalimba', f: N.A5, at: 0.11, g: 0.35 }] },
  retry: { layer: 'feedback', peak: -13, len: 0.32, ev: [] },
  hint: { layer: 'feedback', len: 0.9, ev: [{ i: 'bell', f: N.C6, at: 0, g: 0.55 }, { i: 'bell', f: N.G6, at: 0.11, g: 0.4 }] },
  finish: { layer: 'reward', len: 1.18, ev: [] },
  coin: { layer: 'reward', len: 0.8, ev: [{ i: 'bell', f: N.E6, at: 0, g: 0.5 }, { i: 'bell', f: N.A6, at: 0.06, g: 0.55 }, { i: 'bell', f: N.C7, at: 0.13, g: 0.45 }, { noise: 'paper', at: 0, d: 0.03, g: 0.15, hz: 7000, sweep: 1 }] },
  star: { layer: 'reward', len: 0.9, ev: [{ i: 'bell', f: N.G6, at: 0, g: 0.32 }, { i: 'bell', f: N.C7, at: 0.05, g: 0.36 }, { i: 'bell', f: 2637, at: 0.1, g: 0.4 }] },
  stamp: { layer: 'reward', len: 0.55, ev: [{ noise: 'thump', at: 0, d: 0.09, g: 0.38, hz: 290 }, { i: 'wood', f: 740, at: 0, g: 0.6 }, { noise: 'paper', at: 0.01, d: 0.06, g: 0.3, hz: 2200, sweep: 0.8 }, { i: 'kalimba', f: N.C6, at: 0.15, g: 0.45 }] },
}

// ── 재미 층(2026-12-14): 톡 터지는 방울·보글 거품·반짝 활주·통통 스프링·휙 바람 ──
// 판정음의 뜻(맞음=오르는 밝은 음 · 다시=낮은 나무)은 지키고, 재미는 꼬리와 보상에 얹는다.
const gl = (notes, at, step, g, i = 'bell') => notes.map((f, n) => ({ i, f, at: at + n * step, g: g * (0.8 + 0.2 * n / Math.max(1, notes.length - 1)) }))
const pop = (f, at, g) => ({ fx: 'pop', f, at, g })
const bub = (f, at, g) => ({ fx: 'bubble', f, at, g })
const boing = (f, at, g) => ({ fx: 'boing', f, at, g })
const whoosh = (at, d, g, hz = 900, sweep = 3) => ({ noise: 'paper', at, d, g, hz, sweep })
const tweet = (f, at, g) => ({ fx: 'chirp', f, at, g })

Object.assign(RECIPES, {
  // 정답과 콤보는 signature에서 함께 편곡한다.
  correct: { layer: 'feedback', len: 0.48, ev: [] },
  combo: { layer: 'reward', len: 0.75, ev: [] },
  'combo-hot': { layer: 'reward', len: 0.93, ev: [] },
  best: { layer: 'reward', len: 1.4, ev: [...gl([N.C5, N.E5, N.G5, N.C6], 0, 0.1, 0.8, 'marimba'), { i: 'kalimba', f: N.E6, at: 0.42, g: 0.4 }, { i: 'bell', f: N.C6, at: 0.42, g: 0.25 }, { i: 'bell', f: N.G6, at: 0.45, g: 0.2 }, ...gl([N.C7, N.E6, N.G6, N.C7], 0.55, 0.06, 0.28)] },
  burst: { layer: 'reward', len: 1.0, ev: [whoosh(0, 0.16, 0.35, 700, 4), pop(777, 0.12, 0.6), ...gl([N.C6, N.E6, N.G6, N.A6, N.C7], 0.16, 0.047, 0.35)] },
  start: { layer: 'feedback', len: 0.55, ev: [{ i: 'kalimba', f: N.C5, at: 0, g: 0.7 }, whoosh(0.03, 0.1, 0.15, 900, 2.5), { i: 'kalimba', f: N.G5, at: 0.09, g: 0.8 }, pop(N.C6, 0.2, 0.3)] },
  half: { layer: 'feedback', len: 0.6, ev: [...gl([N.E5, N.G5, N.C6], 0, 0.09, 0.8, 'marimba'), pop(N.E6, 0.2, 0.2), ...gl([N.G6,N.C7], 0.26, 0.06, 0.45)] },
  last: { layer: 'feedback', len: 0.7, ev: [{ i: 'marimba', f: N.G5, at: 0, g: 0.7 }, { i: 'marimba', f: N.G5, at: 0.11, g: 0.7 }, { i: 'marimba', f: N.C6, at: 0.22, g: 0.9 }, pop(N.C6, 0.22, 0.2), ...gl([N.C7], 0.31, 0, 0.69)] },
  again: { layer: 'ui', len: 0.3, ev: [{ i: 'marimba', f: N.C5, at: 0, g: 0.5 }, { i: 'kalimba', f: N.G5, at: 0.08, g: 0.7 }, bub(N.C6, 0.1, 0.3), ...gl([N.G6], 0.14, 0, 0.42)] },
  gift: { layer: 'reward', len: 1.2, ev: [{ noise: 'paper', at: 0, d: 0.14, g: 0.18, hz: 1700, sweep: 1.5, grain: true }, pop(777, 0.16, 0.7), ...gl([N.C6, N.E6, N.G6, N.A6, N.C7], 0.2, 0.045, 0.25), { i: 'kalimba', f: N.C6, at: 0.24, g: 0.5 }] },
  mail: { layer: 'reward', len: 0.7, ev: [{ i: 'kalimba', f: N.C6, at: 0, g: 0.65 }, { noise: 'paper', at: 0, d: 0.05, g: 0.3, hz: 3000, sweep: 1.6 }, { i: 'kalimba', f: N.E6, at: 0.1, g: 0.7 }, { i: 'bell', f: N.G6, at: 0.2, g: 0.35 }] },
  water: { layer: 'reward', peak: -6, len: 0.9, ev: [bub(N.E6, 0, 0.45), bub(N.C6, 0.1, 0.5), bub(N.A5, 0.19, 0.5), bub(N.D6, 0.3, 0.45), bub(N.G5, 0.42, 0.55)] },
  sun: { layer: 'reward', len: 1.1, ev: [{ i: 'marimba', f: N.C5, at: 0, g: 0.42 }, whoosh(0, 0.3, 0.08, 1200, 2), ...gl([N.C6, N.D6, N.E6, N.G6, N.A6, N.C7], 0.05, 0.06, 0.3)] },
  feed: { layer: 'reward', peak: -8, len: 0.8, ev: [bub(N.C5, 0, 0.5), bub(N.E5, 0.07, 0.5), bub(N.G5, 0.14, 0.55), bub(N.C6, 0.21, 0.6), { i: 'kalimba', f: N.C6, at: 0.3, g: 0.5 }] },
  rustle: { layer: 'ui', peak: -4, len: 0.3, ev: [{ noise: 'paper', at: 0, d: 0.17, g: 1.0, hz: 1600, sweep: 1.2, grain: true }] },
  grow: { layer: 'reward', len: 1.2, ev: [...gl([N.G4, N.C5, N.E5, N.G5, N.C6], 0, 0.09, 0.8, 'marimba'), whoosh(0.3, 0.2, 0.12, 1500, 2), ...gl([N.E6, N.G6, N.C7], 0.48, 0.05, 0.15)] },
  evolve: { layer: 'reward', len: 1.4, ev: [whoosh(0, 0.3, 0.3, 500, 5), ...gl([N.C5, N.E5, N.G5, N.C6, N.E6], 0.12, 0.07, 0.8, 'marimba'), pop(N.C6, 0.45, 0.5), { i: 'bell', f: N.C6, at: 0.48, g: 0.3 }, { i: 'bell', f: N.E6, at: 0.5, g: 0.25 }, { i: 'bell', f: N.G6, at: 0.52, g: 0.22 }, ...gl([N.C7, N.G6, N.C7], 0.62, 0.07, 0.41)] },
  hatch: { layer: 'reward', len: 0.9, ev: [{ i: 'wood', f: N.G5, at: 0, g: 0.5 }, { i: 'wood', f: N.E5, at: 0.12, g: 0.55 }, pop(N.G5, 0.26, 0.6), tweet(N.C6, 0.34, 0.45), tweet(N.G6, 0.46, 0.45)] },
  chirp: { layer: 'ui', len: 0.45, ev: [tweet(N.E6, 0, 0.55), tweet(N.G6, 0.12, 0.5)] },
  chime: { layer: 'reward', len: 1.0, ev: gl([N.E6, N.G6, N.C7], 0, 0.09, 0.5) },
  swish: { layer: 'ui', len: 0.32, ev: [{ i: 'wood', f: 1400, at: 0, g: 0.35 }, whoosh(0, 0.14, 0.35, 700, 4), { i: 'kalimba', f: N.E6, at: 0.12, g: 0.5 }] },
  'wear-1': { layer: 'ui', len: 0.35, ev: [pop(N.E5, 0, 0.7)] },
  'wear-2': { layer: 'reward', len: 0.7, ev: [pop(N.G5, 0, 0.6), { i: 'bell', f: N.E6, at: 0.06, g: 0.4 }, { i: 'bell', f: N.G6, at: 0.17, g: 0.44 }] },
  'wear-3': { layer: 'reward', len: 0.9, ev: [pop(N.G5, 0, 0.6), ...gl([N.C6, N.E6, N.G6, N.C7], 0.06, 0.045, 0.3)] },
  'wear-4': { layer: 'reward', len: 1.2, ev: [{ i: 'marimba', f: N.C5, at: 0, g: 0.88 }, whoosh(0, 0.15, 0.13, 700, 4), pop(1036, 0.105, 0.47), { i: 'bell', f: N.C6, at: 0.1, g: 0.3 }, { i: 'bell', f: N.E6, at: 0.12, g: 0.25 }, ...gl([N.G6, N.A6, N.C7, 2637], 0.23, 0.082, 0.46)] },
  unwear: { layer: 'ui', len: 0.35, ev: [{ fx: 'pop', f: N.C5, at: 0, g: 0.5, down: true }] },
  // 조작물 손맛(2026-12-20): 집기 = 나무 톡 + 위로 뜨는 방울 · 놓기 = 부드러운 쿵 + 마림바 · 제자리 = 종이 사르르 + 칼림바
  lift: { layer: 'ui', len: 0.2, ev: [{ i: 'wood', f: 1400, at: 0, g: 0.35 }, pop(N.G5, 0.015, 0.4)] },
  drop: { layer: 'ui', len: 0.28, ev: [{ noise: 'thump', at: 0, d: 0.06, g: 0.22, hz: 340 }, { i: 'marimba', f: N.G5, at: 0, g: 0.6 }, { i: 'wood', f: 1100, at: 0, g: 0.2 }] },
  back: { layer: 'ui', len: 0.3, ev: [whoosh(0, 0.12, 0.22, 1300, 1.2), { i: 'kalimba', f: N.E5, at: 0.09, g: 0.5 }] },
  // 파트너 악기 목소리(2026-12-20 · §2 파트너 줄): 사람마다 악기 하나 + 고유 리듬. 말소리 흉내가 아니라 「악기로 말하기」.
  //  세라(고학년 여) 하프 매끄러운 상행 · 준(고학년 남) 낮은 피치카토 옥타브 도약 · 미나(저학년 여) 글로켄 통통 오르내림
  //  도하(저학년 남) 마림바 + 스프링 장난 · 아라(고학년 여) 칼림바 따뜻하게 내려앉음 · 리오(저학년 남) 나무 또박또박 + 유리 삑
  'voice-sera': { layer: 'feedback', len: 0.36, ev: [{ i: 'kalimba', f: N.E5, at: 0, g: 0.55 }, { i: 'kalimba', f: N.G5, at: 0.07, g: 0.6 }, { i: 'kalimba', f: N.C6, at: 0.14, g: 0.7 }] },
  'voice-jun': { layer: 'feedback', len: 0.36, ev: [{ i: 'pizz', f: N.G4, at: 0, g: 0.8 }, { i: 'pizz', f: N.G5, at: 0.1, g: 0.85 }, { i: 'wood', f: 900, at: 0.1, g: 0.15 }] },
  'voice-mina': { layer: 'feedback', len: 0.36, ev: [{ i: 'bell', f: N.E6, at: 0, g: 0.4 }, { i: 'bell', f: N.A6, at: 0.06, g: 0.4 }, { i: 'bell', f: N.E6, at: 0.12, g: 0.35 }, { i: 'bell', f: N.C7, at: 0.18, g: 0.45 }] },
  'voice-doha': { layer: 'feedback', len: 0.36, ev: [{ i: 'marimba', f: N.A5, at: 0, g: 0.6 }, boing(N.E5, 0.08, 0.35), { i: 'marimba', f: N.D6, at: 0.16, g: 0.55 }] },
  'voice-ara': { layer: 'feedback', len: 0.36, ev: [{ i: 'kalimba', f: N.C5, at: 0, g: 0.7 }, { i: 'kalimba', f: N.E5, at: 0.09, g: 0.65 }, { i: 'marimba', f: N.D5, at: 0.18, g: 0.5 }] },
  'voice-rio': { layer: 'feedback', len: 0.36, ev: [{ i: 'wood', f: 1500, at: 0, g: 0.4 }, { i: 'wood', f: 1700, at: 0.05, g: 0.4 }, { i: 'wood', f: 1900, at: 0.1, g: 0.4 }, { i: 'bell', f: N.G6, at: 0.16, g: 0.3 }] },
  // 마지막 진화 포효: 톱니파 대신 낮은 피치카토 쿵 + 스프링 + 오르는 마림바(무섭지 않게 「으쌰!」)
  roar: { layer: 'reward', len: 1.0, ev: [{ noise: 'thump', at: 0, d: 0.1, g: 0.3, hz: 300 }, { i: 'pizz', f: N.G4, at: 0, g: 0.8 }, boing(N.C5, 0.06, 0.4), ...gl([N.C5, N.G5, N.C6, N.E6, N.G6], 0.2, 0.07, 0.7, 'marimba'), { i: 'bell', f: N.C7, at: 0.55, g: 0.3 }] },
  // 따라 쓰기 진행음: 한 음(칼림바 + 유리 배음) — 앱이 도·레·미·솔로 재생 속도를 올린다
  ink: { layer: 'ui', len: 0.28, ev: [{ i: 'kalimba', f: N.C6, at: 0, g: 0.6 }, { i: 'bell', f: N.C7, at: 0.008, g: 0.12 }] },
})

// 층 기준 피크(dBFS) — 조작 < 판정 < 보상 (믹스 규칙 §3)
const PEAK = { ui: -9, feedback: -6, reward: -4 }
const CENTS = [0, 30, -30]

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1 } }

/** 2극 공진 대역 통과(잡음 채색) */
function bandpass(x, hz, q) {
  const w = 2 * Math.PI * hz / SR, alpha = Math.sin(w) / (2 * q), cos = Math.cos(w)
  const b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * cos, a2 = 1 - alpha
  const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let n = 0; n < x.length; n++) { const v = (b0 * x[n] + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[n]; y2 = y1; y1 = v; y[n] = v }
  return y
}

function strike(buf, instr, f, at, g) {
  const settings = {
    marimba: ['bar', 525, 0.17], kalimba: ['harp', 440, 0.21],
    bell: ['glass', 1054, 0.19], wood: ['log', 530, 0.04],
    pizz: ['pluck', 261.63, 0.12],
  }
  const [clip, root, decay] = settings[instr]
  let rate = f / root
  while (rate > 2.1) rate /= 2
  hit(buf, SR, clip, rate, at, g, decay)
  if (instr === 'bell') {
    // A short, soft overtone outlasts the mallet contact.
    sweepTone(buf, f, f, at, 0.01, 0.115, g * 0.21, 0.004)
    sweepTone(buf, f * 2.01, f * 2.01, at, 0.01, 0.12, g * 0.07, 0.006)
  }
}

// Same two-note answer, with a different touch and a small rhythmic pickup on each repeat.
function signature(buf, name, v, k) {
  const play = (clip, speed, at, gain, decay) => hit(buf, SR, clip, speed * k, at, gain, decay)
  if (name === 'tap') {
    play('log', [1.42, 1.57, 1.31][v], 0, 0.48, 0.021)
    play('pluck', 1, 0, 0.72, 0.036)
  } else if (name === 'retry') {
    play('log', 1.27, 0, 0.45, 0.045)
    play('pluck', 0.74, 0, 0.76, 0.064)
    play('pluck', 0.74, 0.115 + v * 0.006, 0.45, 0.055)
  } else if (['correct', 'combo', 'combo-hot', 'finish'].includes(name)) {
    const lift = [0.094, 0.083, 0.105][v]
    play('pluck', 0.75, 0, 0.88, 0.105)
    play('bar', 0.75, 0, 0.46, 0.075)
    play('bar', 1, lift, 0.86, 0.12)
    play('harp', 1.19, lift + 0.008, [0.49, 0.68, 0.55][v], 0.17)
    play('glass', 1, lift + 0.013, 0.26, 0.088)
    if (name === 'correct') {
      play('glass', 1.5, lift + 0.081, 0.27, 0.135)
      return
    }
    play('pluck', 1.25, 0.225, 0.78, 0.13)
    play('harp', 1.78, 0.293, 0.83, 0.19)
    play('glass', 1.5, 0.301, 0.24, 0.14)
    if (name === 'combo') return
    play('bells', 0.84, 0.32, 0.18, 0.19)
    play('bar', 1.99, 0.421, 0.66, 0.14)
    play('pluck', 1, 0.418, 0.78, 0.18)
    if (name === 'finish') {
      play('pluck', 0.5, 0.59, 0.95, 0.28)
      play('harp', 1.49, 0.599, 0.64, 0.29)
      play('bar', 1.5, 0.62, 0.58, 0.24)
      strike(buf, 'bell', 2093 * k, 0.702, 0.58)
      play('bells', 1.05, 0.72, 0.12, 0.19)
    }
  }
}

/** 지수 경로로 높이가 바뀌는 사인(위상 누적) — 방울·거품·새 소리의 바탕 */
function sweepTone(buf, f0, f1, at, glide, tau, g, attack = 0.002) {
  const start = Math.round(at * SR), len = Math.min(buf.length - start, Math.round(tau * 7 * SR))
  let phase = 0
  for (let n = 0; n < len; n++) {
    const t = n / SR, f = f1 + (f0 - f1) * Math.exp(-t / glide)
    phase += 2 * Math.PI * f / SR
    const env = Math.exp(-t / tau) * (1 - Math.exp(-t / attack))
    buf[start + n] += g * env * (Math.sin(phase) + 0.18 * Math.sin(2 * phase))
  }
}

function fxEv(buf, e) {
  if (e.fx === 'pop') {
    // 톡: 위에서 떨어지며 터지는 방울(down 이면 아래로 빠지는 「쏙」)
    if (e.down) sweepTone(buf, e.f * 1.6, e.f * 0.75, e.at, 0.02, 0.08, e.g)
    else sweepTone(buf, e.f * 2.2, e.f, e.at, 0.007, 0.07, e.g)
  } else if (e.fx === 'bubble') {
    // 보글: 아래에서 위로 올라가는 짧은 거품
    sweepTone(buf, e.f * 0.6, e.f, e.at, 0.006, 0.05, e.g, 0.004)
  } else if (e.fx === 'chirp') {
    // 짹: 아주 빠르게 오르는 고음 두 번
    sweepTone(buf, e.f * 0.75, e.f, e.at, 0.01, 0.04, e.g, 0.003)
    sweepTone(buf, e.f * 0.8, e.f, e.at + 0.045, 0.008, 0.035, e.g * 0.8, 0.003)
  } else if (e.fx === 'boing') {
    // 통: 출렁이며 잦아드는 스프링
    const start = Math.round(e.at * SR), len = Math.min(buf.length - start, Math.round(0.4 * SR))
    let phase = 0
    for (let n = 0; n < len; n++) {
      const t = n / SR, f = e.f * (1 + 0.35 * Math.exp(-t / 0.07) * Math.sin(2 * Math.PI * 9 * t)) * (1 + 0.5 * Math.min(1, t / 0.25))
      phase += 2 * Math.PI * f / SR
      buf[start + n] += e.g * Math.exp(-t / 0.13) * (1 - Math.exp(-t / 0.002)) * Math.sin(phase)
    }
  }
}

function noiseEv(buf, e, rand) {
  const start = Math.round(e.at * SR), len = Math.min(buf.length - start, Math.round(e.d * SR * 1.6))
  const x = new Float64Array(len)
  for (let n = 0; n < len; n++) {
    const t = n / SR, d = e.d
    let env = t < 0.003 ? t / 0.003 : Math.exp(-(t - 0.003) / (d * 0.45))
    if (e.grain) env *= 0.55 + 0.45 * Math.abs(Math.sin(2 * Math.PI * 23 * t + rand()))
    x[n] = rand() * env
  }
  let y
  if (e.noise === 'thump') {
    // 낮은 쿵: 저역 공진 + 아래로 떨어지는 음
    y = bandpass(x, e.hz, 1.4)
    for (let n = 0; n < len; n++) { const t = n / SR; y[n] = y[n] * 2 + 0.6 * Math.exp(-t / 0.05) * Math.sin(2 * Math.PI * (e.hz * (1 - 0.4 * Math.min(1, t / 0.08))) * t) }
  } else {
    // 종이: 대역을 시간에 따라 옮겨 「사각」
    const parts = 4, seg = Math.ceil(len / parts); y = new Float64Array(len)
    for (let p = 0; p < parts; p++) {
      const hz = e.hz * Math.pow(e.sweep ?? 1, p / (parts - 1)), slice = bandpass(x, hz, 1.1)
      for (let n = p * seg; n < Math.min(len, (p + 1) * seg + seg / 2); n++) y[n] += slice[n] * (n < (p + 1) * seg ? 1 : 0.5)
    }
  }
  for (let n = 0; n < len; n++) buf[start + n] += e.g * y[n]
}

/** 작은 방 울림: 콤 필터 4개 + 올패스 2개(슈뢰더), 젖은 비율 낮게 */
function room(x, wet = 0.14) {
  const combs = [0.0297, 0.0371, 0.0411, 0.0437].map(s => Math.round(s * SR)), fb = 0.62
  const out = new Float64Array(x.length)
  for (const D of combs) { const line = new Float64Array(D); let i = 0, lp = 0; for (let n = 0; n < x.length; n++) { const v = line[i]; lp = v * 0.7 + lp * 0.3; line[i] = x[n] + lp * fb; i = (i + 1) % D; out[n] += v / combs.length } }
  for (const D of [Math.round(0.005 * SR), Math.round(0.0017 * SR)]) { const line = new Float64Array(D); let i = 0; for (let n = 0; n < out.length; n++) { const d = line[i], v = out[n] + d * -0.7; line[i] = v; out[n] = d + v * 0.7; i = (i + 1) % D } }
  const y = new Float64Array(x.length)
  for (let n = 0; n < x.length; n++) y[n] = x[n] + wet * out[n]
  return y
}

function render(name, variant) {
  const r = RECIPES[name], len = Math.round(r.len * SR), cents = CENTS[variant], k = Math.pow(2, cents / 1200)
  const rand = rng(1000 * (Object.keys(RECIPES).indexOf(name) + 1) + variant)
  let buf = new Float64Array(len)
  for (const e of r.ev) e.noise ? noiseEv(buf, e, rand) : e.fx ? fxEv(buf, { ...e, f: e.f * k }) : strike(buf, e.i, e.f * k, e.at, e.g)
  signature(buf, name, variant, k)
  buf = room(buf, 0.085)
  // 꼬리 페이드아웃(마지막 40ms)·앞 무음 없음(첫 사건 at=0)
  const fade = Math.round(0.04 * SR)
  for (let n = 0; n < fade; n++) buf[len - 1 - n] *= n / fade
  let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v))
  const target = Math.pow(10, (r.peak ?? PEAK[r.layer]) / 20)
  const pcm = Buffer.alloc(44 + len * 2)
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + len * 2, 4); pcm.write('WAVE', 8); pcm.write('fmt ', 12)
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28)
  pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(len * 2, 40)
  for (let n = 0; n < len; n++) pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(buf[n] / peak * target * 32767))), 44 + n * 2)
  return pcm
}

const sha = b => createHash('sha256').update(b).digest('hex')
mkdirSync(OUT, { recursive: true })
const ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : { version: 1, entries: [] }
const recipeSrc = readFileSync(fileURLToPath(import.meta.url))
const recipeHash = sha(Buffer.concat([recipeSrc, readFileSync(new URL('./studio.mjs', import.meta.url)), Buffer.from(JSON.stringify(sources)), Buffer.from(String(VERSION))])).slice(0, 16)
const tmp = join(tmpdir(), `play-sfx-${process.pid}`); mkdirSync(tmp, { recursive: true })
let made = 0, skipped = 0
for (const name of Object.keys(RECIPES)) for (let v = 0; v < CENTS.length; v++) {
  const file = `${name}-${v + 1}.m4a`, dest = join(OUT, file)
  const prev = ledger.entries.find(e => e.file === file)
  if (!force && prev && prev.recipe === recipeHash && existsSync(dest) && prev.processed_sha256 === sha(readFileSync(dest))) { skipped++; continue }
  const wav = render(name, v), wavPath = join(tmp, `${name}-${v}.wav`)
  writeFileSync(wavPath, wav)
  // 패드 스피커가 못 내는 저역 제거 + AAC 모노 48kHz
  const unchanged = prev?.original_sha256 === sha(wav) && existsSync(dest) && prev.processed_sha256 === sha(readFileSync(dest))
  if (force || !unchanged) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-af', 'highpass=f=120', '-ac', '1', '-ar', '48000', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', dest])
  const entry = {
    file, name, variant: v + 1, layer: RECIPES[name].layer, cents: CENTS[v],
    source: 'Play studio', license: 'VSCO CE CC0 1.0 + Vocaflow', url: 'https://github.com/sgossner/VSCO-2-CE',
    original_sha256: sha(wav), processed_sha256: sha(readFileSync(dest)),
    tool_plan: 'scripts/play-sfx/render.mjs 실연·합성 + ffmpeg highpass/aac', recipe: recipeHash, editor: 'codex', date: new Date().toISOString().slice(0, 10),
  }
  ledger.entries = ledger.entries.filter(e => e.file !== file).concat(entry)
  made++
}
rmSync(tmp, { recursive: true, force: true })
ledger.sources = sources
ledger.entries.sort((a, b) => a.file.localeCompare(b.file))
writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n')
console.log(`made ${made} · skipped ${skipped} · total ${ledger.entries.length}`)
