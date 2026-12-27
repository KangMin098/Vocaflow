// scripts/play-world-c/stories.mjs
import { readFileSync } from 'node:fs'
import { animals } from './animals.mjs'
const rig = JSON.parse(
  readFileSync(new URL('../../art-src/game/cutout/pip/rig.json', import.meta.url))
).parts

// Register the shared Pip skeleton to each existing book pose. Preserve the
// original expression and handedness. No replacement character or new dialogue.
function pip(cue, neckX, neckY, scale, bones = {}, ground = 271) {
  const origin = rig.head.joint
  const joint = (name) =>
    rig[name].joint.map((v, i) => (i ? neckY : neckX) + (v - origin[i]) * scale)
  const head = [...joint('head'), neckX, neckY - 300 * scale, 795 * scale, 612 * scale, 0.041, 0, 2]
  const mapped = { head }
  for (const [name, bone] of Object.entries(bones)) {
    if (!rig[name]) throw Error(name)
    mapped[name] = bone.length === 7 ? [...joint(name), ...bone] : bone
  }
  return { cue, ground, bones: mapped }
}
const object = (cue, x, y, w, h, angle = 0.017) => ({
  cue,
  quiet: true,
  bones: { fold: [x, y + h * 0.77, x, y, w, h, angle, 0, 2] },
  lights: [[x, y, w, h, cue]],
})
const dots = (first, second, last) => ({
  cue: first,
  quiet: true,
  bones: Object.fromEntries(
    [first, second, last].map((at, i) => [
      'disc' + i,
      [93 + 146 * i, 231, 93 + 146 * i, 143, 83, 110, i === 1 ? -0.046 : 0.046, 0, 0, at - first],
    ])
  ),
  lights: [first, second, last].map((at, i) => [93 + 146 * i, 161, 77, 78, at]),
})
const egg = (cue) => object(cue, 239, 161, 99, 110, -0.022)
const sun = (cue) => ({
  cue,
  bones: { rays: [239, 122, 239, 122, 139, 136, 0.07, 0, -2] },
  lights: [[237, 117, 115, 115, cue]],
})
const cat = (x, y, k, cue) => ({
  cue,
  look: 1,
  ground: y + 95 * k,
  eyes: animals[0].eyes.map(([a, b, r]) => [x + (a - 230) * k, y + (b - 165) * k, r * k]),
  bones: Object.fromEntries(
    Object.entries(animals[0].bones).map(([name, [px, py, cx, cy, rx, ry, a, dx, dy, l]]) => [
      name,
      [
        x + (px - 230) * k,
        y + (py - 165) * k,
        x + (cx - 230) * k,
        y + (cy - 165) * k,
        rx * k,
        ry * k,
        a,
        dx * k,
        dy * k,
        l,
      ],
    ])
  ),
})
export const stories = {
  animals,
  // Preserve the hair close-up on p1 only. Register each object to its
  // original page, with both soles fixed and separate laces on p4.
  'dress-up': [
    {
      cue: 1.45,
      look: -1,
      eyes: [
        [240, 248, 13],
        [365, 227, 13],
      ],
      bones: {
        curl: [243, 144, 260, 89, 160, 105, 0.038, 0, 2],
        wrist: [122, 158, 165, 104, 68, 71, 0.052, 2, 1, 0.06],
        ear: [138, 227, 78, 218, 70, 81, 0.025, 0, 1, 0.12],
      },
      lights: [[245, 111, 158, 92, 1.35]],
    },
    {
      cue: 1.54,
      ground: 271,
      quiet: true,
      bones: {
        crown: [229, 193, 227, 108, 183, 117, 0.019, 0, 3],
        brim: [228, 207, 230, 204, 214, 57, -0.014, 0, 1, 0.12],
      },
      lights: [[224, 94, 144, 103, 1.34]],
    },
    {
      cue: 1.4,
      ground: 267,
      quiet: true,
      bones: {
        knot: [236, 114, 230, 103, 97, 77, 0.046, 0, -2],
        tip: [246, 119, 282, 134, 99, 51, -0.053, 1, 1, 0.11],
      },
      lights: [[208, 158, 165, 90, 1.36]],
    },
    {
      cue: 1.08,
      quiet: true,
      ground: 247,
      bones: {
        laceLeft: [157, 112, 150, 103, 86, 81, -0.052, 0, -2],
        laceRight: [324, 112, 330, 103, 86, 81, 0.052, 0, -2, 0.44],
      },
      lights: [
        [139, 158, 94, 98, 1.08],
        [335, 158, 94, 98, 1.52],
      ],
    },
    {
      cue: 1.38,
      quiet: true,
      ground: 286,
      bones: {
        loop: [228, 68, 232, 47, 70, 49, 0.038, 0, 1],
        buckle: [220, 180, 222, 203, 60, 48, -0.041, 2, 2, 0.14],
      },
      lights: [[209, 168, 129, 137, 1.35]],
    },
    {
      cue: 1.06,
      quiet: true,
      ground: 228,
      bones: {
        crown: [133, 177, 132, 135, 113, 92, 0.026, 0, 2],
        lace: [342, 124, 337, 112, 72, 66, 0.055, 0, -2, 0.91],
      },
      lights: [
        [132, 162, 103, 81, 1.06],
        [348, 167, 97, 86, 1.97],
      ],
    },
  ],
  breakfast: [
    object(1.18, 229, 153, 196, 147),
    object(1.44, 238, 130, 171, 132, -0.025),
    object(1.32, 239, 69, 117, 61),
    egg(1.37),
    object(1.1, 238, 70, 112, 58, -0.018),
    {
      ...pip(
        1.38,
        228,
        149,
        0.148,
        { 'arm-lower-l': [198, 163, 184, 172, 43, 28, 0.09, 0, 2, 0] },
        213
      ),
      quiet: true,
    },
    {
      ...pip(
        1.34,
        118,
        156,
        0.14,
        { 'arm-lower-r': [181, 166, 187, 168, 42, 26, -0.08, 0, -2, 0.1] },
        216
      ),
      lights: [[239, 211, 83, 65, 1.31]],
    },
  ],
  'hands-help': [
    pip(
      1.29,
      191,
      209,
      0.19,
      {
        'arm-upper-r': [246, 223, 289, 222, 69, 46, -0.048, 0, -2, 0],
        'arm-lower-r': [303, 223, 347, 220, 57, 45, -0.09, 0, 0, 0.09],
      },
      297
    ),
    { cue: 3.2, bones: { 'arm-lower-r': [304, 241, 287, 155, 132, 141, 0.082, 0, -4, 0.05] } },
    pip(2.75, 241, 174, 0.153, {
      'arm-upper-l': [184, 169, 169, 123, 36, 76, 0.035, 0, -4, 0],
      'arm-lower-l': [166, 95, 158, 53, 38, 65, -0.082, 0, -5, 0.09],
    }),
    {
      ...pip(2.15, 155, 197, 0.17, {
        'arm-lower-r': [234, 223, 260, 213, 52, 36, -0.074, 0, -3, 0.06],
      }),
      lights: [[376, 208, 94, 79, 2.12]],
    },
    {
      ...pip(2.24, 130, 212, 0.186, {
        'arm-lower-r': [191, 229, 235, 222, 58, 36, -0.072, 0, -4, 0.06],
      }),
      lights: [[366, 181, 94, 108, 2.24]],
    },
    pip(3.86, 239, 165, 0.153, { 'arm-upper-l': [174, 182, 130, 179, 78, 46, 0.073, 0, -3, 0] }),
  ],
  colors: [
    dots(1.21, 2.39, 3.73),
    dots(1.16, 2.3, 3.62),
    dots(1.25, 2.12, 3.5),
    sun(1.38),
    object(1.68, 245, 150, 214, 158),
    object(2.05, 239, 158, 151, 153, -0.024),
    pip(1.87, 236, 168, 0.151, {
      'gill-l2': [125, 129, 56, 43, 0.06, 0, 1],
      'gill-r2': [349, 129, 56, 43, -0.06, 0, 1],
    }),
  ],
  'feet-go': [
    pip(1.23, 236, 165, 0.15, {
      'leg-upper-l': [199, 224, 167, 223, 72, 44, 0.055, 0, 0, 0],
      'leg-lower-l': [132, 224, 116, 225, 56, 47, 0.109, 0, -2, 0.11],
    }),
    pip(
      3.31,
      235,
      167,
      0.149,
      { 'leg-lower-l': [196, 241, 181, 265, 63, 52, -0.05, 0, 2, 0.08] },
      294
    ),
    object(1.61, 244, 130, 203, 143),
    pip(
      3.27,
      268,
      176,
      0.164,
      {
        'arm-upper-r': [302, 193, 325, 191, 49, 40, -0.14, 1, -3, 0.05],
        'leg-upper-r': [277, 228, 301, 258, 67, 52, -0.106, 0, -2, 0.04],
        'leg-lower-l': [180, 243, 153, 251, 67, 43, 0.126, 0, -2, 0.1],
        tail: [192, 209, 131, 177, 93, 64, 0.077, 0, -4, 0.16],
      },
      303
    ),
    {
      cue: 2.76,
      ground: 241,
      eyes: [[128, 77, 6]],
      look: -1,
      bones: {
        neck: [173, 151, 137, 87, 128, 110, -0.06, 0, 4],
        tail: [339, 120, 379, 164, 77, 95, 0.113, 0, 1, 0.18],
      },
    },
    pip(0.86, 237, 168, 0.161, { body: [234, 250, 236, 191, 129, 84, 0.012, 0, 5, 0.12] }, 252),
  ],
  'sky-things': [
    sun(1.33),
    object(1.35, 235, 120, 134, 127, -0.048),
    object(1.35, 239, 138, 149, 146, 0.065),
    {
      cue: 1.42,
      bones: Object.fromEntries(
        [
          [53, 67],
          [137, 98],
          [207, 37],
          [300, 97],
          [396, 65],
          [248, 160],
          [350, 179],
          [125, 195],
        ].map(([x, y], i) => ['drop' + i, [x, y, x, y, 49, 65, 0, 0, 10, i * 0.049]])
      ),
    },
    object(1.64, 226, 118, 191, 114),
    {
      cue: 1.07,
      bones: {
        leafL: [239, 190, 156, 144, 108, 126, -0.04, -2, -4],
        leafR: [239, 190, 317, 144, 107, 126, 0.04, 2, -4, 0.12],
      },
    },
    { cue: 0.98, quiet: true, bones: {}, lights: [[240, 160, 139, 121, 0.98]] },
    egg(1.21),
  ],
  'my-room': [
    object(1.27, 324, 164, 51, 51, 0.021),
    object(1.42, 194, 111, 145, 84),
    object(1.64, 203, 138, 116, 90, -0.044),
    {
      cue: 1.31,
      bones: {
        flapL: [158, 170, 113, 135, 88, 65, 0.042, 0, -3],
        flapR: [313, 173, 363, 137, 91, 65, -0.042, 0, -3, 0.11],
      },
    },
    cat(365, 170, 0.82, 3.59),
    cat(226, 171, 0.99, 1.93),
  ],
  'body-friends': [
    {
      cue: 1.26,
      eyes: [
        [176, 184, 14],
        [303, 184, 14],
      ],
      look: 1,
      bones: { head: [240, 287, 240, 159, 289, 198, 0.045, 0, 3] },
    },
    {
      cue: 2.1,
      eyes: [
        [151, 170, 23],
        [331, 170, 23],
      ],
      look: 1,
      bones: { brow: [235, 192, 238, 128, 216, 125, 0.014, 0, -3] },
    },
    { cue: 1.29, bones: { ear: [188, 165, 290, 169, 151, 157, 0.043, 3, 0] } },
    {
      cue: 1.87,
      bones: {
        smileL: [239, 187, 194, 172, 65, 49, 0.069, 0, -2],
        smileR: [239, 187, 281, 172, 65, 49, -0.069, 0, -2],
      },
    },
    {
      cue: 1.35,
      eyes: [
        [243, 160, 12],
        [344, 166, 12],
      ],
      look: -1,
      bones: {
        palm: [128, 230, 121, 166, 88, 92, 0.091, 0, -3],
        thumb: [172, 184, 182, 164, 35, 45, -0.071, 0, -2, 0.12],
      },
    },
    { cue: 1.31, ground: 261, bones: { ankle: [222, 191, 219, 105, 117, 134, -0.036, 2, 2] } },
    {
      cue: 2.98,
      ground: 293,
      eyes: [
        [210, 110, 8],
        [258, 119, 8],
      ],
      look: -1,
      bones: {
        wrist: [140, 173, 127, 136, 65, 62, 0.096, 0, -3, -1.62],
        foot: [282, 236, 288, 251, 60, 61, 0.058, 1, 2],
      },
    },
  ],
}
