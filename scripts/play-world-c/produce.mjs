// scripts/play-world-c/produce.mjs
import { fishTurn } from './r52-cover.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { audio, evidence, verify, sha } from './audit.mjs'
import { width, height, fps, prepare, render, turn } from './stage.mjs'
import { performance } from './performance.mjs'
import { stories } from './stories.mjs'

const [unit, version] = process.argv.slice(2)
const enhanced = process.argv.includes('--performance')
const plans = enhanced ? performance(unit, stories[unit]) : stories[unit]
assert(plans && /^review-v[1-9]\d*$/.test(version))
const e = evidence(unit)
verify(e)
const { book_id, bundle_id, revision, elements_sha256, sentences } = e.t
assert.equal(plans.length, sentences.length)
const layers = await Promise.all(e.pages.map((p, i) => prepare(p, plans[i])))
const clips = await Promise.all(sentences.map((s) => audio(s.clear)))
const pad = (900 - clips.reduce((n, b) => n + (b.length - 44) / 1600, 0)) / clips.length
assert(pad > 27)
const mix = Buffer.alloc(30 * 48000)
let at = 0
const timeline = sentences.map((s, i) => {
  const b = clips[i],
    count = b.length - 44
  assert(
    b.readUInt32LE(24) === 24000 &&
      b.readUInt16LE(22) === 1 &&
      b.readUInt16LE(34) === 16 &&
      b.toString('ascii', 36, 40) === 'data' &&
      b.readUInt32LE(40) === count
  )
  const first = at
  at = i === clips.length - 1 ? 900 : at + Math.round(count / 1600 + pad)
  const offset = first * 1600 + Math.round(pad * 0.54) * 1600
  b.copy(mix, offset, 44)
  assert(Math.abs(count / 48000 - s.clear.seconds) < 0.005 && at * 1600 - offset - count > 12000)
  assert(plans[i].cue >= 0 && plans[i].cue < count / 48000)
  return {
    page: s.page,
    id: s.id,
    text: s.text,
    sceneStart: first / fps,
    start: offset / 48000,
    end: (offset + count) / 48000,
    sceneEnd: at / fps,
    sha256: s.clear.sha256,
    art: e.pages[i].webp_sha256,
    accent: offset / 48000 + plans[i].cue,
  }
})
const dir = 'art-src/game/story-c-next/' + unit + '-' + version
mkdirSync('art-src/game/story-c-next', { recursive: true })
mkdirSync(dir)
writeFileSync(
  dir + '/time.json',
  JSON.stringify({ book_id, bundle_id, revision, elements_sha256, timeline }, null, 2) + '\n'
)
writeFileSync(dir + '/voice.pcm', mix)
const file = dir + '/' + unit + '.mp4'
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
    width + 'x' + height,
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
    file,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
)
const done = once(proc, 'close')
let old
for (const [i, l] of layers.entries()) {
  const s = timeline[i],
    span = Math.round((s.sceneEnd - s.sceneStart) * fps)
  assert.equal(render(l, 0, true), l.plate)
  for (let f = 0; f < span; f++) {
    const frame = render(l, s.sceneStart + f / fps - s.start)
    const next =
      i && f < 10
        ? enhanced && unit === 'animals' && i === 5
          ? fishTurn(frame, old, f / 10, width, height)
          : turn(
              frame,
              old,
              f / 10,
              enhanced,
              enhanced && unit === 'body-friends' && [4, 5, 6].includes(i)
            )
        : frame
    if (!proc.stdin.write(next)) await once(proc.stdin, 'drain')
    if (f === span - 1) old = frame
  }
}
proc.stdin.end()
assert.equal((await done)[0], 0)
const decoded = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-'], {
  maxBuffer: 2000000,
})
const scores = timeline.map((s, i) => {
  const start = Math.round(s.start * 48000),
    src = clips[i].subarray(44)
  assert(src.equals(mix.subarray(start, start + src.length)))
  let a = 0,
    b = 0,
    c = 0
  for (let k = 0; k < src.length; k += 2) {
    const x = src.readInt16LE(k),
      y = decoded.readInt16LE(k + start)
    a += x * x
    b += y * y
    c += x * y
  }
  return c / Math.sqrt(a * b)
})
assert(Math.min(...scores) > 0.99)
console.log(unit, sha(readFileSync(file)), Math.min(...scores))
