// scripts/play-world-c/hinges.mjs
// Paper parts come from the very page being narrated. All pivots are in
// the original 480 x 320 composition, independent of output resolution.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
import sharp from 'sharp'
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const rise = (t, a, b) => ease((t - a) / (b - a))
const bell = (t, w) => Math.exp(-((t / w) ** 2))
function rotate([x, y], [cx, cy], a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy)]
}
// Premultiplied edges keep the sky out of the hinge when the paper rotates.
async function cut(plate, width, inside) {
  const h = plate.length / (3 * width),
    k = width / 480
  const mask = Buffer.alloc(width * h)
  let left = width,
    right = 0,
    top = h,
    bottom = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x,
        j = i * 3
      if (!inside(x / k, y / k, plate[j], plate[j + 1], plate[j + 2])) continue
      mask[i] = 255
      left = Math.min(x, left)
      right = Math.max(x, right)
      top = Math.min(y, top)
      bottom = Math.max(y, bottom)
    }
  const alpha = await sharp(mask, { raw: { width, height: h, channels: 1 } })
    .blur(1)
    .greyscale()
    .raw()
    .toBuffer()
  return {
    plate,
    alpha,
    width,
    k,
    left: left - 4,
    right: right + 4,
    top: top - 4,
    bottom: bottom + 4,
  }
}
function place(out, part, origin, target, angle, shadow = 0) {
  const { plate, alpha, width, k, left, right, top, bottom } = part
  const ox = origin[0] * k,
    oy = origin[1] * k,
    tx = target[0] * k,
    ty = target[1] * k
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const points = [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
  ].map((v) => rotate(v, [ox, oy], angle))
  const xs = points.map((p) => p[0] + tx - ox),
    ys = points.map((p) => p[1] + ty - oy)
  const x0 = Math.max(0, Math.floor(Math.min(...xs))),
    x1 = Math.min(width, Math.ceil(Math.max(...xs)))
  const y0 = Math.max(0, Math.floor(Math.min(...ys))),
    y1 = Math.min(out.length / (width * 3), Math.ceil(Math.max(...ys)))
  for (let y = y0; y < y1; y++) {
    let u = ox + c * (x0 - tx) + s * (y - ty),
      v = oy - s * (x0 - tx) + c * (y - ty)
    for (let x = x0; x < x1; x++, u += c, v -= s) {
      if (
        u < left ||
        v < top ||
        u >= right ||
        v >= bottom ||
        u < 0 ||
        v < 0 ||
        u >= width - 1 ||
        v >= alpha.length / width - 1
      )
        continue
      const a = u | 0,
        b = v | 0,
        i = b * width + a,
        fx = u - a,
        fy = v - b
      const w0 = (alpha[i] * (1 - fx) * (1 - fy)) / 255,
        w1 = (alpha[i + 1] * fx * (1 - fy)) / 255,
        w2 = (alpha[i + width] * (1 - fx) * fy) / 255,
        w3 = (alpha[i + width + 1] * fx * fy) / 255
      const w = w0 + w1 + w2 + w3
      if (!w) continue
      const dst = (y * width + x) * 3
      for (let j = 0; j < 3; j++) {
        const m = i * 3 + j
        out[dst + j] = Math.round(
          out[dst + j] * (1 - (shadow || 1) * w) +
            (shadow
              ? 0
              : plate[m] * w0 +
                plate[m + 3] * w1 +
                plate[m + width * 3] * w2 +
                plate[m + width * 3 + 3] * w3)
        )
      }
    }
  }
}
export function liftAngles(t) {
  // Two separate "up" stresses, followed by a held, fully extended arm.
  const first = rise(t, -0.03, 0.39),
    second = rise(t, 0.55, 1.05)
  const settle = bell(t - 1.21, 0.17) - 0.32 * bell(t - 1.47, 0.2)
  return [
    -0.18 + 0.09 * first + 0.09 * second + 0.018 * settle,
    -0.86 + 0.4 * first + 0.46 * second + 0.061 * settle - 0.09 * bell(t - 2.49, 0.2),
  ]
}
export async function armParts(plate, width) {
  const k = width / 480
  const elbow = [162, 85]
  const lower = await cut(plate, width, (x, y, r, g, b) => {
    if (y > 93 || x < 134 || x > 178 || r < b + 3) return false
    if (y < 41) return true
    const edge = 146 + (y - 41) * 0.115
    return x >= edge && x <= 170 + (y - 41) * 0.12 && g < 209
  })
  const clean = Buffer.from(plate)
  // Continue the existing diagonal paper gill behind the forearm.
  for (let y = 0; y < Math.ceil(89 * k); y++) {
    const py = y / k
    for (let x = Math.floor(134 * k); x < Math.ceil(179 * k); x++) {
      const px = x / k
      if (py > 44 && (px < 144 + (py - 41) * 0.115 || px > 172 + (py - 41) * 0.12)) continue
      const sample = py < 58 ? [110, py] : [141, py - (px - 141) * 0.68]
      const f = ease((89 - py) / 6) * ease((py - 5) / 5)
      for (let c = 0; c < 3; c++) {
        const i = (y * width + x) * 3 + c
        const l = plate[(y * width + Math.round(130 * k)) * 3 + c],
          r = plate[(y * width + Math.round(181 * k)) * 3 + c]
        const sky =
          py < 58
            ? l + (r - l) * ease((px - 133) / 46)
            : plate[(Math.round(50 * k) * width + Math.round(181 * k)) * 3 + c]
        const src = plate[(Math.round(sample[1] * k) * width + Math.round(sample[0] * k)) * 3 + c]
        const a = ease((px - 157) / 19) * ease((py - 67) / 7)
        const b = plate[(y * width + Math.round(178 * k)) * 3 + c]
        clean[i] = Math.round(
          plate[i] * (1 - f) + f * ((sample[1] < 60 ? sky : src) * (1 - a) + b * a)
        )
      }
    }
  }
  const soft = await sharp(clean, {
    raw: { width, height: plate.length / (width * 3), channels: 3 },
  })
    .blur(3.5)
    .raw()
    .toBuffer()
  for (let y = (54 * k) | 0; y < 89 * k; y++)
    for (let x = (143 * k) | 0; x < 177 * k; x++) {
      const p = (y * width + x) * 3
      for (let c = 0; c < 3; c++) clean[p + c] = soft[p + c]
    }
  return (t) => {
    const [a, b] = liftAngles(t)
    if (Math.abs(a) + Math.abs(b) < 0.0002) return plate
    const out = Buffer.from(clean),
      joint = rotate(elbow, [160, 95], a)
    place(out, lower, elbow, [joint[0] + 1.3, joint[1] + 1.3], b, 0.12)
    place(out, lower, elbow, joint, b)
    return out
  }
}

// One articulated stride on "I can run". The two legs reuse verified Pip
// cutouts registered to the hips on this page. The far leg passes behind the trousers, not over them.
export async function legs(plate, width) {
  const k = width / 480
  const clean = Buffer.from(plate)
  const shorts = await trousers(width)
  for (let y = (200 * k) | 0; y < 312 * k; y++)
    for (let x = (95 * k) | 0; x < 366 * k; x++) {
      const X = x / k,
        Y = y / k,
        i = y * width + x
      const top =
        X < 169
          ? 229.15
          : X < 195
            ? 229 - 0.6 * (X - 169)
            : X < 296
              ? 210 + (X - 195) * 0.19
              : X < 312
                ? 228
                : 245
      if (Y < top) continue
      const f =
        ease((Y - top) * 1.4) * ease((X - 95) / 23) * ease((365 - X) / 9) * ease((311 - Y) / 6)
      const sx = Math.round((X < 214 ? 91 : 370) * k) + (x % 32)
      const sky = ease(
        (Math.min(238, 235 + 0.08 * (X - 110)) - Math.max(0, X - 246) * 0.155 - Y) / 2
      )
      for (let j = 0; j < 3; j++) {
        const grass = plate[3 * (Math.round(245 * k) + (y % 76)) * width + 3 * sx + j]
        const value =
          sky * plate[(Math.round(231 * k) * width + Math.round(165 * k)) * 3 + j] +
          (1 - sky) * grass * (1 - 0.36 * bell(Y - 302 - (X - 221) * 0.042, 8) * bell(X - 221, 113))
        clean[i * 3 + j] = Math.round(plate[i * 3 + j] * (1 - f) + value * f)
      }
    }
  const parts = await Promise.all(
    [false, true].map(async (near) => ({
      thigh: await limb('upper', near, width),
      shin: await limb('lower', near, width),
    }))
  )
  return (t) => {
    const out = Buffer.from(clean)
    for (const [i, { thigh, shin }] of parts.entries()) {
      const { a, b, hip, knee, sole } = runningPose(t, i)
      const load = 1 - ease((304 - sole[1]) / 17)
      const cx = sole[0],
        cy = 304
      for (let y = (283 * k) | 0; y < 319 * k; y++)
        for (let x = ((cx - 59) * k) | 0; x < (cx + 59) * k; x++) {
          const shade =
            1 -
            (0.05 + load * 0.48) *
              bell(x / k - cx, 24 + 6 * (1 - load)) *
              bell(y / k - cy, 7 - 3 * load)
          for (let j = 0; j < 3; j++) out[(y * width + x) * 3 + j] *= shade
        }
      if (i) {
        place(out, thigh, [80, 80], [hip[0] - 2, hip[1] + 2], a, 0.17)
        place(out, shin, [80, 80], [knee[0] - 2, knee[1] + 2], b, 0.21)
      }
      place(out, thigh, [80, 80], hip, a)
      place(out, shin, [80, 80], knee, b)
    }
    place(
      out,
      shorts,
      [80, 80],
      [
        233 + 7 * Math.cos(2 * Math.PI * (stridePhase(t) - 0.12)),
        224 + 0.42 * (runningPose(t, 0).hip[1] - 233),
      ],
      0.115
    )
    for (let y = (196 * k) | 0; y < 234 * k; y++)
      for (let x = (185 * k) | 0; x < 297 * k; x++) {
        const i = (y * width + x) * 3
        if (
          y / k < 212 + (x / k - 193) * 0.22 - ((x / k - 240) / 18) ** 2 ||
          (x / k > 244 && x / k < 292 && y / k < 226) ||
          (plate[i] > 135 && plate[i + 1] > 75 && plate[i + 2] < 105)
        )
          plate.copy(out, i, i, i + 3)
      }
    return out
  }
}
async function trousers(width) {
  const src = readFileSync('art-src/game/cutout/pip/body.png')
  assert.equal(sha(src), '40460831fd443b906aa842d3533b40b8ff53b523301855f27b2f512ee98947d2')
  const k = width / 480
  const { data, info } = await sharp(src)
    .extract({ left: 0, top: 425, width: 710, height: 315 })
    .resize(Math.round(143 * k), Math.round(48 * k), { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const alpha = Buffer.alloc((width * width * 2) / 3),
    plate = Buffer.alloc(alpha.length * 3)
  const left = Math.round(80 * k - info.width * 0.5),
    top = Math.round(80 * k - 9 * k)
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const j = y * info.width + x,
        i = (top + y) * width + left + x
      const r = data[j * 4],
        g = data[j * 4 + 1],
        b = data[j * 4 + 2]
      if (y < 9 * k && x < 32 * k && r > 120 && g > 92) continue
      if (r > 120 && r > g * 1.6 && b > 90) continue
      alpha[i] = data[j * 4 + 3]
      for (let c = 0; c < 3; c++) plate[3 * i + c] = data[4 * j + c]
    }
  return { alpha, plate, k, width, left, right: left + info.width, top, bottom: top + info.height }
}
async function limb(name, near, width) {
  const src = readFileSync('art-src/game/cutout/pip/leg-' + name + '-r.png')
  const lower = name === 'lower'
  assert.equal(
    sha(src),
    lower
      ? 'fafc995540c6e04489a00e8f351dc6a944a06871f707be96f0cb03c557aa6be0'
      : '9a83434fddb5be60da31c1dfe8ccaf6e20cc4f82bf6e8b2dbd6d6a7d9ae277da'
  )
  const k = width / 480
  const { data, info } = await sharp(src)
    .resize(Math.round((lower ? 45 : 36) * k))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const alpha = Buffer.alloc((width * width * 2) / 3),
    plate = Buffer.alloc(alpha.length * 3)
  const left = Math.round(80 * k - info.width * 0.5 + (lower ? 3 * k : 0)),
    top = Math.round(80 * k - 12 * k)
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const j = y * info.width + x,
        i = (top + y) * width + left + x
      alpha[i] = data[j * 4 + 3]
      for (let c = 0; c < 3; c++)
        plate[3 * i + c] = Math.round(data[4 * j + c] * (near ? 1 : [0.76, 0.68, 0.82][c]))
    }
  return { alpha, plate, k, width, left, right: left + info.width, top, bottom: top + info.height }
}
// Heel, compression, push-off, recovery and forward swing in stride phase.
// Both legs share one pelvis. Solve its height from the lowest point on
// the rotated paper sole instead of planting the ankle on the ground.
const keys = [
  [0, -0.65, -0.13],
  [0.07, -0.73, 0.24],
  [0.16, -0.87, 0.8],
  [0.24, -0.49, 0.88],
  [0.31, -0.04, 0.95],
  [0.41, 0.43, 1.41],
  [0.55, 0.45, 1.62],
  [0.645, 0.22, 1.77],
  [0.704, -0.78, 1.72],
  [0.76, -1.21, 1.46],
  [0.805, -1.38, 0.71],
  [0.86, -1.24, -0.13],
  [0.94, -0.84, -0.16],
  [1, -0.65, -0.13],
]
const contour = [
  [-15, 37],
  [-14, 40],
  [-11, 43],
  [-7, 44],
  [12, 44],
  [18, 42],
  [21, 38],
  [21, 34],
  [17, 30],
]
export function stridePhase(t) {
  const dt = Math.min(2.0455, Math.max(0, t - 1.86))
  const ramp = 0.18
  const elapsed =
    dt < ramp
      ? (dt * dt) / (2 * ramp)
      : dt > 2.0455 - ramp
        ? 2.0455 - ramp - (2.0455 - dt) ** 2 / (2 * ramp)
        : dt - ramp * 0.5
  return 0.115 + elapsed / 0.91
}
function stride(phase) {
  const p = phase % 1
  const i = keys.findIndex((row) => row[0] > p) - 1
  const [x, a, b] = keys[i],
    [end, c, d] = keys[i + 1]
  const u = (p - x) / (end - x),
    f = u * 0.65 + ease(u) * 0.35
  const thigh = a + (c - a) * f,
    shin = b + (d - b) * f
  const sole = contour
    .map((point) => rotate(point, [0, 0], shin))
    .reduce((prev, next) => (prev[1] > next[1] ? prev : next))
  return { a: thigh, b: shin, sole, reach: 30 * Math.cos(thigh) + sole[1] }
}
export function runningPose(t, i) {
  const phase = stridePhase(t)
  const pair = [stride(phase), stride(phase + 0.5)]
  const { a, b, sole } = pair[i]
  const flight = Math.sin(Math.PI * ease(((phase % 0.5) - 0.31) / 0.19))
  const plant = 304 - Math.max(pair[0].reach, pair[1].reach)
  const y = plant + (226 - plant) * flight
  // The leading knee angles towards the centre under the forward hem.
  const p = phase % 1
  const advance = ease((p - 0.782) / 0.045) * (1 - ease((p - 0.864) / 0.115))
  const angle = Math.cos(2 * Math.PI * (phase - 0.12))
  const toeOff = ease((p - 0.47) / 0.102) * (1 - ease((p - 0.81) / 0.15))
  const hip = [(i ? 236 + 11 * toeOff : 228 - 12 * toeOff + 13 * advance) + 7 * angle, y]
  const knee = rotate([hip[0], hip[1] + 30], hip, a)
  const ankle = rotate([knee[0], knee[1] + 34], knee, b)
  return { a, b, hip, knee, ankle, sole: [knee[0] + sole[0], knee[1] + sole[1]] }
}
