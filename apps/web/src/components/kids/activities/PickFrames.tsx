// apps/web/src/components/kids/activities/PickFrames.tsx
'use client'
import '../papercut/paper-word-change.css'
import { usePaperIslandId } from '../papercut/screen-context'
import { useGameArtSwitch } from '../papercut/game-art/context'
import { useReviewedLetterMaterial } from '../papercut/game-art/use-reviewed-letter-material'
import { useRef, useState, type ReactNode } from 'react'
import { Check, Ear, RotateCcw, Volume2 } from 'lucide-react'
import type { KidsActivity } from '../contracts'
import { KidsFigure as Figure } from '../KidsFigure'
import { PaperWord } from '../PaperWord'
import { Next } from './Next'
import { QuietWord } from '../papercut/motion/pick/QuietWord'
import { PickStage } from '../papercut/motion/pick/PickStage'
import type { KidsActivityProps as Props, OfKind } from './types'
import { sentenceChoiceDisplay } from '@/lib/play-content/reviewed-phonics-pictures'
import { replayCueSrc, startCueSrc } from '@/lib/play-content/guide-cue'

type Option = { value: string; label: string; content: ReactNode }

/** 고르기 공통: 1번 틀리면 고른 것을 접고 소리를 다시, 2번 틀리거나 정답만 남으면 정답을 비춘다. 첫 응답·도움 기록은 고르기 틀과 같다. */
function PickScene({ id, kind, answer, promptAudio, prompt, options, instruction, play, onComplete, onFeedback, playingAudio, className, listenIsHelp, onSolved, extra, quiet, answerAudio }: Pick<Props, 'play' | 'onComplete' | 'onFeedback' | 'playingAudio'> & { id: string; kind: KidsActivity['kind']; answer: string; promptAudio: string; prompt: ReactNode; options: Option[]; instruction: string; className: string; listenIsHelp?: boolean; onSolved?: () => void; extra?: ReactNode; quiet?: ReactNode; answerAudio?: string | null }) {
  const [out, setOut] = useState<string[]>([]), [solved, setSolved] = useState(false)
  const outRef = useRef<string[]>([]), solvedRef = useRef(false), first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  const promptButton = useRef<HTMLButtonElement>(null), heard = useRef(false)
  function choose(value: string) {
    if (solvedRef.current || outRef.current.includes(value)) return
    const correct = value === answer
    if (first.current === null) { first.current = correct; firstResponse.current = [value] }
    if (correct) { solvedRef.current = true; setSolved(true); onSolved?.(); const after = answerAudio === undefined ? promptAudio : answerAudio; if (after) play(after); onFeedback?.('correct'); return }
    outRef.current = [...outRef.current, value]; setOut(outRef.current); { const after = answerAudio === undefined ? promptAudio : answerAudio; if (after) play(after) }
    onFeedback?.(outRef.current.length >= 2 ? 'help' : 'retry')
    promptButton.current?.focus({ preventScroll: true })
  }
  const hinting = out.length >= 2 || (out.length > 0 && options.length - out.length <= 1)
  const island = usePaperIslandId()
  const art = useGameArtSwitch()
  const useMaterial = (kind === 'word-change' || kind === 'sentence-blank' || kind === 'sentence-picture') && art && island === 'phonics-island'
  const material = useReviewedLetterMaterial(useMaterial)
  const state = (value: string) => solved ? (value === answer ? 'solved' : 'idle') : hinting && value === answer ? 'hint' : out.includes(value) ? 'out' : 'idle'
  return <div className={`kids-choice-scene kids-activity-board ${className}${material.ready ? ' pc-change-ready' : ''}`} onPointerDownCapture={useMaterial ? material.lockIfNotReady : undefined} onKeyDownCapture={useMaterial ? material.lockIfNotReady : undefined} data-state={solved ? 'solved' : out.length ? 'retry' : 'listening'}>
    {kind === 'read-pick' ? <PickStage /> : <PickStage kind={kind} />}
    <button ref={promptButton} className="kids-prompt" data-speaking={playingAudio === promptAudio} aria-label="다시 듣기" onClick={() => { if (listenIsHelp && first.current === null) heard.current = true; if (promptAudio) play(promptAudio) }}>{prompt}{quiet}<Volume2 size={32} aria-hidden="true" /></button>{extra}
    <div className="kids-choices">{options.map(option => <button key={option.value} className={`kids-answer ${state(option.value) === 'hint' ? 'kids-hint' : ''}`} data-choice-state={state(option.value)} aria-label={option.label} disabled={solved || out.includes(option.value)} onClick={() => choose(option.value)}>{option.content}{solved && option.value === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}</div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : hinting ? '반짝이는 답을 눌러 봐요.' : out.length ? '고른 것을 접었어요. 다시 듣고 남은 것 중에서 골라 봐요.' : instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ independent: true, activityId: id, kind, firstCorrect: first.current, assisted: out.length >= 2 || heard.current, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

/** 바른 철자 고르기(맞춤법 앱의 「바른 것 고르기」 구조): 그림·소리를 보고 같은 길이 철자 중 바른 것을 고른다. */
export function SpellPickActivity({ activity, ...props }: Props & { activity: OfKind<'spell-pick'> }) {
  return <PickScene {...props} id={activity.id} kind="spell-pick" className="kids-spell-pick" answer={activity.answer} promptAudio={activity.target.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={150} /></span>}
    options={activity.choices.map(value => ({ value, label: `철자 ${[...value].join(' ')}`, content: <span className="kids-card-art kids-spelling" lang="en" aria-hidden="true"><PaperWord word={value} /></span> }))} />
}

/** 그림에 맞는 문장(StoryWeaver 읽어 주기 구조): 책 쪽 낭독을 듣고 맞는 장면 그림을 고른다. 문장이 있으면 함께 보인다. */
export function SentencePictureActivity({ activity, ...props }: Props & { activity: OfKind<'sentence-picture'> }) {
  return <PickScene {...props} id={activity.id} kind="sentence-picture" className="kids-sentence-picture" answer={activity.answer} promptAudio={activity.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art kids-sentence-prompt" aria-hidden="true"><Ear size={56} />{activity.text && <span className="kids-sentence-text" lang="en">{activity.text}</span>}</span>}
    options={activity.choices.map((choice, index) => ({ value: choice.image, label: `${index + 1}번 그림: ${choice.imageAlt}`, content: <span className="kids-card-art kids-scene-art" aria-hidden="true"><img src={sentenceChoiceDisplay(activity.id, choice.image, choice.imageAlt)} alt="" draggable={false} /></span> }))} />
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
    prompt={<span className="kids-card-art kids-spelling" lang="en" aria-hidden="true"><PaperWord word={activity.target.word} /></span>}
    options={activity.choices.map(pictureOption)} />
}

/** 빈칸 낱말: 책 문장 한 줄에서 낱말 하나를 비우고 그림 보기 중에서 고른다. 문장 낭독이 단서다. */
export function SentenceBlankActivity({ activity, ...props }: Props & { activity: OfKind<'sentence-blank'> }) {
  const [solved, setSolved] = useState(false)
  const phonics = usePaperIslandId() === 'phonics-island'
  const raw = activity.text.split(/\s+/).filter(Boolean)
  // 겉 낱말 — 빈칸은 보이는 낱말 하나(don’t 통째). 굽은 따옴표도 낱말 안 글자로 본다(word-tokens 규칙).
  const sentence = <span className="kids-sentence-text" lang="en">{raw.map((token, index) => <span key={index} data-blank={index === activity.blank || undefined}>{index === activity.blank && !solved ? token.replace(/[a-zA-Z'‘’ʼ]+/, '____') : token}{' '}</span>)}</span>
  return <PickScene {...props} onSolved={() => setSolved(true)} id={activity.id} kind="sentence-blank" className="kids-sentence-blank" answer={activity.target.word} promptAudio={activity.audio} instruction={activity.instruction}
      prompt={<span className="kids-card-art kids-sentence-prompt" aria-hidden="true"><Ear size={48} />{sentence}</span>}
      options={activity.choices.map(word => {
        const pic = word.picture
        // This specific authored cell is transparent. Keep the visible word until its meaning is approved.
        const empty = word.word === 'know' && word.ko === '알다' &&
          pic?.src === '/kids/media/phonics-island/words-12.webp' &&
          pic.columns === 4 && pic.rows === 4 && pic.x === 0 && pic.y === 0
        // 그림이 없는 낱말(기능어)은 빈 갈색 네모 대신 낱말만 크게(12-28)
        const bare = !pic && word.kind === 'shape' && word.value === 'box' && word.word !== 'box'
        const textOnly = phonics && (empty || bare)
        return {
          value: word.word,
          label: textOnly ? word.word : pictureOption(word).label,
          content: <span className="kids-card-art" aria-hidden="true">
            {!textOnly && !bare && <Figure word={word} size={110} />}
            <span className={textOnly ? 'pc-sentence-option' : bare ? 'kids-spelling-small kids-word-only' : 'kids-spelling-small'} lang="en">{word.word}</span>
          </span>,
        }
      })} />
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
    <PickStage kind="scene-order" />
    <ol className="kids-scene-slots" aria-label="이야기 순서">{activity.scenes.map((_, slot) => { const scene = placed[slot]; return <li key={slot} className="kids-scene-slot" data-filled={scene !== undefined || undefined}>{scene !== undefined ? <button type="button" className="kids-scene-replay" aria-label={`${slot + 1}번째 장면 다시 듣기: ${activity.scenes[scene].imageAlt}`} onClick={() => play(activity.scenes[scene].audio)}><img src={activity.scenes[scene].image} alt="" draggable={false} /></button> : <span aria-hidden="true">{slot + 1}</span>}</li> })}</ol>
    <div className="kids-choices">{activity.shown.map(scene => <button key={scene} className={`kids-answer ${hint === scene ? 'kids-hint' : ''}`} data-choice-state={placed.includes(scene) ? 'out' : hint === scene ? 'hint' : 'idle'} aria-label={`장면 놓기: ${activity.scenes[scene].imageAlt}`} disabled={solved || placed.includes(scene)} onClick={() => place(scene)}><span className="kids-card-art kids-scene-art" aria-hidden="true"><img src={activity.scenes[scene].image} alt="" draggable={false} /></span></button>)}</div>
    {!solved && placed.length > 0 && <button className="kids-button" aria-label="처음부터 다시 놓기" onClick={() => setPlaced([])}><RotateCcw size={30} /></button>}
    <p className="kids-sr" role="status">{solved ? '이야기 순서대로 놓았어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 장면을 눌러 봐요.' : mistakes ? '순서를 다시 놓아 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: 'scene-order', firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} />}</div>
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
  return <PickScene {...props} play={play} onSolved={() => group.forEach((word, order) => setTimeout(() => play(word.audio), order * 900))} id={activity.id} kind="odd-one-out" className="kids-odd-one-out" answer={activity.answer} promptAudio={replayCueSrc(activity) ?? ''} answerAudio={startCueSrc(activity)} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Ear size={56} /></span>}
    options={activity.choices.map(word => ({ value: word.word, label: `${word.ko} 그림`, content: <span className="kids-card-art" aria-hidden="true"><Figure word={word} size={110} /></span> }))}
    extra={<button className="kids-button kids-odd-hear" aria-label="그림 이름 하나씩 듣기" onClick={hearNext}><Volume2 size={30} /></button>} />
}

/** 글자 바꿔 새 낱말: 아는 낱말(cat)의 한 글자를 바꿔 그림 낱말(hat)을 만든다. 바꿀 자리는 표시해 준다. */
export function WordChangeActivity({ activity, ...props }: Props & { activity: OfKind<'word-change'> }) {
  const [solved, setSolved] = useState(false)
  const shown = solved ? activity.target.word : activity.from.word
  return <PickScene {...props} onSolved={() => setSolved(true)} id={activity.id} kind="word-change" className="kids-word-change" answer={activity.answer} promptAudio={activity.target.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art kids-change-prompt" aria-hidden="true"><Figure word={activity.target} size={130} /><span className="kids-spelling" lang="en">{[...shown].map((letter, index) => <span key={index} data-change={index === activity.index || undefined}>{letter}</span>)}</span></span>}
    options={activity.choices.map(item => ({ value: item.letter, label: `글자 ${item.letter}`, content: <span className="kids-card-art kids-letter-choice" lang="en" aria-hidden="true">{item.letter}</span> }))} />
}

/**
 * 문장 조각: 책 문장의 낱말 조각을 차례로 눌러 문장을 만든다. 다 놓으면 판정 — 첫 완성 순서가 첫 응답.
 * 틀리면 비우고 문장을 다시 들려주고, 두 번 틀리면 다음 조각을 비춘다(도움 기록).
 */
export function SentenceBuildActivity({ activity, play, onComplete, onFeedback }: Props & { activity: OfKind<'sentence-build'> }) {
  const [placed, setPlaced] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0), [solved, setSolved] = useState(false)
  const first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  function place(piece: number) {
    if (solved || placed.includes(piece)) return
    const next = [...placed, piece]
    if (next.length < activity.pieces.length) { setPlaced(next); return }
    const response = next.map(index => activity.pieces[index])
    const correct = response.join(' ') === activity.pieces.join(' ')
    if (first.current === null) { first.current = correct; firstResponse.current = response }
    if (correct) { setPlaced(next); setSolved(true); play(activity.audio); onFeedback?.('correct'); return }
    setMistakes(mistakes + 1); setPlaced([]); play(activity.audio); onFeedback?.(mistakes + 1 >= 2 ? 'help' : 'retry')
  }
  const hint = !solved && mistakes >= 2 ? activity.shown.find(index => !placed.includes(index) && activity.pieces[index] === activity.pieces[placed.length]) ?? -1 : -1
  return <div className="kids-choice-scene kids-activity-board kids-sentence-build" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <PickStage kind="sentence-build" />
    <button className="kids-prompt" aria-label="문장 듣기" onClick={() => play(activity.audio)}><Ear size={44} aria-hidden="true" /><Volume2 size={30} aria-hidden="true" /></button>
    <p className="kids-build-line" lang="en" aria-label="만든 문장">{placed.length ? placed.map(index => <span key={index}>{activity.pieces[index]}</span>) : <span aria-hidden="true" className="kids-build-empty">…</span>}</p>
    <div className="kids-choices kids-build-pieces">{activity.shown.map(index => <button key={index} lang="en" className={`kids-answer kids-build-piece ${hint === index ? 'kids-hint' : ''}`} data-choice-state={placed.includes(index) ? 'out' : hint === index ? 'hint' : 'idle'} aria-label={`조각 ${activity.pieces[index]}`} disabled={solved || placed.includes(index)} onClick={() => place(index)}>{activity.pieces[index]}</button>)}</div>
    {!solved && placed.length > 0 && <button className="kids-button" aria-label="처음부터 다시 놓기" onClick={() => setPlaced([])}><RotateCcw size={30} /></button>}
    <p className="kids-sr" role="status">{solved ? '문장을 만들었어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 조각을 눌러 봐요.' : mistakes ? '문장을 다시 듣고 놓아 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: 'sentence-build', firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current! })} />}</div>
  </div>
}

/**
 * 읽고 그림 잇기: 쓴 낱말이 하나씩 차례로 빛나고, 그 낱말의 그림을 누른다. 맞히면 낱말과 그림이 이어진다.
 * 낱말마다 첫 선택이 첫 응답이다(모두 맞아야 firstCorrect). 한 낱말에서 두 번 틀리면 그 그림을 비춘다(도움 기록).
 */
export function ReadMatchActivity({ activity, play, onComplete, onFeedback }: Props & { activity: OfKind<'read-match'> }) {
  const [current, setCurrent] = useState(0), [out, setOut] = useState<number[]>([])
  const firstPicks = useRef<string[]>([]), helped = useRef(false)
  const done = current >= activity.words.length
  function pick(word: number) {
    if (done || word < current) return
    if (firstPicks.current.length === current) firstPicks.current = [...firstPicks.current, activity.words[word].word]
    if (word === current) { play(activity.words[word].audio); setOut([]); setCurrent(current + 1); onFeedback?.('correct'); return }
    const next = [...out, word]; setOut(next)
    if (next.length >= 2) helped.current = true
    onFeedback?.(next.length >= 2 ? 'help' : 'retry')
  }
  const hint = !done && out.length >= 2 ? current : -1
  return <div className="kids-choice-scene kids-activity-board kids-read-match" data-state={done ? 'solved' : out.length ? 'retry' : 'listening'}>
    <PickStage />
    <ol className="kids-match-words" lang="en">{activity.words.map((word, index) => <li key={word.word} data-state={index < current ? 'done' : index === current ? 'now' : 'wait'}>{word.word}{index < current && <Check size={26} aria-hidden="true" />}</li>)}</ol>
    <div className="kids-choices">{activity.shown.map(word => <button key={word} className={`kids-answer ${hint === word ? 'kids-hint' : ''}`} data-choice-state={word < current ? 'solved' : out.includes(word) ? 'out' : hint === word ? 'hint' : 'idle'} aria-label={`${activity.words[word].ko} 그림`} disabled={done || word < current || out.includes(word)} onClick={() => pick(word)}><span className="kids-card-art" aria-hidden="true"><Figure word={activity.words[word]} size={110} /></span></button>)}</div>
    <p className="kids-sr" role="status">{done ? '모두 이었어요! 다음 화살표를 눌러요.' : hint >= 0 ? '반짝이는 그림을 눌러 봐요.' : out.length ? `접힌 그림 말고 다른 그림에서 ${activity.words[current].word} 를 찾아요.` : `${activity.words[current].word} 낱말의 그림을 골라요.`}</p>
    <div className="kids-response-dock">{done && <Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: 'read-match', firstCorrect: firstPicks.current.every((value, index) => value === activity.words[index].word), assisted: helped.current, firstResponse: firstPicks.current })} />}</div>
  </div>
}

/**
 * 낱말 분류: 낱말 카드가 하나씩 나오고(소리와 함께), 같은 무리 바구니를 누른다. 바구니는 예시 그림으로 알아본다.
 * 낱말마다 첫 선택이 첫 응답이다(모두 맞아야 firstCorrect). 한 낱말에서 두 번 틀리면 맞는 바구니를 비춘다(도움 기록).
 */
export function WordSortActivity({ activity, play, onComplete, onFeedback }: Props & { activity: OfKind<'word-sort'> }) {
  const [current, setCurrent] = useState(0), [misses, setMisses] = useState(0)
  const firstPicks = useRef<string[]>([]), helped = useRef(false)
  const done = current >= activity.words.length
  const word = done ? null : activity.words[current]
  function drop(group: string) {
    if (done) return
    if (firstPicks.current.length === current) firstPicks.current = [...firstPicks.current, group]
    if (group === activity.answer[current]) {
      setMisses(0); setCurrent(current + 1); onFeedback?.('correct')
      if (current + 1 < activity.words.length) play(activity.words[current + 1].audio)
      return
    }
    const next = misses + 1; setMisses(next)
    if (next >= 2) helped.current = true
    play(activity.words[current].audio); onFeedback?.(next >= 2 ? 'help' : 'retry')
  }
  const hint = !done && misses >= 2 ? activity.answer[current] : null
  return <div className="kids-choice-scene kids-activity-board kids-word-sort" data-state={done ? 'solved' : misses ? 'retry' : 'listening'}>
    <PickStage kind="word-sort" />
    {word ? <button className="kids-prompt" aria-label={`${word.ko} 낱말 다시 듣기`} onClick={() => play(word.audio)}><span className="kids-card-art" aria-hidden="true"><Figure word={word} size={120} /></span><Volume2 size={30} aria-hidden="true" /></button> : <span className="kids-prompt" aria-hidden="true"><Check size={60} /></span>}
    <div className="kids-sort-bins">{activity.groups.map(group => <button key={group.id} className={`kids-answer kids-sort-bin ${hint === group.id ? 'kids-hint' : ''}`} data-choice-state={hint === group.id ? 'hint' : 'idle'} aria-label={`${group.ko} 바구니`} disabled={done} onClick={() => drop(group.id)}>
      <span className="kids-sort-example" aria-hidden="true"><Figure word={group.example} size={70} /></span>
      <span className="kids-sort-filled" aria-hidden="true">{activity.words.slice(0, current).map((item, index) => activity.answer[index] === group.id ? <Figure key={item.word} word={item} size={44} /> : null)}</span>
    </button>)}</div>
    <p className="kids-sr" role="status">{done ? '모두 나눴어요! 다음 화살표를 눌러요.' : hint ? '반짝이는 바구니를 눌러 봐요.' : misses ? '다시 듣고 다른 바구니를 골라 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{done && <Next onClick={() => onComplete({ independent: true, activityId: activity.id, kind: 'word-sort', firstCorrect: firstPicks.current.every((value, index) => value === activity.answer[index]), assisted: helped.current, firstResponse: firstPicks.current })} />}</div>
  </div>
}

/** 자주 쓰는 낱말 터뜨리기(사이트 워드): 소리를 듣고 그 낱말 풍선을 누른다. 그림이 없는 낱말이라 소리가 단서다. 낱말 기억 증거가 아니다. */
export function SightPopActivity({ activity, ...props }: Props & { activity: OfKind<'sight-pop'> }) {
  return <PickScene {...props} id={activity.id} kind="sight-pop" className="kids-sight-pop" answer={activity.answer} promptAudio={activity.audio} instruction={activity.instruction}
    prompt={<span className="kids-card-art" aria-hidden="true"><Ear size={56} /></span>}
    quiet={<QuietWord word={{ word: activity.answer, audio: activity.audio }} />}
    options={activity.bubbles.map(word => ({ value: word, label: `풍선 ${word}`, content: <span className="kids-card-art kids-bubble" lang="en" aria-hidden="true">{word}</span> }))} />
}
