// apps/web/src/components/csat/flows/RefFlow.tsx
'use client'
// 두 대문(학습지도 · 기출분석) — 승인 정답(motion-ref/map.html · kice.html)의 코드를 거의 그대로 shadow DOM 안에서 돌린다.
// 정답의 CSS · 마크업 · 스크립트는 생성물(ref/*.generated.ts)이고, 여기서는 문서 · 창 · 타이머를 이 상자에 묶어
// 페이지와 섞이지 않게 하고 떠날 때 모두 멈춘다. 값은 정답의 예시 값이다(실제 자료 연결은 다음 차수 — README).
// 접근성: 장면 설명 aria-live(정답의 #live) · canvas aria-hidden · 진짜 button · 동작 줄이기면 자동 재생 없이 장면만 바뀐다(정답 그대로).
import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties } from 'react'

import * as MAP from './ref/map.generated'
import * as KICE from './ref/kice.generated'
import * as LIBRARY from './platform/library'
import * as WORDVAULT from './platform/wordvault'
import * as ARCADE from './platform/arcade'
import s from './flows.module.css'

export type FlowKind = 'map' | 'kice' | 'library' | 'wordvault' | 'arcade'
const SRC = { map: MAP, kice: KICE, library: LIBRARY, wordvault: WORDVAULT, arcade: ARCADE } as const

export function RefFlow({ kind, cta, onEnd, onSkip, onScene, full = false, cut, words, boxed = false }: {
  kind: FlowKind
  /** 학습지도 필름만 — 'first' = 첫 진입 8장면(원본 상자의 data-cut). 없으면 전체판 */
  cut?: 'first'
  /** 학습지도 필름만 — 'v2' = 새 화면의 낱말(「자리」)과 화면이 해 주는 약속만. 없으면 원본 문구 그대로 */
  words?: 'v2'
  /** 닫는 장면의 주 행동 하나 */
  cta: { label: string; href: string }
  /** 마지막 장면에 닿았을 때 한 번 */
  onEnd?: () => void
  /** 「건너뛰기」 — 없으면 단추를 그리지 않는다. 인자는 누른 때의 장면 번호(자막 「n / N」의 n · 못 읽었으면 0) — 받지 않는 호출은 그대로 */
  onSkip?: (scene: number) => void
  /** 학습지도 첫 진입 8장면판만 — 장면이 바뀔 때(원본이 상자에 쏘는 flow-scene). n 은 1부터 */
  onScene?: (n: number, total: number) => void
  full?: boolean
  /** 본문 폭 · 위 탭 줄 아래 상자 안에 가둔다(원본 #wrap 의 fixed 가 화면 전체를 덮지 않게) — 학습지도 첫 진입 필름 */
  boxed?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const [tabsH, setTabsH] = useState(0)
  useEffect(() => {
    if (!boxed) return
    const tabs = document.querySelector<HTMLElement>('[data-testid="csat-tabs"]')
    if (!tabs) return
    const measure = () => setTabsH(Math.round(tabs.getBoundingClientRect().height))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(tabs)
    return () => ro.disconnect()
  }, [boxed])
  const [ended, setEnded] = useState(false)
  const endRef = useRef(onEnd)
  endRef.current = onEnd
  /** 지금 장면 번호 — 자막이 바뀔 때 읽는다(건너뛰기에 넘김) */
  const sceneRef = useRef(0)
  const sceneCb = useRef(onScene)
  sceneCb.current = onScene
  // 원본 스크립트가 상자에 쏘는 장면 알림 — 스크립트보다 먼저 들어야 첫 장면을 놓치지 않는다
  useEffect(() => {
    const el = host.current
    if (!el) return
    const on = (e: Event) => { const d = (e as CustomEvent<{ n: number; total: number }>).detail; if (d && typeof d.n === 'number') sceneCb.current?.(d.n, d.total) }
    el.addEventListener('flow-scene', on)
    return () => el.removeEventListener('flow-scene', on)
  }, [])

  useEffect(() => {
    const el = host.current
    if (!el) return
    const root = el.shadowRoot ?? el.attachShadow({ mode: 'open' })
    const src = SRC[kind]
    root.innerHTML = `<style>${src.CSS}</style>${src.HTML}`
    // 원본 스크립트가 document.documentElement(= 이 상자)의 data-cut · data-words 를 읽는다 — 학습지도 필름만
    if (kind === 'map' && cut) el.dataset.cut = cut; else delete el.dataset.cut
    if (kind === 'map' && words) el.dataset.words = words; else delete el.dataset.words
    el.style.setProperty('--vf-flow-sans', getComputedStyle(el).fontFamily || 'system-ui, sans-serif')
    const family = getComputedStyle(el).fontFamily || 'system-ui, sans-serif'

    let dead = false
    const timers = new Set<number>()
    const listeners: [string, EventListener][] = []
    const observers: ResizeObserver[] = []
    const stash: Record<string | symbol, unknown> = {}

    // 캔버스 글꼴의 "PV" 를 서비스 글꼴로 — 정답 스크립트는 고치지 않는다
    const cv = root.querySelector('canvas')
    const ctx = cv?.getContext('2d')
    if (ctx) {
      const desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font')
      if (desc?.set && desc.get) Object.defineProperty(ctx, 'font', { configurable: true, get() { return desc.get!.call(this) }, set(v: string) { desc.set!.call(this, String(v).replace(/"PV"/g, family)) } })
    }
    const doc = {
      querySelector: (q: string) => root.querySelector(q),
      querySelectorAll: (q: string) => root.querySelectorAll(q),
      documentElement: el,
      body: root.querySelector('#wrap') ?? el,
      fonts: document.fonts,
      createElement: document.createElement.bind(document),
    }
    class RO extends ResizeObserver { constructor(cb: ResizeObserverCallback) { super((e, o) => { if (!dead) cb(e, o) }); observers.push(this) } }
    const win = new Proxy(window, {
      get(t, k) { if (k in stash) return stash[k]; if (k === 'ResizeObserver') return RO; const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(t) : v },
      set(_t, k, v) { stash[k] = v; return true },
    })
    const add = (type: string, fn: EventListener) => {
      // 좌우 화살표는 이 상자에 초점이 있을 때만(페이지의 다른 화살표를 빼앗지 않는다)
      const wrapped: EventListener = type === 'keydown' ? (e) => { if (!dead && (document.activeElement === el || el.contains(document.activeElement))) fn(e) } : (e) => { if (!dead) fn(e) }
      window.addEventListener(type, wrapped)
      listeners.push([type, wrapped])
    }
    const raf = (cb: FrameRequestCallback) => (dead ? 0 : requestAnimationFrame((t) => { if (!dead) cb(t) }))
    const st = (cb: () => void, ms?: number) => { const id = window.setTimeout(() => { timers.delete(id); if (!dead) cb() }, ms); timers.add(id); return id }
    const ct = (id: number) => { window.clearTimeout(id); timers.delete(id) }

    const cap = root.querySelector('#cap')
    const mo = new MutationObserver(() => {
      const m = /(\d+)\s*\/\s*(\d+)/.exec(cap?.textContent ?? '')
      const last = !!m && m[1] === m[2]
      sceneRef.current = m ? Number(m[1]) || 0 : sceneRef.current
      setEnded(last)
      if (last) endRef.current?.()
    })
    if (cap) mo.observe(cap, { childList: true, characterData: true, subtree: true })

    src.run(doc, win, add, raf, st, ct)
    return () => {
      dead = true
      mo.disconnect()
      observers.forEach((o) => o.disconnect())
      timers.forEach((id) => window.clearTimeout(id))
      listeners.forEach(([t, f]) => window.removeEventListener(t, f))
      root.innerHTML = ''
    }
  }, [kind, cut, words])

  return (
    <div className={full ? `${s.flow} ${s.full}` : boxed ? `${s.flow} ${s.boxed}` : s.flow} data-testid={`flow-${kind}`} data-boxed={boxed ? 'true' : undefined} style={boxed && tabsH ? ({ '--vf-tabs-h': `${tabsH}px` } as CSSProperties) : undefined}>
      <div ref={host} className={s.host} tabIndex={-1} />
      <span className={s.example}>예시로 보여 드려요</span>
      <div className={s.acts}>
        {onSkip && !ended ? <button type="button" className={s.skip} onClick={() => onSkip(sceneRef.current)} data-testid={`flow-${kind}-skip`}>건너뛰기</button> : null}
        {ended ? <Link href={cta.href} className={s.cta} data-testid={`flow-${kind}-cta`}>{cta.label}</Link> : null}
      </div>
    </div>
  )
}
