// apps/web/src/components/workspace/ReaderWordPicker.tsx
// T-0331 — 키보드 독자의 본문 낱말 사전 진입. 본문 낱말마다 tabindex 를 주지 않고(문단 배치 · Tab 순서 그대로)
// 접힌 단추 하나 → 펼치면 지금 보이는 문단의 평범한 낱말(학습 대상 · 지원 토큰 제외)을 읽는 순서대로 고르는 select → 「뜻 보기」.
// 펼치기 · 고르기만으로는 아무 조회도 하지 않는다. 「뜻 보기」 를 누를 때만 기존 onWordLookup 을 한 번 부른다(누른 단추가 기준 위치 · 초점 복귀 대상).

'use client'

import { BookOpen } from 'lucide-react'
import { useId, useRef, useState } from 'react'

/** 본문 lookup 토큰 정규식 원본 — ReadingUniverse.renderLookupTokens 와 같은 것을 쓴다(낱말 경계가 갈리지 않게). */
export const LOOKUP_TOKEN_SOURCE = "([A-Za-z][A-Za-z'’\\-]*)|([^A-Za-z]+)"

export interface PickerPart {
  text: string
  word?: unknown
  support?: unknown
}

export interface PickerParagraph {
  sentences: Array<{ parts: PickerPart[] }>
  chapterMarker?: unknown
}

/** 지금 그려진 문단의 평범한 낱말 표면형 — 처음 나온 순서, 정확히 같은 표면형만 하나로(대소문자 · 표제어 추정 없음 · 자르지 않음). */
export function collectLookupSurfaces(paragraphs: readonly PickerParagraph[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const p of paragraphs) {
    if (p.chapterMarker) continue
    for (const s of p.sentences) {
      for (const part of s.parts) {
        if (part.word || part.support) continue
        const regex = new RegExp(LOOKUP_TOKEN_SOURCE, 'g')
        let m: RegExpExecArray | null
        while ((m = regex.exec(part.text)) !== null) {
          const w = m[1]
          if (w && !seen.has(w)) {
            seen.add(w)
            out.push(w)
          }
        }
      }
    }
  }
  return out
}

interface ReaderWordPickerProps {
  surfaces: readonly string[]
  /** 「뜻 보기」 를 눌렀을 때만 — 기준 위치 = 누른 단추, opener = 그 단추(닫힘 뒤 초점 복귀) */
  onLookup: (surface: string, anchorRect: DOMRect, opener: HTMLElement) => void
}

const CONTROL =
  'inline-flex min-h-11 items-center gap-1.5 break-keep rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[13px] text-[var(--t2)] transition-colors hover:text-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

export function ReaderWordPicker({ surfaces, onLookup }: ReaderWordPickerProps) {
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState(surfaces[0] ?? '')
  const selectId = useId()
  const panelId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)

  if (surfaces.length === 0) return null
  // 고른 낱말이 지금 목록에 없으면(같은 범위 재렌더에서 목록이 바뀐 경우) 첫 낱말
  const current = surfaces.includes(selected) ? selected : surfaces[0]

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" data-reader-word-picker="">
      <button
        type="button"
        className={CONTROL}
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => setExpanded((v) => !v)}
      >
        <BookOpen size={14} aria-hidden="true" />
        본문 낱말 뜻 찾기
      </button>
      {/* 접혔을 때는 패널을 그리지 않는다 — hidden 과 flex 를 함께 쓰면 flex 가 이겨 select · 「뜻 보기」 가 보이고 Tab 에 걸렸다(T-0331 R2) */}
      {expanded && (
      <div id={panelId} className="flex min-w-0 flex-wrap items-center gap-2">
        <label htmlFor={selectId} className="break-keep font-body text-[13px] text-[var(--t2)]">
          본문 낱말
        </label>
        <select
          id={selectId}
          value={current}
          onChange={(e) => setSelected(e.target.value)}
          className="min-h-11 min-w-0 max-w-[260px] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-2 font-english text-[14px] text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
        >
          {surfaces.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
        <button
          ref={buttonRef}
          type="button"
          className={CONTROL}
          onClick={() => {
            const el = buttonRef.current
            if (!el || !current) return
            onLookup(current, el.getBoundingClientRect(), el)
          }}
        >
          뜻 보기
        </button>
      </div>
      )}
    </div>
  )
}
