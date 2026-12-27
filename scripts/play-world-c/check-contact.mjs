// scripts/play-world-c/check-contact.mjs
// Decode local review movies locally. Measure rendered pixels,
// independently of bone angles and the compositor's alpha masks.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
const { sources } = JSON.parse(readFileSync('scripts/play-world-c/supply-lock.json'))
const size = 480 * 320 * 3
function frames(unit, start, count) {
  const f = sources.find((s) => s.storyId === 'unit-fit-' + unit)
  assert.equal(sha(readFileSync(f.source)), f.sha256)
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-ss',
      String(start / 30),
      '-i',
      f.source,
      '-an',
      '-frames:v',
      String(count),
      '-vf',
      'scale=480:320',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: (count + 1) * size }
  )
  assert.equal(raw.length, count * size)
  return Array.from({ length: count }, (_, i) => raw.subarray(i * size, (i + 1) * size))
}
function scan(frame, x0, y0, x1, y1, select) {
  let n = 0,
    bottom = -1,
    left = Infinity,
    right = -1,
    xsum = 0,
    ysum = 0
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const j = 3 * (y * 480 + x)
      if (!select(frame[j], frame[j + 1], frame[j + 2])) continue
      n++
      bottom = Math.max(bottom, y)
      left = Math.min(left, x)
      right = Math.max(right, x)
      xsum += x
      ysum += y
    }
  return { n, bottom, left, right, x: xsum / n, y: ysum / n }
}
const stride = frames('feet-go', 533, 66)
const feet = stride.map((frame) =>
  scan(frame, 129, 267, 330, 316, (r, g, b) => r > g + 34 && b > g - 3 && b > 80)
)
const shirt = stride.map((frame) =>
  scan(frame, 175, 152, 304, 246, (r, g, b) => r > 180 && g > 115 && b < 98 && r > g + 15)
)
const span = (xs) => Math.max(...xs) - Math.min(...xs)
const contact = feet.filter((f) => f.bottom >= 301).length
const air = feet.filter((f) => f.bottom < 295).length
const dx = span(shirt.map((s) => s.x)),
  dy = span(shirt.map((s) => s.y))
console.log('feet-go', { contact, air, dx, dy, bottom: Math.max(...feet.map((f) => f.bottom)) })
assert(contact >= 22 && air >= 4 && dx > 7 && dy > 9)
assert(feet.every((f) => f.n > 0 && f.bottom < 308))
for (const near of [true, false]) {
  const minimum = Math.min(
    ...stride.map(
      (frame) =>
        scan(
          frame,
          121,
          261,
          335,
          320,
          (r, g, b) => r - g > 34 && b > g && b > 80 && (near ? r > 211 : r < 202)
        ).n
    )
  )
  console.log('feet-go', near ? 'near' : 'far', minimum)
  assert(minimum >= 110)
}
const water = (r, g, b) => b > r + 20 && g > r + 20
const question = frames('animals', 581, 139)
for (const frame of question) assert.equal(scan(frame, 0, 0, 480, 320, water).n, 0)
const revealed = scan(frames('animals', 739, 1)[0], 0, 0, 480, 320, water).n
console.log('animals', question.length, revealed)
assert(revealed > 2000)
const wide = frames('big-small', 837, 186)
for (const [i, frame] of wide.entries()) {
  for (const [x0, x1] of [
    [130, 170],
    [183, 224],
    [268, 305],
    [332, 372],
  ]) {
    const hoof = scan(frame, x0, 265, x1, 320, (r, g) => r > g + 14 && g < 86 && r < 148)
    assert(hoof.n > 65 && hoof.bottom < 315, 'hoof ' + x0 + ' frame ' + i)
  }
}
console.log('big-small', wide.length, 'wide frames, all four hooves inside')
