// apps/web/src/components/kids/activities/PickFrames.tsx
'use client'
import { useRef, useState, type ReactNode } from 'react'
import { Check, Ear, Volume2 } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'

type Option = { value: string; label: string; content: ReactNode }

/** 고르기 공통: 1번 틀리면 고른 것을 접고 소리를 다시, 2번 틀리거나 정답만 남으면 정답을 비춘다. 첫 응답·도움 기록은 고르기 틀과 같다. */
function PickScene({ id, kind, answer, promptAudio, prompt, options, instruction, play, onComplete, onFeedback, playingAudio, className }: Pick<Props, 'play' | 'onComplete' | 'onFeedback' | 'playingAudio'> & { id: string; kind: 'spell-pick' | 'sentence-picture'; answer: string; promptAudio: string; prompt: ReactNode; options: Option[]; instruction: string; className: string }) {
  const [out, setOut] = useState<string[]>([]), [solved, setSolved] = useState(false)
  const outRef = useRef<string[]>([]), solvedRef = useRef(false), first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  const promptButton = useRef<HTMLButtonElement>(null)
  function choose(value: string) {
    if (solvedRef.current || outRef.current.includes(value)) return
    const correct = value === answer
    if (first.current === null) { first.current = correct; firstResponse.current = [value] }
    if (correct) { solvedRef.current = true; setSolved(true); play(promptAudio); onFeedback?.('correct'); return }
    outRef.current = [...outRef.current, value]; setOut(outRef.current); play(promptAudio)
    onFeedback?.(outRef.current.length >= 2 ? 'help' : 'retry')
    promptButton.current?.focus({ preventScroll: true })
  }
  const hinting = out.length >= 2 || (out.length > 0 && options.length - out.length <= 1)
  const state = (value: string) => solved ? (value === answer ? 'solved' : 'idle') : hinting && value === answer ? 'hint' : out.includes(value) ? 'out' : 'idle'
  return <div className={`kids-choice-scene kids-activity-board ${className}`} data-state={solved ? 'solved' : out.length ? 'retry' : 'listening'}>
    <button ref={promptButton} className="kids-prompt" data-speaking={playingAudio === promptAudio} aria-label="다시 듣기" onClick={() => play(promptAudio)}>{prompt}<Volume2 size={32} aria-hidden="true" /></button>
    <div className="kids-choices">{options.map(option => <button key={option.value} className={`kids-answer ${state(option.value) === 'hint' ? 'kids-hint' : ''}`} data-choice-state={state(option.value)} aria-label={option.label} disabled={solved || out.includes(option.value)} onClick={() => choose(option.value)}>{option.content}{solved && option.value === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}</div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : hinting ? '반짝이는 답을 눌러 봐요.' : out.length ? '고른 것을 접었어요. 다시 듣고 남은 것 중에서 골라 봐요.' : instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: id, kind, firstCorrect: first.current, assisted: out.length >= 2, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

/** 바른 철자 고르기(맞춤법 앱의 「바른 것 고르기」 구조): 그림·소리를 보고 같은 길이 철자 중 바른 것을 고른다. */
export function SpellPickActivity({ activity, ...props }: Props & { activity: OfKind<'spell-pick'> }) {
  return <PickScene {...props} id={activity.id} kind="spell-pick" className="kids-spell-pick" answer={activity.answer} promptAudio={activity.target.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={150} /></span>}
    options={activity.choices.map(value => ({ value, label: `철자 ${[...value].join(' ')}`, content: <span className="kids-card-art kids-spelling" lang="en" aria-hidden="true">{value}</span> }))} />
}

/** 그림에 맞는 문장(StoryWeaver 읽어 주기 구조): 책 쪽 낭독을 듣고 맞는 장면 그림을 고른다. 문장이 있으면 함께 보인다. */
export function SentencePictureActivity({ activity, ...props }: Props & { activity: OfKind<'sentence-picture'> }) {
  return <PickScene {...props} id={activity.id} kind="sentence-picture" className="kids-sentence-picture" answer={activity.answer} promptAudio={activity.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art kids-sentence-prompt" aria-hidden="true"><Ear size={56} />{activity.text && <span className="kids-sentence-text" lang="en">{activity.text}</span>}</span>}
    options={activity.choices.map((choice, index) => ({ value: choice.image, label: `${index + 1}번 그림: ${choice.imageAlt}`, content: <span className="kids-card-art kids-scene-art" aria-hidden="true"><img src={choice.image} alt="" draggable={false} /></span> }))} />
}
