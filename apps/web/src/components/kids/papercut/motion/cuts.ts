// apps/web/src/components/kids/papercut/motion/cuts.ts
// 줄이기 스위치: 패드에서 잰 초당 장 수로 무엇을 끌지 정하고, 장면이 설 때 읽는다. 뜻(그 낱말 · 그 날씨 · 그 아이)은 어느 단계에서도 남는다.
// 값은 pad-cuts.json 한 곳에 있다. 비어 있으면 아무것도 끄지 않는다. /dev/play-speed 에 재기 결과를 붙여 넣으면 그 파일에 넣을 값이 나온다.
// 시험: ?play_cuts=weather,glow (이 창만) · ?play_cuts=none
import pad from './pad-cuts.json'
import { experimentalOverridesAllowed } from '@/lib/play-device/experimental-overrides'

export type Cut = 'weather' | 'glow' | 'sway' | 'sharp' | 'sharper'
/** 초당 장 수가 from 이상이면 cut 만 끈다. 위에서부터 처음 맞는 줄.
 *  효과(12-28, 그림 장치 없는 기계 · 배율 2): 촘촘함 1.5배가 약 1.7배, 1배가 약 3배로 빨라진다. 날씨 · 빛 · 흔들림은 0~3장뿐이다. 패드에서는 다를 수 있어 「줄이고 다시 재기」로 확인한다 */
export const STEPS: readonly { from: number; cut: readonly Cut[] }[] = [
  { from: 50, cut: [] },
  { from: 40, cut: ['weather', 'glow'] },
  { from: 30, cut: ['weather', 'glow', 'sharp'] },
  { from: 24, cut: ['weather', 'glow', 'sharp', 'sway'] },
  { from: 0, cut: ['weather', 'glow', 'sharper', 'sway'] },
]
export const cutsFor = (fps: number): readonly Cut[] => STEPS.find(s => fps >= s.from)?.cut ?? []

export type PadCuts = { /** 언제 어느 기기에서 쟀는가 */ from?: string; /** 모든 장면 */ all?: readonly Cut[]; /** 장면 층 이름의 앞부분(PixiStage name) → 그 장면만. 가장 길게 맞는 것 하나를 쓴다 */ stages?: Readonly<Record<string, readonly Cut[]>> }
const KNOWN: ReadonlySet<string> = new Set<Cut>(['weather', 'glow', 'sway', 'sharp', 'sharper'])
let tried: PadCuts | null | undefined, here = ''
/** 주소의 play_cuts 나 재기 화면이 준 값. 없으면 undefined */
const trial = (): PadCuts | null => {
  if (tried !== undefined) return tried
  tried = null
  // 운영에서는 주소의 play_cuts 를 무시한다(R64 검수 10).
  try { const q = typeof window === 'undefined' || !experimentalOverridesAllowed() ? null : new URLSearchParams(window.location.search).get('play_cuts'); if (q !== null) tried = { all: q.split(',').filter((c): c is Cut => KNOWN.has(c)) } } catch { /* 주소 없음 */ }
  return tried
}
/** null 이면 주소의 play_cuts 로 돌아간다 */
export const tryCuts = (c: PadCuts | null): void => { tried = c ?? undefined }
/** 이제 서는 장면의 이름(PixiStage 가 짓기 전에 부른다) */
export const enterStage = (name: string): void => { here = name }
export const cutsOf = (name = here): readonly Cut[] => { const c = trial() ?? (pad as PadCuts); const key = Object.keys(c.stages ?? {}).filter(k => name.startsWith(k)).sort((a, b) => b.length - a.length)[0]; return [...new Set([...(c.all ?? []), ...(key ? c.stages![key] : [])])] }
export const isCut = (c: Cut, name = here): boolean => cutsOf(name).includes(c)
/** 그림의 촘촘함(기기 배율의 위 한도) */
export const sharpest = (name = here): number => { const c = cutsOf(name); return c.includes('sharper') ? 1 : c.includes('sharp') ? 1.5 : 2 }
