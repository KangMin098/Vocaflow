// apps/web/src/components/kids/papercut/motion/blend-b/kitchen-motion.ts
// Normalised local time. All coordinates are in the 420 × 430 paper stage.
export const duration = 1780
export function ease(x: number) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
export function stirring(t: number) {
  const travel = ease(t / 0.86)
  const angle = travel * Math.PI * 3.6
  const lift = ease((t - 0.78) / 0.22)
  // The bowl follows an ellipse in the liquid, then rises with a serving.
  const x = 222 + 44 * Math.sin(angle) + 20 * lift
  const y = 267 + 16 * Math.cos(angle) - 65 * lift
  const tilt = 0.68 + 0.11 * Math.sin(angle - 0.45) + lift * 0.15
  const gripX = x + 119 * Math.sin(tilt)
  const gripY = y - 119 * Math.cos(tilt)
  return {
    x,
    y,
    gripX,
    gripY,
    tilt: (tilt * 180) / Math.PI,
    lift,
    angle,
    swirl: ease((t - 0.03) / 0.97) * Math.PI * 2.4,
  }
}
// A flexible leaf rotates about the sewn spine. Its free edge lifts before its lower corner.
export function leaf(t: number) {
  const top = ease(t / 0.76) * Math.PI,
    bottom = ease((t - 0.055) / 0.765) * Math.PI
  const a = 210 + 171 * Math.cos(top),
    b = 210 + 186 * Math.cos(bottom)
  const y = 151 - 110 * Math.sin(top),
    z = 334 - 132 * Math.sin(bottom)
  const curve = 29 * Math.sin(top)
  return {
    a,
    b,
    y,
    z,
    shape: `M210 163 Q${(a + 210) / 2 + curve} ${y - 42} ${a} ${y} L${b} ${z} Q${(b + 210) / 2 + curve} ${z - 32} 210 350Z`,
  }
}

// Launch cup, free flight, contact with the near rim, then a short bounce on the deck.
export function ball(t: number) {
  const launch = ease(t / 0.14)
  const fly = Math.min(1, Math.max(0, (t - 0.14) / 0.43))
  const drop = Math.min(1, Math.max(0, (t - 0.57) / 0.26))
  const bounce = Math.max(0, (t - 0.83) / 0.17)
  const hit = Math.max(0, t - 0.57)
  return {
    x: 70 + 141 * fly - 53 * drop - 13 * bounce,
    y:
      283 -
      43 * launch -
      45 * fly -
      455 * fly * (1 - fly) +
      78 * drop +
      48 * drop * drop -
      89 * bounce * (1 - bounce),
    cup: 313 - 43 * launch + 43 * ease((t - 0.14) / 0.24),
    recoil: 6 * Math.sin(hit * 52) * Math.exp(-hit * 13),
    spin: 290 * fly - 107 * drop - 49 * bounce,
  }
}
