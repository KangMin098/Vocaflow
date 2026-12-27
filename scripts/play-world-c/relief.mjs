// scripts/play-world-c/relief.mjs
// Paired paper creases. Keep both halves in view, fixed at the foot.
// Lower fold takes the load first. The crown relaxes slightly later.
export function relief(time, cue) {
  const t = (time - cue + 0.14) / 0.76
  function flex(u) {
    return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2
  }
  const lower = 0.26 * flex(t / 0.87),
    upper = 0.33 * flex((t - 0.13) / 0.87)
  return { lower, upper, weight: Math.max(lower / 0.26, upper / 0.33) }
}

// Bend the paper continuously through its outline. Sample the original only
// once per pixel, including the soft fringe, so no stationary cut edge remains.
export function bendPaper({ actors, original }, time, width) {
  const out = Buffer.from(original)
  const ease = (x) => {
    const u = Math.min(1, Math.max(0, x))
    return u * u * (3 - 2 * u)
  }
  for (const { left, right, top, foot, cue, matte } of actors) {
    const { lower, upper, weight } = relief(time, cue)
    if (!weight) continue
    const span = foot - top
    const edge = Math.min(32, (right - left) * 0.08)
    for (let y = Math.max(0, top - 40); y < foot + 42; y++) {
      const h = Math.max(0, (foot - y) / span)
      const tip = ease((y - top + 40) / 40)
      // Integrated foreshortening from foot to crown, with a delayed upper bend.
      const rise =
        tip *
        span *
        (Math.min(h, 0.5) * (1 - Math.cos(lower)) + Math.max(0, h - 0.5) * (1 - Math.cos(upper)))
      const contact = Math.exp(-(((y - foot + 9) / 21) ** 2))
      for (let x = left; x < right; x++) {
        const u = (x - left) / (right - left)
        const margin = ease(Math.min(x - left, right - 1 - x) / edge)
        const bow = 4 * u * (1 - u)
        const sample = y - rise * margin * (0.82 + 0.18 * bow)
        const index = (y * width + x) * 3
        const p = (Math.floor(sample) * width + x) * 3
        const part = sample - Math.floor(sample)
        const glint = Math.exp(-(((u - 0.16 - 0.45 * h) / 0.21) ** 2))
        const coverage = matte[Math.floor(sample) * width + x] / 255
        const tint =
          1 +
          margin *
            weight *
            (coverage * tip * ease(h * 3) * (0.052 * glint + 0.035 * h - 0.043 * u) -
              0.115 * bow * contact)
        for (let c = 0; c < 3; c++)
          out[index + c] = Math.min(
            255,
            Math.round((original[p + c] * (1 - part) + original[p + c + width * 3] * part) * tint)
          )
      }
    }
  }
  return out
}
