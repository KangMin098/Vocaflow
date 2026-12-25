// apps/web/src/components/kids/papercut/motion/letters/LetterMoment.tsx
// WordBuild: 글자가 붙어 낱말이 되고, 낱말이 그 물건이 된다 · WordSwap: 글자 하나가 바뀌면 다른 낱말, 다른 물건(cat → hat).
'use client'
import { useCallback, useRef } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildLettersScene, type LettersAssets, type LettersInput, type Pose } from './letters-scene'
import { isVowel, swapAt } from './parts'
import './letters.css'

export type SpelledWord = { units: readonly string[]; picture: string }
type Common = MomentCommon & { assets: LettersAssets }

/** 두꺼운 종이 글자. 겹쳐 놓은 진짜 글자라 그림에 새긴 글이 없다 */
function Overlay({ units, word, refs }: { units: readonly string[]; word: string; refs: React.MutableRefObject<(SVGGElement | null)[]> }) {
  return <svg className="lt-stage" viewBox="0 0 1280 800" role="img" aria-label={word} lang="en">
    {units.map((u, i) => <g key={i} ref={el => { refs.current[i] = el }} data-kind={isVowel(u) ? 'vowel' : 'other'} style={{ visibility: 'hidden' }}>
      <text className="lt-side" y={13}>{u}</text><text className="lt-side" y={7}>{u}</text><text className="lt-rim">{u}</text><text className="lt-face">{u}</text>
    </g>)}
  </svg>
}
function useLetters(units: readonly string[]) {
  const refs = useRef<(SVGGElement | null)[]>([]), key = units.join('|')
  const place = useCallback((i: number, p: Pose) => { const g = refs.current[i]; if (!g) return; g.style.visibility = p.on ? 'visible' : 'hidden'; g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.r.toFixed(2)}) scale(${p.sx.toFixed(3)} ${p.sy.toFixed(3)})`) }, [])
  const measure = useCallback(async () => {
    // 글꼴이 와야 너비가 맞다. 늦으면 지금 글꼴로 잰다
    const el = refs.current[0]?.querySelector('text')
    if (el && document.fonts?.load) await Promise.race([document.fonts.load(`700 250px ${getComputedStyle(el).fontFamily}`, key).catch(() => []), new Promise(r => setTimeout(r, 900))])
    return key.split('|').map((_, i) => { const t = refs.current[i]?.querySelector('text'); return (t && typeof t.getComputedTextLength === 'function' && t.getComputedTextLength()) || 130 })
  }, [key])
  return { refs, place, measure }
}

/** units = 소리 조각 둘~다섯(c·a·t, sh·i·p). line = 그 낱말의 검증된 녹음 */
export function WordBuild({ assets, units, picture, ...rest }: Common & SpelledWord) {
  const { refs, place, measure } = useLetters(units), key = units.join('|')
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildLettersScene(ctx, io, { assets, units: key.split('|'), picture, measure, place }), [assets, key, measure, picture, place])
  return <MomentShell name="word-build" build={build} first={`build-${units.length}`} afterLine="become" captions={false} overlay={<Overlay units={units} word={units.join('')} refs={refs} />} {...rest} />
}
/** from 과 to 는 조각 하나만 다르다(swapAt). 그렇지 않으면 to 만 만들어 보인다 */
export function WordSwap({ assets, from, to, ...rest }: Common & { from: SpelledWord; to: SpelledWord }) {
  const at = swapAt(from.units, to.units), all = at === null ? to.units : [...to.units, from.units[at]]
  const { refs, place, measure } = useLetters(all), a = from.units.join('|'), b = to.units.join('|')
  const build = useCallback((ctx: SceneContext, io: ShellIO) => {
    const input: LettersInput = { assets, units: b.split('|'), picture: to.picture, measure, place, ...(at === null ? {} : { from: { units: a.split('|'), picture: from.picture } }) }
    return buildLettersScene(ctx, io, input)
  }, [a, assets, at, b, from.picture, measure, place, to.picture])
  return <MomentShell name="word-swap" build={build} first={at === null ? `build-${to.units.length}` : 'swap'} afterLine="become" captions={false} overlay={<Overlay units={all} word={to.units.join('')} refs={refs} />} {...rest} />
}
