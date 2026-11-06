// apps/web/src/components/library/textbooks/VolumeVocabularyRecall.tsx
'use client'

import { useEffect, useId, useRef, useState } from 'react'

type Word = { word: string; meaningKo: string }
const BUTTON = 'inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:border-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:cursor-not-allowed disabled:opacity-45'
const NOTE = 'break-keep font-body text-[12.5px] leading-[1.75] text-[var(--t2)]'

/** Only the prepared preview unit: no grading, SRS updates or word-list subscription. */
export function VolumeVocabularyRecall({ words, scope }: { words: readonly Word[]; scope: string }) {
  if (!words.length) return null
  // An ordered word/meaning change or another unit starts a fresh hidden-meaning run.
  return <Recall key={JSON.stringify([scope, words.map(({ word, meaningKo }) => [word, meaningKo])])} words={words} />
}

function Recall({ words }: { words: readonly Word[] }) {
  const [run, setRun] = useState<{ index: number; revealed: boolean } | null>(null)
  const heading = useRef<HTMLHeadingElement | null>(null)
  const start = useRef<HTMLButtonElement | null>(null)
  const returnFocus = useRef(false)
  const meaningId = useId()
  const activeIndex = run?.index
  useEffect(() => {
    if (activeIndex !== undefined) heading.current?.focus()
    else if (returnFocus.current) { returnFocus.current = false; start.current?.focus() }
  }, [activeIndex])
  const begin = () => setRun({ index: 0, revealed: false })
  const list = () => { returnFocus.current = true; setRun(null) }

  if (run === null) return <div className="mt-4 flex flex-col gap-3">
    <button ref={start} type="button" className={`${BUTTON} self-start`} onClick={begin}>이 단원 낱말 뜻 떠올리기</button>
    <ul className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
      {words.map((word, index) => <li key={`${index}-${word.word}`} className="flex items-baseline gap-3 border-b border-[var(--bd)] py-2.5">
        <span lang="en" className="min-w-[104px] shrink-0 font-english text-[14.5px] font-[600] text-[var(--t1)]">{word.word}</span>
        <span className="break-keep font-body text-[12.5px] leading-[1.6] text-[var(--t2)]">{word.meaningKo}</span>
      </li>)}
    </ul>
  </div>

  if (run.index >= words.length) return <div className="mt-4 flex flex-col gap-3" data-testid="volume-recall-done">
    <h3 ref={heading} tabIndex={-1} className="break-keep font-display text-[16px] font-[700] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{words.length}개 낱말의 뜻을 확인했어요</h3>
    <p className={NOTE}>이 미리보기 단원의 낱말을 살펴봤어요. 익숙하지 않은 뜻은 다시 떠올려 보세요.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={BUTTON} onClick={begin}>한 번 더 떠올리기</button>
      <button type="button" className={BUTTON} onClick={list}>어휘 목록으로</button>
    </div>
  </div>

  const word = words[run.index]!
  return <div className="mt-4 flex flex-col gap-3" data-testid="volume-recall-word">
    <p className={NOTE}>{run.index + 1} / {words.length} · 뜻을 떠올린 뒤 스스로 확인해 보세요.</p>
    <h3 ref={heading} tabIndex={-1} lang="en" className="font-english text-[24px] font-[600] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{word.word}</h3>
    <p id={meaningId} aria-live="polite" className="min-h-[2em] break-keep font-body text-[15px] leading-[1.75] text-[var(--t1)]">{run.revealed ? word.meaningKo : '뜻을 먼저 떠올려 보세요.'}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={BUTTON} aria-controls={meaningId} aria-expanded={run.revealed} onClick={() => setRun((current) => current?.index === run.index ? { ...current, revealed: !current.revealed } : current)}>{run.revealed ? '뜻 다시 가리기' : '뜻 확인'}</button>
      <button type="button" className={BUTTON} disabled={!run.revealed} onClick={() => setRun((current) => current?.index === run.index && current.revealed ? { index: current.index + 1, revealed: false } : current)}>{run.index + 1 === words.length ? '뜻 확인 마치기' : '다음 낱말'}</button>
      <button type="button" className={BUTTON} onClick={list}>어휘 목록으로</button>
    </div>
  </div>
}
