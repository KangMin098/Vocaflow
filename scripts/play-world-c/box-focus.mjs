// scripts/play-world-c/box-focus.mjs
// Pull focus only after the small box clears the large one. Preserve
// the existing jump, tracking shot, proportions and original audio packets.
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
const source = 'art-src/game/story-anim/a-horse-and-a-mouse-2d-v1.mp4'
assert.equal(
  sha(readFileSync(source)),
  '42bf1eddf4aaf258a2ac00dffc094aaecab659272880f5f66ba6c82a9a08a10d'
)
const version = process.argv[2]
assert(/^review-v[1-9]\d*$/.test(version))
const dir = 'art-src/game/story-c-next/big-small-' + version
mkdirSync(dir)
const output = dir + '/big-small.mp4'
const width = 1152,
  height = 768,
  area = width * height,
  size = area * 1.5
const decode = spawn(
  'ffmpeg',
  [
    '-v',
    'error',
    '-threads',
    '2',
    '-i',
    source,
    '-an',
    '-pix_fmt',
    'yuv420p',
    '-f',
    'rawvideo',
    '-',
  ],
  { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true }
)
const encode = spawn(
  'ffmpeg',
  [
    '-n',
    '-v',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'yuv420p',
    '-s',
    '1152x768',
    '-r',
    '30',
    '-i',
    '-',
    '-i',
    source,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:a',
    'copy',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-threads',
    '3',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    output,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
)
const done = [once(decode, 'close'), once(encode, 'close')]
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
async function focus(frame, t) {
  const active = ease((t - 24.65) / 0.43) * ease((27.83 - t) / 0.45)
  if (!active) return
  const zoom = ease((t - 25.15) / 0.95)
  const x0 = 400 + 56 * zoom,
    y0 = 687 - 24 * zoom
  for (const [offset, k] of [
    [0, 1],
    [area, 2],
    [area * 1.25, 2],
  ]) {
    const w = width / k,
      h = height / k
    const plane = frame.subarray(offset, offset + w * h)
    const blurred = await sharp(plane, { raw: { width: w, height: h, channels: 1 } })
      .blur(5 / k)
      .greyscale()
      .raw()
      .toBuffer()
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const rear = active * ease((x * k - x0 - 60) / 119)
        const value = plane[i] + rear * (blurred[i] - plane[i]) * 0.87
        const lift =
          k === 1
            ? active * ease(1 - ((x * k - x0) / 163) ** 2 - ((y * k - y0) / 119) ** 2) * 0.12
            : 0
        plane[i] = Math.round(
          value + (235 - value) * lift - (k === 1 ? (value - 16) * rear * 0.12 : 0)
        )
      }
  }
}
let frame = Buffer.alloc(size),
  filled = 0,
  index = 0
for await (const block of decode.stdout) {
  for (let i = 0; i < block.length; ) {
    const amount = Math.min(size - filled, block.length - i)
    block.copy(frame, filled, i, i + amount)
    filled += amount
    i += amount
    if (filled === size) {
      await focus(frame, index / 30)
      if (!encode.stdin.write(frame)) await once(encode.stdin, 'drain')
      index++
      filled = 0
      frame = Buffer.allocUnsafe(size)
    }
  }
}
encode.stdin.end()
assert.equal(index, 1023)
assert.equal(filled, 0)
for (const [code] of await Promise.all(done)) assert.equal(code, 0)
const audio = (file) =>
  sha(execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-c:a', 'copy', '-f', 'adts', '-']))
assert.equal(audio(output), audio(source))
console.log(sha(readFileSync(output)), index, audio(output))
