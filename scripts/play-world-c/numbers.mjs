// scripts/play-world-c/numbers.mjs
import { bendPaper } from './relief.mjs'
import sharp from 'sharp'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { audio, evidence, verify, sha } from './audit.mjs'

// Bounds in the 480 x 320 composition. Hinge times relative to the clear clip.
const continuous = process.argv[2] === 'review-v7'
const scenes = [
  [5.5, 240, [[92, 387, 1.1]]],
  [
    5,
    236,
    [
      [23, 233, 0.93],
      [233, 468, 1.42],
    ],
  ],
  [
    4.5,
    236,
    [
      [5, 165, 0.85],
      [165, 321, 1.22],
      [321, 479, 1.59],
    ],
  ],
  [
    5.5,
    244,
    [
      [10, 241, 0.82],
      [241, 471, 1.43],
    ],
  ],
  [4.5, 269, [[150, 325, 0.88]]],
  [
    5,
    269,
    [
      [75, 237, 1.12],
      [237, 402, 1.73],
    ],
  ],
]
const W = 1152,
  H = 768,
  S = W / 480,
  fps = 30
const raw = { width: W, height: H, channels: 3 }
const clamp = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const px = (x, y) => 3 * (y * W + x)

async function prepare(page, i) {
  const src = execFileSync('git', [
    'show',
    '922441f61:apps/web/public/kids/papercut/story/unit-fit-numbers/p' + page.page + '.webp',
  ])
  assert.equal(sha(src), page.webp_sha256)
  const original = await sharp(src).resize(W, H).removeAlpha().raw().toBuffer()
  const base = Buffer.from(original)
  const [duration, bottom, parts] = scenes[i]
  const foot = Math.round(bottom * S)
  const actors = parts.map(([l, r, cue]) => {
    const left = Math.round(l * S),
      right = Math.round(r * S)
    const mask = Buffer.alloc(W * H)
    let top = foot
    for (let y = 0; y < foot; y++)
      for (let x = left; x < right; x++) {
        const k = px(x, y),
          red = original[k],
          green = original[k + 1],
          blue = original[k + 2]
        // Preserve the handle void and the gaps between rays and brim.
        const key =
          i < 2
            ? red - blue
            : i === 2
              ? red - green - 64
              : i === 3
                ? green - red
                : blue - green + 22
        // The cream paper and the shell overlap in colour. Trace the outline
        // from the original crown to the flattened resting point instead.
        const dy = y / S - 171.8
        const cx = i === 4 ? 238.4 : left < 150 * S ? 158 : 317
        const radius =
          (i === 4 ? 75.5 : 74.5) *
          (1 + (0.13 * dy) / 93) *
          Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(dy) / 93, dy > 0 ? 2.48 : 2)))
        if (i >= 4 ? Math.abs(x / S - cx) < radius : key > 0) {
          mask[k / 3] = 255
          top = Math.min(top, y)
        }
      }
    assert(top < foot - 100)
    return { left, right, cue, mask, top, foot }
  })
  if (continuous) {
    for (const actor of actors)
      actor.matte = await sharp(actor.mask, { raw: { width: W, height: H, channels: 1 } })
        .blur(8)
        .greyscale()
        .raw()
        .toBuffer()
    return { original, actors, duration, i }
  }
  // Rebuild the covered stage with horizontal paper grain from the same page.
  for (let y = 0; y < Math.min(H, foot + 42); y++) {
    for (let x = 0; x < W; x++) {
      const k = px(x, y)
      const edge = px(1 + (x % 17), y)
      const factor =
        i < 2
          ? clamp((foot + 29 - y) / 15)
          : clamp((foot + 42 - y) / 30) * smooth((y / S - [0, 23, 60, 44, 45, 45][i]) / 28)
      const strength =
        i === 0
          ? smooth((x / S - 64) / 52) * smooth((402 - x / S) / 44)
          : i === 1
            ? smooth((x / S - 3) / 23) * smooth((480 - x / S) / 16)
            : 1
      for (let c = 0; c < 3; c++) {
        const skyY = Math.max(0, Math.round(y - (i === 0 ? 68 : 25) * Math.sin((x / W) * Math.PI)))
        const skyX = Math.round((i === 0 ? 406 : 226) * S) + Math.floor((x / W) * 21)
        const sample = i < 2 ? original[px(skyX, skyY) + c] : original[edge + c]
        base[k + c] = original[k + c] + (sample - original[k + c]) * factor * strength
      }
    }
  }
  // Use the original fibres above the subjects to break up sampling bands.
  const soft = await sharp(base, { raw })
    .blur(i < 2 ? 3 : 1.4)
    .raw()
    .toBuffer()
  for (let y = 0; y < foot; y++)
    for (let x = 0; x < W; x++) {
      const k = px(x, y)
      const fibre = original[px(x, y % 56) + 1] - original[px(Math.max(0, x - 3), y % 56) + 1]
      for (let c = 0; c < 3; c++)
        base[k + c] = Math.round(
          Math.max(0, Math.min(255, soft[k + c] + Math.max(-3, Math.min(3, fibre)) * 0.52))
        )
    }
  return { base, original, actors, duration, i }
}

// Two linked paper folds. Each section turns about its own crease. Projected
// length, light, contact and the near lip follow the same fold angle.
function frame(scene, time, reduced) {
  if (continuous) return reduced ? scene.original : bendPaper(scene, time, W)
  const { actors, original, base } = scene
  const last = actors.at(-1).cue
  if (reduced || time >= last + 0.85) return original
  const out = Buffer.from(base)
  const settle = smooth((time - last - 0.54) / 0.31)
  for (const { cue, left, right, top, foot, mask } of actors) {
    const u = clamp((time - cue + 0.14) / 0.76)
    if (scene.i >= 2 && u > 0) {
      const center = (left + right) / 2 - (scene.i === 2 ? 42 : 0)
      const radius = (right - left) * (scene.i >= 4 ? 0.31 : 0.44)
      for (let y = foot - 46; y < foot + 34; y++)
        for (let x = Math.max(0, left - 80); x < Math.min(W, right + 80); x++) {
          const d = ((x - center - 23) / radius) ** 2 + ((y - foot + 14) / 18) ** 2
          const light = 1 - 0.42 * smooth(u * 2) * Math.exp(-d * 1.5)
          const k = px(x, y)
          for (let c = 0; c < 3; c++) out[k + c] *= light
        }
    }
    if (!u) continue
    const a = 1.56 * (1 - smooth(u * 1.42)),
      b = 1.56 * (1 - smooth((u - 0.24) / 0.76))
    const half = (foot - top) / 2,
      lower = half * Math.cos(a),
      upper = half * Math.cos(b)
    const crease = foot - lower
    for (let y = Math.ceil(crease - upper); y < foot; y++) {
      const near = y >= crease
      const sy = Math.min(
        foot - 1,
        Math.round(foot - (near ? (foot - y) / Math.cos(a) : half + (crease - y) / Math.cos(b)))
      )
      const depth = near ? (foot - sy) * Math.sin(a) : (sy - top) * Math.sin(b)
      const light =
        1 +
        (near ? -0.27 : 0.13) * Math.sin(near ? a : b) -
        0.13 * Math.sin(b) * Math.exp(-Math.abs(y - crease) / 4)
      const shift = Math.round(depth * 0.09)
      for (let x = left; x < right; x++) {
        if (!mask[sy * W + x]) continue
        const k = px(x, y),
          src = px(x, sy)
        const shadow = px(x + 3 + shift, y + 4 + shift)
        if (x + 5 + shift < W && !mask[sy * W + x + 3 + shift]) {
          for (let c = 0; c < 3; c++) out[shadow + c] *= 0.91
        }
        for (let c = 0; c < 3; c++) out[k + c] = Math.min(255, original[src + c] * light)
      }
    }
  }
  if (settle) for (let j = 0; j < out.length; j++) out[j] += settle * (original[j] - out[j])
  return out
}

const e = evidence('numbers')
verify(e)
const t = e.t
assert.equal(t.book_id, '11797e99-7640-45ed-b87b-5ada8d3ea641')
const dir = 'art-src/game/story-c-numbers/' + process.argv[2]
assert(/^[a-z]+-v\d+$/.test(process.argv[2]))
const layers = await Promise.all(e.pages.map(prepare))
const clips = await Promise.all(t.sentences.map((s) => audio(s.clear)))
const mix = Buffer.alloc(30 * 48000)
let at = 0
const timeline = t.sentences.map((s, i) => {
  const buf = clips[i],
    start = at + 0.65
  assert(
    buf.readUInt32LE(24) === 24000 &&
      buf.readUInt16LE(22) === 1 &&
      buf.readUInt16LE(34) === 16 &&
      buf.toString('ascii', 36, 40) === 'data' &&
      buf.readUInt32LE(40) === buf.length - 44
  )
  const end = +(start + (buf.length - 44) / 48000).toFixed(9)
  assert(Math.abs(end - start - s.clear.seconds) < 0.005 && end < at + layers[i].duration - 0.4)
  buf.copy(mix, Math.round(start * 48000), 44)
  const sceneStart = at
  at += layers[i].duration
  return {
    page: s.page,
    id: s.id,
    text: s.text,
    sceneStart,
    start,
    end,
    sceneEnd: at,
    sha256: s.clear.sha256,
    art: e.pages[i].webp_sha256,
    hinges: layers[i].actors.map((a) => +(a.cue + start - 0.14).toFixed(3)),
  }
})
assert.equal(at, 30)
mkdirSync('art-src/game/story-c-numbers', { recursive: true })
mkdirSync(dir)
writeFileSync(
  dir + '/time.json',
  JSON.stringify(
    {
      book_id: t.book_id,
      bundle_id: t.bundle_id,
      revision: t.revision,
      elements_sha256: t.elements_sha256,
      timeline,
    },
    null,
    2
  ) + '\n'
)
writeFileSync(dir + '/voice.pcm', mix)
const proc = spawn(
  'ffmpeg',
  [
    '-n',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    W + 'x' + H,
    '-r',
    '30',
    '-i',
    'pipe:0',
    '-f',
    's16le',
    '-ar',
    '24000',
    '-ac',
    '1',
    '-i',
    dir + '/voice.pcm',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '96k',
    '-movflags',
    '+faststart',
    dir + '/numbers.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
)
const done = once(proc, 'close')
for (const layer of layers) {
  assert.equal(frame(layer, 0, true), layer.original)
  for (let f = 0; f < layer.duration * fps; f++) {
    if (!proc.stdin.write(frame(layer, f / fps - 0.65, false))) await once(proc.stdin, 'drain')
  }
}
proc.stdin.end()
assert.equal((await done)[0], 0)
