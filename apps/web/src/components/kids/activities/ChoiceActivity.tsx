// apps/web/src/components/kids/activities/ChoiceActivity.tsx
'use client'
import { useRef, useState } from 'react'
import { Check, Ear, Volume2 } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'

export function ChoiceActivity({ activity, play, onComplete, onFeedback, playingAudio }: Props & { activity: OfKind<'listen'> | OfKind<'initial'> | OfKind<'final'> | OfKind<'case-match'> }) {
  const [mistakes, setMistakes] = useState(0)
  const mistakeCount = useRef(0)
  const first = useRef<boolean | null>(null)
  const firstResponse = useRef<string[] | null>(null)
  const [solved, setSolved] = useState(false)
  const solvedRef = useRef(false)
  const [lastChoice, setLastChoice] = useState<string | null>(null)
  const prompt = useRef<HTMLButtonElement>(null)
  const answer = activity.kind === 'listen' ? activity.target.word : activity.answer
  // Case match has no picture word: the capital letter itself is the prompt and its sound.
  const promptAudio = activity.kind === 'case-match' ? activity.letterAudio : activity.target.audio
  function choose(value: string) {
    if (solvedRef.current) return
    const correct = value === answer
    if (first.current === null) { first.current = correct; firstResponse.current = [value] }
    setLastChoice(value)
    if (correct) { solvedRef.current = true; setSolved(true); play(promptAudio); onFeedback?.('correct') }
    else {
      mistakeCount.current += 1
      setMistakes(mistakeCount.current)
      play(promptAudio)
      onFeedback?.(mistakeCount.current >= 2 ? 'help' : 'retry')
      prompt.current?.focus({ preventScroll: true })
    }
  }
  function choiceState(value: string) {
    if (solved) return value === answer ? 'solved' : 'idle'
    if (mistakes >= 2 && value === answer) return 'hint'
    return value === lastChoice ? 'retry' : 'idle'
  }
  return <div className="kids-choice-scene kids-activity-board" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <div className="kids-choice-orbit">
      <button ref={prompt} className="kids-prompt" data-speaking={playingAudio === promptAudio} aria-label={activity.kind === 'listen' ? '낱말 다시 듣기' : activity.kind === 'case-match' ? `큰 글자 ${activity.letter} 소리 듣기` : `${activity.target.ko} 소리 듣기`} onClick={() => play(promptAudio)}>
        <span className="kids-card-art" aria-hidden="true">{activity.kind === 'listen' ? <Ear size={76} /> : activity.kind === 'case-match' ? <span className="kids-case-letter">{activity.letter}</span> : <Figure word={activity.target} size={150} />}</span><Volume2 size={32} aria-hidden="true" />
      </button>
      <div className="kids-choices">
        {activity.kind === 'listen' ? activity.choices.map(word => <button key={word.word} className={`kids-answer ${mistakes >= 2 && word.word === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(word.word)} aria-label={word.ko} disabled={solved} onClick={() => choose(word.word)}><span className="kids-card-art" aria-hidden="true"><Figure word={word} size={145} /></span>{solved && word.word === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>) : activity.choices.map(choice => <button key={choice.letter} className={`kids-answer kids-letter ${mistakes >= 2 && choice.letter === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(choice.letter)} aria-label={activity.kind === 'case-match' ? `작은 글자 ${choice.letter}` : `글자 ${choice.letter}`} disabled={solved} onClick={() => choose(choice.letter)}><span className="kids-card-art" aria-hidden="true">{choice.letter}</span>{solved && choice.letter === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}
      </div>
    </div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : mistakes ? '소리를 다시 듣고 골라 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: activity.id, kind: activity.kind, firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

