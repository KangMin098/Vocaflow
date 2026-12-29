// apps/web/src/components/kids/papercut/PaperLetterTiles.tsx
// 글자 타일의 종이 무대(27차 조율 22:40 — 섬 2 글자 타일만 옛 카드 화면이던 것).
// 판정·기록·도움 사다리는 LetterTilesActivity 가 그대로 갖고, 여기는 그리기만 한다:
// 책상 무대(따라 쓰기와 같은 그림) 위 종이 한 장에 낱말 그림 조약돌 · 오린 종이 칸 · 오린 종이 글자 조각.
'use client'
import { useRef, type ReactNode, type RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { KidsFigure } from '../KidsFigure'
import type { OfKind } from '../activities/types'
import { CutButton, CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { wobble } from './PapercutRoot'
import { HornBird } from './art'
import { CUT_LETTER_PAPERS } from './PaperCutWord'
import { ArtScene, artSceneAttrs, useGameArtOn } from './game-art/context'
import { useActivityStage } from './game-art/use-activity-stage'
import { useReviewedLetterMaterial } from './game-art/use-reviewed-letter-material'
import { useRegisterActiveScene } from './game-art/active-scene'
import { useHoldScene } from './game-art/hold'
import './paper-letter-tiles.css'
import './paper-letter-material-r41.css'

export type PaperLetterTilesProps = {
  activity: OfKind<'letter-tiles'>
  placed: readonly number[]
  hint: number
  solved: boolean
  mistakes: number
  speaking: boolean
  promptRef: RefObject<HTMLButtonElement>
  /** 맞힌 뒤 이어 소리 낼 때 지금 소리 나는 칸 */
  sounding: (position: number) => boolean
  status: string
  onReplay: () => void
  onPlace: (tile: number) => void
  onReset: () => void
  next: ReactNode
}

/**
 * 글자 조각 종이 색(28차): 앱의 오린 글자 여섯 색(CUT_LETTER_PAPERS)을 낱말 씨앗 + 글자 자리로 돌린다 — PaperCutWord · 글자 친구와 같은 셈.
 * 조각마다 그 글자가 들어갈 낱말 자리(같은 글자는 앞 자리부터)의 색이라, 맞게 놓으면 칸이 그 낱말 그대로의 색 줄이 된다.
 * 낱말에 없는 글자(헷갈리게 하는 조각)는 낱말 뒤 자리 색을 이어 쓴다.
 */
export function letterTileFills(word: string, tiles: readonly { letter: string }[]): string[] {
  const seed = seedOf(word), letters = [...word.toLowerCase()], taken = new Set<number>()
  let extra = letters.length
  return tiles.map(tile => {
    const at = letters.findIndex((letter, i) => !taken.has(i) && letter === tile.letter.toLowerCase())
    const slot = at >= 0 ? (taken.add(at), at) : extra++
    return CUT_LETTER_PAPERS[(seed + slot) % CUT_LETTER_PAPERS.length]
  })
}

export function PaperLetterTiles(props: PaperLetterTilesProps) {
  useRegisterActiveScene('write')
  return <ArtScene name="write"><Scene {...props} /></ArtScene>
}

function Scene({ activity, placed, hint, solved, mistakes, speaking, promptRef, sounding, status, onReplay, onPlace, onReset, next }: PaperLetterTilesProps) {
  const word = activity.target.word
  const artOn = useGameArtOn()
  const { stage, onStageError } = useActivityStage('write')
  const material = useReviewedLetterMaterial(artOn && stage?.key === 'stage-desk-island3')
  const self = useRef<HTMLDivElement>(null)
  useHoldScene(self)
  const seed = seedOf(activity.id)
  const fills = letterTileFills(word, activity.tiles)
  return (
    <div ref={self} className="pc-tiles" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'} data-count={activity.tiles.length} data-material-quality={material.ready ? 'r41' : undefined}
      onPointerDownCapture={material.lockIfNotReady} onKeyDownCapture={material.lockIfNotReady} {...artSceneAttrs('write', artOn)}>
      {stage && <img className="pc-tiles-stage" src={material.ready ? material.assets.stage.src : stage.src} width={stage.w} height={stage.h} alt="" draggable={false} data-game-layer={stage.key} aria-hidden="true"
        onError={material.ready ? material.disable : onStageError} />}
      <div className="pc-tiles-sheet">
        <div className="pc-tiles-prompt-row">
          <CutButton ref={promptRef} kind="pebble" seed={seed} fill="var(--pc-paper)" aspect={1.15} lift={2}
            className="pc-tiles-prompt" data-speaking={speaking} aria-label={`${activity.target.ko} 소리 듣기`}
            onClick={e => { wobble(e.currentTarget, 'paper-tick'); onReplay() }}>
            <span className="pc-tiles-figure" aria-hidden="true"><KidsFigure word={activity.target} size={150} /></span>
            <span className="pc-tiles-horn" aria-hidden="true"><HornBird size={56} /></span>
          </CutButton>
        </div>
        <div className="pc-tiles-slots" role="group" aria-label={`${word.length}칸 중 ${placed.length}칸 채움`}>
          {[...word].map((_, position) => {
            const tile = placed[position]
            return <CutPaper key={position} kind="pebble" seed={seed + 11 + position} aspect={0.9} lift={tile === undefined ? 1 : 2}
              fill={tile === undefined ? 'color-mix(in srgb, var(--pc-paper) 55%, transparent)' : fills[tile]}
              className="pc-tiles-slot" data-filled={tile !== undefined || undefined} data-sounding={sounding(position) || undefined}>
              <span className="pc-word pc-tiles-glyph" lang="en">{tile !== undefined ? activity.tiles[tile].letter : ''}</span>
            </CutPaper>
          })}
          {placed.length > 0 && !solved && <CutButton kind="pebble" seed={seed + 7} fill="var(--pc-paper)" aspect={1} lift={2} className="pc-tiles-reset" aria-label="칸 비우기"
            onClick={e => { wobble(e.currentTarget, 'paper-swish'); onReset() }}><RotateCcw size={30} aria-hidden="true" /></CutButton>}
        </div>
        <div className="pc-tiles-pieces">
          {activity.tiles.map((tile, index) => {
            const used = placed.includes(index)
            return <CutButton key={index} kind="pebble" seed={seed + 31 + index} aspect={0.9} lift={used ? 1 : 2} fill={fills[index]}
              className={`pc-tile${index === hint ? ' pc-glint' : ''}`} data-choice-state={used ? 'out' : index === hint ? 'hint' : 'idle'}
              aria-label={`글자 ${tile.letter}`} disabled={solved || used}
              onClick={e => { wobble(e.currentTarget, 'paper-tick'); onPlace(index) }}>
              <span className="pc-word pc-tiles-glyph" lang="en" aria-hidden="true">{tile.letter}</span>
            </CutButton>
          })}
        </div>
      </div>
      <p className="pc-sr" role="status">{status}</p>
      <div className="pc-tiles-dock">{next}</div>
    </div>
  )
}
