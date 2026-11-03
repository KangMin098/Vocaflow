// apps/web/src/components/ui/ZoomableImage.tsx
// 클릭 시 전체화면 확대(라이트박스) 이미지. 그림책 삽화 자세히 보기 공용.
//   리더(ReadingUniverse)·큐레이션 프리뷰·단어 카드에서 재사용.
//   닫기: 오버레이 클릭 · Esc. body scroll lock.
//
// T-0446 — 키보드로도 같은 일을 한다: 썸네일은 **같은 <img>** 그대로(소비처 배치가 바뀌지 않게) Tab 으로 닿고
//   Enter · Space 로 연다. 열리면 초점이 닫기 버튼으로 들어가고(대화상자 밖 Tab 이 뒤 화면으로 새지 않게 가둔다),
//   닫히면(버튼 · 오버레이 · Esc) 초점이 썸네일로 돌아온다. 닫기 버튼 44px.

'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

interface Props {
  src: string
  alt?: string
  /** 썸네일(인라인) 이미지 className */
  className?: string
}

export function ZoomableImage({ src, alt = '', className = '' }: Props) {
  const [open, setOpen] = useState(false)
  const thumbRef = useRef<HTMLImageElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  // 닫은 뒤 초점을 썸네일로 돌려줄지 — 처음 렌더(열린 적 없음)에는 건드리지 않는다
  const restoreRef = useRef(false)

  useEffect(() => {
    if (!open) {
      if (restoreRef.current) {
        restoreRef.current = false
        thumbRef.current?.focus()
      }
      return
    }
    restoreRef.current = true
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      // 대화상자 안의 조작은 닫기 하나뿐 — Tab 이 뒤 화면으로 나가지 않게 그 자리에 둔다
      else if (e.key === 'Tab') {
        e.preventDefault()
        closeRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/no-noninteractive-element-to-interactive-role */}
      <img
        ref={thumbRef}
        src={src}
        alt={alt}
        loading="lazy"
        role="button"
        tabIndex={0}
        aria-label={alt ? `${alt} 확대` : '삽화 확대'}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={`cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${className}`}
      />
      {open && (
        <div
          data-image-lightbox
          role="dialog"
          aria-modal="true"
          aria-label={alt || '삽화 확대'}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <button
            ref={closeRef}
            type="button"
            aria-label="닫기"
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X size={20} aria-hidden />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            className="max-h-[92vh] max-w-[92vw] cursor-zoom-out rounded-[var(--r-md)] object-contain shadow-[0_8px_40px_rgba(0,0,0,0.6)]"
          />
          {alt && (
            <p className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto max-w-[80vw] text-center font-body text-[13px] text-white/80">
              {alt}
            </p>
          )}
        </div>
      )}
    </>
  )
}
