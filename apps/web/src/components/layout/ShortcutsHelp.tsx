// apps/web/src/components/layout/ShortcutsHelp.tsx
// 「?」 로 여는 단축키 안내 — PC 학습자가 있는 단축키를 몰라 못 쓰던 것(2026-12-15 독립 채점 기능 6.8)을 한 곳에 보인다.
// 목록은 코드에 실제로 있는 키만 적는다: 검색(SearchButton) · 낱말카드(FlashcardSession·SRSBar) · SpellForge 입력.
'use client'

import { Keyboard, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'

export const SHORTCUT_GROUPS: ReadonlyArray<{ title: string; items: ReadonlyArray<{ keys: string[]; label: string }> }> = [
  { title: '어디서나', items: [
    { keys: ['Ctrl', 'K'], label: '검색 열기 (Mac은 ⌘ K)' },
    { keys: ['?'], label: '이 안내 열기' },
    { keys: ['Esc'], label: '열린 창 닫기' },
  ] },
  { title: '낱말카드', items: [
    { keys: ['Space'], label: '카드 뒤집기' },
    { keys: ['1'], label: '몰라요' },
    { keys: ['2'], label: '어려워요' },
    { keys: ['3'], label: '기억나요' },
    { keys: ['4'], label: '너무 쉬워요' },
  ] },
  { title: '단어장', items: [
    { keys: ['J'], label: '다음 단어로' },
    { keys: ['K'], label: '이전 단어로' },
  ] },
  { title: 'SpellForge', items: [
    { keys: ['Enter'], label: '입력한 철자 확인' },
  ] },
]

/** 글을 쓰는 중이거나 수정 키와 함께 누른 「?」 는 가로채지 않는다. */
export function isHelpKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>, target: EventTarget | null): boolean {
  if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return false
  const el = target as HTMLElement | null
  if (!el || typeof el.closest !== 'function') return true
  return !el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')
}

export function ShortcutsHelp() {
  const [open, setOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isHelpKey(e, e.target)) return
      e.preventDefault()
      returnTo.current = document.activeElement as HTMLElement | null
      setOpen(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const close = useCallback(() => { setOpen(false); returnTo.current?.focus?.() }, [])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[color-mix(in_srgb,var(--t1)_40%,transparent)] p-4 motion-safe:animate-[vf-fade_160ms_ease-out_both]" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-help-title"
        data-shortcuts-help
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] rounded-[20px] bg-[var(--bg)] p-7 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.35)] motion-safe:animate-[vf-rise_240ms_var(--ease-spring)_both]"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="shortcuts-help-title" className="flex items-center gap-2 font-display text-[20px] font-[700] text-[var(--t1)]">
            <Keyboard aria-hidden className="h-5 w-5 text-[var(--p)]" />단축키
          </h2>
          <button ref={closeRef} type="button" onClick={close} aria-label="닫기" className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--t2)] hover:bg-[var(--bg2)] ${FOCUS}`}>
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((g) => (
            <section key={g.title} className={g.title === '어디서나' ? 'sm:col-span-2' : ''}>
              <h3 className="mb-2 font-display text-[12px] font-[700] tracking-[0.04em] text-[var(--t2)]">{g.title}</h3>
              <ul className="flex flex-col gap-1.5">
                {g.items.map((it) => (
                  <li key={it.label} className="flex items-center justify-between gap-3 break-keep font-body text-[14px] text-[var(--t1)]">
                    <span>{it.label}</span>
                    <span className="flex shrink-0 gap-1">
                      {it.keys.map((k) => (
                        <kbd key={k} className="min-w-[28px] rounded-[6px] border border-[var(--bd)] bg-[var(--bg2)] px-2 py-0.5 text-center font-mono text-[12px] font-[700] text-[var(--t1)]">{k}</kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
