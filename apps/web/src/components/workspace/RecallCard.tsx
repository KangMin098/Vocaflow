// apps/web/src/components/workspace/RecallCard.tsx
// v06.34 — 가장 간단한 단어 팝업: 단어·뜻·듣기만, 인터랙션 없음.
//   - "기억나시나요?" 헤더 제거
//   - 뜻 blur reveal 제거 → 즉시 표시
//   - 모름/애매/안다 3-button 판정 제거
//   - 단어 노출 시 자동 TTS 1회 + 듣기 버튼으로 재재생 가능

'use client'

import type { Word } from '@/types/library'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Volume2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis'
import { PosBadge } from '@/components/library/PosBadge'
import { JuMark } from '@/components/ui/press'
import { ZoomableImage } from '@/components/ui/ZoomableImage'
import { createClient } from '@/lib/supabase/client'
import { fetchDictExtras, type DictExtras } from '@/lib/flashcard/dict-extras'
import { POPOVER_CARD } from '@/components/ui/tines-kit'

/** 품사 → 한국 학습자 약어(명·동·형·부). */
function posLabel(pos: string): string {
  const p = pos.toLowerCase()
  if (p.startsWith('noun') || p === 'n') return '명'
  if (p.startsWith('verb') || p === 'v') return '동'
  if (p.startsWith('adject') || p === 'adj') return '형'
  if (p.startsWith('adverb') || p === 'adv') return '부'
  return pos
}

interface RecallCardProps {
  word: Word | null
  anchorRect: DOMRect | null
  onClose: () => void
  /** 그림책 단어면 그 페이지 삽화 url — Dual Coding(Paivio) 시각 단서 */
  illustrationUrl?: string | null
}

export function RecallCard({ word, anchorRect, onClose, illustrationUrl }: RecallCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  /** 사전 부가정보(다의어·어원·니모닉) — 카드 열릴 때 단어 1개 조회. 플래시카드 CardBack 과 동일 리치화. */
  const [extras, setExtras] = useState<DictExtras | null>(null)
  const { speak, isPlaying } = useSpeechSynthesis({ lang: 'en-US', rate: 0.9 })

  // 단어 부가정보 조회 (다의어 senses·어원 roots·니모닉). 실패/미매칭이면 null(뜻만 표시).
  useEffect(() => {
    setExtras(null)
    if (!word) return
    let cancelled = false
    const supabase = createClient() as unknown as SupabaseClient
    fetchDictExtras(supabase, [word.text])
      .then((m) => {
        if (!cancelled) setExtras(m.get(word.text.toLowerCase()) ?? null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [word?.id, word?.text])

  // 위치 계산 — fixed(뷰포트). 위 공간 충분하면 위, 아니면 아래.
  useLayoutEffect(() => {
    if (!word || !anchorRect) {
      setPos(null)
      return
    }
    const CARD_WIDTH = 264
    const margin = 12
    const gap = 8
    const cardH = cardRef.current?.offsetHeight ?? 140
    let left = anchorRect.left + anchorRect.width / 2 - CARD_WIDTH / 2
    left = Math.min(Math.max(margin, left), window.innerWidth - CARD_WIDTH - margin)
    const top =
      anchorRect.top >= cardH + gap
        ? anchorRect.top - cardH - gap
        : anchorRect.bottom + gap
    setPos({ top, left })
  }, [word?.id, anchorRect, extras])

  // 단어 변경 시 자동 1회 발음 (Dual Coding — 시각+청각)
  useEffect(() => {
    if (!word) return
    const id = window.setTimeout(() => speak(word.text), 80)
    return () => window.clearTimeout(id)
  }, [word?.id, word?.text, speak])

  // 초점 — 학습 단어에 초점이 있을 때(Enter · Space · 누름) 연 카드는 카드로 초점을 옮긴다(비모달 · 스크롤 없이).
  //   마우스 머무름으로 연 카드는 초점을 뺏지 않는다. 위치가 정해져 보이는 뒤에 한 번만 옮긴다(visibility:hidden 이면 초점이 안 간다).
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const focusedForRef = useRef<string | null>(null)
  useEffect(() => {
    if (!word) {
      focusedForRef.current = null
      returnFocusRef.current = null
      return
    }
    if (!pos || focusedForRef.current === word.id) return
    focusedForRef.current = word.id
    const active = document.activeElement as HTMLElement | null
    if (active && active.matches('[data-word]')) {
      returnFocusRef.current = active
      cardRef.current?.focus({ preventScroll: true })
    } else {
      returnFocusRef.current = null
    }
  }, [word, pos])

  // 외부 클릭 / ESC 로 닫기
  useEffect(() => {
    if (!word) return
    const onMouse = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (cardRef.current && !cardRef.current.contains(t) && !t.closest('[data-word]')) {
        onClose()
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // 키보드로 연 카드는 Esc 로 닫으면 연 낱말로 초점을 돌려준다(바깥 누름은 사용자가 옮긴 곳에 둔다)
      const opener = returnFocusRef.current
      returnFocusRef.current = null
      onClose()
      if (opener) requestAnimationFrame(() => { if (opener.isConnected) opener.focus({ preventScroll: true }) })
    }
    document.addEventListener('keydown', onKey)
    const tid = window.setTimeout(() => document.addEventListener('mousedown', onMouse), 0)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.clearTimeout(tid)
      document.removeEventListener('mousedown', onMouse)
    }
  }, [word, onClose])

  if (!word || !anchorRect) return null

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={`${word.text} 뜻: ${word.meaning}`}
      tabIndex={-1}
      // 줄인 움직임: 이동 · 크기 변화 없는 페이드로 낮춘다(끄지 않는다)
      className={`fixed z-[100] w-[264px] motion-safe:animate-[fadeInScale_180ms_cubic-bezier(.34,1.56,.64,1)] motion-reduce:animate-[vf-fade_180ms_ease-out] p-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${POPOVER_CARD}`}
      style={{
        left: pos ? `${pos.left}px` : '-9999px',
        top: pos ? `${pos.top}px` : '0px',
        visibility: pos ? 'visible' : 'hidden',
      }}
    >
      {/* 그림책 삽화 — Dual Coding 시각 단서 (단어가 등장한 페이지 장면) */}
      {illustrationUrl && (
        <div className="mb-2.5 overflow-hidden rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)]">
          <ZoomableImage
            src={illustrationUrl}
            alt={word.text}
            className="block h-28 w-full object-cover"
          />
        </div>
      )}

      {/* 단어 + 듣기 한 줄 */}
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-english text-[22px] font-[600] leading-tight text-[var(--t1)]">
          {word.text}
        </p>
        <button
          type="button"
          onClick={() => speak(word.text)}
          aria-label="발음 듣기"
          className="group -m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-full)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-full)] transition-colors ${
              isPlaying
                ? 'bg-[var(--p)] text-[var(--on-p)]'
                : 'bg-[var(--p-light)] text-[var(--on-p-tint)] group-hover:bg-[var(--p)] group-hover:text-[var(--on-p)]'
            }`}
          >
            <Volume2 size={13} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* 품사 배지 + 발음 IPA */}
      {(word.pos || word.pronunciation) && (
        <div className="mt-1 flex items-center gap-2">
          <PosBadge pos={word.pos} />
          {word.pronunciation && (
            <span className="font-mono text-[11.5px] text-[var(--t2)]">
              {word.pronunciation}
            </span>
          )}
        </div>
      )}

      {/* 뜻 — DM Sans 즉시 표시 */}
      <p className="mt-2 font-body text-[14px] leading-snug text-[var(--t1)]">{word.meaning}</p>

      {/* 다의어 품사별 뜻 — ≥2 sense 일 때만(플래시카드와 동일). 리더 중 한눈에 다의 파악. */}
      {extras?.senses && extras.senses.length >= 2 && (
        <div className="mt-2 flex flex-col gap-1 rounded-[var(--r-md)] bg-[var(--bg2)] px-3 py-2">
          {extras.senses.map((s, i) => (
            <div key={`${s.pos}-${i}`} className="flex items-baseline gap-2">
              {s.pos && (
                <span className="shrink-0 rounded-[var(--r-sm)] bg-[var(--bg3)] px-1 font-mono text-[9px] font-[700] text-[var(--t2)]">
                  {posLabel(s.pos)}
                </span>
              )}
              <span className="font-body text-[12px] leading-snug text-[var(--t1)]">{s.meaning}</span>
            </div>
          ))}
        </div>
      )}

      {/* 어원 root 분해 chip */}
      {extras?.roots && extras.roots.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="font-body text-[9px] uppercase tracking-[0.06em] text-[var(--t2)]">어원</span>
          {extras.roots.map((r, i) => (
            <span key={`${r.root}-${i}`} className="inline-flex items-center gap-1">
              {i > 0 && <span className="text-[10px] text-[var(--t2)]">+</span>}
              <span className="rounded-[var(--r-full)] bg-[var(--active-light)] px-2 py-1 text-[11px]">
                <span className="font-english font-[700] text-[var(--active)]">{r.root}</span>
                <span className="font-body text-[var(--t2)]"> {r.gloss}</span>
              </span>
            </span>
          ))}
        </div>
      )}

      {/* 어근 니모닉 — 어원 근거 기억 힌트(발음 말장난 아님) */}
      {extras?.mnemonic && (
        <p className="mt-1.5 flex items-start gap-1.5 break-keep font-body text-[11.5px] leading-relaxed text-[var(--t2)]">
          <JuMark kind="now" label="기억법" className="mt-[1px] shrink-0" />
          <span>{extras.mnemonic}</span>
        </p>
      )}
    </div>
  )
}
