// apps/web/src/components/kids/papercut/motion/world/home-plan.ts
// 홈의 셈 — 단계마다 무엇이 더 있고, 하루의 때와 날씨에 따라 빛이 어떻게 바뀌는가. 화면을 모른다.
// 땅 · 길 · 바다의 자리는 세 단계가 같다(아이가 같은 곳으로 알아본다). 오르는 것은 겹, 재질, 빛이다.
import { groupAt, type Growth } from '../grow/growth'

export const HOME = { w: 1536, h: 1024, horizon: 428 } as const
export type HomeTime = 'morning' | 'day' | 'evening' | 'night'
export type HomeWeather = 'clear' | 'breeze' | 'rain' | 'snow'
export const TIMES: readonly HomeTime[] = ['morning', 'day', 'evening', 'night'], WEATHERS: readonly HomeWeather[] = ['clear', 'breeze', 'rain', 'snow']

/** 기기의 시각(0~23)에서 하루의 때를 */
export const timeAt = (hour: number): HomeTime => (hour >= 5 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night')

/** 마친 섬의 상징물이 언덕 너머에 선다. x · y = 바닥 가운데, h = 키 */
export const MARKS = [
  { x: 470, y: 512, h: 206 }, { x: 664, y: 484, h: 196 }, { x: 890, y: 452, h: 104 },
  { x: 1096, y: 428, h: 196 }, { x: 232, y: 424, h: 116 }, { x: 1412, y: 424, h: 178 },
] as const
/** 서 있는 상징물의 수. 단계 1 의 홈은 큰 덩어리만 있어 세우지 않는다 */
export const marksOf = (g: Growth): number => (groupAt(g.islandsDone) === 1 ? 0 : Math.min(MARKS.length, Math.max(0, g.islandsDone)))

export type HomeLight = {
  /** 하늘 위 → 수평선, 바다 위 → 아래 */
  sky: [string, string, string]; sea: [string, string]
  /** 먼 언덕 · 땅 · 앞 풀에 곱하는 색 */
  back: number; ground: number; near: number
  /** 빛 두 겹: 왼쪽 위를 보는 면의 따뜻한 빛, 오른쪽 아래를 보는 면의 찬 빛 */
  key: [color: number, alpha: number]; cool: [color: number, alpha: number]
  /** 등불 · 별 · 반딧불의 세기(0~1) */
  lamp: number; star: number; orb: { kind: 'sun' | 'moon'; x: number; y: number; glow: number }; mist: number
}
export const LIGHTS: Record<HomeTime, HomeLight> = {
  morning: { sky: ['#8fc4e6', '#ffd9c0', '#fff0cf'], sea: ['#7fd0d2', '#1f9aac'], back: 0xf2f0ff, ground: 0xfff8ee, near: 0xf4f0f4, key: [0xffdc98, 0.36], cool: [0x3f6fb0, 0.24], lamp: 0, star: 0, orb: { kind: 'sun', x: 1236, y: 262, glow: 0.9 }, mist: 0.5 },
  day: { sky: ['#4fa9e2', '#8fd0f0', '#e0f4f2'], sea: ['#3fc0c8', '#0f8fae'], back: 0xffffff, ground: 0xffffff, near: 0xffffff, key: [0xfff2b8, 0.3], cool: [0x2b6aa8, 0.2], lamp: 0, star: 0, orb: { kind: 'sun', x: 1180, y: 116, glow: 0.7 }, mist: 0.12 },
  evening: { sky: ['#5b4d92', '#ee7f78', '#ffc97e'], sea: ['#f0a07c', '#3a6f96'], back: 0xd8b4cc, ground: 0xf2cfae, near: 0xc9a2ac, key: [0xff9a4a, 0.34], cool: [0x4a3f94, 0.42], lamp: 0.75, star: 0.2, orb: { kind: 'sun', x: 1030, y: 344, glow: 1 }, mist: 0.3 },
  night: { sky: ['#141a46', '#2b3a7c', '#5b74ae'], sea: ['#40609c', '#16285a'], back: 0x5a6fae, ground: 0x5d74a8, near: 0x44568c, key: [0x8fb0ff, 0.34], cool: [0x0e1440, 0.42], lamp: 1, star: 1, orb: { kind: 'moon', x: 1190, y: 142, glow: 0.8 }, mist: 0.36 },
}
/** 비 · 눈이 빛을 바꾸는 만큼. dim 은 곱하고, veil 은 하늘에 덮는 옅은 구름 */
export const WEATHER_LIGHT: Record<HomeWeather, { dim: number; veil: number; key: number; wind: number }> = {
  clear: { dim: 1, veil: 0, key: 1, wind: 1 }, breeze: { dim: 1, veil: 0, key: 1, wind: 2.4 }, rain: { dim: 0.84, veil: 0.42, key: 0.45, wind: 1.5 }, snow: { dim: 0.97, veil: 0.34, key: 0.8, wind: 0.7 },
}
/** 색 둘을 곱한다(0xRRGGBB × 밝기) */
export const dimmed = (c: number, k: number) => [16, 8, 0].reduce((o: number, s: number) => o | (Math.min(255, Math.round(((c >> s) & 255) * k)) << s), 0)
/** 길의 원근: 멀수록 작다(그림을 지은 식과 같다) */
export const scaleAt = (y: number) => 0.34 + 0.66 * Math.min(1, Math.max(0, (y - 400) / 560))
/** 단계 3 의 등불이 서는 자리(발) */
export const LAMPS = [{ x: 168, y: 858 }, { x: 806, y: 690 }, { x: 1222, y: 664 }, { x: 852, y: 560 }, { x: 1336, y: 452 }] as const
