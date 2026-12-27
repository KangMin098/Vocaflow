// scripts/play-world-c/performance.mjs
// Coordinates on the book's 480 x 320 registration sheet.
import { runningPose, stridePhase } from './hinges.mjs'
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const pulse = (t, w) => Math.exp(-((t / w) ** 2))

export function performance(unit, plans) {
  const out = structuredClone(plans)
  if (unit === 'colors')
    for (const page of out.slice(0, 3)) page.discs = page.lights.map(([x, , , , at]) => [x, at])
  if (unit === 'animals') {
    // The bird's far eye is foreshortened. Do not animate the toy's eyes
    // or give the question page any directional or species-specific cue.
    out[2].eyes = [
      [257.5, 138, 10, 10],
      [310.5, 130, 7, 10],
    ]
    out[3].bones.earL = [92, 62, 58, 70, 44, 32, 0.115, 0, 0, 0.08]
    out[3].bones.earR = [188, 65, 216, 74, 40, 34, -0.14, 0, 0, 0.16]
    out[3].eyes = [
      [101.5, 97, 7.3],
      [168.6, 100, 7.5],
    ]
    out[0].bones.mouth = [232, 120, 232, 125, 27, 14, 0, 0, 1.5, 0.13]
    out[1].bones.smile = [241, 110, 241, 119, 31, 16, -0.033, 0, 1.5, 0.14]
    out[2].bones.lowerBill = [290, 157, 294, 161, 17, 10, 0.035, 0, 2.2, 0.13]
    out[3].bones.nostril = [128, 130, 128, 128, 49, 17, 0, 0, -1.2, 0.05]
    out[4].eyes = [
      [259, 133, 11],
      [333, 117, 8.3, 10.5],
    ]
    out[4].blinkAt = 0.43
    out[5].bones.fold = [289, 192, 219, 202, 105, 59, -0.135, 0, -4, 0]
    out[5].bones.finTip = [245, 196, 207, 221, 51, 37, -0.09, 0, -2, 0.26]
    out[5].bones.tailTip = [84, 162, 52, 175, 39, 71, 0.095, 0, 2, 0.22]
  }
  if (unit === 'hands-help') {
    const arm = out[2]
    arm.action = 'raise'
    arm.bones = { head: [242, 166, 245, 117, 94, 86, 0.027, 0, 1] }
    arm.eyes = [
      [209, 112, 7],
      [276, 132, 7],
    ]
    arm.look = -1
    out[3].eyes = [
      [148.3, 154.7, 8.7],
      [226.65, 136.15, 8.1],
    ]
    out[4].eyes = [
      [114.6, 163.9, 8.9],
      [190.4, 142.55, 8.3],
    ]
    out[3].look = out[4].look = 1
    out[3].blinkAt = 0.49
    out[4].blinkAt = 0.58
    out[5].eyes = [
      [216, 124.5, 7.7],
      [284.3, 113.4, 7],
    ]
    out[5].bones.smile = [253, 142, 252, 144, 30, 19, -0.044, 0, 2]
    out[5].bones.tail = [332, 221, 350, 212, 50, 60, -0.16, 2, 1, 0.14]
  }
  if (unit === 'feet-go') {
    const run = out[3]
    run.action = 'run'
    delete run.bones['leg-upper-r']
    delete run.bones['leg-lower-l']
    run.eyes = [
      [267, 131, 7.2],
      [329, 117, 6.4],
    ]
    run.look = 1
    // Pelvis translation, shoulder counter-rotation and a delayed pompom.
    // Keep the knees and the sole outside this upper-body skin.
    run.bones.weight = [232, 232, 245, 100, 285, 170, 0, 0, 1]
    run.bones.roll = [232, 232, 251, 103, 285, 163, 0.064, 7, 0]
    run.bones.cap = [232, 63, 235, 31, 59, 42, -0.13, 3, 0]
    run.bones.elbow = [178, 161, 186, 186, 44, 46, 0.24, 3, 0]
  }
  if (unit === 'body-friends') {
    out[1].blinkAt = 1.78
    out[1].eyes = [
      [150, 169, 24],
      [329, 169, 24],
    ]
    out[1].lights = [
      [150, 169, 57, 55, 2.06],
      [329, 169, 57, 55, 2.17],
    ]
    out[2].lights = [[238, 161, 106, 126, 1.26]]
    out[3].bones = { lip: [239, 184, 239, 197, 92, 54, 0, 0, 6] }
    out[3].lights = [[240, 185, 100, 56, 1.88]]
  }
  if (unit === 'colors') {
    for (const page of out.slice(0, 3)) {
      page.ground = 234
      page.bones = {}
      page.lights = []
    }
  }
  if (unit === 'sky-things') out[7].bones = {}
  if (unit === 'my-room') {
    const [box, cat] = out.slice(4)
    box.eyes = [
      [334, 99, 7.8],
      [398, 99, 7.8],
    ]
    box.look = -1
    box.blinkAt = 2.52
    cat.eyes = [
      [191, 97, 9],
      [270, 97, 9],
    ]
    cat.look = -1
    cat.blinkAt = 0.64
    cat.bones.tail = [286, 227, 318, 253, 50, 52, -0.14, 2, -3, 0.19]
  }
  if (unit === 'breakfast') {
    out[4].ground = 274
    out[4].bones = {}
    out[4].lights = []
  }
  return out.map((plan, i) => ({ ...plan, performance: true, unit, page: i + 1 }))
}

// A short anticipation followed by a load and damped recovery. The tail
// follows the trunk, small cartilage and paper tips settle more quickly.
export function driveFor(plan, name, t, lag) {
  const s = t - plan.cue - lag
  if (plan.action === 'run') {
    if (name === 'weight') return 1.22 * (runningPose(t, 0).hip[1] - 230)
    if (name === 'roll') return Math.cos(2 * Math.PI * (stridePhase(t) - 0.12))
    if (name === 'cap') return Math.sin(4 * Math.PI * (stridePhase(t) - 0.09))
    if (name === 'elbow') return Math.cos(2 * Math.PI * (stridePhase(t) - 0.03))
    if (name === 'arm-upper-r') return Math.cos(2 * Math.PI * (stridePhase(t) - 0.07))
    if (name === 'tail') return Math.sin(2 * Math.PI * (stridePhase(t) - 0.14))
  }
  if (plan.unit === 'animals' && plan.page === 6 && name === 'float')
    return ease((t - 1.06) / 0.38) * pulse(t - 1.53, 0.38)
  if (name === 'fold') return 1 - ease((t + 0.61) / 0.59)
  if (name === 'float' && plan.page === 5)
    return 0.64 * pulse(s, 0.6) - 0.23 * pulse(s - 0.65, 0.42)
  if (plan.unit === 'animals' && plan.page === 7)
    return pulse(s - 0.1, 0.35) - 0.18 * pulse(s - 0.51, 0.27)
  if (/ear|tail|fin|crown|wing|dorsal/i.test(name)) {
    const speed = /ear|crown/i.test(name) ? 10.2 : 7.3
    const oscillate = (x) => Math.sin(speed * (x + 0.12)) * pulse(x, 0.57)
    return oscillate(s) + 0.39 * oscillate(t - 0.45 - lag) * ease(plan.cue - 1)
  }
  const breath = /chest|flank|neck|head|body/.test(name)
    ? 0.23 * Math.sin(3.3 * t - lag) * pulse(t - plan.cue * 0.5, 1.45)
    : 0
  return (
    breath - 0.26 * pulse(s + 0.35, 0.24) + pulse(s - 0.09, 0.33) - 0.18 * pulse(s - 0.57, 0.27)
  )
}

// Reuse the paper surface above each original eye for the eyelid. The
// aperture closes along an arc. No eyelid pixels are painted over the cheeks.
export function expression({ plate, plan }, t, width) {
  if (!plan.eyes?.length) return plate
  const at = plan.blinkAt ?? Math.min(1.16, plan.cue * 0.48)
  const close = ease((t - at + 0.09) / 0.086) * (1 - ease((t - at - 0.02) / 0.125))
  const gaze = (plan.look ?? 0) * 0.2 * (ease((t - 0.1) / 0.2) - ease((t - plan.cue + 0.24) / 0.23))
  if (!close && !gaze) return plate
  const out = Buffer.from(plate),
    scale = width / 480
  for (const [x, y, r, h = r] of plan.eyes) {
    const cx = x * scale,
      cy = y * scale,
      rx = r * scale,
      ry = h * scale
    for (let j = Math.floor(cy - ry * 1.45); j <= cy + ry * 1.5; j++)
      for (let i = Math.floor(cx - rx * 1.65); i <= cx + rx * 1.65; i++) {
        const u = (i - cx) / rx,
          v = (j - cy) / ry
        const fade = ease((1.62 - Math.hypot(u, v)) / 0.37)
        if (!fade) continue
        const sx = i - gaze * rx * fade,
          ix = Math.floor(sx),
          fraction = sx - ix
        const source = 3 * (j * width + ix),
          dst = 3 * (j * width + i)
        const a = (sx - cx) / rx
        const arc = 0.26 - 0.26 * a * a
        const shutter = ease((Math.abs(v - arc) - (1 - close) * 1.6 - 0.13) * ry) * close
        const lid =
          plan.unit === 'animals' && [3, 5].includes(plan.page) && x > 300
            ? 3 * (j * width + Math.round(cx - 1.45 * rx - Math.abs(u) * rx * 0.5))
            : 3 * ((Math.round(cy - ry * 1.39) - Math.round((v + 1) * ry * 0.21)) * width + i)
        for (let c = 0; c < 3; c++) {
          const iris = plate[source + c] * (1 - fraction) + plate[source + c + 3] * fraction
          const coverage = shutter * ease((1.33 - Math.hypot(a, v)) / 0.22)
          out[dst + c] = Math.round(iris + (plate[lid + c] - iris) * coverage)
        }
      }
  }
  return out
}

// The question ends at t=1.430. Fold only after the final sound. Hold
// the tail, eye, scaled torso and the base of both fins in registration.
// Each pleat bends towards the lower edge, the far side follows the near.
export function tuckFins(grid, cols, rows, step, scale, t) {
  if (t <= 1.49) return
  for (let i = 0; i < cols; i++) {
    const x = (i * step) / scale
    const far = x > 350
    const arm = far ? ease((x - 359) / 76) : ease((153 - x) / 96)
    if (!arm) continue
    const f =
      arm * ease(x / 24) * ease((480 - x) / 19) * ease((t - 1.49 - (far ? 0.065 : 0)) / 0.55)
    for (let j = 0; j < rows; j++) {
      const y = (j * step) / scale
      const base = far ? 198 : 184
      const taper = ease((base - y) / 54) * ease((y - 22) / 85)
      const k = 2 * (j * cols + i)
      grid[k] += scale * (far ? 1 : -1) * f * taper * (far ? 13 : 25)
      grid[k + 1] -= scale * Math.min(Math.max(0, y - 37), f * taper * (far ? 66 : 71))
    }
  }
}

// Local grazing light follows the changing surface normal. Keep the
// printed hue and the rim of the glass; never change the quantity.
export function finishSurface(out, plan, t, width) {
  const k = width / 480
  const eyes = plan.unit === 'body-friends' && [2, 4].includes(plan.page)
  if (eyes) {
    const mouth = plan.page === 4
    const focus = pulse(t - (mouth ? 1.88 : 2.08), 0.56)
    if (focus > 0.001)
      for (let y = 0; y < out.length / width / 3; y++)
        for (let x = 0; x < width; x++) {
          const dx = Math.min(Math.abs(x / k - 150), Math.abs(x / k - 329))
          const distance = mouth
            ? ((x / k - 240) / 94) ** 2 + ((y / k - 191) / 53) ** 2
            : (dx / 81) ** 2 + ((y / k - 169) / 76) ** 2
          const factor = 1 - 0.21 * focus * ease((distance - 0.32) / 1.75)
          const i = (y * width + x) * 3
          for (let c = 0; c < 3; c++) out[i + c] = Math.round(out[i + c] * factor)
        }
  }
  const glass = plan.unit === 'breakfast' && plan.page === 5
  if (!glass && !plan.discs) return out
  for (const [x0, at] of glass ? [[237, plan.cue]] : plan.discs) {
    const dt = t - at,
      energy = pulse(dt, 0.36)
    if (!glass && energy < 0.0005) continue
    const rx = glass ? 108 : 72
    for (let y = ((glass ? 34 : 85) * k) | 0; y < (glass ? 278 : 235) * k; y++)
      for (let x = ((x0 - rx) * k) | 0; x < (x0 + rx) * k; x++) {
        const u = x / k - x0,
          v = y / k
        let light
        if (glass) {
          const span = 99 - 0.138 * (v - 72)
          const inside =
            ease((span - Math.abs(u)) / 6) *
            ease((v - 91 + 14 * (u / span) ** 2) / 8) *
            ease((274 - v - 12 * (u / span) ** 2) / 9)
          const ripple =
            pulse((v - 59 - 3 * Math.sin(0.07 * u + dt * 9)) / 1.8, 1) *
            ease((0.93 - (u / 95) ** 2 - ((v - 58) / 22) ** 2) * 5)
          const rim =
            ease((span - Math.abs(u)) / 5) *
            ease((v - 90 + 14 * (u / span) ** 2) / 7) *
            ease((276 - v - 12 * (u / span) ** 2) / 8)
          const i = (y * width + x) * 3
          const sag = 7 * (u / span) ** 2 + Math.sin(u * 0.04 + dt * 5) * 0.9
          const horizon = ease((v - 147 + sag) / 26)
          const row = Math.round((v + sag) * k)
          const tap = (c) => out[(row * width + Math.round(60 * k)) * 3 + c]
          for (let c = 0; c < 3; c++) {
            const offset = Math.round(7 * k) * width * 3
            const centre = (row * width + Math.round(60 * k)) * 3 + c
            const bg = (out[centre - offset] + 2 * tap(c) + out[centre + offset]) * 0.25
            const reflected = bg * (0.97 - 0.067 * horizon + 0.025 * Math.cos(u * 0.062 + dt * 4))
            out[i + c] = Math.round(out[i + c] + rim * 0.57 * (reflected - out[i + c]))
          }
          light =
            inside *
              (0.12 +
                0.46 * pulse(u / span + 0.77 - dt * 0.28, 0.074) +
                0.19 * pulse(u / span - 0.82, 0.042)) +
            0.56 * ripple
        } else {
          const a = u / 71,
            b = (v - 161) / 73
          const edge = ease((1 - a * a - b * b) * 12)
          light =
            edge *
            (0.26 * pulse(a + 0.05 - 0.9 * dt + 0.35 * b, 0.39) +
              0.08 -
              0.17 * b -
              0.19 * pulse(a - 0.48 - 0.85 * dt + 0.33 * b, 0.22))
        }
        const i = (y * width + x) * 3
        for (let c = 0; c < 3; c++) {
          const value = out[i + c]
          out[i + c] = Math.round(
            Math.min(255, Math.max(0, value + energy * light * (light < 0 ? value : 255 - value)))
          )
        }
      }
  }
  return out
}
