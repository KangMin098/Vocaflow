// scripts/play-world-c/performance.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { performance, tuckFins, expression, finishSurface } from './performance.mjs'
import { liftAngles, runningPose } from './hinges.mjs'
import { stories } from './stories.mjs'

test('fish keeps both fins open through the question, then near fold leads far fold', () => {
  const grid = new Float32Array(480 * 320 * 2)
  const offset = (x) => (480 * 100 + x) * 2 + 1
  const fold = (t) => tuckFins(grid, 480, 320, 1, 1, t)
  fold(1.49)
  assert(grid.every((x) => x === 0))
  fold(1.54)
  assert(grid[offset(55)] < 0)
  assert.equal(grid[offset(435)], 0)
  grid.fill(0)
  fold(2.12)
  assert(grid[offset(435)] < 0)
  assert.equal(grid[offset(240)], 0)
  assert.equal(grid[(480 * 207 + 50) * 2 + 1], 0)
})
test('two distinct up strokes settle and runners exchange front leg every half stride', () => {
  for (const i of [0, 1]) {
    assert(liftAngles(0)[i] < liftAngles(0.48)[i])
    assert(liftAngles(0.48)[i] < liftAngles(1.1)[i])
    assert(Math.abs(liftAngles(3.6)[i]) < 0.001)
  }
  const separation = (t) => runningPose(t, 0).ankle[0] - runningPose(t, 1).ankle[0]
  assert(separation(2.584) * separation(3.039) < 0)
  for (let f = 0; f < 150; f++)
    for (const i of [0, 1]) {
      const { hip, knee, ankle } = runningPose(f / 30, i)
      const length = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
      assert(Math.abs(length(hip, knee) - 30) < 1e-6)
      assert(Math.abs(length(knee, ankle) - 34) < 1e-6)
    }
})
test('eye blink reuses the surface above and the focus leaves the iris bright', () => {
  const plan = performance('body-friends', stories['body-friends'])[1]
  const plate = Buffer.alloc(480 * 320 * 3, 215)
  const eye = (169 * 480 + 150) * 3
  plate[eye] = 37
  assert.equal(expression({ plate, plan }, 1.78, 480)[eye], 215)
  assert.equal(expression({ plate, plan }, 2.35, 480)[eye], 37)
  finishSurface(plate, plan, 2.08, 480)
  assert(plate[0] < 180)
  assert.equal(plate[eye], 37)
})
test('white disc gets a moving shadow and water refracts the backdrop within the rim', () => {
  const plate = Buffer.alloc(480 * 320 * 3, 245)
  const page = performance('colors', stories.colors.slice(0, 3))[2]
  const [x, at] = page.discs[0]
  finishSurface(plate, page, at, 480)
  assert(plate[(161 * 480 + x + 34) * 3] < 240)
  const glass = performance('breakfast', stories.breakfast)[4]
  plate.fill(116)
  for (let y = 0; y < 320; y++) plate[(y * 480 + 60) * 3] = 225
  finishSurface(plate, glass, glass.cue, 480)
  assert(plate[(190 * 480 + 237) * 3] > 144)
  assert.equal(plate[(190 * 480 + 135) * 3], 116)
})
