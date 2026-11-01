// apps/web/src/components/spellforge/MissedWordRetype.tsx
'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { evaluateInput } from '@/lib/spellforge/scoring'

export interface RetypeWord { id: string; text: string; meaning: string }
export interface MissedRetypeSession {
  key: string
  available: boolean
  canRetype: (key: string, word: RetypeWord) => boolean
}

/** Ordered source values only; equivalent copies and mutable game/SRS statistics retain the recap. */
export function missedRetypeMaterial(textId: string, content: { type: string; id?: string; chapter?: number } | undefined, words: readonly RetypeWord[]): string {
  return JSON.stringify([textId, content ? [content.type, content.id ?? null, content.chapter ?? null] : null, words.map(w => [w.id, w.text, w.meaning])])
}

export function hasRetypeWord(words: readonly RetypeWord[], word: RetypeWord): boolean {
  return words.some(w => w.id === word.id && w.text === word.text && w.meaning === word.meaning)
}

export function missedRetypeScope(key: string, word: RetypeWord, kind: string, available: boolean): string {
  return JSON.stringify([key, word.id, word.text, word.meaning, kind, available])
}

const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
export interface RetypeComparison { submitted: string; correct: boolean }

/** Only the existing spelling boolean is retained; no game accuracy or rating is produced. */
export function compareMissedInput(submitted: string, target: string): RetypeComparison | null {
  return submitted.trim() ? { submitted, correct: evaluateInput(submitted, target).correct } : null
}

export function canCompareRetypeEnter(event: { key: string; isComposing?: boolean; keyCode?: number; repeat?: boolean }, composing: boolean): boolean {
  return event.key === 'Enter' && !composing && !event.isComposing && event.keyCode !== 229 && !event.repeat
}

export function mayRetype(live: { key: string; available: boolean; words: readonly RetypeWord[]; sessionWords: readonly RetypeWord[]; ownsSession: () => boolean }, key: string, word: RetypeWord, active: boolean): boolean {
  return active && Boolean(word.text.trim()) && Boolean(word.meaning.trim()) && live.key === key && live.available && live.ownsSession()
    && hasRetypeWord(live.words, word) && hasRetypeWord(live.sessionWords, word)
}

/** Scratch recap only: input/feedback stay in this component and never enter the finished game. */
export function MissedWordRetype({ word, session, hideSpelling }: { word: RetypeWord; session: MissedRetypeSession; hideSpelling: () => void }) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [comparison, setComparison] = useState<RetypeComparison | null>(null)
  const [empty, setEmpty] = useState(false)
  const inputValue = useRef('')
  const lastComparison = useRef<RetypeComparison | null>(null)
  const composing = useRef(false)
  const active = useRef(true)
  const id = useId()
  useLifetimeEffect(() => { active.current = true; return () => { active.current = false } }, [])

  const clear = useCallback((keepOpen: boolean) => {
    inputValue.current = ''
    lastComparison.current = null
    composing.current = false
    setInput('')
    setComparison(null)
    setEmpty(false)
    setOpen(keepOpen)
  }, [])
  const allowed = () => {
    if (!active.current) return false
    if (session.available && session.canRetype(session.key, word)) return true
    clear(false)
    return false
  }
  const compare = () => {
    if (!allowed() || composing.current) return
    const submitted = inputValue.current
    if (lastComparison.current?.submitted === submitted) return
    const next = compareMissedInput(submitted, word.text)
    if (!next) { setComparison(null); lastComparison.current = null; setEmpty(true); return }
    lastComparison.current = next
    setEmpty(false)
    setComparison(next)
  }

  if (!session.available || !session.canRetype(session.key, word)) return null
  return (
    <div className="mt-2 border-t border-[var(--bd)] pt-2" data-testid="sf-miss-retype">
      <button type="button" data-testid="sf-miss-retype-open" aria-expanded={open} aria-controls={`${id}-area`}
        onClick={() => { if (!allowed()) return; hideSpelling(); clear(!open) }}
        className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] px-2 font-display text-[13px] font-[700] text-[var(--p)] hover:bg-[var(--bg2)] ${FOCUS}`}>
        {open ? '재입력 접기' : '뜻 보고 다시 써보기'}
      </button>
      {open && (
        <div id={`${id}-area`} className="mt-2 flex flex-col gap-2">
          <p className="break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">완료 후 뜻을 보고 다시 써보는 복기예요. 새 점수나 평가 기록으로 남기지 않아요.</p>
          <label htmlFor={`${id}-input`} className="break-keep font-display text-[12px] font-[700] text-[var(--t1)]">뜻을 보고 떠올린 철자</label>
          <input id={`${id}-input`} data-testid="sf-miss-retype-input" type="text" value={input} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            aria-describedby={empty ? `${id}-empty` : undefined} aria-invalid={empty || undefined}
            onChange={e => { if (!allowed()) return; inputValue.current = e.currentTarget.value; lastComparison.current = null; setInput(e.currentTarget.value); setComparison(null); setEmpty(false) }}
            onCompositionStart={() => { if (allowed()) composing.current = true }}
            onCompositionEnd={() => { if (allowed()) composing.current = false }}
            onKeyDown={e => {
              if (!allowed()) return
              if (!canCompareRetypeEnter({ key: e.key, isComposing: e.nativeEvent.isComposing, keyCode: e.nativeEvent.keyCode, repeat: e.repeat }, composing.current)) return
              e.preventDefault()
              compare()
            }}
            className={`min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 font-english text-[16px] text-[var(--t1)] ${FOCUS}`} />
          <div className="flex flex-wrap gap-2">
            <button type="button" data-testid="sf-miss-retype-compare" onClick={compare}
              className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--p)] px-3 font-display text-[12px] font-[700] text-[var(--on-p)] ${FOCUS}`}>등록된 철자와 비교</button>
            <button type="button" data-testid="sf-miss-retype-reset" onClick={() => { if (!allowed()) return; hideSpelling(); clear(true) }}
              className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 font-display text-[12px] font-[700] text-[var(--t2)] ${FOCUS}`}>비우고 다시 쓰기</button>
          </div>
          {empty && <p id={`${id}-empty`} role="status" className="break-keep font-body text-[12px] text-[var(--t2)]">뜻을 보고 철자를 입력한 뒤 비교해 주세요.</p>}
          {comparison && (
            <div data-testid="sf-miss-retype-result" role="status" className="rounded-[var(--r-md)] bg-[var(--bg2)] p-3">
              <p className="mb-2 break-keep font-display text-[13px] font-[700] text-[var(--t1)]">{comparison.correct ? '등록된 철자와 같아요.' : '등록된 철자와 달라요.'}</p>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                <dt className="break-keep font-body text-[12px] text-[var(--t2)]">이번에 쓴 철자</dt>
                <dd data-testid="sf-miss-retype-submitted" className="m-0 whitespace-pre-wrap break-all font-english text-[15px] text-[var(--t1)]">{comparison.submitted}</dd>
                <dt className="break-keep font-body text-[12px] text-[var(--t2)]">등록된 철자</dt>
                <dd className="m-0 break-all font-english text-[15px] font-[600] text-[var(--t1)]">{word.text}</dd>
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
