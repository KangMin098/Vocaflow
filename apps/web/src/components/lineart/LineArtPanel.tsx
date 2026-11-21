// apps/web/src/components/lineart/LineArtPanel.tsx
// 작업 L — 라인아트 그림 패널(4:3). 「라인아트 보기」를 켰을 때만 next/dynamic(ssr:false)으로 불린다 — 무대 코드(@vocaflow/lineart)는 이 청크에만 있다.
// 하는 일: 스펙 + 줄 → 문장 표를 받아 무대를 세우고, 지금 문장(재생 상태 구독)이 속한 줄로 그림을 옮긴다.
// 멈춤: 패널이 화면 밖이거나(IntersectionObserver) 탭이 숨으면(visibilitychange) rAF 를 끊는다. 모션 감소면 정지 그림만.
// 기존 학습 환경을 바꾸지 않는다 — 재생 · 하이라이트 · 문장 클릭은 그대로이고 패널은 그 결과만 읽는다.
'use client'

import { useEffect, useReducer, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createLineArtStage, type LineArtSpec, type LineArtStage } from '@vocaflow/lineart'

import { INITIAL_CURSOR, currentLine, panelCursorReducer } from './panel-cursor'

type Props = {
  textId: string
  /** 지금 읽는(재생 중) 문장 id — 멈추면 null(패널은 마지막 값을 붙든다) */
  sentenceId: number | null
  /** 음성이 실제로 재생 중인지 — 순차 진행 애니메이션 · 장면 전환 페이드에만 쓴다 */
  playing: boolean
}

type Load =
  | { status: 'loading' }
  | { status: 'ready'; spec: LineArtSpec; lineStarts: number[] }
  | { status: 'error' }

const BTN =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--bd)] bg-[var(--bg)] text-[var(--t1)] transition-colors hover:border-[var(--p)] hover:text-[var(--p)] disabled:opacity-40 disabled:hover:border-[var(--bd)] disabled:hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--reading-bg)]'

export default function LineArtPanel({ textId, sentenceId, playing }: Props) {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [cursor, dispatch] = useReducer(panelCursorReducer, INITIAL_CURSOR)
  const [title, setTitle] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<LineArtStage | null>(null)
  const playingRef = useRef(playing)
  playingRef.current = playing

  // 스펙 + 줄 → 문장 표
  useEffect(() => {
    const ctrl = new AbortController()
    setLoad({ status: 'loading' })
    fetch(`/api/lineart/spec?text=${encodeURIComponent(textId)}`, { signal: ctrl.signal, credentials: 'same-origin' })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { ok?: boolean; spec?: LineArtSpec; lineStarts?: number[] } | null
        if (!res.ok || !body?.ok || !body.spec || !Array.isArray(body.lineStarts)) throw new Error('lineart spec unavailable')
        setLoad({ status: 'ready', spec: body.spec, lineStarts: body.lineStarts })
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoad({ status: 'error' })
      })
    return () => ctrl.abort()
  }, [textId])

  // 재생 상태 구독 → 줄 커서
  useEffect(() => {
    dispatch({ type: 'sentence', id: sentenceId })
  }, [sentenceId])

  const lineStarts = load.status === 'ready' ? load.lineStarts : null
  const total = lineStarts?.length ?? 0
  const line = lineStarts ? currentLine(cursor, lineStarts) : 0

  // 무대 세우기 · 멈춤 조건
  useEffect(() => {
    if (load.status !== 'ready' || !boxRef.current) return
    const box = boxRef.current
    let reduce = false
    try {
      reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      reduce = false
    }
    const stage = createLineArtStage(box, load.spec, {
      aspect: '4:3',
      still: reduce,
      idPrefix: `la-${textId.slice(0, 8)}`,
      onLine: (info) => setTitle(info.title),
    })
    stageRef.current = stage
    box.dataset.still = reduce ? 'true' : 'false'

    let inView = true
    const sync = () => {
      if (inView && document.visibilityState !== 'hidden') stage.resume()
      else stage.pause()
      box.dataset.running = stage.running ? 'true' : 'false'
    }
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          inView = entries.some((e) => e.isIntersecting)
          sync()
        })
      : null
    io?.observe(box)
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      stage.destroy()
      stageRef.current = null
    }
  }, [load, textId])

  // 줄 → 그림
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || load.status !== 'ready') return
    stage.setLine(line, { playing: playingRef.current })
    const box = boxRef.current
    if (box) box.dataset.line = String(line)
  }, [line, load])

  if (load.status === 'error') {
    return (
      <p role="status" className="m-0 break-keep rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[12.5px] text-[var(--t2)]" data-lineart-panel="error">
        이 장의 그림을 불러오지 못했어요. 본문 읽기와 듣기는 그대로 쓸 수 있어요.
      </p>
    )
  }

  return (
    <figure className="m-0 flex flex-col gap-2" data-lineart-panel={load.status}>
      <div
        ref={boxRef}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)]"
        data-testid="lineart-stage-box"
      >
        {load.status === 'loading' && (
          <span className="absolute inset-0 grid place-items-center break-keep font-body text-[12.5px] text-[var(--t2)]">그림 준비 중…</span>
        )}
      </div>
      <figcaption className="flex items-center gap-2">
        <button
          type="button"
          className={BTN}
          aria-label="이전 그림"
          disabled={load.status !== 'ready' || line <= 0}
          onClick={() => lineStarts && dispatch({ type: 'step', delta: -1, lineStarts })}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <p className="m-0 min-w-0 flex-1 text-center" aria-live="polite">
          <span className="block truncate break-keep font-display text-[13px] font-[600] text-[var(--t1)]" data-testid="lineart-scene-title">
            {title || ' '}
          </span>
          <span className="block font-body text-[11.5px] tabular-nums text-[var(--t2)]">
            {total > 0 ? `그림 ${line + 1} / ${total}` : ' '}
          </span>
        </p>
        <button
          type="button"
          className={BTN}
          aria-label="다음 그림"
          disabled={load.status !== 'ready' || line >= total - 1}
          onClick={() => lineStarts && dispatch({ type: 'step', delta: 1, lineStarts })}
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </figcaption>
    </figure>
  )
}
