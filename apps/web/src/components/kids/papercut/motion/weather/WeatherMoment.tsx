// apps/web/src/components/kids/papercut/motion/weather/WeatherMoment.tsx
// WeatherWord: 낱말을 듣고 나면 들판의 날씨가 그 낱말대로 된다(sun · moon · star · rain · snow · wind · hot · cold).
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildWeatherScene, type WeatherAssets, type WeatherInput } from './weather-scene'

type Words = WeatherInput extends infer T ? (T extends { assets: WeatherAssets } ? Omit<T, 'assets'> : never) : never
/** picture = 앱이 그 낱말에 쓰는 그림(해·달·별·뜨거운 냄비·얼음). 비·눈·바람은 무대 그림만으로 된다 */
export function WeatherWord({ assets, word, picture, ...rest }: MomentCommon & { assets: WeatherAssets } & Words) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildWeatherScene(ctx, io, { assets, word, picture } as WeatherInput), [assets, word, picture])
  return <MomentShell name={`weather-${word}`} build={build} first={word} {...rest} />
}
