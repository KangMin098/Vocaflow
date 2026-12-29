// scripts/play-world-b/verbs/motion.mjs
export const actions = ['push', 'stop', 'turn']
export function draw(rng, goal = actions[Math.floor(rng() * 3)]) {
  const choices = [...actions]
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[choices[i], choices[j]] = [choices[j], choices[i]]
  }
  return { goal, choices }
}
function ease(t) {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}
// Local units: wheel radius 23, buffer at x+76, crate left face at 202.
export function pose(action, t) {
  const push = action === 'push',
    stop = action === 'stop'
  const approach = 48 * ease(t / 0.42)
  const load = push ? ease((t - 0.42) / 0.53) : 0
  const brake = stop ? ease((t - 0.27) / 0.13) : 0
  const yaw = action === 'turn' ? ease((t - 0.21) / 0.62) : 0
  const face = Math.cos(yaw * Math.PI)
  const travel = stop
    ? 28 * ease(t / 0.42)
    : push
      ? approach + 61 * load
      : 44 * ease(t / 0.45) - 37 * ease((t - 0.63) / 0.37)
  const x = 78 + travel
  const hit = Math.max(0, t - 0.42)
  const spring = Math.sin(31 * hit) * Math.exp(-7 * hit)
  return {
    x,
    face,
    box: 202 + load * 61,
    angle: (travel * 180) / (23 * Math.PI),
    brake,
    lean: stop ? 13 * spring : push ? load * 4 + 3 * spring : -5 * Math.sin(Math.PI * yaw),
    tail: stop ? -16 * spring : 6 * Math.sin(travel / 10),
    blink: stop && t > 0.43 && t < 0.54,
  }
}
