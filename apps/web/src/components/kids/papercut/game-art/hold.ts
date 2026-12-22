// apps/web/src/components/kids/papercut/game-art/hold.ts
// 장면 붙잡기(r5 §1) — 한 장면이 떠날 때 그 모습을 그대로 베껴 같은 자리에 남겨 두고,
// 다음 장면의 그림이 다 풀린(decode) 뒤 한 프레임에 걷어 낸다. 그 사이 단색 바탕·빈 화면이 화면에 나오지 않는다.
// 4회차 녹화: 홈→바다 청록 단색 4프레임, 섬→고르기·마침 시작 크림 빈 화면, 시작 단추 뒤 빈 그루터기 0.2~0.3초.
// 장면 층(WebGL 캔버스)은 DOM 베끼기로는 비어 나오므로, 캔버스마다 등록한 찍개(그리기 → 2D 캔버스로 복사)로 같은 프레임 그림을 넣는다.
// 핍 이어 걷기: 베낀 장면의 핍 자리에서 새 장면의 핍 자리로 같은 핍이 옮겨 가 보이게(FLIP) — 핍이 0 마리·두 마리인 프레임이 없다.
'use client'
import { useLayoutEffect, type RefObject } from 'react'

/** 캔버스 → 지금 그림을 2D 캔버스로 찍는 함수(PixiStage 가 등록) */
const snappers = new WeakMap<HTMLCanvasElement, () => HTMLCanvasElement | null>()
export function registerSnapshot(canvas: HTMLCanvasElement, snap: () => HTMLCanvasElement | null): () => void {
  snappers.set(canvas, snap)
  return () => { if (snappers.get(canvas) === snap) snappers.delete(canvas) }
}

type Held = { el: HTMLElement; source: HTMLElement; pip: DOMRect | null; timer: number; born: number }
let held: Held | null = null
/** 다음 장면이 오지 않아도 이만큼 뒤에는 걷는다(앱 밖으로 나갈 때) */
const HOLD_MAX_MS = 900
/** 그림 풀기를 이만큼까지만 기다린다 */
const DECODE_MAX_MS = 700

declare global { interface Window { __pcHold?: { held: number; released: number; lastMs: number; flips: number } } }
function stats() {
  if (typeof window === 'undefined') return null
  return (window.__pcHold ??= { held: 0, released: 0, lastMs: 0, flips: 0 })
}

function reduced(): boolean {
  return typeof window !== 'undefined' && (document.documentElement.dataset.reducedMotion === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true)
}

/** 화면에 보이는 가장 큰 핍(DOM 그림) 상자 */
function biggestPip(root: ParentNode): Element | null {
  let best: Element | null = null
  let area = 0
  for (const el of root.querySelectorAll('[data-papercut-art="PipFigure"]')) {
    const r = el.getBoundingClientRect()
    const a = r.width * r.height
    if (a > area && r.width > 8 && !el.closest('.gm-warm') && getComputedStyle(el).visibility !== 'hidden') { area = a; best = el }
  }
  return best
}

function drop(h: Held) {
  window.clearTimeout(h.timer)
  h.el.remove()
  if (held === h) held = null
}

/**
 * 떠나는 장면을 붙잡는다 — 레이아웃 효과 정리(DOM 이 아직 붙어 있을 때)에서 부른다.
 * 베낀 장면은 원래 부모의 같은 자리(같은 선택자가 맞는다)에 고정 위치로 남고, 누름·읽기에서 빠진다.
 */
export function holdLeaving(el: HTMLElement | null): void {
  if (!el?.isConnected || typeof window === 'undefined') return
  const rect = el.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return
  // 바깥 장면과 안쪽 장면이 함께 떠나면(바깥이 먼저 불린다) 바깥 베낌을 지킨다
  if (held && held.source !== el && held.source.contains(el) && performance.now() - held.born < 50) return
  if (held) drop(held)
  const pipEl = biggestPip(el)
  const clone = el.cloneNode(true) as HTMLElement
  // 캔버스(장면 층)는 지금 그림을 찍어 넣는다
  const from = el.querySelectorAll('canvas')
  const to = clone.querySelectorAll('canvas')
  from.forEach((c, i) => {
    const copy = snappers.get(c)?.() ?? null
    const target = to[i]
    if (!target) return
    if (copy) {
      copy.className = target.className
      copy.setAttribute('style', target.getAttribute('style') ?? '')
      target.replaceWith(copy)
    } else target.remove()
  })
  clone.setAttribute('aria-hidden', 'true')
  clone.setAttribute('inert', '')
  clone.removeAttribute('id')
  clone.dataset.pcHeld = 'true'
  // 베낀 장면은 읽기·찾기에서 빠진다(같은 이름의 단추·검사 표식이 둘이 되지 않게)
  const STRIP = ['id', 'data-testid', 'aria-label', 'aria-current', 'role', 'href', 'data-art-scene', 'data-papercut-screen', 'data-map-view', 'data-control']
  for (const n of [clone, ...clone.querySelectorAll('*')]) for (const a of STRIP) n.removeAttribute(a)
  Object.assign(clone.style, {
    position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    margin: '0', zIndex: '2147483000', pointerEvents: 'none', translate: 'none', transform: 'none', inset: 'auto',
  })
  ;(el.parentElement ?? document.body).appendChild(clone)
  const h: Held = { el: clone, source: el, pip: pipEl ? pipEl.getBoundingClientRect() : null, timer: 0, born: performance.now() }
  h.timer = window.setTimeout(() => drop(h), HOLD_MAX_MS)
  held = h
  const s = stats()
  if (s) s.held++
}

/** 장면 안 그림 주소(img · svg image · 배경 그림 변수 없이 보이는 것만) */
function imageUrls(root: HTMLElement): string[] {
  const urls = new Set<string>()
  root.querySelectorAll('img').forEach(i => { if (i.currentSrc || i.src) urls.add(i.currentSrc || i.src) })
  root.querySelectorAll('image').forEach(i => {
    if (i.getAttribute('visibility') === 'hidden') return
    const u = i.getAttribute('href') ?? i.getAttribute('xlink:href')
    if (u) urls.add(u)
  })
  return [...urls]
}

/**
 * 새 장면이 섰다 — 그 장면의 그림이 다 풀리면(최대 0.7초) 두 프레임 뒤 붙잡은 장면을 걷는다.
 * 붙잡은 장면에 핍이 있었고 새 장면에도 핍이 있으면, 새 핍이 앞 핍 자리에서 제자리로 옮겨 온다.
 */
export function releaseHold(el: HTMLElement | null): void {
  const h = held
  if (!h || !el || typeof window === 'undefined') return
  const urls = imageUrls(el)
  const decode = Promise.all(urls.map(u => { const i = new Image(); i.src = u; return i.decode().catch(() => undefined) }))
  const cap = new Promise(res => window.setTimeout(res, DECODE_MAX_MS))
  void Promise.race([decode, cap]).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (held !== h) return
      const pipEl = h.pip && !reduced() ? biggestPip(el) : null
      if (pipEl && h.pip) {
        const to = pipEl.getBoundingClientRect()
        const dx = h.pip.left + h.pip.width / 2 - (to.left + to.width / 2)
        const dy = h.pip.bottom - to.bottom
        const k = Math.max(0.5, Math.min(2, h.pip.height / Math.max(1, to.height)))
        if (Math.hypot(dx, dy) > 4 || Math.abs(k - 1) > 0.04) {
          ;(pipEl as HTMLElement).animate?.(
            [{ transform: `translate(${dx}px, ${dy}px) scale(${k})`, transformOrigin: '50% 100%' }, { transform: 'none', transformOrigin: '50% 100%' }],
            { duration: 420, easing: 'cubic-bezier(.2,.8,.25,1)' },
          )
          const s = stats()
          if (s) s.flips++
        }
      }
      const s = stats()
      if (s) { s.released++; s.lastMs = Math.round(performance.now() - h.born) }
      drop(h)
    }))
  })
}

/** 붙잡기를 거는 장면: 설 때 앞 장면을 걷고(그림이 풀린 뒤), 떠날 때 제 모습을 붙잡는다 */
export function useHoldScene(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = ref.current
    releaseHold(el)
    return () => holdLeaving(el)
  }, [ref])
}
