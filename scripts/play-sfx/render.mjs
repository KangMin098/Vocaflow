// scripts/play-sfx/render.mjs
//
// everyEn Play 핵심 효과음 12종을 「직접 합성」으로 렌더한다(외부 소재 0 · 권리 원장 source=self-synth).
// 소리 정체성(PLAY_SOUND_DESIGN §1): 작은 나무 세계 — 마림바·칼림바·유리 종·나무·종이, C장조 5음.
// 방법: 악기마다 실제 진동 모드(배음 비·감쇠)를 겹친 모달 합성 + 말렛/손끝 어택 잡음 + 짧은 방 울림.
// 출력: apps/web/public/audio/play-sfx/<name>-<n>.m4a (변주 3개: 0 · +30 · −30 센트, 어택 잡음 씨앗 다름) + LEDGER.json
// 재실행 안전: 같은 레시피 해시면 건너뛴다(--force 로 다시).
//
// 실행: node scripts/play-sfx/render.mjs [--force]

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
const VERSION = 5
const force = process.argv.includes('--force')

// 음 높이 — C장조 5음
const N = { G4: 392, C5: 523.25, D5: 587.33, E5: 659.26, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.5, G6: 1567.98, A6: 1760, C7: 2093 }

// 악기: 모드 [배음 비, 상대 음량, 감쇠 시간 상수(초)]
const INSTR = {
  marimba: { modes: [[1, 1, 0.42], [3.93, 0.28, 0.09], [9.2, 0.06, 0.03]], click: 0.18, clickHz: 2600 },
  kalimba: { modes: [[1, 1, 0.7], [5.9, 0.18, 0.08], [12.6, 0.05, 0.03]], click: 0.12, clickHz: 3400 },
  bell: { modes: [[1, 1, 0.9], [2.76, 0.35, 0.45], [5.4, 0.18, 0.22], [8.93, 0.07, 0.1]], click: 0.05, clickHz: 6000 },
  wood: { modes: [[1, 1, 0.045], [2.57, 0.45, 0.025], [4.1, 0.2, 0.015]], click: 0.35, clickHz: 1800 },
}

// 레시피: 층(ui·feedback·reward)과 사건 목록
//  { i: 악기, f: Hz, at: 초, g: 음량 }  ·  { noise: 'paper'|'thump', at, d, g, hz }
const RECIPES = {
  tap: { layer: 'ui', len: 0.18, ev: [{ i: 'wood', f: 1250, at: 0, g: 0.8 }] },
  open: { layer: 'ui', len: 0.32, ev: [{ i: 'kalimba', f: N.E5, at: 0, g: 0.7 }, { i: 'kalimba', f: N.A5, at: 0.07, g: 0.8 }] },
  flip: { layer: 'ui', len: 0.25, ev: [{ noise: 'paper', at: 0, d: 0.07, g: 0.55, hz: 3200, sweep: 1.8 }, { i: 'wood', f: 1600, at: 0.05, g: 0.3 }] },
  page: { layer: 'ui', len: 0.3, ev: [{ noise: 'paper', at: 0, d: 0.16, g: 0.6, hz: 2400, sweep: 0.7, grain: true }, { i: 'kalimba', f: N.A5, at: 0.11, g: 0.35 }] },
  correct: { layer: 'feedback', len: 0.75, ev: [{ i: 'marimba', f: N.G5, at: 0, g: 0.75 }, { i: 'marimba', f: N.C6, at: 0.085, g: 0.9 }, { i: 'bell', f: N.C7, at: 0.09, g: 0.12 }] },
  retry: { layer: 'feedback', peak: -12, len: 0.35, ev: [{ i: 'wood', f: 300, at: 0, g: 0.7 }, { i: 'wood', f: 300, at: 0.12, g: 0.55 }] },
  hint: { layer: 'feedback', len: 0.9, ev: [{ i: 'bell', f: N.E6, at: 0, g: 0.55 }, { i: 'bell', f: N.G6, at: 0.11, g: 0.4 }] },
  combo: { layer: 'reward', len: 0.8, ev: [{ i: 'marimba', f: N.E5, at: 0, g: 0.7 }, { i: 'marimba', f: N.G5, at: 0.07, g: 0.75 }, { i: 'marimba', f: N.C6, at: 0.14, g: 0.9 }, { i: 'bell', f: N.E6, at: 0.15, g: 0.18 }] },
  finish: { layer: 'reward', len: 1.4, ev: [
    { i: 'marimba', f: N.C5, at: 0, g: 0.7 }, { i: 'marimba', f: N.E5, at: 0.08, g: 0.72 }, { i: 'marimba', f: N.G5, at: 0.16, g: 0.75 },
    { i: 'marimba', f: N.A5, at: 0.24, g: 0.78 }, { i: 'marimba', f: N.C6, at: 0.32, g: 0.9 },
    { i: 'bell', f: N.C6, at: 0.42, g: 0.25 }, { i: 'bell', f: N.E6, at: 0.45, g: 0.2 }, { i: 'bell', f: N.G6, at: 0.48, g: 0.18 }] },
  coin: { layer: 'reward', len: 0.8, ev: [{ i: 'bell', f: N.E6, at: 0, g: 0.5 }, { i: 'bell', f: N.A6, at: 0.06, g: 0.55 }, { i: 'bell', f: N.C7, at: 0.13, g: 0.45 }, { noise: 'paper', at: 0, d: 0.03, g: 0.15, hz: 7000, sweep: 1 }] },
  star: { layer: 'reward', len: 0.9, ev: [{ i: 'bell', f: N.G6, at: 0, g: 0.32 }, { i: 'bell', f: N.C7, at: 0.05, g: 0.36 }, { i: 'bell', f: 2637, at: 0.1, g: 0.4 }] },
  stamp: { layer: 'reward', len: 0.55, ev: [{ noise: 'thump', at: 0, d: 0.09, g: 0.9, hz: 160 }, { i: 'wood', f: 300, at: 0, g: 0.6 }, { noise: 'paper', at: 0.01, d: 0.06, g: 0.3, hz: 2200, sweep: 0.8 }, { i: 'kalimba', f: N.C6, at: 0.15, g: 0.45 }] },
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
  // 정답: 마림바 두 음 + 톡 방울 + 작은 반짝 꼬리(밝고 짧게 — 다음 문제를 막지 않는다)
  correct: { layer: 'feedback', len: 0.62, ev: [{ i: 'marimba', f: N.G5, at: 0, g: 0.75 }, { i: 'marimba', f: N.C6, at: 0.085, g: 0.9 }, pop(N.C6, 0.085, 0.25), ...gl([N.E6, N.G6], 0.15, 0.045, 0.12)] },
  combo: { layer: 'reward', len: 0.85, ev: [bub(N.E5, 0, 0.5), bub(N.G5, 0.06, 0.55), bub(N.C6, 0.12, 0.6), { i: 'marimba', f: N.C6, at: 0.14, g: 0.8 }, ...gl([N.E6, N.G6, N.C7], 0.2, 0.04, 0.14)] },
  'combo-hot': { layer: 'reward', len: 1.0, ev: [...gl([N.G5, N.A5, N.C6, N.D6], 0, 0.05, 0.75, 'marimba'), pop(N.E6, 0.2, 0.35), ...gl([N.E6, N.G6, N.A6, N.C7], 0.22, 0.035, 0.18), whoosh(0.16, 0.18, 0.18, 1400, 3)] },
  best: { layer: 'reward', len: 1.4, ev: [...gl([N.C5, N.E5, N.G5, N.C6], 0, 0.1, 0.8, 'marimba'), { i: 'kalimba', f: N.E6, at: 0.42, g: 0.4 }, { i: 'bell', f: N.C6, at: 0.42, g: 0.25 }, { i: 'bell', f: N.G6, at: 0.45, g: 0.2 }, ...gl([N.C7, N.E6, N.G6, N.C7], 0.55, 0.06, 0.1)] },
  burst: { layer: 'reward', len: 1.0, ev: [whoosh(0, 0.16, 0.35, 700, 4), pop(N.G5, 0.12, 0.6), ...gl([N.C6, N.E6, N.G6, N.A6, N.C7], 0.16, 0.03, 0.2)] },
  start: { layer: 'feedback', len: 0.55, ev: [{ i: 'kalimba', f: N.C5, at: 0, g: 0.7 }, whoosh(0.03, 0.1, 0.15, 900, 2.5), { i: 'kalimba', f: N.G5, at: 0.09, g: 0.8 }, pop(N.C6, 0.2, 0.3)] },
  half: { layer: 'feedback', len: 0.6, ev: [...gl([N.E5, N.G5, N.C6], 0, 0.09, 0.8, 'marimba'), pop(N.E6, 0.2, 0.2)] },
  last: { layer: 'feedback', len: 0.7, ev: [{ i: 'marimba', f: N.G5, at: 0, g: 0.7 }, { i: 'marimba', f: N.G5, at: 0.11, g: 0.7 }, { i: 'marimba', f: N.C6, at: 0.22, g: 0.9 }, pop(N.C6, 0.22, 0.2)] },
  again: { layer: 'ui', len: 0.3, ev: [{ i: 'marimba', f: N.C5, at: 0, g: 0.5 }, { i: 'kalimba', f: N.G5, at: 0.08, g: 0.7 }, bub(N.C6, 0.1, 0.3)] },
  gift: { layer: 'reward', len: 1.2, ev: [{ noise: 'paper', at: 0, d: 0.14, g: 0.45, hz: 2400, sweep: 1.5, grain: true }, pop(N.G5, 0.16, 0.7), ...gl([N.C6, N.E6, N.G6, N.A6, N.C7], 0.2, 0.045, 0.25), { i: 'kalimba', f: N.C6, at: 0.24, g: 0.5 }] },
  mail: { layer: 'reward', len: 0.7, ev: [{ i: 'kalimba', f: N.C6, at: 0, g: 0.65 }, { noise: 'paper', at: 0, d: 0.05, g: 0.3, hz: 3000, sweep: 1.6 }, { i: 'kalimba', f: N.E6, at: 0.1, g: 0.7 }, { i: 'bell', f: N.G6, at: 0.2, g: 0.35 }] },
  water: { layer: 'reward', len: 0.9, ev: [bub(N.E6, 0, 0.45), bub(N.C6, 0.1, 0.5), bub(N.A5, 0.19, 0.5), bub(N.D6, 0.3, 0.45), bub(N.G5, 0.42, 0.55)] },
  sun: { layer: 'reward', len: 1.1, ev: [whoosh(0, 0.3, 0.12, 2000, 2), ...gl([N.C6, N.D6, N.E6, N.G6, N.A6, N.C7], 0.05, 0.06, 0.3)] },
  feed: { layer: 'reward', peak: -8, len: 0.8, ev: [bub(N.C5, 0, 0.5), bub(N.E5, 0.07, 0.5), bub(N.G5, 0.14, 0.55), bub(N.C6, 0.21, 0.6), { i: 'kalimba', f: N.C6, at: 0.3, g: 0.5 }] },
  rustle: { layer: 'ui', peak: -4, len: 0.3, ev: [{ noise: 'paper', at: 0, d: 0.17, g: 1.0, hz: 1600, sweep: 1.2, grain: true }] },
  grow: { layer: 'reward', len: 1.2, ev: [...gl([N.G4, N.C5, N.E5, N.G5, N.C6], 0, 0.09, 0.8, 'marimba'), whoosh(0.3, 0.2, 0.12, 1500, 2), ...gl([N.E6, N.G6, N.C7], 0.48, 0.05, 0.15)] },
  evolve: { layer: 'reward', len: 1.4, ev: [whoosh(0, 0.3, 0.3, 500, 5), ...gl([N.C5, N.E5, N.G5, N.C6, N.E6], 0.12, 0.07, 0.8, 'marimba'), pop(N.C6, 0.45, 0.5), { i: 'bell', f: N.C6, at: 0.48, g: 0.3 }, { i: 'bell', f: N.E6, at: 0.5, g: 0.25 }, { i: 'bell', f: N.G6, at: 0.52, g: 0.22 }, ...gl([N.C7, N.G6, N.C7], 0.62, 0.07, 0.1)] },
  hatch: { layer: 'reward', len: 0.9, ev: [{ i: 'wood', f: N.G5, at: 0, g: 0.5 }, { i: 'wood', f: N.E5, at: 0.12, g: 0.55 }, pop(N.G5, 0.26, 0.6), tweet(N.C6, 0.34, 0.45), tweet(N.G6, 0.46, 0.45)] },
  chirp: { layer: 'ui', len: 0.45, ev: [tweet(N.E6, 0, 0.55), tweet(N.G6, 0.12, 0.5)] },
  chime: { layer: 'reward', len: 1.0, ev: gl([N.E6, N.G6, N.C7], 0, 0.09, 0.5) },
  swish: { layer: 'ui', len: 0.32, ev: [{ i: 'wood', f: 1400, at: 0, g: 0.35 }, whoosh(0, 0.14, 0.35, 700, 4), { i: 'kalimba', f: N.E6, at: 0.12, g: 0.5 }] },
  'wear-1': { layer: 'ui', len: 0.35, ev: [pop(N.E5, 0, 0.7)] },
  'wear-2': { layer: 'reward', len: 0.7, ev: [pop(N.G5, 0, 0.6), { i: 'bell', f: N.E6, at: 0.06, g: 0.4 }, { i: 'bell', f: N.G6, at: 0.13, g: 0.35 }] },
  'wear-3': { layer: 'reward', len: 0.9, ev: [pop(N.G5, 0, 0.6), ...gl([N.C6, N.E6, N.G6, N.C7], 0.06, 0.045, 0.3)] },
  'wear-4': { layer: 'reward', len: 1.2, ev: [whoosh(0, 0.15, 0.2, 700, 4), pop(N.C6, 0.08, 0.6), { i: 'bell', f: N.C6, at: 0.1, g: 0.3 }, { i: 'bell', f: N.E6, at: 0.12, g: 0.25 }, ...gl([N.G6, N.A6, N.C7, 2637], 0.24, 0.06, 0.32)] },
  unwear: { layer: 'ui', len: 0.35, ev: [{ fx: 'pop', f: N.C5, at: 0, g: 0.5, down: true }] },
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

function strike(buf, instr, f, at, g, rand) {
  const I = INSTR[instr], start = Math.round(at * SR)
  for (const [ratio, amp, tau] of I.modes) {
    const hz = f * ratio
    if (hz > SR * 0.42) continue
    const len = Math.min(buf.length - start, Math.round(tau * 7 * SR))
    const phase = Math.random() * 0 // 결정적: 위상 0
    for (let n = 0; n < len; n++) {
      const t = n / SR
      const env = Math.exp(-t / tau) * (1 - Math.exp(-t / 0.0015)) // 1.5ms 어택
      buf[start + n] += g * amp * env * Math.sin(2 * Math.PI * hz * t + phase)
    }
  }
  // 말렛·손끝 접촉 잡음(4~8ms)
  const clen = Math.round(0.008 * SR), click = new Float64Array(clen)
  for (let n = 0; n < clen; n++) click[n] = rand() * Math.exp(-n / SR / 0.0018)
  const colored = bandpass(click, I.clickHz, 0.9)
  for (let n = 0; n < clen && start + n < buf.length; n++) buf[start + n] += g * I.click * colored[n] * 3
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
  for (const e of r.ev) e.noise ? noiseEv(buf, e, rand) : e.fx ? fxEv(buf, { ...e, f: e.f * k }) : strike(buf, e.i, e.f * k, e.at, e.g, rand)
  buf = room(buf)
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
const recipeHash = sha(Buffer.concat([recipeSrc, Buffer.from(String(VERSION))])).slice(0, 16)
const tmp = join(tmpdir(), `play-sfx-${process.pid}`); mkdirSync(tmp, { recursive: true })
let made = 0, skipped = 0
for (const name of Object.keys(RECIPES)) for (let v = 0; v < CENTS.length; v++) {
  const file = `${name}-${v + 1}.m4a`, dest = join(OUT, file)
  const prev = ledger.entries.find(e => e.file === file)
  if (!force && prev && prev.recipe === recipeHash && existsSync(dest)) { skipped++; continue }
  const wav = render(name, v), wavPath = join(tmp, `${name}-${v}.wav`)
  writeFileSync(wavPath, wav)
  // 패드 스피커가 못 내는 저역 제거 + AAC 모노 48kHz
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-af', 'highpass=f=120', '-ac', '1', '-ar', '48000', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', dest])
  const entry = {
    file, name, variant: v + 1, layer: RECIPES[name].layer, cents: CENTS[v],
    source: 'self-synth', license: 'Vocaflow 자체 제작(외부 소재 없음)', url: null,
    original_sha256: sha(wav), processed_sha256: sha(readFileSync(dest)),
    tool_plan: 'scripts/play-sfx/render.mjs 모달 합성 + ffmpeg highpass/aac', recipe: recipeHash, editor: 'claude', date: new Date().toISOString().slice(0, 10),
  }
  ledger.entries = ledger.entries.filter(e => e.file !== file).concat(entry)
  made++
}
rmSync(tmp, { recursive: true, force: true })
ledger.entries.sort((a, b) => a.file.localeCompare(b.file))
writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n')
console.log(`made ${made} · skipped ${skipped} · total ${ledger.entries.length}`)
