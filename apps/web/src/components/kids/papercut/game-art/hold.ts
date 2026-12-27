// apps/web/src/components/kids/papercut/game-art/hold.ts
// 장면 붙잡기(r5 §1) — 한 장면이 떠날 때 그 모습을 그대로 베껴 같은 자리에 남겨 두고,
// 다음 장면의 그림이 다 풀린(decode) 뒤 한 프레임에 걷어 낸다. 그 사이 단색 바탕·빈 화면이 화면에 나오지 않는다.
// 4회차 녹화: 홈→바다 청록 단색 4프레임, 섬→고르기·마침 시작 크림 빈 화면, 시작 단추 뒤 빈 그루터기 0.2~0.3초.
// 떠나는 DOM 을 베끼지 않고 그대로 다시 붙인다(베낀 그림은 다시 풀어 그리느라 비어 보였다). 장면 층(WebGL 캔버스)은 곧 지워지므로,
// 캔버스마다 등록한 찍개(그리기 → 2D 캔버스로 복사)로 같은 프레임 그림을 옆에 둔다.
// 핍 이어 걷기: 베낀 장면의 핍 자리에서 새 장면의 핍 자리로 같은 핍이 옮겨 가 보이게(FLIP) — 핍이 0 마리·두 마리인 프레임이 없다.
'use client'
import { useLayoutEffect, type RefObject } from 'react'

/** 캔버스 → 지금 그림을 2D 캔버스로 찍는 함수(PixiStage 가 등록) */
const snappers = new WeakMap<HTMLCanvasElement, () => HTMLCanvasElement | null>()
export function registerSnapshot(canvas: HTMLCanvasElement, snap: () => HTMLCanvasElement | null): () => void {
  snappers.set(canvas, snap)
  return () => { if (snappers.get(canvas) === snap) snappers.delete(canvas) }
}

type Held = { el: HTMLElement; source: HTMLElement; pip: DOMRect | null; cast: Partial<Record<CastKind, DOMRect>>; timer: number; born: number }
let held: Held | null = null
/** 그림 풀기를 이만큼까지만 기다린다 */
const DECODE_MAX_MS = 700
const DECODE_BIG_MAX_MS = 2000
/** 새 핍이 설 때까지 더 붙잡는 상한 */
const PIP_WAIT_MAX_MS = 600
/** 선 핍의 그림을 풀기 기다리는 상한 */
const PIP_IMG_MAX_MS = 200
/** 걷기 전 두 프레임(느린 기기에서 한 프레임 100ms 로 잡는다) */
const RELEASE_FRAMES_MS = 200
/**
 * 걷기 쪽이 기다릴 수 있는 시간을 다 더한 것 — 그림 풀기(큰 바탕 그림 상한) → 새 핍 서기 → 핍 그림 → 두 프레임.
 * 붙잡기 상한은 이 값에서 끌어낸다(r10: 예전 2900ms 는 이 합 ≈2830ms 와 70ms 차이라, 새 장면을 그리는 일이 길면 상한이 먼저 와
 * 옮김 없이 떨어졌다 — r9 모션 채점 · 실측 느린 그림 4회 중 1회 「붙잡기 3 · 걷힘 2」).
 */
export const RELEASE_WAIT_MAX_MS = DECODE_BIG_MAX_MS + PIP_WAIT_MAX_MS + PIP_IMG_MAX_MS + RELEASE_FRAMES_MS
/** 상한 여유 — 기다림 합 위에 더 둔다(느린 기기에서 rAF·타이머가 늦는 몫) */
export const HOLD_MARGIN_MS = 800
/**
 * 붙잡기 상한. 두 번 건다: 떠날 때(다음 장면이 오지 않으면 — 앱 밖으로 나갈 때)와, 새 장면이 서서 걷기 기다림을 시작할 때
 * 그 순간부터 다시(새 장면을 그리는 데 걸린 시간이 기다림 몫을 깎지 않게).
 */
export const HOLD_MAX_MS = RELEASE_WAIT_MAX_MS + HOLD_MARGIN_MS

/** 측정용(값만) — 마지막 걷기의 기다림 나눔: 그림 풀기 · 새 핍 · 늦은 바탕 그림 수 · 상한으로 떨어진 수 */
type HoldStats = { held: number; released: number; lastMs: number; flips: number; birdFlips?: number; dropped?: number; waits?: { decodeMs: number; pipMs: number; late: number }; lateIn?: number; regated?: number; fresh?: number }
declare global { interface Window { __pcHold?: HoldStats } }
function stats(): HoldStats | null {
  if (typeof window === 'undefined') return null
  return (window.__pcHold ??= { held: 0, released: 0, lastMs: 0, flips: 0 })
}

function reduced(): boolean {
  return typeof window !== 'undefined' && (['true', 'on'].includes(document.documentElement.dataset.reducedMotion ?? '') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true)
}

/** 화면에 보이는 가장 큰 핍(DOM 그림) 상자 */
function biggestPip(root: ParentNode): Element | null {
  return biggest(root, 'PipFigure')
}

/** 이어 옮기는 인물: 핍 · 나팔새 — 앞 장면 자리에서 새 장면 자리로 옮겨 가 보인다.
 *  나팔새는 r7 에서 핍과 같은 때(걷는 프레임)에 옮김을 걸어 새 장면 첫 프레임에 이미 끝 자리에 있다가 가운데로 돌아가 2배로 커진 채 날아가고,
 *  도착 뒤 서는 움직임(.pc-stand)에 눌려 있다가 툭 섰다(r7 독립 모션 채점 「두 번 순간 이동」). r8: 새 장면이 서는 그 레이아웃 효과에서
 *  (첫 그리기 전, 붙잡기를 걷기 전) 시작 자리에 멈춘 옮김을 걸고 걷는 프레임에 흘린다 · 크기는 너비 비율로 0.75~1.33 · 서는 움직임은 끝 상태로. */
const CAST = ['PipFigure', 'HornBird'] as const
type CastKind = (typeof CAST)[number]

function biggest(root: ParentNode, kind: CastKind): Element | null {
  let best: Element | null = null
  let area = 0
  for (const el of root.querySelectorAll(`[data-papercut-art="${kind}"]`)) {
    const r = el.getBoundingClientRect()
    const a = r.width * r.height
    if (a > area && r.width > 8 && !el.closest('.gm-warm') && getComputedStyle(el).visibility !== 'hidden') { area = a; best = el }
  }
  return best
}

let styled = false
function ensureHeldStyle() {
  if (styled || typeof document === 'undefined') return
  styled = true
  const st = document.createElement('style')
  st.dataset.pcHold = 'true'
  // 떼었다 다시 붙인 요소는 CSS 움직임이 처음부터 다시 돈다(등장 움직임 — 홈 층이 아래서 올라오며 크림 바탕이 드러났다).
  // 음수 지연 = 이미 한참 지난 것으로(한 번 움직임은 끝 상태 · 되풀이는 어느 한 때) · 전환은 끈다
  // r9: 붙잡는 동안에도 되풀이 움직임은 돈다(animation-play-state) — 「듣는 중 멈춤」 같은 앞 장면의 멈춤 줄이 남아 누른 뒤 0.3~0.9초 굳어 보였다(r8 모션 채점)
  st.textContent = '[data-pc-held],[data-pc-held] *{animation-delay:-60s!important;animation-play-state:running!important;transition:none!important}'
  // 붙잡은 장면은 거의 불투명(0.999)하게 둔다 — 완전히 불투명하면 크롬이 그 밑에 가려진 새 장면의 타일을 그리지(래스터) 않고 미뤄,
  // 걷는 순간 큰 그림을 한꺼번에 그리느라 화면이 0.2초 남짓 멈췄다(r8 모션 채점: 마침 들어가기 큰 핍 다음 프레임이 217~230ms 뒤 끝 자리).
  st.textContent += '[data-pc-held="true"]{opacity:.999!important}'
  document.head.appendChild(st)
}

function drop(h: Held) {
  window.clearTimeout(h.timer)
  // 실제로 붙잡힌(마이크로태스크에서 다시 붙인) 요소만 뗀다. 붙잡기 전(같은 커밋 안)에 버려진 붙잡기의 요소는 아직 React 가 그리는
  // 살아 있는 장면이다 — 개발 모드 효과 재실행(정리 → 다시 실행)에서 다음 holdLeaving 이 이것을 떼어 코스 시작 화면이 통째로 비었다(19차 걷기).
  if (h.el.dataset.pcHeld) h.el.remove()
  if (h.source.dataset.pcHeld) h.source.remove()
  if (held === h) held = null
}

/** 상한에 걸려 떨어짐(옮김 없이) — 측정에 센다 */
function timeUp(h: Held) {
  if (held === h) { const s = stats(); if (s) s.dropped = (s.dropped ?? 0) + 1 }
  drop(h)
}

/** 베낀 장면은 읽기·찾기에서 빠진다(같은 이름의 단추·검사 표식이 둘이 되지 않게) */
const STRIP = ['id', 'data-testid', 'aria-label', 'aria-current', 'role', 'href', 'data-art-scene', 'data-papercut-screen', 'data-map-view', 'data-control']

/**
 * 떠나는 장면을 붙잡는다 — 레이아웃 효과 정리(DOM 이 아직 붙어 있을 때)에서 부른다.
 * 베끼지 않고 떠나는 그 DOM 을 그대로 다시 붙인다(r5 독립 채점 후속): cloneNode 로 베낀 그림(img)은 새 요소라 크롬이
 * 큰 그림을 다시 풀어 그리는 0.4~0.5초 동안 비어 그려졌다(flow 6.2s 홈 → 크림 바탕에 꼬리표만). 원래 요소는 이미 풀린
 * 그림·진행 중인 움직임을 그대로 가진다. React 는 이 정리가 끝난 뒤 그 요소를 떼어 내므로, 같은 커밋이 끝난 직후(마이크로태스크)
 * 떨어졌는지 보고 같은 자리에 고정 위치로 다시 붙인다. 떨어지지 않았으면(개발 모드 효과 재실행 등) 붙잡지 않는다.
 */
export function holdLeaving(el: HTMLElement | null): void {
  if (!el?.isConnected || typeof window === 'undefined') return
  const rect = el.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return
  // 바깥 장면과 안쪽 장면이 함께 떠나면(바깥이 먼저 불린다) 바깥 붙잡기를 지킨다
  if (held && held.source !== el && held.source.contains(el) && performance.now() - held.born < 50) return
  if (held) drop(held)
  const pipEl = biggestPip(el)
  // 장면 층(WebGL 캔버스)은 곧 장면 층 정리가 지운다 — 지금 그림을 찍어 두었다가 캔버스 바로 뒤에 같은 모양으로 둔다
  const shots: { c: HTMLCanvasElement; copy: HTMLCanvasElement; parent: Node | null; next: Node | null }[] = []
  el.querySelectorAll('canvas').forEach(c => {
    const copy = snappers.get(c)?.() ?? null
    if (!copy) return
    copy.className = c.className
    copy.setAttribute('style', c.getAttribute('style') ?? '')
    shots.push({ c, copy, parent: c.parentNode, next: c.nextSibling })
  })
  // 붙일 곳은 커밋이 끝난 뒤 정한다: 위 조상 가운데 같은 커밋에 함께 떠난 것(시작 → 고르기: 활동 틀이 갈아 끼워진다 — r5 독립 채점 모션)을
  // 건너뛰고, 아직 붙어 있는 가장 가까운 조상(최대 종이 공예 뿌리 .pc-root)에 붙인다. 떠난 조상은 상자 없는 껍데기(display: contents)로
  // 다시 세워 조상에 기댄 모양 규칙이 그대로 맞게 한다.
  const ancestors: HTMLElement[] = []
  for (let p = el.parentElement; p; p = p.parentElement) {
    ancestors.push(p)
    if (p.classList.contains('pc-root')) break
  }
  const cast: Partial<Record<CastKind, DOMRect>> = {}
  for (const k of CAST) { const c = biggest(el, k); if (c) cast[k] = c.getBoundingClientRect() }
  const h: Held = { el, source: el, pip: pipEl ? pipEl.getBoundingClientRect() : null, cast, timer: 0, born: performance.now() }
  h.timer = window.setTimeout(() => timeUp(h), HOLD_MAX_MS)
  held = h
  queueMicrotask(() => {
    if (held !== h) return
    if (el.isConnected) {
      // 떠나지 않았다 — 붙잡지 않는다
      window.clearTimeout(h.timer)
      held = null
      return
    }
    const at = ancestors.findIndex(a => a.isConnected)
    const anchor = at >= 0 ? ancestors[at] : document.body
    let host: HTMLElement = anchor
    let top: HTMLElement | null = null
    for (const a of (at >= 0 ? ancestors.slice(0, at) : ancestors).reverse()) {
      const shell = a.cloneNode(false) as HTMLElement
      for (const n of STRIP) shell.removeAttribute(n)
      shell.removeAttribute('style')
      shell.style.display = 'contents'
      shell.setAttribute('aria-hidden', 'true')
      shell.setAttribute('inert', '')
      shell.dataset.pcHeld = 'shell'
      host.appendChild(shell)
      top ??= shell
      host = shell
    }
    h.el = top ?? el
    ensureHeldStyle()
    el.setAttribute('aria-hidden', 'true')
    el.setAttribute('inert', '')
    el.dataset.pcHeld = 'true'
    // 안쪽 id 와 SVG 그림 주소(image·use 의 href)는 남긴다 — 핍·나팔새·하트는 SVG <image href> 로 그려지고 clipPath·filter 는
    // url(#id) 로 걸려 있어, 지우면 붙잡은 장면에 그림이 통째로 안 그려졌다(r5 후속 녹화: 시작 → 고르기 빈 그루터기 0.25초).
    // 겹치는 id 는 붙잡는 동안(≤HOLD_MAX_MS)뿐이다. 지우는 href 는 링크(a)의 것이다.
    for (const n of [el, ...el.querySelectorAll('*')]) {
      const svgRef = n instanceof SVGElement && n.tagName.toLowerCase() !== 'a'
      for (const a of STRIP) if (!(a === 'id' && n !== el) && !(a === 'href' && svgRef)) n.removeAttribute(a)
    }
    // inset 을 먼저 비우고 left/top 을 쓴다 — 뒤에 inset: auto 를 쓰면 left/top 이 덮여 원래 흐름 자리(새 장면 아래, 화면 밖)로 밀렸다
    el.style.inset = 'auto'
    Object.assign(el.style, {
      position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
      margin: '0', zIndex: String(chromeBelow(anchor)), pointerEvents: 'none', translate: 'none', transform: 'none',
    })
    // 장면 층 정리가 이미 캔버스를 뗐으면(같은 커밋 끝에 정리가 먼저 돌 수 있다) 원래 자리에 넣는다
    for (const { c, copy, parent, next } of shots) {
      if (c.parentNode) c.after(copy)
      else if (parent) parent.insertBefore(copy, next && next.parentNode === parent ? next : null)
    }
    host.appendChild(el)
    const s = stats()
    if (s) s.held++
  })
}

/**
 * 붙잡은 장면의 쌓임 순서 — 붙일 곳에 그대로 남는 윗줄(코스 머리의 하트·발자국 띠 등 header)이 있으면 그 바로 아래에 둔다.
 * 맨 위에 두면 남아 있는 하트 띠까지 덮여 시작 → 고르기 동안 0.4초쯤 띠가 빠졌다(r5 후속 프레임).
 */
function chromeBelow(anchor: HTMLElement): number {
  let z = Infinity
  for (const c of anchor.querySelectorAll<HTMLElement>(':scope > header')) {
    const v = Number.parseInt(getComputedStyle(c).zIndex, 10)
    if (Number.isFinite(v)) z = Math.min(z, v)
  }
  return Number.isFinite(z) ? Math.max(1, z - 1) : 2147483000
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
  // r10: 상한을 지금부터 다시 건다 — 새 장면을 그리는 데 걸린 시간(느린 기기·큰 장면 0.3~1.3초)이 걷기 기다림 몫을 깎지 않게
  window.clearTimeout(h.timer)
  h.timer = window.setTimeout(() => timeUp(h), HOLD_MAX_MS)
  const t0 = performance.now()
  // 나팔새는 지금(첫 그리기 전) 시작 자리에 멈춰 둔다 — 걷는 프레임에 걸면 그 전 한두 프레임 끝 자리가 먼저 보였다(r7)
  const bird = carryBird(h, el)
  // 새 장면의 그림은 그 요소 자체로 풀고(따로 만든 Image 로 풀면 화면의 그 요소는 크롬이 나중에 풀어 그려 0.3초 남짓 비었다 — r5 후속 녹화),
  // 동기 그리기로 바꿔 걷는 프레임에 이미 그려져 있게 한다
  const imgs = [...el.querySelectorAll('img')]
  for (const i of imgs) if (i.decoding !== 'sync') i.decoding = 'sync'
  const urls = imageUrls(el).filter(u => !imgs.some(i => (i.currentSrc || i.src) === u))
  const decode = Promise.all([
    ...imgs.map(i => i.decode().catch(() => undefined)),
    ...urls.map(u => { const i = new Image(); i.src = u; return i.decode().catch(() => undefined) }),
  ])
  const cap = new Promise(res => window.setTimeout(res, DECODE_MAX_MS))
  // 화면을 덮는 바탕 그림(화면의 30% 이상)은 2초까지 더 기다린다 — 그림 응답이 늦으면 0.7초 상한에 걸려 바탕 없는 크림 화면이
  // 0.3~1.4초 보였다(r7 흐름 녹화 마침 화면 들어가기). 앞 장면을 조금 더 붙잡는 편이 빈 화면보다 낫다.
  const area = window.innerWidth * window.innerHeight
  const big = imgs.filter(i => { const r = i.getBoundingClientRect(); return r.width * r.height >= area * 0.3 })
  // 걷기를 시작할 때 아직 받지 못한 큰 그림 — 걷는 사이에 도착하면 「막 도착한 그림」이다(아래 freshGate)
  const unready = big.filter(i => !i.complete || i.naturalWidth === 0)
  const bigReady = Promise.race([Promise.all(big.map(i => i.decode().catch(() => undefined))), new Promise(res => window.setTimeout(res, DECODE_BIG_MAX_MS))])
  // 붙잡은 장면에 핍이 있었으면 새 장면에 핍이 실제로 설 때까지(최대 0.6초) 더 붙잡는다 — 새 장면의 핍·보기는 한 박자 늦게 붙어
  // 그 사이 핍 없는 빈 그루터기가 0.2초 남짓 보였다(r5 독립 채점 모션 · 시작 → 고르기). 선 핍의 그림도 풀고 걷는다.
  const pipReady = (): Promise<unknown> => new Promise(res => {
    if (!h.pip) { res(undefined); return }
    const t0 = performance.now()
    // 새 핍이 등장 움직임으로 아직 투명하면(조상까지 곱한 불투명도 < 0.9) 선 것으로 치지 않는다 — r6 프레임: 바꿔 끼우는 한두 프레임(30~50ms) 핍이 0 마리
    const shown = (p: Element) => { let o = 1; for (let e: Element | null = p; e && e !== el.parentElement; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity) || 0; return o >= 0.9 && p.getBoundingClientRect().height > 8 }
    const tick = () => {
      const p = biggestPip(el)
      if (p && shown(p)) { void Promise.race([Promise.all([...p.querySelectorAll('img')].map(i => i.decode().catch(() => undefined))), new Promise(r => window.setTimeout(r, PIP_IMG_MAX_MS))]).then(res); return }
      if (performance.now() - t0 > PIP_WAIT_MAX_MS) { res(undefined); return }
      requestAnimationFrame(tick)
    }
    tick()
  })
  let decodeMs = 0
  void Promise.all([Promise.race([decode, cap]), bigReady]).then(() => { decodeMs = performance.now() - t0 }).then(pipReady).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      // r10 — 상한까지 오지 않은 큰 바탕 그림(느린 응답): 지금 걷으면 그 그림이 옮기는 도중에 도착해 큰 그림을 그리느라 합성기가 0.2초
      // 멈췄고, 그 사이 옮김 시계가 흘러 핍이 끝 자리로 뛰었다(r9 모션 채점 느린 그림 2/2). 늦은 그림은 풀릴 때까지 숨겨 두고(그리기에서 빠진다),
      // 풀린 뒤 살짝 나타나게 하며, 그 순간 돌고 있는 옮김은 두 프레임 멈췄다가(새 그림이 그려진 뒤) 이어 간다.
      const late = big.filter(i => !i.complete || i.naturalWidth === 0)
      const flips: Animation[] = []
      if (bird) flips.push(bird)
      // 나팔새 옮김은 붙잡기를 걷는 이 프레임에 흘린다(붙잡기가 이미 걷혔어도 멈춘 채 남지 않게)
      // r11 — 막 도착한 큰 바탕 그림(기다리는 동안 받음): 붙잡기를 걷는 프레임에 그 그림의 첫 래스터가 합성기를 0.2초 남짓 멈춰
      //   (rAF 는 고르게 돌아 stallSafe 가 못 본다) 옮김 시계가 그 사이 흘러 핍이 끝 자리로 뛰었다(r10 실측 몫 0.95 · 220px).
      const fresh = unready.filter(i => i.complete && i.naturalWidth > 0)
      const begin = (a: Animation) => (fresh.length && !reduced() ? freshGate(a, fresh) : stallSafe(a))
      if (fresh.length) { const sf = stats(); if (sf) sf.fresh = (sf.fresh ?? 0) + 1 }
      if (bird) begin(bird)
      lateIn(late, flips)
      const st0 = stats()
      if (st0) st0.waits = { decodeMs: Math.round(decodeMs), pipMs: Math.round(performance.now() - t0 - decodeMs), late: late.length }
      if (held !== h) return
      if (!reduced()) for (const kind of CAST) {
        if (kind === 'HornBird') continue
        const from = h.cast[kind]
        const found: Element | null = from ? biggest(el, kind) : null
        if (!from || !found) continue
        // 옮기는 것은 그 인물만 담은 가장 바깥 껍데기(자식이 하나뿐인 조상) — 마침 화면은 들어온 뒤 핍 자세 그림을 갈아 끼워,
        // 그림 요소 자체에 건 옮김이 3프레임 만에 끊기고 큰 핍이 제자리로 순간 이동했다(r6 그림 채점 flow 35.88s).
        const target = shellOf(found, el)
        const to = found.getBoundingClientRect()
        const dx = from.left + from.width / 2 - (to.left + to.width / 2)
        const dy = from.bottom - to.bottom
        const k = Math.max(0.5, Math.min(2, from.height / Math.max(1, to.height)))
        if (Math.hypot(dx, dy) <= 4 && Math.abs(k - 1) <= 0.04) continue
        // 껍데기의 제 모양 변환(위치 잡기 translate 등) 위에 옮김을 얹는다 — 덮어쓰면 끝나는 순간 제자리로 튄다
        const base = getComputedStyle(target).transform
        const own = base && base !== 'none' ? ` ${base}` : ''
        // 껍데기 기준점(아래 가운데)에서 늘리고 줄인다 — 핍 그림 바닥 = 껍데기 바닥으로 본다.
        // r9: 기준점은 요소 줄로 두고 키프레임은 transform·opacity 만 — transform-origin 을 키프레임에 넣으면 합성기가 돌리지 못하고
        // 메인 스레드 움직임이 되어, 새 장면이 화면에 실제로 나오기(래스터·활성화) 전에 시계가 흘러 첫 화면에 이미 끝 자리였다.
        // 합성기 움직임은 합성기가 실제로 시작한 때가 시작 시각이다.
        const wasOrigin = target.style.transformOrigin
        target.style.transformOrigin = '50% 100%'
        const anim = target.animate?.(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${k})${own}`, opacity: 1 }, { transform: own.trim() || 'none', opacity: 1 }],
          { duration: 420, easing: 'cubic-bezier(.2,.8,.25,1)' },
        )
        if (anim) {
          // 책 위로 날아가는 동안에만 핍 뒤의 낱말 그림을 누를 수 있게 한다.
          const pip = target.closest<HTMLElement>('.pb-pip')
          const previous = pip?.style.pointerEvents ?? ''
          if (pip) pip.style.pointerEvents = 'none'
          const back = () => {
            target.style.transformOrigin = wasOrigin
            if (pip) pip.style.pointerEvents = previous
          }
          anim.addEventListener('finish', back)
          anim.addEventListener('cancel', back)
        }
        else target.style.transformOrigin = wasOrigin
        if (anim) { begin(anim); flips.push(anim) }
        // 옮겨 가는 동안 인물은 보기 카드 위에 선다 — 앞 장면 핍 자리(그루터기 가운데)는 새 장면의 첫 카드 자리라, 카드 밑에서 빠져나오며
        // 한두 프레임 핍이 0 마리로 보였다(r6 프레임 start-player2). 인물을 담은 쌓임 칸(z-index 가 있는 조상)만 잠시 올린다.
        let stack: HTMLElement | null = null
        for (let e: HTMLElement | null = found.parentElement; e && e !== el; e = e.parentElement) {
          const cs = getComputedStyle(e)
          if (cs.position !== 'static' && cs.zIndex !== 'auto') { stack = e; break }
        }
        if (stack && anim) {
          const was = stack.style.zIndex
          stack.style.zIndex = '40'
          const back = () => { stack!.style.zIndex = was }
          anim.addEventListener('finish', back)
          anim.addEventListener('cancel', back)
        }
        const st = stats()
        if (st) st.flips++
      }
      const s = stats()
      if (s) { s.released++; s.lastMs = Math.round(performance.now() - h.born) }
      drop(h)
    }))
  })
}

/** 막 도착한 큰 그림의 첫 래스터 몫 — 실측 합성기 멈춤 239ms(r10 느린 그림) */
const FRESH_RASTER_MS = 260

/**
 * 막 도착한 큰 그림 뒤 옮김(r11): 시작 모습에 멈춰 두고, 그 그림이 풀린 뒤(decode) 두 프레임 + 래스터 몫을 기다린 다음 옮김 시계를
 * 시작한다(stallSafe — 그 뒤 rAF 공백도 되감는다). 그동안 핍은 앞 장면 자리에 그대로 서 있다(뛰지 않는다).
 */
function freshGate(anim: Animation, imgs: HTMLImageElement[]): void {
  anim.pause()
  const token = {}
  watching.set(anim, token)
  void Promise.all(imgs.map(i => i.decode().catch(() => undefined))).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.setTimeout(() => { if (watching.get(anim) === token && anim.playState === 'paused') stallSafe(anim) }, FRESH_RASTER_MS)
    }))
  })
}

/** 늦게 온 바탕 그림이 나타나는 시간 */
const LATE_FADE_MS = 240

/**
 * 늦은 바탕 그림(r10) — 걷는 순간 아직 받지 못한 큰 그림은 숨겨 두고 동기 그리기를 푼다. 그림이 풀리면(decode) 그 프레임에 돌고 있는
 * 옮김을 멈추고, 다음 프레임에 그림을 보이며 살짝 나타나게 한 뒤 옮김을 두 프레임 뒤 이어 간다(stallSafe) — 새 그림을 처음 그리는 멈춤
 * 동안 옮김 시계가 흐르지 않는다. 다 옮긴 뒤 도착하면 멈출 것이 없다(핍은 이미 제자리).
 */
function lateIn(imgs: HTMLImageElement[], flips: Animation[]): void {
  if (!imgs.length) return
  const s = stats()
  if (s) s.lateIn = (s.lateIn ?? 0) + imgs.length
  for (const i of imgs) {
    i.decoding = 'async'
    const was = i.style.visibility
    i.style.visibility = 'hidden'
    void i.decode().catch(() => undefined).then(() => {
      const live = flips.filter(a => a.playState === 'running')
      for (const a of live) a.pause()
      if (live.length) { const st = stats(); if (st) st.regated = (st.regated ?? 0) + 1 }
      requestAnimationFrame(() => {
        i.style.visibility = was
        if (!reduced()) i.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: LATE_FADE_MS, easing: 'ease-out' })
        for (const a of live) stallSafe(a)
      })
    })
  }
}

/** 옮기는 껍데기: 그 인물만 담은 가장 바깥 조상(자식이 하나뿐인 조상) */
function shellOf(found: Element, root: HTMLElement): HTMLElement {
  let target = found as HTMLElement
  while (target.parentElement && target.parentElement !== root && target.parentElement.childElementCount === 1) target = target.parentElement
  return target
}

/**
 * 나팔새 이어 옮기기(r8) — 새 장면이 서는 레이아웃 효과 안(첫 그리기 전)에서 부른다. 앞 장면 새 자리에서 시작하는 옮김을 걸고 시작 모습에 멈춰 둔다.
 * 위치·크기는 낱개 변환 속성(translate · scale)으로 건다 — transform 에 얹으면 그 순간의 서는 움직임(rotateX 로 눌린 모습)이 옮기는 내내 굳었다(r7 「눌림」).
 * 서는 움직임(.pc-stand: 접힌 채 투명 → 섬)은 끝 상태로 보낸다 — 앞 장면에서 이미 서 있던 새가 다시 접혀 나타나지 않는다.
 */
function carryBird(h: Held, el: HTMLElement): Animation | null {
  const from = h.cast.HornBird
  if (!from || reduced()) return null
  const found = biggest(el, 'HornBird')
  if (!found) return null
  const target = shellOf(found, el)
  for (const a of [target, ...target.querySelectorAll('*')].flatMap(n => n.getAnimations?.() ?? [])) {
    if ((a as CSSAnimation).animationName === 'pc-stand') a.finish()
  }
  const to = found.getBoundingClientRect()
  const dx = from.left + from.width / 2 - (to.left + to.width / 2)
  const dy = from.bottom - to.bottom
  const k = Math.max(0.75, Math.min(1.33, from.width / Math.max(1, to.width)))
  if (Math.hypot(dx, dy) <= 4 && Math.abs(k - 1) <= 0.04) return null
  const anim = target.animate?.(
    [{ translate: `${dx}px ${dy}px`, scale: `${k}` }, { translate: '0px 0px', scale: '1' }],
    { duration: 420, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' },
  )
  if (!anim) return null
  anim.pause()
  anim.currentTime = 0
  // 옮겨 가는 동안 새는 보기 카드 위에 선다(핍과 같은 까닭)
  let stack: HTMLElement | null = null
  for (let e: HTMLElement | null = target; e && e !== el; e = e.parentElement) {
    const cs = getComputedStyle(e)
    if (cs.position !== 'static' && cs.zIndex !== 'auto') { stack = e; break }
  }
  if (stack) {
    const was = stack.style.zIndex
    stack.style.zIndex = '40'
    const back = () => { stack!.style.zIndex = was }
    anim.addEventListener('finish', back)
    anim.addEventListener('cancel', back)
  }
  const st = stats()
  if (st) { st.flips++; st.birdFlips = (st.birdFlips ?? 0) + 1 }
  return anim
}

/**
 * 장면이 바뀐 직후 그리기가 멈추면(마침 화면: 오린 글자·보상 소리를 붙이는 0.2초 남짓 — r7 흐름 녹화 32.5s) 옮김 시계는 흐르는데 화면은 그대로라,
 * 멈춤이 풀릴 때 옮김이 이미 끝나 큰 핍이 작은 핍으로 한 번에 튀었다. 처음 0.5초 동안 프레임 사이가 50ms 를 넘으면 그만큼 옮김 시계를 되돌린다.
 */
const watching = new WeakMap<Animation, object>()
function stallSafe(anim: Animation): void {
  // 새 장면이 처음 그려지는 프레임은 바꿔 끼우기 멈춤(0.2~0.3초) 뒤에 온다 — 그동안 시계가 흐르면 첫 프레임에 이미 60% 옮겨 간 핍이 보였다
  // (r7 프레임 complete-enter). 시작 모습에 멈춰 두었다가 새 장면이 두 프레임 그려진 뒤 흘린다.
  anim.pause()
  // 같은 옮김에 다시 걸면(늦은 그림 — lateIn) 앞 감시는 그만둔다(두 감시가 같은 공백을 두 번 되감지 않게)
  const token = {}
  watching.set(anim, token)
  requestAnimationFrame(() => requestAnimationFrame(() => { if (anim.playState === 'paused' && watching.get(anim) === token) anim.play() }))
  let last = performance.now()
  const t0 = last
  const tick = (now: number) => {
    if (watching.get(anim) !== token) return
    if (anim.playState === 'paused') { last = now; requestAnimationFrame(tick); return }
    if (anim.playState !== 'running') return
    const gap = now - last
    last = now
    if (gap > 50 && typeof anim.currentTime === 'number') anim.currentTime = Math.max(0, anim.currentTime - (gap - 16))
    if (now - t0 < 500 + 400) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

/** 붙잡기를 거는 장면: 설 때 앞 장면을 걷고(그림이 풀린 뒤), 떠날 때 제 모습을 붙잡는다 */
export function useHoldScene(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = ref.current
    releaseHold(el)
    return () => holdLeaving(el)
  }, [ref])
}
