// apps/web/src/components/kids/activities/ChoiceActivity.tsx
'use client'
import { useRef, useState } from 'react'
import { Check, Ear, Volume2, X } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { Next } from './Next'
import { MissingWord } from './LetterFrames'
import type { KidsActivityProps as Props, OfKind } from './types'

export function ChoiceActivity({ activity, play, onComplete, onFeedback, playingAudio }: Props & { activity: OfKind<'listen'> | OfKind<'initial'> | OfKind<'final'> | OfKind<'case-match'> | OfKind<'missing-letter'> }) {
  const [mistakes, setMistakes] = useState(0)
  const mistakeCount = useRef(0)
  const first = useRef<boolean | null>(null)
  const firstResponse = useRef<string[] | null>(null)
  const [solved, setSolved] = useState(false)
  const solvedRef = useRef(false)
  const [lastChoice, setLastChoice] = useState<string | null>(null)
  // 도움 사다리: 1번 틀리면 고른 그림을 접고 소리를 다시, 2번 틀리면 정답을 비춘다.
  const [ruledOut, setRuledOut] = useState<string[]>([])
  const ruledOutRef = useRef<string[]>([])
  const prompt = useRef<HTMLButtonElement>(null)
  const answer = activity.kind === 'listen' ? activity.target.word : activity.answer
  // Case match has no picture word: the capital letter itself is the prompt and its sound.
  const choiceCount = activity.choices.length
  const promptAudio = activity.kind === 'case-match' ? activity.letterAudio : activity.target.audio
  function choose(value: string) {
    if (solvedRef.current || ruledOutRef.current.includes(value)) return
    const correct = value === answer
    if (first.current === null) { first.current = correct; firstResponse.current = [value] }
    setLastChoice(value)
    if (correct) { solvedRef.current = true; setSolved(true); play(promptAudio); onFeedback?.('correct') }
    else {
      mistakeCount.current += 1
      ruledOutRef.current = [...ruledOutRef.current, value]
      setRuledOut(ruledOutRef.current)
      setMistakes(mistakeCount.current)
      play(promptAudio)
      onFeedback?.(mistakeCount.current >= 2 ? 'help' : 'retry')
      prompt.current?.focus({ preventScroll: true })
    }
  }
  // 2번 틀렸거나 남은 그림이 정답 하나뿐이면 정답을 비춘다(도움 기록은 기존대로 2번 오답 기준).
  const hinting = mistakes >= 2 || (mistakes > 0 && choiceCount - ruledOut.length <= 1)
  function choiceState(value: string) {
    if (solved) return value === answer ? 'solved' : 'idle'
    if (hinting && value === answer) return 'hint'
    if (ruledOut.includes(value)) return 'out'
    return value === lastChoice ? 'retry' : 'idle'
  }
  return <div className="kids-choice-scene kids-activity-board" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <div className="kids-choice-orbit">
      <button ref={prompt} className="kids-prompt" data-speaking={playingAudio === promptAudio} aria-label={activity.kind === 'listen' ? '낱말 다시 듣기' : activity.kind === 'case-match' ? `큰 글자 ${activity.letter} 소리 듣기` : `${activity.target.ko} 소리 듣기`} onClick={() => play(promptAudio)}>
        <span className="kids-card-art" aria-hidden="true">{activity.kind === 'listen' ? <Ear size={76} /> : activity.kind === 'case-match' ? <span className="kids-case-letter">{activity.letter}</span> : <Figure word={activity.target} size={150} />}</span><Volume2 size={32} aria-hidden="true" />
      </button>
      {activity.kind === 'missing-letter' && <MissingWord word={activity.target.word} index={activity.index} solved={solved} />}
      <div className="kids-choices">
        {activity.kind === 'listen' ? activity.choices.map(word => <button key={word.word} className={`kids-answer ${hinting && word.word === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(word.word)} aria-label={word.ko} disabled={solved || ruledOut.includes(word.word)} onClick={() => choose(word.word)}><span className="kids-card-art" aria-hidden="true"><Figure word={word} size={145} /></span>{!solved && ruledOut.includes(word.word) && <X className="kids-wrong-mark" size={34} aria-hidden="true" />}{solved && word.word === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>) : activity.choices.map(choice => <button key={choice.letter} className={`kids-answer kids-letter ${hinting && choice.letter === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(choice.letter)} aria-label={activity.kind === 'case-match' ? `작은 글자 ${choice.letter}` : `글자 ${choice.letter}`} disabled={solved || ruledOut.includes(choice.letter)} onClick={() => choose(choice.letter)}><span className="kids-card-art" aria-hidden="true">{choice.letter}</span>{!solved && ruledOut.includes(choice.letter) && <X className="kids-wrong-mark" size={34} aria-hidden="true" />}{solved && choice.letter === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}
      </div>
    </div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : hinting ? '반짝이는 답을 눌러 봐요.' : mistakes ? '고른 그림을 접었어요. 소리를 다시 듣고 남은 것 중에서 골라 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: activity.kind, firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

