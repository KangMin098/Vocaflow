// apps/web/src/components/kids/papercut/PaperDecodeCheck.tsx
// 보완 10.4 「New words!」 — 섬 3 끝, 처음 보는 짧은 낱말 열 개를 글자로만 읽고 그림 셋에서 고른다(PLAY_METHOD_ALIGNMENT_DESIGN §10.4).
// 고르기 전에는 소리가 나지 않는다. 고른 뒤에만 그 낱말을 들려준다(say). 첫 고름만 센다 · 여덟 이상이면 통과.
// 발음 점수·녹음·걸린 시간은 없다. 기록(onDone)과 저장은 부르는 쪽이 한다 — 이 화면은 무엇도 잠그지 않는다.
// 아이 화면 글은 영어만.
'use client'
import './paper-decode.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { CutButton, CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { PipFigure, type PipState } from './art'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { track } from '@/lib/analytics/client'
import { DECODE_PICTURES, DECODE_POOL, pickDecodeItems, scoreDecodeCheck, type DecodeItem, type DecodeScore } from '@/lib/play-content/decode-check'

export interface PaperDecodeCheckProps {
  childId: string
  /** 몇 번째 확인인가(1부터) — 낱말 씨앗 */
  attempt: number
  /** 지난번에 틀린 낱말 — 이번에 먼저 다시 만난다 */
  again?: readonly string[]
  pool?: readonly string[]
  pictures?: Readonly<Record<string, string>>
  /** 열 번째 고름이 끝났을 때 한 번 */
  onDone: (result: { items: DecodeItem[]; score: DecodeScore }) => void
  onClose: () => void
  /** 고른 뒤 낱말 소리(기본: 기기 영어 음성) — 고르기 전에는 부르지 않는다 */
  say?: (word: string) => void
}

export function PaperDecodeCheck({ childId, attempt, again = [], pool = DECODE_POOL, pictures = DECODE_PICTURES, onDone, onClose, say = speakEnglish }: PaperDecodeCheckProps) {
  const items = useMemo(() => pickDecodeItems(childId, attempt, pool, again), [childId, attempt, pool, again])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null))
  const [score, setScore] = useState<DecodeScore | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const firstChoice = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { track({ name: 'play_decode_check_opened', props: { attempt } }) }, [attempt])
  const item = items[index]
  const chosen = answers[index] ?? null
  // 다음 낱말로 가면 첫 그림에 초점(키보드만으로 열 칸을 끝까지)
  useEffect(() => { if (!score) firstChoice.current?.focus() }, [index, score])
  useEffect(() => { if (score) doneRef.current?.focus() }, [score])

  function choose(choice: number) {
    if (!item || chosen !== null) return
    const next = answers.map((value, i) => (i === index ? choice : value))
    setAnswers(next)
    sfx(choice === item.answer ? 'correct' : 'paper-tick')
    say(item.word)
    requestAnimationFrame(() => nextRef.current?.focus())
  }
  function advance() {
    if (chosen === null) return
    if (index + 1 < items.length) { setIndex(index + 1); return }
    const result = scoreDecodeCheck(items, answers)
    setScore(result)
    track({ name: 'play_decode_check_done', props: { attempt, correct: result.correct, passed: result.passed } })
    onDone({ items, score: result })
  }

  if (!items.length) return null
  const pip: PipState = score ? 'cheer' : chosen === null ? 'point' : chosen === item.answer ? 'cheer' : 'look'
  return (
    <section className="pdc-scene" aria-labelledby="pdc-title">
      <h2 id="pdc-title" className="pdc-title" lang="en">New words!</h2>
      <span className="pdc-pip" aria-hidden="true"><PipFigure state={pip} /></span>
      {score
        ? <div className="pdc-end" role="status" lang="en">
            <CutPaper kind="cloud" seed={seedOf('decode-end')} fill="var(--pc-paper)" aspect={2.4} lift={2} straight className="pdc-end-paper">
              <p className="pdc-end-line">You read {score.correct} new words!</p>
              <p className="pdc-end-next">{score.passed ? 'You can read books by yourself.' : 'More books together. Then try again!'}</p>
            </CutPaper>
            <CutButton ref={doneRef} kind="pebble" seed={seedOf('decode-done')} fill="var(--pc-accent)" aspect={2.2} className="pdc-action" onClick={onClose}><span className="pc-label" lang="en">Done</span></CutButton>
          </div>
        : <>
            <p className="pdc-progress" lang="en">Word {index + 1} of {items.length}</p>
            <CutPaper kind="strip" seed={seedOf(`decode-word-${index}`)} fill="var(--pc-paper)" aspect={3} lift={2} straight className="pdc-word-paper">
              <p className="pdc-word" lang="en" aria-live="polite" data-decode-word={item.word}>{item.word}</p>
            </CutPaper>
            <p className="pdc-ask" lang="en">Read it. Find the picture.</p>
            <div className="pdc-choices" role="group" aria-label="Pictures">
              {item.choices.map((word, i) => {
                const state = chosen === null ? undefined : i === item.answer ? 'answer' : i === chosen ? 'picked' : 'other'
                return (
                  <CutButton key={`${index}-${word}`} ref={i === 0 ? firstChoice : undefined} kind="pebble" seed={seedOf(`${item.word}-${i}`)} fill="var(--pc-paper)" aspect={1.1} lift={2}
                    className="pdc-choice" aria-label={`Picture ${i + 1}`} aria-pressed={chosen === i} aria-disabled={chosen !== null && chosen !== i ? true : undefined}
                    data-state={state} onClick={() => choose(i)}>
                    <img className="pdc-pic" src={pictures[word]} alt="" draggable={false} />
                    {state === 'answer' && <Check className="pdc-mark" aria-hidden="true" />}
                  </CutButton>
                )
              })}
            </div>
            {chosen !== null && (
              <CutButton ref={nextRef} kind="pebble" seed={seedOf('decode-next')} fill="var(--pc-accent)" aspect={2.2} className="pdc-action pdc-next" onClick={advance}>
                <span className="pc-label" lang="en">{index + 1 < items.length ? 'Next' : 'Finish'}</span>
              </CutButton>
            )}
          </>}
    </section>
  )
}

/** 홈 풀밭의 「New words!」 표지 — 섬 3 끝(또는 다시 권할 때)에만 선다. 누르면 확인을 연다(아무것도 막지 않는다). */
export function NewWordsSign({ onOpen }: { onOpen: () => void }) {
  return (
    <CutButton kind="tag" seed={seedOf('new-words-sign')} fill="#FFE08A" aspect={2.6} lift={2} className="pdc-sign" aria-label="New words!" data-destination="decode-check" onClick={onOpen}>
      <span className="pc-label" lang="en">New words!</span>
    </CutButton>
  )
}
