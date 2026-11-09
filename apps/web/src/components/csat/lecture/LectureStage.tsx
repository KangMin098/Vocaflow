'use client'

// apps/web/src/components/csat/lecture/LectureStage.tsx
//
// **강의 무대 — 소리와 하이라이트를 한 박자로 묶는다.**
//
// 해설 화면의 블록들은 서버가 그린다. 그 블록마다 `data-lecture-target` 이 붙어 있고, 이 무대는
// 재생 중에만 **DOM 에 상태를 단다**(`data-lecture-state` = active · path · inside · dim).
// 블록을 전부 클라이언트 컴포넌트로 바꾸지 않아도 되고, CSS 가 모양을 맡는다(globals.css).
//
//   active — 지금 설명하는 블록(테두리+배경)
//   path   — 그 블록을 품은 바깥 블록(옅어지면 안의 active 까지 옅어진다)
//   inside — 그 블록 안의 블록(설명 대상의 일부다)
//   dim    — 나머지(40%)
//
// ⚠️ **대본은 여기서도 그리지 않는다.** 재생을 누른 뒤 API 로 받아 엔진에만 넣는다(A1).
//    이 파일이 화면에 내놓는 것은 큐의 **역할과 순번**뿐이다.
// ⚠️ 한국어 목소리가 없는 기기는 **무음 모드** — 큐마다 추정 시간만큼 하이라이트만 넘긴다(F6).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { LECTURE_LOAD_TEXT, lectureLoadMessage } from '@/lib/csat/lecture/load-error'
import { LecturePlayer, type PlayerState } from '@/lib/csat/lecture/player'
import { targetKey } from '@/lib/csat/lecture/targets'
import { loadVoices, pickVoice, SilentAdapter, WebSpeechAdapter } from '@/lib/csat/lecture/tts'
import type { Lecture, LectureRole } from '@/lib/csat/lecture/types'

/** 강의 불러오기 실패 — message 는 언제나 닫힌 학습자 문구(load-error) */
class LectureLoadError extends Error {}

export type LectureMode = 'unknown' | 'voice' | 'silent'
export type StageStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'
/** 강의를 어디까지 받을까 — full: 전체(정답 포함) · until: 검증된 「직접 정답 공개」 경계 직전까지(서버가 잘라 준다) */
export type LectureScope = 'full' | 'until'

export interface CueStub {
  id: string
  role: LectureRole
  key: string
  /** 대본이 말한 문장 번호(0부터) */
  focus?: number[]
  /**
   * 이 큐의 읽기 대본 — 음성과 같은 글(segments 를 순서대로 이은 것). 접근이 허용된 강의 API 응답에서만
   * 클라이언트가 채운다(서버 초기 HTML 에는 없다 · 보류 문항은 API 가 423). 음성 없음 · TTS 실패에도 읽는다.
   */
  text: string
}

interface LectureCtx {
  meta: { sec: number; cues: number }
  mode: LectureMode
  status: StageStatus
  error: string | null
  index: number
  holding: boolean
  rate: number
  /** 불러온 뒤에만 채워진다 — 역할 · 타깃 키 · 읽기 대본 */
  cues: CueStub[]
  /** 소리 없이 대본만 불러온다(읽기 강의) — 재생하지 않는다. 범위를 주지 않으면 지금 범위(없으면 full) */
  load: (scope?: LectureScope) => void
  activeKey: string | null
  /** 지금 큐가 말한 문장 번호 — 지도가 켤 막대를 말과 맞춘다(`focus.ts`) */
  activeFocus: number[] | null
  start: (from?: number, via?: 'start' | 'cue' | 'block', scope?: LectureScope) => void
  toggle: () => void
  prev: () => void
  next: () => void
  setRate: (r: number) => void
  /** 설명 위치를 화면이 따라가는가 — 학습자가 스스로 스크롤하면 꺼지고, 재생 시작 · 「지금 설명 위치로」 로만 켜진다 */
  following: boolean
  /** 학습자가 명시적으로 고른 「지금 설명 위치로」 — 따라가기를 켜고 지금 큐로 한 번 옮긴다 */
  follow: () => void
  /** 학습자가 명시적으로 따라가기를 끈다 */
  unfollow: () => void
  /** 지금 받아 둔 범위 — 아직 아무것도 받지 않았으면 null */
  scope: LectureScope | null
  /** until 로 받았을 때 서버가 알려 준 경계(전체 강의에서 이 번째 cue 부터가 직접 정답 공개) */
  stopBefore: number | null
}

const Ctx = createContext<LectureCtx | null>(null)

export function useLecture(): LectureCtx | null {
  return useContext(Ctx)
}

/** 지금 켜진 타깃 키 — 무대 밖(다른 화면)에서는 언제나 null */
export function useLectureTargetKey(): string | null {
  const c = useContext(Ctx)
  return c && (c.status === 'playing' || c.status === 'paused') ? c.activeKey : null
}

/** 지금 큐가 말한 문장 번호 — 재생 중이 아니면 null */
export function useLectureFocus(): number[] | null {
  const c = useContext(Ctx)
  return c && (c.status === 'playing' || c.status === 'paused') ? c.activeFocus : null
}

const RATE_CODE: Record<string, 90 | 100 | 115> = { '0.9': 90, '1': 100, '1.15': 115 }

type Debug = {
  checks: { i: number; cue: string; want: string; got: string | null }[]
  mode: LectureMode
  player: LecturePlayer | null
  ended: boolean
}

export function LectureStage({
  slug,
  meta,
  keys = true,
  children,
}: {
  slug: string
  meta: { sec: number; cues: number }
  /** 전역 키(Space · ←/→)를 이 무대가 받는가 — 화면이 차례를 따로 쥐면 false 로 넘겨 소유자를 하나로 둔다(F12) */
  keys?: boolean
  children: React.ReactNode
}) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<LecturePlayer | null>(null)
  const loading = useRef<Promise<LecturePlayer | null> | null>(null)
  const jumps = useRef(0)
  /** 실제로 소리(또는 무음 강조)가 재생된 큐 — 마지막 큐 도달과 완주를 가른다(F13) */
  const heard = useRef<Set<number>>(new Set())
  const debug = useRef<Debug | null>(null)
  /** 비동기 경계를 넘는 값은 상태가 아니라 ref 로 읽는다 — 닫힌 값이 낡는다 */
  const modeRef = useRef<LectureMode>('unknown')
  const rateRef = useRef(1)

  const [mode, setMode] = useState<LectureMode>('unknown')
  const [status, setStatus] = useState<StageStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [ps, setPs] = useState<PlayerState | null>(null)
  const [cues, setCues] = useState<CueStub[]>([])

  // 이 기기에 한국어 목소리가 있는가 — 버튼 문구가 여기에 달렸다(「강의 듣기」/「하이라이트만 보기」)
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get('lecture-silent') === '1'
    if (new URLSearchParams(window.location.search).get('lecture-debug') === '1') {
      debug.current = { checks: [], mode: 'unknown', player: null, ended: false }
      ;(window as unknown as { __LECTURE__?: Debug }).__LECTURE__ = debug.current
    }
    if (forced) {
      modeRef.current = 'silent'
      setMode('silent')
      return
    }
    let alive = true
    void loadVoices().then((v) => {
      if (alive) setMode(pickVoice(v, 'ko-KR') ? 'voice' : 'silent')
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => () => playerRef.current?.destroy(), [])

  const scopeRef = useRef<LectureScope | null>(null)
  const [scope, setScope] = useState<LectureScope | null>(null)
  const [stopBefore, setStopBefore] = useState<number | null>(null)
  const ensure = useCallback(async (want: LectureScope = 'full'): Promise<LecturePlayer | null> => {
    // 받은 범위가 다르면 새로 받는다 — until 로 받은 플레이어는 경계 뒤 cue 를 모른다
    if (playerRef.current && scopeRef.current === want) return playerRef.current
    if (playerRef.current && scopeRef.current !== want) {
      playerRef.current.destroy()
      playerRef.current = null
      loading.current = null
      setCues([])
      setPs(null)
    }
    if (loading.current) return loading.current
    loading.current = (async () => {
      setStatus('loading')
      setError(null)
      try {
        const res = await fetch(`/api/csat/lecture?item=${encodeURIComponent(slug)}${want === 'until' ? '&scope=until' : ''}`, { cache: 'no-store' })
        // 비-JSON(HTML 500 · 프록시) 본문은 null — 파싱 오류 메시지가 화면에 가지 않는다. 실패 문구는 상태 코드로만 고른다(lib/csat/lecture/load-error)
        const json = (await res.json().catch(() => null)) as { ok?: boolean; lecture?: Lecture; disclosure?: { scope: LectureScope; stopBefore: number } } | null
        if (!res.ok || !json?.ok || !json.lecture) throw new LectureLoadError(lectureLoadMessage(res.status, json))
        scopeRef.current = want
        setScope(want)
        setStopBefore(json.disclosure?.stopBefore ?? null)
        const lecture = json.lecture
        const forced = new URLSearchParams(window.location.search).get('lecture-silent') === '1'
        const voices = forced ? [] : await loadVoices()
        const ko = pickVoice(voices, 'ko-KR')
        const adapter = ko ? new WebSpeechAdapter({ ko, en: pickVoice(voices, 'en-US') }) : new SilentAdapter()
        const m: LectureMode = ko ? 'voice' : 'silent'
        modeRef.current = m
        setMode(m)
        const player = new LecturePlayer(lecture, adapter, (s) => {
          setPs(s)
          setStatus(s.status === 'idle' ? 'idle' : s.status)
        })
        // 불러오기 전에 고른 속도를 잃지 않는다
        player.setRate(rateRef.current)
        playerRef.current = player
        setCues(
          lecture.cues.map((c) => ({
            id: c.id,
            role: c.role,
            key: targetKey(c.target),
            text: c.segments.map((x) => x.text.trim()).filter(Boolean).join(' '),
            ...(c.focus?.length ? { focus: c.focus } : {}),
          })),
        )
        if (debug.current) {
          debug.current.mode = m
          debug.current.player = player
        }
        return player
      } catch (e) {
        setStatus('error')
        // 닫힌 학습자 문구만 — 네트워크 · 음성 초기화 예외의 원문(e.message)은 화면에 내지 않는다
        setError(e instanceof LectureLoadError ? e.message : LECTURE_LOAD_TEXT.fetch)
        loading.current = null
        return null
      }
    })()
    return loading.current
  }, [slug])

  // 화면 위치의 주인은 학습자다 — 재생을 고르면 따라가고, 스스로 스크롤하면 그 자리에 둔다
  const [following, setFollowing] = useState(true)
  const start = useCallback(
    (from = 0, via: 'start' | 'cue' | 'block' = 'start', want?: LectureScope) => {
      setFollowing(true)
      void (async () => {
        const first = !playerRef.current
        const p = await ensure(want ?? scopeRef.current ?? 'full')
        if (!p) return
        if (!first) jumps.current += 1
        if (first) {
          track({
            name: 'csat_lecture_played',
            props: { mode: modeRef.current === 'silent' ? 'silent' : 'voice', from: via, rate: RATE_CODE[String(rateRef.current)] ?? 100 },
          })
        }
        void p.play(from)
      })()
    },
    [ensure],
  )

  const load = useCallback((want?: LectureScope) => {
    // 불러오기만 했으면 「여는 중」에 머물지 않게 대기 상태로 돌린다
    void ensure(want ?? scopeRef.current ?? 'full').then((p) => {
      if (p) setStatus((st) => (st === 'loading' ? 'idle' : st))
    })
  }, [ensure])

  const toggle = useCallback(() => {
    const p = playerRef.current
    if (!p) return start(0, 'start')
    p.toggle()
  }, [start])

  const prev = useCallback(() => {
    if (!playerRef.current) return
    jumps.current += 1
    void playerRef.current.prev()
  }, [])
  const next = useCallback(() => {
    if (!playerRef.current) return
    jumps.current += 1
    void playerRef.current.next()
  }, [])
  const [rate, setRateState] = useState(1)
  const setRate = useCallback((r: number) => {
    rateRef.current = r
    setRateState(r)
    playerRef.current?.setRate(r)
  }, [])

  const activeKey = ps?.target ? targetKey(ps.target) : null
  const focusList = ps ? cues[ps.index]?.focus : undefined
  const activeFocus = useMemo(() => (focusList?.length ? focusList : null), [focusList])
  const sessionOn = status === 'playing' || status === 'paused'

  // ── DOM 에 상태를 단다 ────────────────────────────────────────────────
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const all = Array.from(root.querySelectorAll<HTMLElement>('[data-lecture-target]'))
    if (!sessionOn || !activeKey) {
      for (const el of all) el.removeAttribute('data-lecture-state')
      return
    }
    // 같은 대상을 가리키는 요소는 모두 켠다(F04) — 지도 칩과 오른쪽 설명 블록이 한 키를 나눠 쓴다.
    // 첫 DOM 요소만 잡으면 왼쪽 칩만 켜지고 정작 설명 블록이 흐려졌다. 숨은 요소(hidden · 닫힌 탭)는 고르지 않는다.
    const targets = all.filter((el) => el.dataset.lectureTarget === activeKey && el.offsetParent !== null)
    const active = targets.find((el) => el.dataset.block != null) ?? targets[0] ?? null
    // 대본이 말한 막대도 켠다 — 오답 칩을 가리키며 「일곱 번째 문장」이라고 할 때 그 막대가 흐려지면
    // 귀와 눈이 갈라진다. 칩이 주인공이고 막대는 함께 켜지는 짝이다.
    const focusKeys = new Set((activeFocus ?? []).map((k) => `anchor:sentence:${k}`))
    const lit = [...targets, ...all.filter((el) => focusKeys.has(el.dataset.lectureTarget ?? ''))].filter(
      (el): el is HTMLElement => el != null,
    )
    for (const el of all) {
      const state = lit.includes(el)
        ? 'active'
        : lit.some((a) => el.contains(a))
          ? 'path'
          : lit.some((a) => a.contains(el))
            ? 'inside'
            : 'dim'
      el.setAttribute('data-lecture-state', state)
    }
    if (active && following) {
      // 접힌 층 안의 블록이면 편다 — 닫힌 채로 빛나면 학습자는 아무것도 못 본다.
      // 단 따라가기 중일 때만 — 학습자가 스스로 움직이는 동안 닫아 둔 층을 강의가 다시 열지 않는다
      const det = active.tagName === 'DETAILS' ? (active as HTMLDetailsElement) : active.closest('details')
      if (det && !det.open) det.open = true
    }
  }, [activeKey, activeFocus, sessionOn, following])

  // 큐가 바뀔 때만 한 번 움직인다(붙들기·멈춤으로는 움직이지 않는다) — 지시문 [D] 「스크롤 1회」
  const lastScrolled = useRef<number>(-1)
  useEffect(() => {
    if (!sessionOn || !ps || ps.index === lastScrolled.current) return
    lastScrolled.current = ps.index
    const root = rootRef.current
    // 스크롤은 설명 블록(주 대상)으로 — 없으면 보이는 첫 대상
    const found = activeKey ? Array.from(root?.querySelectorAll<HTMLElement>(`[data-lecture-target="${CSS.escape(activeKey)}"]`) ?? []).filter((el) => el.offsetParent !== null) : []
    const active = found.find((el) => el.dataset.block != null) ?? found[0] ?? null
    if (debug.current && cues[ps.index]) {
      debug.current.checks.push({
        i: ps.index,
        cue: cues[ps.index].id,
        want: cues[ps.index].key,
        got: active?.getAttribute('data-lecture-state') === 'active' ? (active.dataset.lectureTarget ?? null) : null,
      })
    }
    if (!active || !following) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    active.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  }, [ps, sessionOn, activeKey, cues, following])

  // 학습자가 직접 스크롤하면(휠 · 터치 · 스크롤 키 · 스크롤바 끌기) 따라가기를 끈다 — 강의가 읽던 자리를 빼앗지 않는다
  useEffect(() => {
    if (!sessionOn || !following) return
    // Tab = 포커스를 옮겨 스스로 읽는 중 — 스크롤 키와 같이 본다
    const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab'])
    const stop = () => setFollowing(false)
    const onKey = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) return stop()
      // Space 는 다른 처리기(재생 토글 · 단추 누름)가 가져가지 않았을 때만 페이지를 내린다 — 그때만 학습자 스크롤로 본다.
      // 처리기들이 모두 돈 뒤에 defaultPrevented 를 읽는다(같은 window 처리기의 등록 순서에 기대지 않는다)
      if (e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        setTimeout(() => {
          if (!e.defaultPrevented) stop()
        }, 0)
      }
    }
    // 스크롤바 끌기 — 누른 점이 요소의 내용 영역(clientWidth/Height) 밖, 곧 스크롤바 위일 때
    const onPointer = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (!el) return
      const box = el.getBoundingClientRect()
      const x = e.clientX - box.left - el.clientLeft
      const y = e.clientY - box.top - el.clientTop
      const onBar = (el.scrollHeight > el.clientHeight && x >= el.clientWidth) || (el.scrollWidth > el.clientWidth && y >= el.clientHeight)
      if (onBar) stop()
    }
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchmove', stop, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer, { capture: true })
    return () => {
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchmove', stop)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, { capture: true })
    }
  }, [sessionOn, following])

  const unfollow = useCallback(() => setFollowing(false), [])
  const follow = useCallback(() => {
    setFollowing(true)
    if (!activeKey) return
    const all = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(`[data-lecture-target="${CSS.escape(activeKey)}"]`) ?? [])
    // 학습자가 「지금 설명 위치로」 를 골랐다 — 설명 블록이 접힌 층 안이면 그 층을 펴서 보여 준다
    const block = all.find((el) => el.dataset.block != null) ?? null
    const det = block?.closest('details')
    if (det && !det.open) det.open = true
    const found = all.filter((el) => el.offsetParent !== null)
    const active = found.find((el) => el.dataset.block != null) ?? found[0] ?? null
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    active?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  }, [activeKey])

  // 재생 중에 지난 큐만 「들은 큐」로 센다 — 건너뛴 큐는 들은 것이 아니다
  useEffect(() => {
    if (status === 'playing' && ps) heard.current.add(ps.index)
  }, [status, ps])

  // 마지막 큐가 끝났다 — 완주가 아니다. 들은 큐 수(heard)를 따로 실어 완주를 판정하게 한다
  useEffect(() => {
    if (status !== 'ended') return
    if (debug.current) debug.current.ended = true
    track({
      name: 'csat_lecture_ended',
      props: {
        cues: cues.length,
        jumps: jumps.current,
        heard: heard.current.size,
        complete: cues.length > 0 && heard.current.size >= cues.length,
        mode: modeRef.current === 'silent' ? 'silent' : 'voice',
      },
    })
    lastScrolled.current = -1
  }, [status, cues.length])

  // ── 재생 중에 블록을 누르면 그 블록 설명으로 옮긴다 — 멈춤 · 끝 상태의 클릭은 읽기다(F12) ──────
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onClick = (e: MouseEvent) => {
      if (!playerRef.current || !cues.length || playerRef.current.getState().status !== 'playing') return
      // 글을 골라 읽는 중이면 옮기지 않는다 — 텍스트 선택은 읽기 동작이다
      if (window.getSelection()?.toString()) return
      const t = e.target as HTMLElement | null
      // 블록 안의 제 단추·링크는 제 일을 한다
      if (!t || t.closest('button, a, summary, input, select, textarea, [data-lecture-bar]')) return
      const block = t.closest<HTMLElement>('[data-lecture-target]')
      const key = block?.dataset.lectureTarget
      if (!key) return
      const i = cues.findIndex((c) => c.key === key)
      if (i < 0) return
      jumps.current += 1
      void playerRef.current.jump(i)
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [cues])

  // ── 키보드: Space 재생/정지 · ←/→ 큐 ────────────────────────────────────
  useEffect(() => {
    if (!keys) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const tag = t?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === ' ') {
        // 단추 위의 Space 는 그 단추의 일이다 — 가로채면 누른 것과 일어난 일이 달라진다
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return
        e.preventDefault()
        toggle()
        return
      }
      if (!playerRef.current) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keys, toggle, next, prev])

  const value = useMemo<LectureCtx>(
    () => ({
      meta,
      mode,
      status,
      error,
      index: ps?.index ?? 0,
      holding: ps?.holding ?? false,
      rate,
      cues,
      activeKey,
      activeFocus,
      load,
      start,
      toggle,
      prev,
      next,
      setRate,
      following,
      follow,
      unfollow,
      scope,
      stopBefore,
    }),
    [meta, mode, status, error, ps, rate, cues, activeKey, activeFocus, load, start, toggle, prev, next, setRate, following, follow, unfollow, scope, stopBefore],
  )

  return (
    <Ctx.Provider value={value}>
      <div ref={rootRef}>{children}</div>
    </Ctx.Provider>
  )
}
