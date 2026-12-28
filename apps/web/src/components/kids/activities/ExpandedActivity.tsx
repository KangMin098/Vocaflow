// apps/web/src/components/kids/activities/ExpandedActivity.tsx
'use client'
import { QuietWord } from '../papercut/motion/pick/QuietWord'
import { PickStage } from '../papercut/motion/pick/PickStage'
import { useRef, useState } from 'react'
import { Check, Ear, Equal, Music2, RefreshCw, Ship, Volume2 } from 'lucide-react'
import { chantPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import { KidsFigure } from '../KidsFigure'
import { expectedActivityResponse, type KidsAttempt } from '../contracts'
import type { KidsActivityProps } from './types'
import { Next } from './Next'
import { ListenMoveScene } from './ListenMoveScene'
import { ListenFindScene } from './ListenFindScene'
import { ListenColorScene } from './ListenColorScene'
import { startCueSrc } from '@/lib/play-content/guide-cue'
import './expanded-picture-layout.css'

type Expanded = Exclude<KidsActivityProps['activity'], { kind: 'listen' | 'initial' | 'final' | 'case-match' | 'trace' | 'repeat' | 'book' | 'missing-letter' | 'letter-tiles' | 'spell-pick' | 'sentence-picture' | 'rhyme-match' | 'read-pick' | 'scene-order' | 'sentence-blank' | 'odd-one-out' | 'word-change' | 'sentence-build' | 'read-match' | 'word-sort' | 'sight-pop' | 'listen-story' | 'read-alone' | 'say-picture' | 'say-frame' | 'write-picture' | 'write-frame' }>

/** Practice feedback never replaces server grading of the frozen first response. */
export function ExpandedActivity({ activity, play, onComplete, onFeedback }: KidsActivityProps & { activity: Expanded }) {
  const expected = expectedActivityResponse(activity)
  const [response, setResponse] = useState<string[]>([])
  const responseRef = useRef<string[]>([])
  const firstResponse = useRef<string[] | null>(null)
  const firstCorrect = useRef<boolean | null>(null)
  const misses = useRef(0)
  const solvedRef = useRef(false)
  const [solved, setSolved] = useState(false)
  const [mistakes, setMistakes] = useState(0)
  const [visited, setVisited] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const beat = useRef(0)
  const exposure = activity.kind === 'picture-card' || activity.kind === 'chant'
  function choose(value: string) {
    if (solvedRef.current || !expected) return
    const next = [...responseRef.current, value]
    responseRef.current = next; setResponse(next); setActive(value)
    // An order question is one complete response, not several independently scored taps.
    if (next.length < expected.length) return
    const correct = next.every((entry, index) => entry === expected[index])
    if (firstResponse.current === null) { firstResponse.current = [...next]; firstCorrect.current = correct }
    if (correct) { solvedRef.current = true; setSolved(true); onFeedback?.('correct') }
    else { misses.current += 1; setMistakes(misses.current); responseRef.current = []; setResponse([]); onFeedback?.(misses.current >= 2 ? 'help' : 'retry'); const cue = startCueSrc(activity); if (cue) play(cue) }
  }
  function finish() {
    const attempt: KidsAttempt = { independent: true, activityId: activity.id, kind: activity.kind, firstCorrect: exposure || activity.kind === 'picture-match' || activity.kind === 'word-bingo' ? null : firstCorrect.current, assisted: misses.current >= 2 }
    if (firstResponse.current) attempt.firstResponse = [...firstResponse.current]
    return onComplete(attempt)
  }
  function visit(word: { word: string; audio: string }) { setActive(word.word); play(word.audio); setVisited(previous => previous.includes(word.word) ? previous : [...previous, word.word]) }
  const target = 'target' in activity ? activity.target : 'sequence' in activity ? activity.sequence[Math.min(response.length, activity.sequence.length - 1)] : null
  return <div className={`kids-activity-board play-expanded play-${activity.kind}`} data-kind={activity.kind} data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    {activity.kind === 'picture-match' ? <PickStage /> : <PickStage kind={activity.kind} />}
    {target && <button className="kids-prompt" aria-label="문제 소리 다시 듣기" onClick={() => play(target.audio)}><span className="kids-card-art" aria-hidden="true">{activity.kind === 'picture-match' || activity.kind === 'word-find' ? <KidsFigure word={target} size={140} /> : <Ear size={68} />}</span><QuietWord word={target} /><Volume2 size={30} /></button>}
    {'sequence' in activity && <div className={`play-sequence ${activity.kind === 'listen-order' ? 'play-cargo-sequence' : ''}`} role="list" aria-label="고른 순서">{activity.sequence.map((_, index) => {
      const picked = activity.choices.find(word => word.word === response[index])
      return <span key={index} role="listitem" data-filled={index < response.length} aria-label={`${index + 1}번째 ${index < response.length ? '골랐어요' : '기다려요'}`}>
        {activity.kind === 'listen-order' ? <><span className="play-cargo-number" aria-hidden="true">{index + 1}</span><span aria-hidden="true">{picked ? <KidsFigure word={picked} size={76} /> : <Ship size={38} />}</span></> : index < response.length ? <Check /> : <i />}
      </span>
    })}</div>}
    {activity.kind === 'listen-order' && <div className="play-sound-sequence">{activity.sequence.map((word, index) => <button key={word.word} className="kids-button" aria-label={`${index + 1}번째 소리 듣기`} onClick={() => play(word.audio)}><Ear /><span aria-hidden="true">{index + 1}</span></button>)}</div>}
    {'choices' in activity && activity.kind !== 'listen-move' && activity.kind !== 'listen-find' && <div className={activity.kind === 'word-bingo' ? 'play-bingo-grid' : 'kids-choices'}>{activity.choices.map(word => <button key={word.word} className={`kids-answer ${mistakes >= 2 && expected?.[response.length] === word.word ? 'kids-hint' : ''}`} data-choice-state={solved && expected?.includes(word.word) ? 'solved' : response.includes(word.word) ? 'picked' : 'idle'} disabled={solved || response.includes(word.word)} aria-label={word.ko} onClick={() => { choose(word.word); if (activity.kind === 'picture-match' || activity.kind === 'word-bingo' || activity.kind === 'word-find') play(word.audio) }}>
      <span className="kids-card-art" aria-hidden="true"><KidsFigure word={word} size={125} /></span>{(solved || response.includes(word.word)) && <Check aria-hidden="true" />}
    </button>)}</div>}
    {activity.kind === 'listen-move' && <ListenMoveScene choices={activity.choices} solved={solved} hint={mistakes >= 2 ? expected?.[0] ?? null : null} onChoose={choose} />}
    {activity.kind === 'listen-find' && <ListenFindScene choices={activity.choices} selected={active} solved={solved} hint={!solved && mistakes >= 2 ? expected?.[0] ?? null : null} onChoose={choose} />}
    {activity.kind === 'listen-color' && <ListenColorScene activity={activity} selected={color} solved={solved} hint={!solved && mistakes >= 2 ? activity.answer : null} onChoose={id => { if (!solvedRef.current) { setColor(id); choose(id) } }} />}
    {activity.kind === 'sound-compare' && <><div className="play-sound-pair">{activity.pair.map((word, index) => <button key={index} className="kids-button" aria-label={`${index + 1}번째 소리 듣기`} onClick={() => play(word.audio)}><Ear size={46} /><span aria-hidden="true">{index + 1}</span></button>)}</div><div className="kids-choices">{(activity.sides ?? ['same', 'different']).map(side => <button key={side} className={`kids-answer ${!solved && mistakes > 0 && expected?.[0] === side ? 'kids-hint' : ''}`} data-choice-state={!solved && mistakes > 0 ? (expected?.[0] === side ? 'hint' : 'out') : 'idle'} aria-label={side === 'same' ? '같은 소리' : '다른 소리'} disabled={solved || mistakes > 0 && expected?.[0] !== side} onClick={() => choose(side)}>{side === 'same' ? <><Equal size={70} /><span aria-hidden="true">● ●</span></> : <><RefreshCw size={70} /><span aria-hidden="true">● ▲</span></>}</button>)}</div></>}
    {exposure && <div className="play-exposure-cards" role="list" aria-label={activity.kind === 'chant' ? '박자에 맞춰 낱말 말하기' : '그림 낱말 만나기'}>{activity.words.map(word => <button key={word.word} role="listitem" className="kids-answer" data-active={active === word.word} data-visited={visited.includes(word.word)} aria-label={activity.kind === 'chant' && activity.words.some(other => other !== word && other.ko === word.ko) ? `${word.ko} ${word.word} 듣기` : `${word.ko} 듣기`} onClick={() => visit(word)}><span className="kids-card-art" aria-hidden="true">{activity.kind === 'picture-card' && active === word.word ? <span className="play-card-word">{word.word}</span> : <KidsFigure word={activity.kind === 'chant' ? chantPicture(word, activity.words) : word} size={140} />}</span><Volume2 aria-hidden="true" />{visited.includes(word.word) && <Check aria-hidden="true" />}</button>)}</div>}
    {activity.kind === 'chant' && <button className="kids-button play-chant-beat" aria-label="박자에 맞춰 다음 낱말 듣기" onClick={() => { visit(activity.words[beat.current % activity.words.length]); beat.current += 1 }}><Music2 size={42} /></button>}
    <p className="kids-sr" role="status">{solved ? '찾았어요. 다음 화살표를 눌러요.' : mistakes ? '다시 듣고 해 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{(solved || exposure && visited.length === activity.words.length) && <Next onClick={finish} />}</div>
  </div>
}
