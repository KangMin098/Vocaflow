// apps/web/src/components/kids/papercut/motion/sentence-train/motion.ts
// Seconds on the host stage clock. Positive travel pulls each coupling in turn.
export const clamp = (t: number) => Math.max(0, Math.min(1, t))
export function carriage(i: number, age: number, depart: boolean, reduced: boolean) {
  const k = reduced ? 1 : clamp(age / 0.42)
  const pull = depart && !reduced ? Math.max(0, age - 0.69 - (3 - i) * 0.012) : 0
  const impact = Math.sin(Math.PI * clamp((k - 0.46) / 0.38))
  const travel = 470 * pull * pull
  return {
    x: 284 + 194 * i + 94 * (1 - k) ** 3 - 6 * impact + travel,
    y: 495 - 80 * (1 - k) ** 2 + 3 * impact,
    compression: impact, locked: k >= 0.86, rotation: (travel + 94 * (1 - k) ** 3) / 27,
  }
}

export function parcel(key: string, age: number, reduced: boolean) {
  const t = reduced ? 1 : clamp(age / 0.6)
  const top = key === 'is on' ? 201 : key === 'is in' ? 265 : 301
  const settle = Math.sin(Math.PI * clamp((t - 0.72) / 0.28))
  return {
    x: 793 - 260 * (1 - t), y: top - (key === 'is under' ? 9 : 112) * Math.sin(t * Math.PI) - settle * 9,
    lift: key === 'is under' ? 90 * clamp(t * 2) : 0,
    open: key === 'is in' ? clamp(t * 2) : 0,
  }
}
