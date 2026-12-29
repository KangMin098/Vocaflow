// apps/web/src/components/kids/activities/LetterFrames.tsx
'use client'
import { useRef, useState } from 'react'
import { AudioLines, Check, RotateCcw, Volume2 } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { ChoiceActivity } from './ChoiceActivity'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'
import { useAudioSequence } from './useAudioSequence'
import { usePaperScreen } from '../papercut/screen-context'
import { PaperLetterTiles } from '../papercut/PaperLetterTiles'

/** 빠진 글자: 그림과 낱말(한 칸 빈)을 보고 글자를 고른다. 도움 사다리는 고르기 틀과 같다. */
export function MissingLetterActivity(props: Props & { activity: OfKind<'missing-letter'> }) { return <ChoiceActivity {...props} /> }

/** 빈칸을 밑줄로 바꾼 낱말. 풀면 빈칸 글자를 채운다. */
export function MissingWord({ word, index, solved }: { word: string; index: number; solved: boolean }) {
  return <span className="kids-missing-word" lang="en" aria-hidden="true">{[...word].map((letter, position) => <span key={position} data-blank={position === index || undefined}>{position === index && !solved ? '_' : letter}</span>)}</span>
}

/**
 * 글자 타일: 섞인 글자를 차례로 눌러 낱말을 만든다. 칸이 다 차면 판정한다.
 * 첫 완성 순서가 첫 응답이다. 틀리면 칸을 비우고 다시, 두 번 틀리면 다음에 놓을 글자를 비춘다(도움 기록).
 */
export function LetterTilesActivity({ activity, play, onComplete, onFeedback, playingAudio }: Props & { activity: OfKind<'letter-tiles'> }) {
  const word = activity.target.word
  const [placed, setPlaced] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [solved, setSolved] = useState(false)
  const first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  const prompt = useRef<HTMLButtonElement>(null)
  const blend = useAudioSequence(play, playingAudio)
  const paperScreen = usePaperScreen()
  const blendSounds = [...placed.map(index => activity.tiles[index].audio).filter((src): src is string => !!src), activity.target.audio]
  function place(tile: number) {
    if (solved || placed.includes(tile)) return
    const audio = activity.tiles[tile].audio
    if (audio) play(audio)
    const next = [...placed, tile]
    if (next.length < word.length) { setPlaced(next); return }
    const letters = next.map(index => activity.tiles[index].letter)
    const correct = letters.join('') === word
    if (first.current === null) { first.current = correct; firstResponse.current = letters }
    if (correct) { setPlaced(next); setSolved(true); play(activity.target.audio); onFeedback?.('correct'); return }
    const count = mistakes + 1
    setMistakes(count); setPlaced([]); play(activity.target.audio)
    onFeedback?.(count >= 2 ? 'help' : 'retry')
    prompt.current?.focus({ preventScroll: true })
  }
  // 두 번 틀린 뒤: 다음 칸에 맞는 글자 가운데 아직 안 놓은 타일 하나를 비춘다.
  const hint = mistakes >= 2 && !solved ? activity.tiles.findIndex((tile, index) => !placed.includes(index) && tile.letter === word[placed.length]) : -1
  const status = solved ? '낱말을 만들었어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 글자를 눌러 봐요.' : mistakes ? '칸을 비웠어요. 소리를 다시 듣고 차례로 놓아 봐요.' : activity.instruction
  const finish = () => onComplete({ independent: true, activityId: activity.id, kind: activity.kind, firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })
  const sounding = (position: number) => solved && blend.index !== null && activity.tiles[placed[position]]?.audio === blendSounds[blend.index]
  const blendButton = blendSounds.length > 2 && <button type="button" className="kids-button kids-blend" disabled={blend.index !== null} aria-label={`글자 소리를 이어 붙여 ${word} 듣기`} onClick={() => blend.start(blendSounds)}><AudioLines size={34} aria-hidden="true" /></button>
  // 「펼치는 책 세상」 활동 화면 안이면 종이 무대로 그린다(27차 조율 22:40) — 판정·기록·도움은 위 그대로.
  if (paperScreen === 'activity') {
    return <PaperLetterTiles activity={activity} placed={placed} hint={hint} solved={solved} mistakes={mistakes} speaking={playingAudio === activity.target.audio} promptRef={prompt}
      sounding={sounding} status={status} onReplay={() => play(activity.target.audio)} onPlace={place} onReset={() => setPlaced([])}
      next={solved && <>{blendButton}<Next onClick={finish} /></>} />
  }
  return <div className="kids-choice-scene kids-activity-board kids-letter-tiles" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <button ref={prompt} className="kids-prompt" data-speaking={playingAudio === activity.target.audio} aria-label={`${activity.target.ko} 소리 듣기`} onClick={() => play(activity.target.audio)}>
      <span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={150} /></span><Volume2 size={32} aria-hidden="true" />
    </button>
    <div className="kids-tile-slots" role="group" aria-label={`${word.length}칸 중 ${placed.length}칸 채움`}>
      {[...word].map((_, position) => <span key={position} className="kids-tile-slot" data-sounding={solved && blend.index !== null && activity.tiles[placed[position]]?.audio === blendSounds[blend.index] || undefined} data-filled={placed[position] !== undefined || undefined} lang="en">{placed[position] !== undefined ? activity.tiles[placed[position]].letter : ''}</span>)}
      {placed.length > 0 && !solved && <button type="button" className="kids-button kids-tile-reset" aria-label="칸 비우기" onClick={() => setPlaced([])}><RotateCcw size={30} aria-hidden="true" /></button>}
    </div>
    <div className="kids-choices kids-tiles">
      {activity.tiles.map((tile, index) => <button key={index} className={`kids-answer kids-letter ${index === hint ? 'kids-hint' : ''}`} data-choice-state={placed.includes(index) ? 'out' : index === hint ? 'hint' : 'idle'} aria-label={`글자 ${tile.letter}`} disabled={solved || placed.includes(index)} onClick={() => place(index)}><span className="kids-card-art" aria-hidden="true">{tile.letter}</span></button>)}
    </div>
    <p className="kids-sr" role="status">{solved ? '낱말을 만들었어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 글자를 눌러 봐요.' : mistakes ? '칸을 비웠어요. 소리를 다시 듣고 차례로 놓아 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <>{blendSounds.length > 2 && <button type="button" className="kids-button kids-blend" disabled={blend.index !== null} aria-label={`글자 소리를 이어 붙여 ${word} 듣기`} onClick={() => blend.start(blendSounds)}><AudioLines size={34} aria-hidden="true" /></button>}<Check className="kids-correct" size={38} aria-hidden="true" /><Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: activity.kind, firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} /></>}</div>
  </div>
}
