// apps/web/src/components/spellforge/MissedMeaningRecall.tsx
'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { canCompareRetypeEnter, type RetypeWord } from './MissedWordRetype'

export const MEANING_DRAFT_MAX = 60
const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

/**
 * 영어 낱말 → 내가 떠올린 뜻(선택) → 등록된 뜻 대조. 채점·기록하지 않는다.
 * 부모가 낱말 신원(scope)으로 key 를 주므로 신원이 바뀌면 초안은 첫 화면 전에 비워진다.
 * 모든 조작은 allowed() 로 지금의 세션 권한을 다시 확인한다.
 */
export function MissedMeaningRecall({ word, allowed, onClose }: { word: RetypeWord; allowed: () => boolean; onClose: () => void }) {
  const [draft, setDraft] = useState('')
  const [revealed, setRevealed] = useState(false)
  const composing = useRef(false)
  const active = useRef(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()
  useLifetimeEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => { inputRef.current?.focus() }, [])

  const may = () => active.current && allowed()
  const reveal = () => { if (!may() || composing.current) return; setRevealed(true) }
  const written = draft.trim() ? draft : null

  return (
    <div className="flex flex-col gap-2" data-testid="sf-miss-meaning">
      <p className="break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">
        영어 낱말을 보고 뜻을 떠올린 뒤 등록된 뜻과 견줘 보는 복기예요. 맞고 틀림을 매기거나 기록하지 않아요.
      </p>
      <p lang="en" className="font-english text-[18px] font-[600] tracking-[0.02em] text-[var(--t1)]" data-testid="sf-miss-meaning-word">{word.text}</p>
      <label htmlFor={`${id}-draft`} className="break-keep font-display text-[12px] font-[700] text-[var(--t1)]">
        내가 떠올린 뜻 <span className="font-[500] text-[var(--t2)]">(선택 · {MEANING_DRAFT_MAX}자까지)</span>
      </label>
      <input id={`${id}-draft`} ref={inputRef} data-testid="sf-miss-meaning-draft" type="text" value={draft} maxLength={MEANING_DRAFT_MAX} autoComplete="off"
        onChange={(e) => { if (!may()) return; setDraft(e.currentTarget.value.slice(0, MEANING_DRAFT_MAX)); setRevealed(false) }}
        onCompositionStart={() => { if (may()) composing.current = true }}
        onCompositionEnd={() => { if (may()) composing.current = false }}
        onKeyDown={(e) => {
          if (!may()) return
          if (!canCompareRetypeEnter({ key: e.key, isComposing: e.nativeEvent.isComposing, keyCode: e.nativeEvent.keyCode, repeat: e.repeat }, composing.current)) return
          e.preventDefault()
          reveal()
        }}
        className={`min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 font-body text-[15px] text-[var(--t1)] ${FOCUS}`} />
      <div className="flex flex-wrap gap-2">
        <button type="button" data-testid="sf-miss-meaning-reveal" aria-controls={`${id}-result`} onClick={reveal}
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--p)] px-3 font-display text-[12px] font-[700] text-[var(--on-p)] ${FOCUS}`}>
          등록된 뜻과 견주기
        </button>
        <button type="button" data-testid="sf-miss-meaning-close" onClick={() => { if (!may()) return; onClose() }}
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 font-display text-[12px] font-[700] text-[var(--t2)] ${FOCUS}`}>
          뜻 떠올리기 닫기
        </button>
      </div>
      <div id={`${id}-result`} role="status">
        {revealed && (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-[var(--r-md)] bg-[var(--bg2)] p-3" data-testid="sf-miss-meaning-result">
            <dt className="break-keep font-body text-[12px] text-[var(--t2)]">내가 떠올린 뜻</dt>
            <dd data-testid="sf-miss-meaning-own" className="m-0 whitespace-pre-wrap break-all font-body text-[15px] text-[var(--t1)]">
              {written ?? <span className="break-keep text-[13px] text-[var(--t2)]">쓰지 않음</span>}
            </dd>
            <dt className="break-keep font-body text-[12px] text-[var(--t2)]">등록된 뜻</dt>
            <dd data-testid="sf-miss-meaning-registered" className="m-0 break-keep font-body text-[15px] font-[600] text-[var(--t1)]">{word.meaning}</dd>
          </dl>
        )}
      </div>
    </div>
  )
}
