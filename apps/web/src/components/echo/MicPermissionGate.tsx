// apps/web/src/components/echo/MicPermissionGate.tsx
'use client'

import { Mic, AlertCircle, RotateCcw } from 'lucide-react'
import Link from 'next/link'

import type { EchoError } from '@/lib/echo/echo-error'
import { dictationFrom } from '@/lib/dictation/return'
import { sanitizeInternalPath } from '@/lib/layout/session-return'

interface Props {
  onGrant: () => void
  /**
   * 마이크 실패 사유. 브라우저 원문(영어 DOMException.message)을 그대로 받던 자리다 —
   * 이제 사유별 한국어 안내 + 되돌리는 법이 들어온다(M6).
   */
  error: EchoError | null
  /** 부모 Player가 현재 글에서 만든 설정 링크. 없거나 불량이면 자료 선택으로 보낸다. */
  dictationHref?: string
}

function currentTextHref(raw: string | undefined): string | null {
  const safe = sanitizeInternalPath(raw)
  if (!safe) return null
  const url = new URL(safe, 'http://internal.invalid')
  if (url.pathname !== '/dictate/setup' || url.hash || url.searchParams.getAll('text').length !== 1
    || !url.searchParams.get('text')?.trim() || [...url.searchParams.keys()].some((key) => key !== 'text' && key !== 'from')) return null
  const from = url.searchParams.get('from')
  if (url.searchParams.getAll('from').length > 1 || (from !== null && dictationFrom(from) !== from)) return null
  return safe
}

export function MicPermissionGate({ onGrant, error, dictationHref }: Props) {
  const sourceHref = currentTextHref(dictationHref)
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="rounded-[var(--r-2xl)] border border-[var(--bd)] bg-[var(--bg)] p-8 text-center shadow-[var(--sh-sm)]">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--p-light)]">
          <Mic size={24} className="text-[var(--p)]" aria-hidden />
        </span>
        <h2 className="mt-4 font-display text-[20px] font-[800] text-[var(--t1)]">
          마이크 권한이 필요해요
        </h2>
        <p className="mt-3 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
          따라읽기는 원어민 음성을 듣고 따라 말해 학습하는 모듈이에요.
        </p>
        {/* 앱이 직접 하는 일과 브라우저 음성 인식의 처리를 나눠 말한다 — 인식은 플랫폼 SpeechRecognition 이라
            브라우저에 따라 원격 처리될 수 있다(로컬 처리를 강제하지 않는다). 메모리 완전 삭제는 약속하지 않는다. */}
        <ul data-echo-privacy className="mt-3 space-y-1.5 text-left break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">
          <li>녹음은 억양 비교와 결과 화면의 「내 발화 다시 듣기」에만 쓰고, 다음 녹음 · 다른 문장 · 화면을 떠날 때 놓아요.</li>
          <li>Vocaflow 는 녹음을 파일이나 계정에 저장하거나 서버로 올리지 않아요. 로그인했다면 점수와 연습 기록만 남겨요.</li>
          <li>단어 인식은 브라우저의 음성 인식 기능을 써요. 브라우저에 따라 음성이 그 인식 서비스에서 처리될 수 있어요.</li>
        </ul>
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-[var(--r-md)] border border-[var(--bde)] bg-[var(--error-light)] p-3 text-left text-[var(--error-ink)]"
          >
            <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block font-display text-[12px] font-[700]">{error.title}</span>
              <span className="mt-1 block break-keep font-body text-[12px] leading-relaxed">
                {error.message}
              </span>
            </span>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onGrant}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-6 font-display text-[14px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all hover:bg-[var(--ju-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2 active:scale-[0.97]"
          >
            <Mic size={14} aria-hidden /> {error ? '다시 시도' : '마이크 사용 허용'}
          </button>
          {/* 차단된 뒤에는 브라우저가 프롬프트를 더 띄우지 않는다 — 권한을 바꾼 다음
              눌러야 하는 것은 "허용" 이 아니라 **새로고침**이다. 그 버튼을 준다. */}
          {error && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 active:scale-[0.97]"
            >
              <RotateCcw size={13} aria-hidden /> 새로고침
            </button>
          )}
        </div>
        {/* 글 단위 준비만 잇는다 — 선택 문장 · 녹음 · 진행 위치를 이어 준다고 말하지 않는다. */}
        {error && (
          <p className="mt-4 break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">
            {sourceHref ? '마이크 없이 이 글로 받아쓰기를 준비할 수 있어요.' : '마이크 없이 연습하려면 받아쓰기에서 자료를 골라 보세요.'}{' '}
            <Link
              href={sourceHref ?? '/dictate'}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-sm)] px-3 py-2 font-[600] text-[var(--p)] underline underline-offset-2 hover:text-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
            >
              {sourceHref ? '이 글로 받아쓰기 준비' : '받아쓰기 준비'}
            </Link>
          </p>
        )}
      </div>
    </div>
  )
}
