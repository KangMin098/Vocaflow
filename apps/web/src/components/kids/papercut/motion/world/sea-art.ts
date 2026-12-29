// apps/web/src/components/kids/papercut/motion/world/sea-art.ts
// 바다의 그림을 단계에 맞춰 고른다. 단계 1 은 받은 그림 그대로다. 그림은 scripts/play-world/grow/make_sea_tiers.py 가 짓는다.
const SEA = '/world/sea-bg.webp'
export type SeaArt = { bg?: string; waves?: readonly [string, string]; far?: string; near?: string; light?: string; extra: string[] }
export function seaArt(bg: string, tier: 1 | 2 | 3): SeaArt {
  if (tier === 1 || !bg.endsWith(SEA)) return { extra: [] }
  const w = (n: string) => `${bg.slice(0, -SEA.length)}/world/${n}.webp`, far = w('sea-far'), near = w('sea-near'), light = tier === 3 ? w('light') : undefined
  return { bg: w(`sea${tier}-bg`), waves: [w('wave2-1'), w('wave2-2')], far, near, light, extra: [far, near, ...(light ? [light] : [])] }
}
