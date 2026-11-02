// apps/web/src/app/(main)/text/[id]/layout-read-failure.tsx
//
// 지문 워크스페이스 layout 이 본문(v_text_content)을 **읽지 못했을 때**의 화면(T-0411).
//   없는 글(404)과 다르다 — 글이 없다고 말하지 않는다. 같은 요청을 한 번 다시 부르는 버튼(router.refresh)과
//   글 목록으로 돌아가는 링크만 둔다. 자동 재시도 없음. 다시 불러오기가 진행 중이면 버튼을 잠근다.
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export function TextLayoutReadFailure() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [asked, setAsked] = useState(false)

  const retry = () => {
    if (pending) return
    setAsked(true)
    startTransition(() => router.refresh())
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-s-4 py-s-8 lg:px-s-6">
      <section role="alert" className="rounded-xl border border-bd bg-bg px-s-5 py-s-5">
        <h1 className="font-display text-lg font-semibold text-t1">글을 불러오지 못했어요</h1>
        <p className="mt-s-2 break-keep font-body text-sm leading-relaxed text-t2">
          이 글이 없어진 것은 아니에요. 잠깐 읽기에 실패했어요 — 다시 불러오거나 글 목록으로 돌아가 주세요.
        </p>
        <div className="mt-s-4 flex flex-wrap gap-s-2">
          <button
            type="button"
            onClick={retry}
            disabled={pending}
            aria-busy={pending}
            className="inline-flex min-h-11 items-center rounded-md bg-p px-s-4 font-display text-sm font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {pending ? '다시 불러오는 중…' : '다시 불러오기'}
          </button>
          <a
            href="/text"
            className="inline-flex min-h-11 items-center rounded-md border border-bd bg-bg px-s-4 font-display text-sm font-semibold text-t2 transition-colors duration-normal hover:bg-bg2 hover:text-t1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2"
          >
            글 목록으로
          </a>
        </div>
        <p className="sr-only" aria-live="polite">
          {asked && !pending ? '다시 불러오기를 요청했어요.' : ''}
        </p>
      </section>
    </div>
  )
}
