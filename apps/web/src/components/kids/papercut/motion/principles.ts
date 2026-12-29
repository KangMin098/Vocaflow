// apps/web/src/components/kids/papercut/motion/principles.ts
// 움직임의 기준(PLAY_DESIGN_BASELINE 「움직임의 다섯 기준」)을 셈으로. 누구의 몸이든, 어떤 그림이든 같은 박자를 쓴다. k 는 한 동작의 0 → 1, 시계는 밖에서.
// 지키는 것: 처음(0)과 끝(1)은 늘 쉬는 자세다. 그래서 앞뒤 자세와 이어지고, 길이는 늘지 않는다.
const { sin, sqrt, exp, PI } = Math
const c01 = (v: number) => Math.min(1, Math.max(0, v)), bump = (u: number) => sin(PI * c01(u)), soft = (u: number) => { const v = c01(u); return v * v * (3 - 2 * v) }
/** 기준의 값. 표와 검사가 같이 읽는다 */
export const PRINCIPLE = {
  /** 예비: 할 일의 반대로. 큰 동작의 앞 이만큼(동작 길이의 몫)과 깊이 */ ready: { share: 0.14, depth: 0.1 },
  /** 찌그러짐과 늘어남의 가장 큰 값. 부피는 그대로 */ squash: 0.14, stretch: 0.1,
  /** 넘침: 갈 곳을 이만큼 지나쳤다 돌아온다 */ over: 0.07,
  /** 멈춤의 맛: 자세가 다 선 채로 머무는 몫. 그동안도 아주 조금 흐른다 */ hold: 0.3, drift: 0.02,
  /** 곡선 길: 손이 가는 길이 곧은 길에서 부푸는 몫 */ arc: 0.16,
} as const

/** 몸의 높이가 sy 배가 되면 너비는 부피를 지키는 만큼 */
export const keepVolume = (sy: number): { sx: number; sy: number } => { const v = Math.min(1 + PRINCIPLE.stretch, Math.max(1 - PRINCIPLE.squash, sy)); return { sy: v, sx: 1 / sqrt(v) } }
/** 갈 곳을 조금 지나쳤다 돌아와 선다(0 → 1) */
export const arrive = (u: number): number => { const v = c01(u); if (v >= 1) return 1; const a = 1 - (1 - v) ** 3; return a + PRINCIPLE.over * 1.9 * sin(PI * v) * v * v }

export type Beat = { /** 반대로 눌린 만큼 0~1 */ ready: number; /** 자세가 선 만큼. 1 을 조금 넘었다가 1 에 머문다 */ on: number; /** 머무는 동안의 흐름 -1~1 */ drift: number; /** 다 하고 가라앉는 만큼 0~1 */ settle: number }
/** 한 동작의 박자: 예비 → 넘치며 닿기 → 머물기 → 가라앉기. from · to 는 자세가 서기 시작하는 때와 풀리기 시작하는 때 */
export function beat(k: number, from: number = PRINCIPLE.ready.share, to = 0.8, rise = 0.18): Beat {
  if (k <= 0 || k >= 1) return { ready: 0, on: 0, drift: 0, settle: 0 }
  return { ready: bump(k / (from + 0.05)) * (k < from + 0.05 ? 1 : 0), on: arrive((k - from) / rise) * (1 - soft((k - to) / (1 - to))), drift: sin((c01((k - from - rise) / Math.max(0.05, to - from - rise)) * 2 - 0) * PI) * (k > from + rise && k < to ? 1 : 0), settle: bump((k - to) / (1 - to)) }
}

export type Leap = { /** 떠 있는 높이 0~1(던진 공의 길) */ air: number; /** 공중에서 다리를 모으는 만큼 */ tuck: number; /** 무릎이 굽는 만큼(웅크림 · 받아 줌) */ bend: number; sx: number; sy: number }
/** 한 번 뛰기: 웅크림 → 늘어나며 떠오름 → 다리를 모음 → 늘어나며 내려옴 → 눌림 → 되튐. a · b 는 발이 떨어지는 때와 닿는 때 */
export function leap(k: number, a: number, b: number, /** 세기 */ power = 1): Leap {
  const before = Math.max(0.08, (b - a) * 0.36), after = Math.max(0.1, (b - a) * 0.5), u = (k - a) / (b - a), d = (k - b) / after
  if (k <= a - before || k <= 0 || k >= 1) return { air: 0, tuck: 0, bend: 0, sx: 1, sy: 1 }
  const crouch = u < 0 ? sin(PI * 0.5 * c01((k - a + before) / before)) ** 1.5 * (u > -0.04 ? c01(-u / 0.04) * 0.6 + 0.4 : 1) : 0, fly = u >= 0 && u < 1, land = d >= 0 ? exp(-3.4 * d) * Math.cos(5.2 * d) * c01((1 - d) * 3) : 0
  const v = keepVolume(1 + power * (-PRINCIPLE.squash * crouch + (fly ? PRINCIPLE.stretch * (bump(u / 0.42) * (u < 0.42 ? 1 : 0) + 0.8 * bump((u - 0.62) / 0.42) * (u > 0.62 ? 1 : 0)) - 0.03 * bump((u - 0.3) / 0.4) : 0) - PRINCIPLE.squash * land))
  return { air: fly ? 4 * u * (1 - u) : 0, tuck: fly ? bump((u - 0.14) / 0.72) : 0, bend: Math.max(crouch, Math.max(0, land)), ...v }
}
/** 휙 한 바퀴: 종이처럼 납작해지지 않는다. 몸은 조금만 좁아지고 얼굴이 먼저 돌아갔다 돌아온다. turn 은 얼굴의 방향(-1~1), 끝은 다시 앞 */
export const twirl = (u: number): { sx: number; turn: number } => { const v = c01(u); return v <= 0 || v >= 1 ? { sx: 1, turn: 0 } : { sx: 1 - 0.24 * sin(PI * 2 * v) ** 2, turn: sin(PI * 2 * v) } }
/** 곧은 길에서 부푼 만큼(-1~1 의 옆으로). 가운데에서 가장 크다 */
export const bowed = (u: number): number => PRINCIPLE.arc * bump(u)
