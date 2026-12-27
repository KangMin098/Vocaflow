// scripts/play-world-c/stage.mjs
import { throughWindow, windowLayer, skyWindow } from './paper-window.mjs'
import { expression, driveFor, tuckFins, finishSurface } from './performance.mjs'
import { armParts, legs } from './hinges.mjs'
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'

export const width = 1152,
  height = 768,
  fps = 30
const step = 6,
  cols = width / step + 1,
  rows = height / step + 1,
  scale = width / 480
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const weight = (d) => smooth((1 - d) * 1.7)
const pulse = (t, at, w) => Math.exp(-(((t - at) / w) ** 2))

// Precompute the cutout's skin weights, fixed contact line and face occluders
// before the encoder starts. Pixels outside the skeleton remain on the plate.
export async function prepare(page, plan) {
  const bytes = execFileSync('git', [
    'show',
    '922441f6103d21e7f525372c951828a9192663c2:apps/web/public/kids/papercut/story/' +
      page.story_id +
      '/p' +
      page.page +
      '.webp',
  ])
  assert.equal(sha(bytes), page.webp_sha256)
  const plate = await sharp(bytes).resize(width, height).removeAlpha().raw().toBuffer()
  const bones = Object.entries(plan.bones).map(
    ([name, [px, py, cx, cy, rx, ry, angle, dx, dy, lag = 0]]) => {
      const skin = []
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = (i * step) / scale,
            y = (j * step) / scale
          const contact = plan.ground ? smooth((plan.ground - y) / 26) : 1
          const w =
            weight(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) *
            contact *
            smooth(Math.min(x, 480 - x, y, 320 - y) / 13)
          if (w > 0) skin.push([2 * (j * cols + i), w * scale, x - px, y - py])
        }
      assert(skin.length > 0, name)
      return { name, skin, angle, dx, dy, lag }
    }
  )
  const eyes = (plan.eyes ?? []).map(([cx, cy, r]) => {
    const skin = []
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = (i * step) / scale - cx,
          y = (j * step) / scale - cy
        const w = weight((x / (r * 1.85)) ** 2 + (y / (r * 1.85)) ** 2)
        if (w) skin.push([2 * (j * cols + i), w * scale, x, y, r])
      }
    return skin
  })
  // Separate water/sky and pinned ground from the moving animal. Extend the
  // background under the silhouette with the nearest clean paper on that row.
  let matte, background, erase
  if (page.story_id === 'unit-fit-animals') {
    const alpha = Buffer.alloc(width * height)
    background = Buffer.from(plate)
    for (let y = 0; y < height; y++) {
      let first = width,
        last = -1
      for (let x = 0; x < width; x++) {
        const k = (y * width + x) * 3,
          r = plate[k],
          g = plate[k + 1],
          b = plate[k + 2]
        const subject =
          page.page === 7
            ? g < 205
            : page.page === 5 || page.page === 6
              ? r > b + 6 && !(x < 190 && y < 78)
              : r >= g - 6 && r > b - 6
        if (subject && !(page.page === 1 && x < 240) && (!plan.ground || y / scale < plan.ground)) {
          alpha[y * width + x] = 255
          first = Math.min(first, x)
          last = x
        }
      }
      const left = Math.max(0, first - 5),
        right = Math.min(width - 1, last + 5)
      for (let x = first; x <= last; x++) {
        if (!alpha[y * width + x]) continue
        const u = (x - left) / (right - left)
        for (let c = 0; c < 3; c++)
          background[(y * width + x) * 3 + c] =
            plate[(y * width + left) * 3 + c] * (1 - u) + plate[(y * width + right) * 3 + c] * u
      }
    }
    if (plan.performance) {
      // Edge coverage is wider than the coloured core: keep anti-aliased
      // fibres with the moving silhouette instead of leaving a second outline.
      erase = await sharp(alpha, { raw: { width, height, channels: 1 } })
        .greyscale()
        .erode(3)
        .raw()
        .toBuffer()
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!erase[y * width + x]) continue
          const first = x
          while (x + 1 < width && erase[y * width + x + 1]) x++
          const left = Math.max(0, first - 2),
            right = Math.min(width - 1, x + 2)
          for (let i = first; i <= x; i++) {
            const a = (i - left) / (right - left)
            for (let c = 0; c < 3; c++)
              background[(y * width + i) * 3 + c] = Math.round(
                plate[(y * width + left) * 3 + c] * (1 - a) + plate[(y * width + right) * 3 + c] * a
              )
          }
        }
      }
    }
    matte = await sharp(alpha, { raw: { width, height, channels: 1 } })
      .blur(0.75)
      .greyscale()
      .raw()
      .toBuffer()
  }
  const action =
    plan.action === 'raise'
      ? await armParts(plate, width)
      : plan.action === 'run'
        ? await legs(plate, width)
        : null
  return { plate, bones, eyes, plan, matte, background, erase, action }
}

export function pose({ plan, bones, eyes }, t) {
  const grid = new Float32Array(cols * rows * 2)
  for (const { name, skin, angle, dx, dy, lag } of bones) {
    const at = plan.cue + lag,
      s = t - at
    const accent = pulse(s, 0.08, 0.34) - 0.29 * pulse(s, 0.54, 0.28)
    const follow = /tail|fin|ear|wing|crown/i.test(name)
    const drive = plan.performance
      ? driveFor(plan, name, t, lag)
      : follow
        ? Math.sin((s + 0.18) * 7.2) * pulse(s, 0, 0.79)
        : accent
    const lead = plan.performance || plan.quiet ? 0 : 0.36 * pulse(t, 0.47 + lag, 0.4)
    const a = angle * (drive - lead)
    const sin = Math.sin(a),
      cos = Math.cos(a) - 1
    const lift = dy * (drive + lead),
      shift = dx * (drive - lead)
    for (const [k, w, x, y] of skin) {
      grid[k] += w * (cos * x + sin * y - shift)
      grid[k + 1] += w * (cos * y - sin * x - lift)
    }
  }
  if (plan.performance) {
    if (plan.unit === 'animals' && plan.page === 5) tuckFins(grid, cols, rows, step, scale, t)
    return grid
  }
  const gaze = (smooth((t - 0.14) / 0.22) - smooth((t - plan.cue - 0.18) / 0.28)) * (plan.look ?? 0)
  const blink = pulse(t, Math.min(0.96, plan.cue * 0.46), 0.066)
  for (const eye of eyes)
    for (const [k, w, x, y, r] of eye) {
      grid[k] -= w * gaze * r * 0.21
      grid[k + 1] += w * (blink * (Math.tanh(y / 2) * r * 0.92 - 1.6 * (x / r) ** 2) + gaze * 0.5)
    }
  return grid
}

// Inverse sampling keeps contiguous paper at joint overlaps. Sample at native
// output resolution with bilinear interpolation, never resize the whole page.
export function render(scene, t, reduced = false) {
  const { plan, matte, background } = scene
  if (reduced) return scene.plate
  const paper = scene.action ? scene.action(t) : scene.plate
  const plate = plan.performance ? expression({ ...scene, plate: paper }, t, width) : paper
  const grid = pose(scene, t),
    out = Buffer.from(plate)
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / step) * cols * 2,
      dy = (y % step) / step
    for (let i = 0; i < cols - 1; i++) {
      const a = row + i * 2,
        b = a + cols * 2
      let u = grid[a] * (1 - dy) + grid[b] * dy,
        v = grid[a + 1] * (1 - dy) + grid[b + 1] * dy
      const du = (grid[a + 2] * (1 - dy) + grid[b + 2] * dy - u) / step,
        dv = (grid[a + 3] * (1 - dy) + grid[b + 3] * dy - v) / step
      if (Math.abs(u) + Math.abs(v) + Math.abs(du) + Math.abs(dv) < 0.008) continue
      for (let x = i * step; x < (i + 1) * step; x++, u += du, v += dv) {
        const sx = Math.min(width - 1.001, Math.max(0, x + u)),
          sy = Math.min(height - 1.001, Math.max(0, y + v))
        const ix = sx | 0,
          iy = sy | 0,
          fx = sx - ix,
          fy = sy - iy
        const k = (iy * width + ix) * 3,
          j = k + width * 3,
          p = (y * width + x) * 3
        let alpha = matte ? matte[(iy + (fy > 0.5)) * width + ix + (fx > 0.5)] / 255 : 1
        if (plan.performance && matte) {
          // Leave untouched water, sky and grass fixed. Recover only the narrow
          // strip revealed by the moving contour from the original paper.
          const originalAlpha = scene.erase[y * width + x] / 255
          alpha =
            ((matte[iy * width + ix] * (1 - fx) + matte[iy * width + ix + 1] * fx) * (1 - fy) +
              (matte[(iy + 1) * width + ix] * (1 - fx) + matte[(iy + 1) * width + ix + 1] * fx) *
                fy) /
            255
          if (!alpha && !originalAlpha) continue
          const reveal = Math.min(1, Math.hypot(u, v) / 0.85) * originalAlpha * (1 - alpha)
          const paper = 1 - alpha - reveal
          for (let c = 0; c < 3; c++) {
            const rgb =
              (plate[k + c] * (1 - fx) + plate[k + c + 3] * fx) * (1 - fy) +
              (plate[j + c] * (1 - fx) + plate[j + c + 3] * fx) * fy
            out[p + c] = Math.round(rgb * alpha + background[p + c] * reveal + plate[p + c] * paper)
          }
          continue
        }
        const shade =
          matte && ix >= 6 && iy >= 9 ? 1 - (0.054 * matte[(iy - 9) * width + ix - 6]) / 255 : 1
        for (let c = 0; c < 3; c++) {
          const rgb =
            (plate[k + c] * (1 - fx) + plate[k + c + 3] * fx) * (1 - fy) +
            (plate[j + c] * (1 - fx) + plate[j + c + 3] * fx) * fy
          out[p + c] =
            0.5 +
            (matte
              ? rgb * alpha + (rgb * 0.82 + background[p + c] * 0.18) * (1 - alpha) * shade
              : rgb)
        }
      }
    }
  }
  for (const [x, y, w, h, at] of plan.lights ?? []) {
    const amount = pulse(t, at, 0.36)
    if (amount < 0.001) continue
    for (
      let j = Math.max(0, Math.floor((y - h) * scale));
      j < Math.min(height, (y + h) * scale);
      j++
    ) {
      for (
        let i = Math.max(0, Math.floor((x - w) * scale));
        i < Math.min(width, (x + w) * scale);
        i++
      ) {
        const a = (i / scale - x) / w,
          b = (j / scale - y) / h
        const f = amount * weight(a * a + b * b)
        const k = (j * width + i) * 3
        for (let c = 0; c < 3; c++)
          out[k + c] = Math.round(
            out[k + c] + f * (0.22 - 0.43 * b) * out[k + c] * (1 - out[k + c] / 255)
          )
      }
    }
  }
  if (plan.performance && plan.unit === 'animals' && [5, 6].includes(plan.page)) {
    return throughWindow(out, windowLayer(plan.page, t, width, height))
  }
  if (plan.performance && plan.unit === 'sky-things' && plan.page >= 7)
    return skyWindow(out, plan.page, t, width, height)
  return plan.performance ? finishSurface(out, plan, t, width) : out
}

// The curling leaf occludes the next picture until the preceding clip ends.
// Page turn takes place in the inter-sentence silence only.
export function turn(frame, old, phase, curved = false, broad = false) {
  const extra = broad ? width * 0.61 * Math.sin(phase * Math.PI) ** 3 : 0
  const span = 45 + extra
  const out = Buffer.from(frame)
  for (let y = 0; y < height; y++) {
    const kY = y / height - 0.5
    const edge =
      (1 - smooth(phase)) * (width + 260) -
      180 -
      extra / 2 +
      kY * 88 +
      (curved ? Math.sin(phase * Math.PI) * (62 * kY * kY - 34 * kY) : 0)
    for (let x = 0; x < Math.min(width, edge + span + 57); x++) {
      const d = x - edge,
        k = (y * width + x) * 3
      if (d < 0) {
        out[k] = old[k]
        out[k + 1] = old[k + 1]
        out[k + 2] = old[k + 2]
        continue
      }
      if (d < span) {
        const light = 0.77 + 0.23 * Math.sin((Math.PI * d) / span)
        const grain = curved
          ? (old[k + 1] - old[Math.max(0, k - 6) + 1]) * 0.05 + 2
          : old[k + 1] % 5
        out[k] = Math.min(255, 249 * light + grain)
        out[k + 1] = 235 * light + grain
        out[k + 2] = 207 * light + grain
      } else {
        const shadow = 1 - 0.32 * (1 - smooth((d - span) / 57))
        for (let c = 0; c < 3; c++) out[k + c] *= shadow
      }
    }
  }
  return out
}
