// apps/web/src/components/kids/papercut/PaperLetterTiles.tsx
// 글자 타일의 종이 무대(27차 조율 22:40 — 섬 2 글자 타일만 옛 카드 화면이던 것).
// 판정·기록·도움 사다리는 LetterTilesActivity 가 그대로 갖고, 여기는 그리기만 한다:
// 책상 무대(따라 쓰기와 같은 그림) 위 종이 한 장에 낱말 그림 조약돌 · 오린 종이 칸 · 오린 종이 글자 조각.
'use client'
import type { ReactNode, RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { KidsFigure } from '../KidsFigure'
import type { OfKind } from '../activities/types'
import { CutButton, CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { wobble } from './PapercutRoot'
import { HornBird } from './art'
import { ArtScene, artSceneAttrs, useGameArtOn, useLayer } from './game-art/context'
import { useRegisterActiveScene } from './game-art/active-scene'
import './paper-letter-tiles.css'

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

export function PaperLetterTiles(props: PaperLetterTilesProps) {
  useRegisterActiveScene('write')
  return <ArtScene name="write"><Scene {...props} /></ArtScene>
}

function Scene({ activity, placed, hint, solved, mistakes, speaking, promptRef, sounding, status, onReplay, onPlace, onReset, next }: PaperLetterTilesProps) {
  const word = activity.target.word
  const artOn = useGameArtOn()
  const stage = useLayer('stage-desk-island1')
  const seed = seedOf(activity.id)
  return (
    <div className="pc-tiles" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'} data-count={activity.tiles.length} {...artSceneAttrs('write', artOn)}>
      {stage && <img className="pc-tiles-stage" src={stage.src} width={stage.w} height={stage.h} alt="" draggable={false} data-game-layer={stage.key} aria-hidden="true" />}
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
              fill={tile === undefined ? 'color-mix(in srgb, var(--pc-paper) 55%, transparent)' : 'var(--pc-accent)'}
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
            return <CutButton key={index} kind="pebble" seed={seed + 31 + index} aspect={0.9} lift={used ? 1 : 2} fill="var(--pc-paper)"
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
