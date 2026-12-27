// scripts/play-world-c/paper-window.mjs
// A die-cut overlay on the book, not a change to the printed animal.
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)))
export function aperture(page, t) {
  // R52 interleaf covers the shift between the two registered faces.
  const answer = page === 6
  const unfold = answer ? smooth((t - 0.84) / 0.64) : 0
  const f = answer ? 0 : smooth((t - 1.49) / 0.58)
  const cx = answer ? 371 : 294
  const cy = answer ? 147 : 133
  return { cx, cy, unfold, f }
}
export function windowLayer(page, t, width, height) {
  const { cx, cy, unfold, f } = aperture(page, t)
  if (unfold === 1) return null
  const k = width / 480
  const layer = Buffer.alloc(width * height * 4)
  const centre = page === 6 ? 78 : 66
  const radius = centre + unfold * 350
  const slope = 1.31 - 0.31 * unfold
  const dx = new Float64Array(width),
    lx = new Float64Array(width),
    rx = new Float64Array(width)
  for (let x = 0; x < width; x++) {
    const u = x / k
    dx[x] = (u - cx) ** 2
    lx[x] = ((u - 98) / 1.4) ** 2
    rx[x] = ((u - 417) / 0.74) ** 2
  }
  for (let y = 0; y < height; y++) {
    const v = y / k
    const dy = ((v - cy) * slope) ** 2
    const side = ((v - 119 - 21 * f) / (1.18 - 0.3 * f)) ** 2
    for (let x = 0; x < width; x++) {
      const u = x / k
      let d = Math.sqrt(dx[x] + dy) - radius
      if (page === 5) d = Math.min(d, Math.sqrt(lx[x] + side) - 48, Math.sqrt(rx[x] + side) - 47)
      if (d < -18) continue
      const i = 4 * (y * width + x)
      if (d < 0) {
        layer[i + 3] = clamp((0.09 + 0.32 * smooth(1 + d / 15)) * 255 * smooth(1 + d / 18))
        continue
      }
      const fiber =
        (((Math.imul(x + 31, 37331) ^ Math.imul(y + 51, 13171) ^ Math.imul(y * x + 47, 71)) >>> 3) &
          31) /
          6 -
        2.55
      const light = 9 - (14 * v) / 320 - (5 * u) / 480 + fiber
      const depth = 8 + 2 * Math.sin((u + v) / 75)
      const lip = smooth((depth - d) * 1.35)
      const bevel = 9 * smooth((d - depth) / 1.6) * smooth((depth + 3 - d) / 2)
      const shade = 17 * smooth((d - depth + 7) / 7) * lip + 26 * smooth(1 - d / 2)
      const base = light + bevel - shade
      const band = v + 15 * Math.sin(u / 73 + 0.5) - 236 - unfold * 124
      const ridge = v + 18 * Math.cos(u / 85 - 0.1) - 268 - unfold * 106
      const near = v + 13 * Math.sin(u / 53 + 1.2) - 292 - unfold * 110
      const lip2 = smooth(ridge / 1.1),
        lip3 = smooth(near)
      const relief = (d) =>
        10 * smooth(d) * smooth((4 - d) / 3) - 19 * smooth((d + 16) / 16) * (1 - smooth(d))
      const fold = smooth(band / 1.3)
      const seam = fold * 6 * smooth((5 - band) / 4) - 14 * smooth((band + 12) / 12) * (1 - fold)
      for (let c = 0; c < 3; c++) {
        const ivory = c === 0 ? 246 : c === 1 ? 230 : 193
        const edge = c === 0 ? 224 : c === 1 ? 178 : 111
        const lower = c === 0 ? 238 : c === 1 ? 197 : 129
        layer[i + c] = clamp(
          base +
            seam +
            relief(ridge) +
            relief(near) +
            lip2 * (c === 0 ? -7 : c === 1 ? -43 : -34) +
            lip3 * (c === 0 ? -21 : c === 1 ? -49 : -12) +
            ivory +
            (edge - ivory) * lip +
            (lower - ivory) * fold
        )
      }
      layer[i + 3] = clamp(255 * smooth(d * k + 0.25) + 94 * (1 - smooth(d * k + 0.25)))
    }
  }
  return layer
}
export function throughWindow(rgb, layer) {
  if (!layer) return rgb
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    const a = layer[j + 3] / 255
    if (a === 0) continue
    for (let c = 0; c < 3; c++) rgb[i + c] = Math.round(rgb[i + c] * (1 - a) + layer[j + c] * a)
  }
  return rgb
}
