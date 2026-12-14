// scripts/play-sfx/evaluate.mjs
//
// Play 효과음 자동 평가 — 귀 검수 전에 수치로 거를 수 있는 것을 전부 잰다(PLAY_SOUND_DESIGN §5-3 · §5-4).
// 파일을 ffmpeg 로 PCM(48kHz 모노 float)으로 풀어 다음을 계산하고 0~5점으로 환산한다.
//
//  품질(quality)
//   - attack   : 첫 소리가 피크의 −6dB 에 닿는 시각 — 모션 접촉과 맞으려면 짧을수록 좋다(≤10ms 만점)
//   - clip     : |x| ≥ 0.99 표본 수 — 0 이어야 한다
//   - centroid : 스펙트럼 무게중심 — 패드 스피커가 또렷하게 내는 700~3500Hz 안이면 만점
//   - harsh    : 5kHz 이상 에너지 비율 — 아이 귀에 쏘는 소리, 낮을수록 좋다(≤8% 만점)
//   - mud      : 200Hz 이하 에너지 비율 — 패드에서 웅웅거림, 낮을수록(≤10% 만점)
//   - length   : 들리는 길이(−40dB 위)가 층 예산 안인가(조작 0.3 · 판정 0.6 · 보상 1.3초)
//  재미(fun) — 층마다 기대가 다르다(조작은 담백해야 재미를 해치지 않는다)
//   - onsets   : 새로 시작하는 소리 덩어리 수(조작 1~2 · 판정 2~4 · 보상 3 이상)
//   - motion   : 시간에 따른 음 높이(무게중심) 변화 폭 — 보상은 움직임(상승)이 있어야 한다
//   - rise     : 보상·정답은 끝이 시작보다 높을 것(오르는 소리 = 성취)
//  체계
//   - order    : 층 평균 피크 조작 < 판정 < 보상
//   - contrast : 정답과 다시의 무게중심 차 ≥ 1 옥타브(귀로 바로 구별)
//   - variants : 같은 소리의 변주 3개가 서로 다를 것(해시 다름 · 무게중심 차 > 0.5%)
//
// 실행: node scripts/play-sfx/evaluate.mjs [--json]   (종료 코드 1 = 기준 미달 있음)

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const DIR = join(ROOT, 'apps/web/public/audio/play-sfx')
const SR = 48000
const BUDGET = { ui: 0.3, feedback: 0.6, reward: 1.3 }
const ONSETS = { ui: [1, 3], feedback: [1, 6], reward: [3, 40] }
const RISING = new Set(['correct', 'combo', 'combo-hot', 'best', 'finish', 'grow', 'evolve', 'sun', 'feed', 'half', 'last', 'start', 'gift', 'burst', 'wear-2', 'wear-3', 'wear-4', 'mail', 'hatch', 'chime', 'again'])

function pcm(file) {
  const buf = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 64 << 20 })
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
}

/** 1024점 FFT(반복 기수 2) — 크기 스펙트럼 */
function spectrum(frame) {
  const n = frame.length, re = Float64Array.from(frame), im = new Float64Array(n)
  for (let i = 0; i < n; i++) re[i] *= 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1))
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = i + k, b = a + len / 2
      const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti
    }
  }
  const mag = new Float64Array(n / 2)
  for (let k = 0; k < n / 2; k++) mag[k] = re[k] * re[k] + im[k] * im[k]
  return mag
}

export function analyse(x) {
  let peak = 0, clip = 0
  for (const v of x) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= 0.99) clip++ }
  // 어택: 첫 소리(피크 −30dB 위) 뒤 80ms 안의 첫 타격 최대치의 절반에 닿는 시간 + 앞 무음
  let first = 0; while (first < x.length && Math.abs(x[first]) < peak * 0.03) first++
  let local = 0; for (let i = first; i < Math.min(x.length, first + 0.08 * SR); i++) local = Math.max(local, Math.abs(x[i]))
  let reach = first; while (reach < x.length && Math.abs(x[reach]) < local * 0.5) reach++
  const attack = reach / SR
  // 들리는 길이: 10ms 창 RMS 가 피크 −40dB 위인 마지막 시각
  const win = 480, gate = peak * 0.01
  let audible = 0
  const rms = []
  for (let i = 0; i + win <= x.length; i += win) {
    let s = 0; for (let j = 0; j < win; j++) s += x[i + j] * x[i + j]
    const r = Math.sqrt(s / win); rms.push(r); if (r > gate) audible = (i + win) / SR
  }
  // 소리 덩어리 시작: 스펙트럼 플럭스(512점 · 홉 256) 봉우리 — 겹쳐 울리는 아르페지오의 새 음도 센다
  const flux = []; let prev = null
  for (let i = 0; i + 512 <= x.length; i += 256) {
    const mag = spectrum(x.subarray(i, i + 512)).map(Math.sqrt)
    let d = 0; if (prev) for (let k = 4; k < mag.length; k++) { const v = mag[k] - prev[k]; if (v > 0) d += v }
    flux.push(d); prev = mag
  }
  const fmax = Math.max(0, ...flux)
  let onsets = 0, lastOn = -99
  for (let i = 1; i < flux.length - 1; i++) if (flux[i] > fmax * 0.12 && flux[i] >= flux[i - 1] && flux[i] > flux[i + 1] && i - lastOn >= 7) { onsets++; lastOn = i }
  if (onsets === 0 && peak > 0) onsets = 1
  // 스펙트럼: 1024점 프레임(50% 겹침), 에너지 가중 평균
  const N = 1024, hz = SR / N
  let e = 0, cNum = 0, hi = 0, lo = 0
  const track = []
  for (let i = 0; i + N <= x.length; i += N / 2) {
    const mag = spectrum(x.subarray(i, i + N))
    let fe = 0, fc = 0
    for (let k = 1; k < mag.length; k++) { const f = k * hz; fe += mag[k]; fc += mag[k] * f; if (f >= 5000) hi += mag[k]; if (f <= 200) lo += mag[k] }
    e += fe; cNum += fc
    if (fe > 1e-6) track.push({ t: i / SR, c: fc / fe, w: fe })
  }
  const centroid = cNum / Math.max(e, 1e-12)
  // 움직임·상승: 에너지 있는 프레임(최대 대비 −20dB 위)의 무게중심 궤적(옥타브)
  const wmax = Math.max(0, ...track.map(f => f.w))
  const loud = track.filter(f => f.w > wmax * 0.01)
  const oct = loud.map(f => Math.log2(f.c))
  const motion = oct.length ? Math.max(...oct) - Math.min(...oct) : 0
  const third = Math.max(1, Math.floor(oct.length / 3))
  const avg = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length)
  const rise = oct.length >= 3 ? avg(oct.slice(-third)) - avg(oct.slice(0, third)) : 0
  // 들리는 대표 음: 에너지가 가장 큰 4096점 구간의 최대 봉우리(미끄러지는 방울·거품은 도착음이 귀에 남는다)
  const P = 4096; let best = first, bestE = -1
  for (let i = first; i + P <= x.length; i += 1024) { let e2 = 0; for (let j = i; j < i + P; j += 4) e2 += x[j] * x[j]; if (e2 > bestE) { bestE = e2; best = i } }
  const seg = new Float32Array(P); seg.set(x.subarray(best, Math.min(x.length, best + P)))
  const pm = spectrum(seg); let kb = 3; for (let k = 3; k < pm.length; k++) if (pm[k] > pm[kb]) kb = k
  const a0 = Math.log(pm[kb - 1] + 1e-20), b0 = Math.log(pm[kb] + 1e-20), c0 = Math.log(pm[kb + 1] + 1e-20)
  const pitch = (kb + 0.5 * (a0 - c0) / (a0 - 2 * b0 + c0)) * SR / P
  let ss = 0, cnt = 0; for (let i = first; i < Math.min(x.length, Math.round(audible * SR)); i++) { ss += x[i] * x[i]; cnt++ }
  const rmsDb = 10 * Math.log10(ss / Math.max(1, cnt) + 1e-12)
  return { pitch, rmsDb, peakDb: 20 * Math.log10(peak || 1e-9), clip, attack, audible, onsets, centroid, harsh: hi / Math.max(e, 1e-12), mud: lo / Math.max(e, 1e-12), motion, rise }
}

const lin = (v, good, bad) => Math.max(0, Math.min(5, 5 * (bad - v) / (bad - good))) // good 이하 5점 → bad 이상 0점

export function score(name, layer, m) {
  const q = {
    attack: lin(m.attack, 0.01, 0.06),
    clip: m.clip === 0 ? 5 : 0,
    centroid: m.centroid >= 700 && m.centroid <= 3500 ? 5 : m.centroid < 700 ? lin(700 / m.centroid, 1, 2) : lin(m.centroid / 3500, 1, 2),
    harsh: lin(m.harsh, 0.08, 0.3),
    mud: lin(m.mud, 0.1, 0.4),
    length: lin(m.audible / BUDGET[layer], 1, 1.6),
  }
  const [lo, hi] = ONSETS[layer]
  const f = {
    onsets: m.onsets >= lo && m.onsets <= hi ? 5 : m.onsets < lo ? 5 * m.onsets / lo : lin(m.onsets / hi, 1, 2),
    motion: layer === 'ui' ? 5 : lin(-m.motion, -0.5, 0),
    rise: RISING.has(name) ? lin(-m.rise, -0.15, 0.25) : 5,
  }
  const mean = o => Object.values(o).reduce((s, v) => s + v, 0) / Object.values(o).length
  return { quality: +mean(q).toFixed(2), fun: +mean(f).toFixed(2), q, f }
}

function main() {
  const ledger = JSON.parse(readFileSync(join(DIR, 'LEDGER.json'), 'utf8'))
  const rows = []
  for (const e of ledger.entries) {
    const m = analyse(pcm(join(DIR, e.file)))
    rows.push({ file: e.file, name: e.name, variant: e.variant, layer: e.layer, sha: e.processed_sha256, m, s: score(e.name, e.layer, m) })
  }
  const problems = []
  // 소리별(변주 3개 평균)
  const byName = {}
  for (const r of rows) (byName[r.name] ??= []).push(r)
  const table = Object.entries(byName).map(([name, rs]) => {
    const q = rs.reduce((s, r) => s + r.s.quality, 0) / rs.length, f = rs.reduce((s, r) => s + r.s.fun, 0) / rs.length
    const weak = Object.entries({ ...rs[0].s.q, ...rs[0].s.f }).filter(([, v]) => v < 3.5).map(([k, v]) => `${k}=${v.toFixed(1)}`)
    if (q < 4 || f < 4) problems.push(`${name}: 품질 ${q.toFixed(2)} 재미 ${f.toFixed(2)} 약점 ${weak.join(' ')}`)
    // 변주 구별
    const shas = new Set(rs.map(r => r.sha)); const cs = rs.map(r => r.m.centroid)
    if (shas.size < rs.length || Math.max(...cs) / Math.min(...cs) < 1.005) problems.push(`${name}: 변주 3개가 거의 같다`)
    return { name, layer: rs[0].layer, quality: +q.toFixed(2), fun: +f.toFixed(2), weak, ...Object.fromEntries(['attack', 'audible', 'onsets', 'centroid', 'harsh', 'mud', 'motion', 'rise', 'peakDb'].map(k => [k, +rs[0].m[k].toFixed(3)])) }
  })
  // 음계 정확도: 악기음(나무·종이 위주 소리 제외)의 첫 음이 C장조 5음에서 ±50센트 안(변주 ±30 + FFT 측정 오차 약 ±15)
  const NONTONAL = new Set(['tap', 'flip', 'page', 'rustle', 'retry', 'swish', 'stamp'])
  const PENTA = [0, 2, 4, 7, 9]
  for (const r of rows) if (!NONTONAL.has(r.name)) {
    const midi = 69 + 12 * Math.log2(r.m.pitch / 440), pc = ((midi % 12) + 12) % 12
    const off = Math.min(...PENTA.flatMap(p => [Math.abs(pc - p), Math.abs(pc - p - 12), Math.abs(pc - p + 12)])) * 100
    if (off > 50) problems.push(`${r.file}: 첫 음 ${r.m.pitch.toFixed(0)}Hz 가 음계에서 ${off.toFixed(0)}센트 벗어남`)
  }
  // 층 안 음량 고르기: 들리는 구간 RMS 가 층 중앙값에서 ±4dB 안(상용 UI 사운드 팩의 일관성 기준)
  for (const l of ['ui', 'feedback', 'reward']) {
    const rs = rows.filter(r => r.layer === l && r.variant === 1), v = rs.map(r => r.m.rmsDb).sort((a, b) => a - b), med = v[Math.floor(v.length / 2)]
    for (const r of rs) if (Math.abs(r.m.rmsDb - med) > 4 && r.name !== 'retry') problems.push(`${r.name}: 층(${l}) 음량 중앙값 대비 ${(r.m.rmsDb - med).toFixed(1)}dB`)
  }
  // 층 음량 순서
  const layerPeak = l => { const a = rows.filter(r => r.layer === l).map(r => r.m.peakDb); return a.reduce((s, v) => s + v, 0) / a.length }
  const P = { ui: layerPeak('ui'), feedback: layerPeak('feedback'), reward: layerPeak('reward') }
  if (!(P.ui < P.feedback && P.feedback < P.reward)) problems.push(`층 음량 순서 어긋남 ${JSON.stringify(P)}`)
  // 정답·다시 대비
  const c = n => byName[n][0].m.centroid
  const contrast = Math.abs(Math.log2(c('correct') / c('retry')))
  if (contrast < 1) problems.push(`정답·다시 무게중심 차 ${contrast.toFixed(2)}옥타브 < 1`)
  const avgQ = table.reduce((s, t) => s + t.quality, 0) / table.length, avgF = table.reduce((s, t) => s + t.fun, 0) / table.length
  const summary = { sounds: table.length, files: rows.length, avgQuality: +avgQ.toFixed(2), avgFun: +avgF.toFixed(2), pass: table.filter(t => t.quality >= 4 && t.fun >= 4).length, layerPeakDb: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, +v.toFixed(1)])), correctRetryOctaves: +contrast.toFixed(2) }
  if (process.argv.includes('--json')) console.log(JSON.stringify({ summary, table, problems }, null, 2))
  else {
    for (const t of table.sort((a, b) => (a.quality + a.fun) - (b.quality + b.fun))) console.log(`${t.name.padEnd(10)} ${t.layer.padEnd(8)} Q${t.quality.toFixed(2)} F${t.fun.toFixed(2)}  len${t.audible}s on${t.onsets} c${Math.round(t.centroid)} hi${t.harsh} lo${t.mud} mv${t.motion} rise${t.rise} ${t.weak.join(' ')}`)
    console.log('\n' + JSON.stringify(summary))
    for (const p of problems) console.log('✗ ' + p)
  }
  process.exitCode = problems.length ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
