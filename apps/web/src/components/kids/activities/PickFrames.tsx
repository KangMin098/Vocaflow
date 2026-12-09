// apps/web/src/components/kids/activities/PickFrames.tsx
'use client'
import { useRef, useState, type ReactNode } from 'react'
import { Check, Ear, RotateCcw, Volume2 } from 'lucide-react'
import type { KidsActivity } from '../contracts'
import { KidsFigure as Figure } from '../KidsFigure'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'

type Option = { value: string; label: string; content: ReactNode }

/** 고르기 공통: 1번 틀리면 고른 것을 접고 소리를 다시, 2번 틀리거나 정답만 남으면 정답을 비춘다. 첫 응답·도움 기록은 고르기 틀과 같다. */
function PickScene({ id, kind, answer, promptAudio, prompt, options, instruction, play, onComplete, onFeedback, playingAudio, className, listenIsHelp, onSolved, extra }: Pick<Props, 'play' | 'onComplete' | 'onFeedback' | 'playingAudio'> & { id: string; kind: KidsActivity['kind']; answer: string; promptAudio: string; prompt: ReactNode; options: Option[]; instruction: string; className: string; listenIsHelp?: boolean; onSolved?: () => void; extra?: ReactNode }) {
  const [out, setOut] = useState<string[]>([]), [solved, setSolved] = useState(false)
  const outRef = useRef<string[]>([]), solvedRef = useRef(false), first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  const promptButton = useRef<HTMLButtonElement>(null), heard = useRef(false)
  function choose(value: string) {
    if (solvedRef.current || outRef.current.includes(value)) return
    const correct = value === answer
    if (first.current === null) { first.current = correct; firstResponse.current = [value] }
    if (correct) { solvedRef.current = true; setSolved(true); onSolved?.(); play(promptAudio); onFeedback?.('correct'); return }
    outRef.current = [...outRef.current, value]; setOut(outRef.current); play(promptAudio)
    onFeedback?.(outRef.current.length >= 2 ? 'help' : 'retry')
    promptButton.current?.focus({ preventScroll: true })
  }
  const hinting = out.length >= 2 || (out.length > 0 && options.length - out.length <= 1)
  const state = (value: string) => solved ? (value === answer ? 'solved' : 'idle') : hinting && value === answer ? 'hint' : out.includes(value) ? 'out' : 'idle'
  return <div className={`kids-choice-scene kids-activity-board ${className}`} data-state={solved ? 'solved' : out.length ? 'retry' : 'listening'}>
    <button ref={promptButton} className="kids-prompt" data-speaking={playingAudio === promptAudio} aria-label="다시 듣기" onClick={() => { if (listenIsHelp && first.current === null) heard.current = true; play(promptAudio) }}>{prompt}<Volume2 size={32} aria-hidden="true" /></button>{extra}
    <div className="kids-choices">{options.map(option => <button key={option.value} className={`kids-answer ${state(option.value) === 'hint' ? 'kids-hint' : ''}`} data-choice-state={state(option.value)} aria-label={option.label} disabled={solved || out.includes(option.value)} onClick={() => choose(option.value)}>{option.content}{solved && option.value === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}</div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : hinting ? '반짝이는 답을 눌러 봐요.' : out.length ? '고른 것을 접었어요. 다시 듣고 남은 것 중에서 골라 봐요.' : instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: id, kind, firstCorrect: first.current, assisted: out.length >= 2 || heard.current, firstResponse: firstResponse.current! })} />}</div>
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

const pictureOption = (word: OfKind<'read-pick'>['target']) => ({ value: word.word, label: `${word.ko} 그림`, content: <span className="kids-card-art" aria-hidden="true"><Figure word={word} size={120} /></span> })

/** 라임 짝: 들은 낱말과 끝소리가 같은 그림을 고른다(cat → hat). 낱말 기억이 아니라 소리 인식이라 낱말 증거로 쓰지 않는다. */
export function RhymeMatchActivity({ activity, ...props }: Props & { activity: OfKind<'rhyme-match'> }) {
  return <PickScene {...props} id={activity.id} kind="rhyme-match" className="kids-rhyme-match" answer={activity.answer} promptAudio={activity.target.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={130} /><span className="kids-rhyme-mark">♪</span></span>}
    options={activity.choices.map(pictureOption)} />
}

/** 읽고 고르기: 글자로 쓴 낱말을 읽고 그림을 고른다. 고르기 전에 소리를 들으면 도움으로 기록한다. */
export function ReadPickActivity({ activity, ...props }: Props & { activity: OfKind<'read-pick'> }) {
  return <PickScene {...props} listenIsHelp id={activity.id} kind="read-pick" className="kids-read-pick" answer={activity.target.word} promptAudio={activity.target.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art kids-spelling" lang="en" aria-hidden="true">{activity.target.word}</span>}
    options={activity.choices.map(pictureOption)} />
}

/** 빈칸 낱말: 책 문장 한 줄에서 낱말 하나를 비우고 그림 보기 중에서 고른다. 문장 낭독이 단서다. */
export function SentenceBlankActivity({ activity, ...props }: Props & { activity: OfKind<'sentence-blank'> }) {
  const [solved, setSolved] = useState(false)
  const raw = activity.text.split(/\s+/).filter(Boolean)
  const sentence = <span className="kids-sentence-text" lang="en">{raw.map((token, index) => <span key={index} data-blank={index === activity.blank || undefined}>{index === activity.blank && !solved ? token.replace(/[a-zA-Z']+/, '____') : token}{' '}</span>)}</span>
  return <PickScene {...props} onSolved={() => setSolved(true)} id={activity.id} kind="sentence-blank" className="kids-sentence-blank" answer={activity.target.word} promptAudio={activity.audio} instruction={activity.instruction}
      prompt={<span className="kids-card-art kids-sentence-prompt" aria-hidden="true"><Ear size={48} />{sentence}</span>}
      options={activity.choices.map(word => ({ ...pictureOption(word), content: <span className="kids-card-art" aria-hidden="true"><Figure word={word} size={110} /><span className="kids-spelling-small" lang="en">{word.word}</span></span> }))} />
}

/**
 * 장면 순서 놓기: 섞인 책 장면을 이야기 순서대로 누른다. 누를 때마다 그 쪽 낭독을 들려준다.
 * 다 놓으면 판정 — 첫 완성 순서가 첫 응답. 틀리면 비우고 다시, 두 번 틀리면 다음 장면을 비춘다(도움 기록).
 */
export function SceneOrderActivity({ activity, play, onComplete, onFeedback }: Props & { activity: OfKind<'scene-order'> }) {
  const [placed, setPlaced] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0), [solved, setSolved] = useState(false)
  const first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  const count = activity.scenes.length
  function place(scene: number) {
    if (solved || placed.includes(scene)) return
    play(activity.scenes[scene].audio)
    const next = [...placed, scene]
    if (next.length < count) { setPlaced(next); return }
    const correct = next.every((value, index) => value === index)
    if (first.current === null) { first.current = correct; firstResponse.current = next.map(index => activity.scenes[index].image) }
    if (correct) { setPlaced(next); setSolved(true); onFeedback?.('correct'); return }
    setMistakes(mistakes + 1); setPlaced([]); onFeedback?.(mistakes + 1 >= 2 ? 'help' : 'retry')
  }
  const hint = !solved && mistakes >= 2 ? placed.length : -1
  return <div className="kids-choice-scene kids-activity-board kids-scene-order" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <ol className="kids-scene-slots" aria-label="이야기 순서">{activity.scenes.map((_, slot) => { const scene = placed[slot]; return <li key={slot} className="kids-scene-slot" data-filled={scene !== undefined || undefined}>{scene !== undefined ? <img src={activity.scenes[scene].image} alt={`${slot + 1}번째: ${activity.scenes[scene].imageAlt}`} draggable={false} /> : <span aria-hidden="true">{slot + 1}</span>}</li> })}</ol>
    <div className="kids-choices">{activity.shown.map(scene => <button key={scene} className={`kids-answer ${hint === scene ? 'kids-hint' : ''}`} data-choice-state={placed.includes(scene) ? 'out' : hint === scene ? 'hint' : 'idle'} aria-label={`장면 놓기: ${activity.scenes[scene].imageAlt}`} disabled={solved || placed.includes(scene)} onClick={() => place(scene)}><span className="kids-card-art kids-scene-art" aria-hidden="true"><img src={activity.scenes[scene].image} alt="" draggable={false} /></span></button>)}</div>
    {!solved && placed.length > 0 && <button className="kids-button" aria-label="처음부터 다시 놓기" onClick={() => setPlaced([])}><RotateCcw size={30} /></button>}
    <p className="kids-sr" role="status">{solved ? '이야기 순서대로 놓았어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 장면을 눌러 봐요.' : mistakes ? '순서를 다시 놓아 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'scene-order', firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

/**
 * 다른 하나 찾기(규칙 스스로 찾기): 그림 이름을 속으로 말해 보고, 첫소리나 끝소리가 다른 하나를 고른다.
 * 규칙은 말해 주지 않는다 — 맞히면 묶음 셋을 차례로 들려줘 규칙을 귀로 확인하게 한다. 낱말 기억 증거가 아니다.
 */
export function OddOneOutActivity({ activity, play, ...props }: Props & { activity: OfKind<'odd-one-out'> }) {
  const group = activity.choices.filter(word => word.word !== activity.answer)
  const [index, setIndex] = useState(0)
  function hearNext() { const word = activity.choices[index % activity.choices.length]; setIndex(index + 1); play(word.audio) }
  return <PickScene {...props} play={play} onSolved={() => group.forEach((word, order) => setTimeout(() => play(word.audio), order * 900))} id={activity.id} kind="odd-one-out" className="kids-odd-one-out" answer={activity.answer} promptAudio={activity.instructionAudio} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Ear size={56} /></span>}
    options={activity.choices.map(word => ({ value: word.word, label: `${word.ko} 그림`, content: <span className="kids-card-art" aria-hidden="true"><Figure word={word} size={110} /></span> }))}
    extra={<button className="kids-button kids-odd-hear" aria-label="그림 이름 하나씩 듣기" onClick={hearNext}><Volume2 size={30} /></button>} />
}
