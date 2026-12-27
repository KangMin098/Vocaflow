// scripts/play-world-c/paper-window.mjs
// A stack of die-cut sheets. Only the original eyes and smile can be
// sampled before the answer cue. No water, fins or body outline.
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)))
export const revealAt = 1.06
export function aperture(page, t) {
  const open = page === 6 ? smooth((t - revealAt) / 0.55) : 0
  const x = page === 5 ? 296 : 363,
    y = page === 5 ? 127 : 146
  const radius = (page === 6 ? 50 : 52) + open * 370
  return { x, y, open, radius }
}
const palette = [
  [202, 117, 63],
  [248, 188, 97],
  [255, 226, 154],
  [229, 141, 103],
  [169, 71, 70],
]
export function windowLayer(page, t, width, height) {
  const { x, y, open, radius } = aperture(page, t)
  if (open === 1) return null
  const k = width / 480
  const layer = Buffer.alloc(width * height * 4)
  const breathe = page === 5 ? smooth((t + 0.57) / 0.61) - smooth((t - 1.44) / 0.53) : 0
  const zoom = 1 + (1 - open) * (0.98 + 0.06 * breathe)
  const cx = 245 + (x - 245) * open,
    cy = 146 + (y - 146) * open
  for (let row = 0; row < height; row++) {
    const v = row / k
    const ry = (v - cy) * (1 + 0.49 * (1 - open))
    for (let col = 0; col < width; col++) {
      const u = col / k,
        rx = u - cx
      const i = 4 * (row * width + col)
      const r = Math.sqrt(rx * rx + ry * ry)
      const d = r - radius * zoom
      if (d < 0) {
        layer[i + 3] = clamp(86 * smooth(1 + d / 19) + 168 * smooth(1 + d * k))
        continue
      }
      const a = Math.atan2(ry, rx)
      const phase = 0.038 * breathe + 0.24 * open
      const flute = Math.cos((a + phase) * 12)
      const petal = Math.cos((a - phase) * 12)
      const seam = [0, 10, 25 + 5 * flute, 55 + 9 * petal, 98 + 12 * flute]
      let n = 4
      while (d < seam[n]) n--
      const edge = d - seam[n]
      const shadow = n === 4 ? 0 : 38 * smooth(1 - (seam[n + 1] - d) / 17)
      const grain =
        (((Math.imul(col, 34981) ^ Math.imul(row, 17363) ^ Math.imul(col * row + 43, 73)) >>> 3) &
          31) /
          5 -
        3.1
      const fold = Math.cos(24 * (a + (n % 2 ? phase : -phase)))
      const lift =
        grain +
        16 -
        (22 * v) / 320 -
        (12 * u) / 480 -
        shadow +
        15 * smooth(1 - edge / 3) -
        13 * smooth(1 - edge / 1.15) +
        (n > 1 ? fold * 3 : 0)
      for (let c = 0; c < 3; c++) layer[i + c] = clamp(palette[n][c] + lift)
      layer[i + 3] = 255
    }
  }
  return { layer, cx, cy, x, y, zoom, k, width }
}
export function throughWindow(rgb, mask) {
  if (!mask) return rgb
  const { layer, cx, cy, x, y, zoom, k, width } = mask
  const out = Buffer.alloc(rgb.length)
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    const alpha = layer[j + 3] / 255
    if (alpha === 1) {
      out[i] = layer[j]
      out[i + 1] = layer[j + 1]
      out[i + 2] = layer[j + 2]
      continue
    }
    const px = j / 4
    const u = Math.min(width - 1.001, Math.max(0, x * k + ((px % width) - cx * k) / zoom))
    const v = Math.min(
      rgb.length / 3 / width - 1.001,
      Math.max(0, y * k + (Math.floor(px / width) - cy * k) / zoom)
    )
    const a = Math.floor(u),
      b = Math.floor(v),
      f = u - a,
      g = v - b
    for (let c = 0; c < 3; c++) {
      const q = (b * width + a) * 3 + c,
        w = q + width * 3
      const color =
        (rgb[q] * (1 - f) + rgb[q + 3] * f) * (1 - g) + (rgb[w] * (1 - f) + rgb[w + 3] * f) * g
      out[i + c] = Math.round(color * (1 - alpha))
    }
  }
  return out
}

// Keep the night/day contrast while the edge and contact shadow of the
// egg stay behind the paper until "egg". The aperture has the same radius
// on both pages and does not distort the original contour.
export function skyWindow(rgb, page, t, width, height) {
  const open = page === 8 ? smooth((t - 1.21) / 0.49) : 0
  if (open === 1) return rgb
  const scale = 480 / width,
    radius = 65 + open * 236
  const focus = page === 7 ? Math.exp(-(((t - 0.98) / 0.46) ** 2)) : 1 - open
  for (let y = 0; y < height; y++) {
    const v = y * scale - 170
    for (let x = 0; x < width; x++) {
      const u = x * scale - 239
      const r = Math.sqrt(u * u + v * v)
      if (r > 119 + open * 198 + 14 || r < radius - 14) continue
      const d = r - radius,
        i = (y * width + x) * 3
      const outer = 119 + open * 198
      const strength = smooth((d + 1) * 1.25) * smooth((outer - r) * 1.5) * smooth((1 - open) * 4)
      const crown = 1 - smooth((d - 6) / 2),
        rim = 1 - smooth((d - 1) / 1.8)
      const light = 1 - 0.0012 * u - 0.0015 * v
      const halo = focus * 0.29 * Math.exp(-((d / 27) ** 2))
      const fiber = (((x * 173) ^ (y * 2963) ^ (x * y)) & 15) * 0.42 - 3
      for (let c = 0; c < 3; c++) {
        const pageColor = page === 7 ? [31, 59, 111][c] : [49, 161, 185][c],
          core = rgb[i + c],
          gold = [247, 206, 135][c]
        const groove =
          smooth((d - 13) / 2) * smooth((16 - d) / 2) +
          smooth((outer - r - 4) / 2) * smooth((outer - r < 9 ? 9 - outer + r : 0) / 2)
        let surround =
          pageColor * light +
          (gold - pageColor) * halo +
          fiber +
          groove * 42 -
          21 * smooth((d - 6) / 2) * smooth((15 - d) / 7)
        surround = surround * (1 - crown) + crown * (gold * (0.78 + 0.17 * rim) * light + fiber)
        const shade =
          (0.28 * smooth(1 + d / 14) * (1 - smooth(d + 1)) +
            0.24 * smooth(r - outer) * smooth((outer + 14 - r) / 14)) *
          smooth((1 - open) * 4)
        rgb[i + c] = clamp(core * (1 - shade) * (1 - strength) + surround * strength)
      }
    }
  }
  return rgb
}
