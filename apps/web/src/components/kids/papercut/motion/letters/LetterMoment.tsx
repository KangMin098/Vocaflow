// apps/web/src/components/kids/papercut/motion/letters/LetterMoment.tsx
// WordBuild: 글자가 붙어 낱말이 되고, 낱말이 그 물건이 된다 · WordSwap: 글자 하나가 바뀌면 다른 낱말, 다른 물건(cat → hat).
'use client'
import { useCallback, useRef } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildLettersScene, type LettersAssets, type LettersInput, type Pose } from './letters-scene'
import type { PictureRef } from '../picture'
import { shiftPath } from '../../art/paper'
import { cutPath, tiltOf } from '../../cut-shapes'
import { swapAt, swapTiles, TILE_ASPECT, TILE_GAP, tileHeight, tileWidth, wordTiles, type Tile } from './parts'
import './letters.css'

export type SpelledWord = { units: readonly string[]; picture: string | PictureRef }
type Common = MomentCommon & { assets: LettersAssets }

/** 글자 한 장: 앱의 오린 글자(PaperCutWord)와 같은 조약돌 종이 · 같은 색 · 같은 먹색 글자다. 겹쳐 놓은 진짜 글자라 그림에 새긴 글이 없다 */
function PaperTile({ letter, tile, h, x }: { letter: string; tile: Tile; h: number; x: number }) {
  const w = Math.round(100 * TILE_ASPECT), d = cutPath('pebble', w, 100, tile.seed), k = h / 100
  return <g transform={`translate(${x} ${-h}) scale(${k}) rotate(${tiltOf(tile.seed)} ${w / 2} 50)`}>
    <path d={shiftPath(d, 5)} className="lt-thick" /><path d={d} fill={tile.fill} />
    <path d={`${d}${shiftPath(d, 2)}`} fillRule="evenodd" className="lt-lit" clipPath={`path('${d}')`} />
    <text className="lt-glyph" x={w / 2} y={69} fontSize={w * 0.72}>{letter}</text>
  </g>
}
function Overlay({ units, tiles, word, refs }: { units: readonly string[]; tiles: readonly Tile[]; word: string; refs: React.MutableRefObject<(SVGGElement | null)[]> }) {
  const h = tileHeight(units), step = h * TILE_ASPECT + TILE_GAP
  return <svg className="lt-stage" viewBox="0 0 1280 800" role="img" aria-label={word} lang="en">
    {units.map((u, i) => { const from = units.slice(0, i).join('').length; return <g key={i} ref={el => { refs.current[i] = el }} style={{ visibility: 'hidden' }}>
      {[...u].map((letter, n) => <PaperTile key={n} letter={letter} tile={tiles[from + n]} h={h} x={-tileWidth(u, h) / 2 + n * step} />)}
    </g> })}
  </svg>
}
function useLetters(units: readonly string[]) {
  const refs = useRef<(SVGGElement | null)[]>([]), key = units.join('|')
  const place = useCallback((i: number, p: Pose) => { const g = refs.current[i]; if (!g) return; g.style.visibility = p.on ? 'visible' : 'hidden'; g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.r.toFixed(2)}) scale(${p.sx.toFixed(3)} ${p.sy.toFixed(3)})`) }, [])
  // 너비는 종이가 정한다(글꼴을 기다리지 않는다)
  const measure = useCallback(async () => { const all = key.split('|'), h = tileHeight(all); return all.map(u => tileWidth(u, h)) }, [key])
  return { refs, place, measure }
}

/** 조각마다 첫 글자의 색 */
const fillsOf = (units: readonly string[], tiles: readonly Tile[]): string[] => units.map((_, i) => tiles[units.slice(0, i).join('').length].fill)

/** units = 소리 조각 둘~다섯(c·a·t, sh·i·p). line = 그 낱말의 검증된 녹음 */
export function WordBuild({ assets, units, picture, ...rest }: Common & SpelledWord) {
  const { refs, place, measure } = useLetters(units), key = units.join('|')
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildLettersScene(ctx, io, { assets, units: key.split('|'), picture, measure, place, fills: fillsOf(key.split('|'), wordTiles(key.split('|').join(''))) }), [assets, key, measure, picture, place])
  return <MomentShell name="word-build" build={build} first={`build-${units.length}`} afterLine="become" captions={false} overlay={<Overlay units={units} tiles={wordTiles(units.join(''))} word={units.join('')} refs={refs} />} {...rest} />
}
/** from 과 to 는 조각 하나만 다르다(swapAt). 그렇지 않으면 to 만 만들어 보인다 */
export function WordSwap({ assets, from, to, ...rest }: Common & { from: SpelledWord; to: SpelledWord }) {
  const at = swapAt(from.units, to.units), all = at === null ? to.units : [...to.units, from.units[at]]
  const { refs, place, measure } = useLetters(all), a = from.units.join('|'), b = to.units.join('|')
  const build = useCallback((ctx: SceneContext, io: ShellIO) => {
    const input: LettersInput = { assets, units: b.split('|'), picture: to.picture, measure, place, fills: fillsOf(at === null ? b.split('|') : [...b.split('|'), a.split('|')[at]], at === null ? wordTiles(b.split('|').join('')) : swapTiles(a.split('|'), b.split('|'), at)), ...(at === null ? {} : { from: { units: a.split('|'), picture: from.picture } }) }
    return buildLettersScene(ctx, io, input)
  }, [a, assets, at, b, from.picture, measure, place, to.picture])
  return <MomentShell name="word-swap" build={build} first={at === null ? `build-${to.units.length}` : 'swap'} afterLine="become" captions={false} overlay={<Overlay units={all} tiles={at === null ? wordTiles(to.units.join('')) : swapTiles(from.units, to.units, at)} word={to.units.join('')} refs={refs} />} {...rest} />
}
