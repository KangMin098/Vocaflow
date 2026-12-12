// apps/web/src/components/csat/goal/flow/scenes.ts
// 승인된 정답 장면(motion-ref/flow.html)의 그리기를 옮긴 것 — 장면 여섯의 「목표 상태」 를 만들고(build) 두 장면 사이를 보간해 canvas 한 장에 그린다(render).
// 정답의 비율 · 색 · 시간 계산을 그대로 두고, 합성 숫자 자리만 자료(FlowData)의 수로 바꿨다. 레이아웃은 응답지 수 · 문항 수 · 꼭지 수에 맞춰 계산한다.
import type { FlowData } from './types'

export const SCENE_NAMES = ['응답', '능력', '안정', '먼저', '교재', '길'] as const
export const N = SCENE_NAMES.length
export const HOLD = 2100
export const MOVE = 1500

const INK = [20, 22, 27], ACC = [90, 51, 200]
const TC = { ink: '#14161B', sec: '#666C77', acc: 'rgb(90,51,200)', soft: '#9BA1AB' } as const
type TColor = keyof typeof TC

export interface Txt { k: string; s: string; x: number; y: number; size: number; w: number; al: CanvasTextAlign; c: TColor; ls?: number; after?: { s: string; size: number; w: number; ls?: number }; dx?: number }
export interface Dot { x: number; y: number; r: number; a: number; acc: number }
export interface Box { x: number; y: number; w: number; h: number; a: number; acc: number; rad: number; fill?: number }
export interface Scene { p: Dot[]; seg: Box[]; cells: Box[]; tx: Txt[]; legend: number; stem?: number; ghost?: number }
export interface Particle { t: number; a: number; k: number; s: number; q: number; ok: boolean; d: number; bend: number }
export interface Built { scenes: Scene[]; P: Particle[]; L: { m: number; top: number; bs: number; xA: number; routeTop: number; ls: number; ghost: Box | null; ghostLabel: Txt | null }; W: number; H: number }
export type Measure = (t: { s: string; size: number; w: number; ls?: number }) => number

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
function rng(s: number) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

/** 점 하나 = 푼 문항 하나. 같은 칸 · 같은 회차 안에서는 맞은 것 먼저(정답 장면과 같은 줄 모양). 시간 흔들림은 고정 씨앗. */
export function particlesOf(data: FlowData): Particle[] {
  const T = data.sheets.length
  const P: Particle[] = []
  const stack = new Array(data.cells.length).fill(0)
  for (let t = 0; t < T; t++) {
    const mine = data.points.filter((p) => p.sheet === t)
    const byCell = new Map<number, typeof mine>()
    for (const p of mine) { const l = byCell.get(p.cell) ?? []; l.push(p); byCell.set(p.cell, l) }
    const kOf = new Map<(typeof mine)[number], number>()
    for (const l of byCell.values()) [...l].sort((x, y) => Number(y.ok) - Number(x.ok) || x.item - y.item).forEach((p, k) => kOf.set(p, k))
    const list = mine.map((p, q) => ({ t, a: p.cell, k: kOf.get(p)!, s: 0, q, ok: p.ok, d: 0, bend: 0 }))
    for (let a = 0; a < data.cells.length; a++) list.filter((d) => d.a === a).sort((x, y) => x.k - y.k).forEach((d) => { d.s = stack[a]++ })
    P.push(...list)
  }
  const r = rng(99)
  P.forEach((d) => { d.d = r(); d.bend = (r() - 0.5) * 2 })
  return P
}

export function sayOf(data: FlowData): string[] {
  const gaps = data.cells.filter((c) => !c.stable).length
  const f = data.cells[data.first]
  const rows = rowsOf(data)
  const today = data.book?.lessons.find((l) => l.today)
  return [
    `${data.sheets.length}번의 응답지, ${data.points.length}문항`,
    `응답이 ${data.cells.length}개 능력으로 모입니다`,
    `안정된 자리 ${data.cells.length - gaps}, 남은 자리 ${gaps}`,
    `먼저 볼 자리: ${f.name}. ${rows.map((r, i) => `${data.sheets[i]} ${r.n}문항 중 ${r.c}개`).join(', ')}`,
    data.book ? `이 자리를 채우는 교재: ${data.book.label}.${today ? ` 오늘은 ${today.unitNo}단원 ${today.lessonNo}꼭지` : ''}` : `${f.name} 자리의 교재는 준비 중입니다`,
    `목표 ${data.targetGrade ?? ''}${data.targetGrade ? '등급' : ''}까지 남은 자리 ${gaps}`,
  ]
}

export function rowsOf(data: FlowData) {
  return data.sheets.map((_, t) => {
    const mine = data.points.filter((p) => p.sheet === t && p.cell === data.first)
    return { c: mine.filter((p) => p.ok).length, n: mine.length }
  })
}

export function build(data: FlowData, W: number, H: number, measure: Measure): Built {
  const P = particlesOf(data)
  const C = data.cells.length, T = data.sheets.length
  const GAPS = data.cells.map((c, i) => (c.stable ? -1 : i)).filter((i) => i >= 0)
  const FIRST = data.first
  const m = clamp(Math.min(W, H) * 0.07, 22, 72)
  const bs = clamp(Math.min(W, H * 1.2) * 0.13, 54, 128)
  const ls = clamp(Math.min(W, H) * 0.02, 13, 19)
  const top = m + bs * 1.05, areaH = H - top - m, land = W > H * 1.15
  const pitch = (W - 2 * m) / C, segPad = Math.max(1.5, pitch * 0.04)
  const base = top + areaH * 0.9
  const sx = (a: number) => m + pitch * a + segPad, sw = pitch - 2 * segPad, xA = m + pitch * (FIRST + 0.5)
  const routeTop = top + bs * 0.18
  const S: Scene[] = []
  const head = (big: string, noun: string): Txt[] => [
    { k: 'big' + big, s: big, x: m, y: m + bs * 0.8, size: bs, w: 700, al: 'left', c: 'ink', ls: -0.045 },
    { k: 'noun' + noun, s: noun, x: m, after: { s: big, size: bs, w: 700, ls: -0.045 }, dx: bs * 0.14, y: m + bs * 0.8, size: clamp(bs * 0.3, 18, 36), w: 700, al: 'left', c: 'ink' },
  ]
  const hiddenAt = (d: Particle): Dot => ({ x: d.a >= 0 ? m + pitch * (d.a + 0.5) : W / 2, y: routeTop + 3, r: 1, a: 0, acc: 0 })
  const L0 = data.book?.lessons.length ?? 0
  const cellsHidden = (): Box[] => [...Array(L0)].map(() => ({ x: xA, y: routeTop + 8, w: 1, h: 1, a: 0, acc: 0, rad: 1 }))
  const seg = (y: number, h: number, a: number, mode: 's2' | 's3' | 's5'): Box[] => [...Array(C)].map((_, i) => {
    const gap = GAPS.includes(i)
    let fill = gap ? 0 : 1, acc = 0
    if (i === FIRST) { if (mode === 's2' || mode === 's5') acc = 1; if (mode === 's3') { fill = 1; acc = 1 } }
    return { x: sx(i), y, w: sw, h, a, fill, acc, rad: Math.min(h > 12 ? 5 : 3, h / 2) }
  })
  const inside = (t: Txt): Txt => {
    // 이름표가 화면 밖으로 나가지 않게(자료에 따라 칸이 가장자리에 올 수 있다)
    const w = measure(t), half = t.al === 'center' ? w / 2 : 0
    if (t.al === 'center') return { ...t, x: clamp(t.x, m + half, W - m - half) }
    if (t.al === 'left') return { ...t, x: Math.min(t.x, W - m - w) }
    return t
  }
  const noOverlap = (list: Txt[]): Txt[] => {
    // 이웃 칸 이름표가 겹치면 뒤의 것을 뺀다(먼저 볼 칸은 항상 남긴다)
    const out: Txt[] = []
    const box = (t: Txt) => { const w = measure(t); const x0 = t.al === 'center' ? t.x - w / 2 : t.al === 'right' ? t.x - w : t.x; return [x0 - ls * 0.6, x0 + w + ls * 0.6] }
    for (const t of [...list].sort((a, b) => (b.c === 'acc' ? 1 : 0) - (a.c === 'acc' ? 1 : 0))) {
      const [a0, a1] = box(t)
      if (out.every((o) => { const [b0, b1] = box(o); return a1 <= b0 || a0 >= b1 })) out.push(t)
    }
    return out
  }

  // --- 0 응답지
  {
    const counts = data.sheets.map((_, t) => P.filter((d) => d.t === t).length)
    const rows = Math.max(5, Math.ceil(Math.max(...counts) / 9))
    const g = land ? m : clamp(areaH * 0.07, 26, 48), labH = ls * 2
    const cell = land ? Math.min((W - 2 * m - (T - 1) * g) / (9 * T), (areaH - labH) / (rows + 0.2)) : Math.min((W - 2 * m) / 9, (areaH - T * labH - (T - 1) * g) / (T * rows + 0.2))
    const bw = cell * 9, bh = cell * rows
    const total = T * bw + (T - 1) * g
    const ox = (t: number) => (land ? (W - total) / 2 + t * (bw + g) : (W - bw) / 2)
    const oy = (t: number) => (land ? top + labH + (areaH - labH - bh) / 2 : top + labH + (areaH - (T * bh + T * labH + (T - 1) * g)) / 2 + t * (bh + labH + g))
    const p = P.map((d) => ({ x: ox(d.t) + cell * ((d.q % 9) + 0.5), y: oy(d.t) + cell * (Math.floor(d.q / 9) + 0.5), r: cell * 0.3, a: 1, acc: 0 }))
    S.push({ p, seg: seg(base - 3, 6, 0, 's2'), cells: cellsHidden(), tx: [...head(String(P.length), '문항'), ...data.sheets.map((s, t): Txt => ({ k: 't' + t, s, x: ox(t), y: oy(t) - ls * 0.9, size: ls, w: 500, al: 'left', c: 'sec' }))], legend: 1 })
  }
  // --- 1 능력별 / 2 안정
  const tall = Math.max(1, ...data.cells.map((_, a) => P.filter((d) => d.a === a).length))
  const d = Math.min(pitch * 0.6, (areaH * 0.78) / (tall + 0.45 * (T - 1) + 2.05))
  const py = (dd: { s: number; t: number }) => base - 10 - d * (dd.s + 0.5) - d * 0.45 * dd.t
  const fade = (k: number) => ({ ...S[0].p[k], a: 0 })
  S.push({ p: P.map((dd, k) => (dd.a < 0 ? fade(k) : { x: m + pitch * (dd.a + 0.5), y: py(dd), r: d * 0.38, a: 1, acc: 0 })), seg: seg(base - 3, 6, 0, 's2'), cells: cellsHidden(), tx: head(String(C), '능력'), legend: 1 })
  const firstCount = P.filter((dd) => dd.a === FIRST).length
  S.push({
    p: P.map((dd, k) => (dd.a < 0 ? fade(k) : GAPS.includes(dd.a) ? { x: m + pitch * (dd.a + 0.5), y: py(dd), r: d * 0.38, a: 1, acc: dd.a === FIRST ? 1 : 0 } : { x: m + pitch * (dd.a + 0.5), y: base, r: d * 0.1, a: 0, acc: 0 })),
    seg: seg(base - 3, 6, 1, 's2'), cells: cellsHidden(),
    tx: [...head(String(GAPS.length), '자리 남음'), inside({ k: 'first', s: '먼저', x: xA, y: py({ s: firstCount, t: T - 1 }) - d * 0.9 - ls * 0.3, size: ls, w: 700, al: 'center', c: 'acc' }),
      ...noOverlap(GAPS.map((g): Txt => inside({ k: 'gn' + g, s: data.cells[g].name, x: m + pitch * (g + 0.5), y: base + ls * 2, size: ls, w: g === FIRST ? 700 : 500, al: 'center', c: g === FIRST ? 'acc' : 'sec' })))],
    legend: 1,
  })
  // --- 3 먼저
  const rows = rowsOf(data)
  const maxK = Math.max(1, ...rows.map((r) => r.n))
  let R = clamp(Math.min(W * 0.052, areaH * 0.085), 15, 46)
  R = Math.min(R, (W - 2 * m) / ((maxK - 1) * 2.7 + 2 + 1.4 + 2.3 * 1.75))
  if (T > 2) R = Math.min(R, (areaH * 0.3) / (T - 1) / 2.7)
  const sp = R * 2.7, numS = R * 2.3
  const marksW = (maxK - 1) * sp + 2 * R, total = marksW + R * 1.4 + numS * 1.75, fx = (W - total) / 2 + R
  const fy = data.sheets.map((_, t) => top + areaH * (T === 1 ? 0.57 : lerp(0.42, 0.72, t / (T - 1))))
  const numX = fx + marksW - R + R * 1.4
  S.push({
    p: P.map((dd) => (dd.a === FIRST ? { x: fx + sp * dd.k, y: fy[dd.t], r: R, a: 1, acc: 0 } : hiddenAt(dd))), seg: seg(routeTop, 6, 1, 's3'), cells: cellsHidden(), stem: 1,
    tx: [...head('', data.cells[FIRST].name),
      ...data.sheets.map((s, t): Txt => ({ k: 'r' + t, s, x: fx - R, y: fy[t] - R - ls, size: ls, w: 500, al: 'left', c: 'sec' })),
      ...rows.map((r, t): Txt => ({ k: 'n' + t, s: `${r.c}/${r.n}`, x: numX, y: fy[t] + numS * 0.36, size: numS, w: 700, al: 'left', c: t === T - 1 ? 'ink' : 'soft', ls: -0.03 }))],
    legend: 1,
  })
  // --- 4 교재
  const lessons = data.book?.lessons ?? []
  const units = [...new Set(lessons.map((l) => l.unitNo))]
  const uOf = (i: number) => units.indexOf(lessons[i].unitNo)
  const U = Math.max(1, units.length), Ln = Math.max(1, lessons.length)
  const gg = clamp(pitch * 0.35, 8, 30), cgap = clamp(pitch * 0.1, 3, 8)
  const cw = Math.min((W - 2 * m - (U - 1) * gg - (Ln - U) * cgap) / Ln, 70), ch = clamp(cw * 1.35, 34, 96)
  const tw = Ln * cw + (Ln - U) * cgap + (U - 1) * gg, tx0 = (W - tw) / 2, ty = top + areaH * 0.6
  const cellX = (i: number) => tx0 + i * cw + (i - uOf(i)) * cgap + uOf(i) * gg
  const dots = rows.reduce((n, r) => n + r.n, 0)
  const tr = ls * 0.4, trSp = ls * 1.1, trGap = ls * 0.7, trW = (dots - 1) * trSp + (T - 1) * trGap
  const trX = clamp(xA - trW / 2, m + tr, Math.max(m + tr, W - m - trW - ls * 7)), trY = routeTop + 34 + ls
  const before = rows.map((_, t) => rows.slice(0, t).reduce((n, r) => n + r.n, 0))
  const today = lessons.findIndex((l) => l.today)
  const cells4: Box[] = lessons.map((_, i) => ({ x: cellX(i), y: ty - ch / 2, w: cw, h: ch, a: 1, acc: i === today ? 1 : 0, rad: clamp(cw * 0.16, 3, 10) }))
  const firstOfUnit = lessons.map((l, i) => i).filter((i) => i === 0 || lessons[i].unitNo !== lessons[i - 1].unitNo)
  const todayUnit = today >= 0 ? lessons[today].unitNo : null
  const unitTx = noOverlap(firstOfUnit.map((i): Txt => ({ k: 'u' + lessons[i].unitNo, s: `${lessons[i].unitNo}단원`, x: cellX(i), y: ty + ch / 2 + ls * 1.8, size: ls, w: lessons[i].unitNo === todayUnit ? 700 : 500, al: 'left', c: lessons[i].unitNo === todayUnit ? 'ink' : 'sec' })))
  const ghostW = Math.min(W - 2 * m, 12 * 70 + 8 * 8 + 3 * 30), ghostH = clamp(((W - 2 * m) / 12) * 1.35, 34, 96)
  const ghost: Box | null = data.book ? null : { x: (W - ghostW) / 2, y: ty - ghostH / 2, w: ghostW, h: ghostH, a: 1, acc: 0, rad: 8 }
  const ghostLabel: Txt | null = ghost ? { k: 'ghost', s: '교재 준비 중', x: ghost.x, y: ty + ghostH / 2 + ls * 1.8, size: ls, w: 500, al: 'left', c: 'sec' } : null
  S.push({
    p: P.map((dd) => (dd.a === FIRST ? { x: trX + trSp * (before[dd.t] + dd.k) + dd.t * trGap, y: trY, r: tr, a: 1, acc: 0 } : hiddenAt(dd))),
    seg: seg(routeTop, 6, 1, 's3'), cells: cells4, stem: 1, ghost: ghost ? 1 : 0,
    tx: [...head('', data.book?.label ?? data.cells[FIRST].name),
      { k: 'tr', s: rows.map((r) => `${r.c}/${r.n}`).join(' → '), x: trX + trW + ls, y: trY + ls * 0.36, size: ls, w: 500, al: 'left', c: 'sec' },
      ...(today >= 0 ? [inside({ k: 'today', s: '오늘', x: cellX(today) + cw / 2, y: ty - ch / 2 - ls * 0.8, size: ls * 1.08, w: 700, al: 'center', c: 'acc' })] : []),
      ...unitTx, ...(ghostLabel ? [ghostLabel] : [])],
    legend: 0,
  })
  // --- 5 길
  const rh = clamp(Math.min(H * 0.09, pitch * 0.9), 20, 72), ry = top + areaH * 0.46 - rh / 2
  const inner = sw - 4, tk = inner / Ln
  const cells5: Box[] = lessons.map((_, i) => ({ x: sx(FIRST) + 2 + tk * i + 0.5, y: ry + 4, w: Math.max(tk - 1, 0.8), h: rh - 8, a: 1, acc: i === today ? 1 : 0, rad: 1 }))
  const from = data.grade === null ? '지금' : `지금 ${data.grade}등급${data.score === null ? '' : ` · ${data.score}점`}`
  S.push({
    p: P.map((dd) => ({ x: dd.a >= 0 ? m + pitch * (dd.a + 0.5) : W / 2, y: ry + rh / 2, r: 1, a: 0, acc: 0 })), seg: seg(ry, rh, 1, 's5'), cells: cells5,
    tx: [...head(String(GAPS.length), '자리'),
      { k: 'from', s: from, x: m, y: ry + rh + ls * 2.2, size: ls * 1.08, w: 700, al: 'left', c: 'ink' },
      { k: 'to', s: data.targetGrade ? `목표 ${data.targetGrade}등급` : '목표', x: W - m, y: ry + rh + ls * 2.2, size: ls * 1.08, w: 700, al: 'right', c: 'ink' },
      ...(today >= 0 ? [inside({ k: 'today5', s: '오늘 한 꼭지', x: xA, y: ry - ls, size: ls, w: 700, al: 'center', c: 'acc' })] : [])],
    legend: 0,
  })
  return { scenes: S, P, L: { m, top, bs, xA, routeTop, ls, ghost, ghostLabel }, W, H }
}

// ---------- draw ----------
const col = (acc: number, a: number) => { const c = INK.map((v, i) => Math.round(lerp(v, ACC[i], acc))); return `rgba(${c[0]},${c[1]},${c[2]},${a})` }

export function makeMeasure(cx: CanvasRenderingContext2D, family: string): Measure {
  return (o) => textWidth(cx, family, o)
}
function setLs(cx: CanvasRenderingContext2D, px: number) { const c = cx as CanvasRenderingContext2D & { letterSpacing?: string }; if ('letterSpacing' in c) c.letterSpacing = px + 'px' }
/** 숫자는 고정폭 — 글자마다 놓고 숫자 자리는 「0」 너비로 맞춘다. */
function runs(s: string) { return /\d/.test(s) ? [...s] : [s] }
function textWidth(cx: CanvasRenderingContext2D, family: string, o: { s: string; size: number; w: number; ls?: number }) {
  cx.font = `${o.w} ${o.size}px ${family}`
  setLs(cx, 0)
  const sp = (o.ls || 0) * o.size, zero = cx.measureText('0').width
  const parts = runs(o.s)
  const w = parts.reduce((n, ch) => n + (/^\d$/.test(ch) ? zero : cx.measureText(ch).width), 0)
  return w + sp * (parts.length > 1 ? parts.length - 1 : Math.max(0, o.s.length - 1))
}
function drawText(cx: CanvasRenderingContext2D, family: string, t: Txt, a: number) {
  if (a <= 0.004 || !t.s) return
  cx.globalAlpha = a
  let x = t.x
  if (t.after) x += t.after.s ? textWidth(cx, family, t.after) + (t.dx ?? 0) : 0
  const w = textWidth(cx, family, t)
  if (t.al === 'center') x -= w / 2
  else if (t.al === 'right') x -= w
  cx.font = `${t.w} ${t.size}px ${family}`
  cx.textAlign = 'left'
  cx.textBaseline = 'alphabetic'
  cx.fillStyle = TC[t.c]
  const sp = (t.ls || 0) * t.size, zero = cx.measureText('0').width
  const parts = runs(t.s)
  if (parts.length === 1) { setLs(cx, sp); cx.fillText(t.s, x, t.y); setLs(cx, 0) }
  else for (const ch of parts) { const cw = /^\d$/.test(ch) ? zero : cx.measureText(ch).width; cx.fillText(ch, x + (cw - cx.measureText(ch).width) / 2, t.y); x += cw + sp }
  cx.globalAlpha = 1
}
function rr(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  cx.beginPath()
  if (cx.roundRect) cx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)))
  else cx.rect(x, y, w, h)
}

export function render(cx: CanvasRenderingContext2D, B0: Built, dpr: number, family: string, uIn: number) {
  const { scenes: SC, P, L, W, H } = B0
  const u = clamp(uIn, 0, N - 1)
  const i = Math.min(Math.floor(u), N - 2), raw = u - i
  const A = SC[i], B = SC[i + 1], p = ease(raw)
  cx.setTransform(dpr, 0, 0, dpr, 0, 0)
  cx.clearRect(0, 0, W, H)
  for (let k = 0; k < A.seg.length; k++) {
    const a = A.seg[k], b = B.seg[k]
    const x = lerp(a.x, b.x, p), y = lerp(a.y, b.y, p), w = lerp(a.w, b.w, p), h = lerp(a.h, b.h, p), al = lerp(a.a, b.a, p), f = lerp(a.fill ?? 0, b.fill ?? 0, p), ac = lerp(a.acc, b.acc, p)
    if (al <= 0.004) continue
    const rad = lerp(a.rad, b.rad, p)
    rr(cx, x, y, w, h, rad)
    if (f > 0.004) { cx.fillStyle = col(ac, al * f); cx.fill() }
    if (f < 0.996) { cx.lineWidth = 1.5; cx.strokeStyle = col(ac, al * (1 - f)); rr(cx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, rad); cx.stroke() }
  }
  const st = lerp(A.stem || 0, B.stem || 0, p)
  if (st > 0.004) { cx.strokeStyle = col(1, st); cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(L.xA, L.routeTop + 10); cx.lineTo(L.xA, L.routeTop + 10 + 18 * st); cx.stroke() }
  const n = A.cells.length, stg = n > 1 ? Math.min(0.018, 0.2 / (n - 1)) : 0
  for (let k = 0; k < n; k++) {
    const a = A.cells[k], b = B.cells[k]
    const q = ease(clamp((raw - k * stg) / (1 - (n - 1) * stg), 0, 1))
    const al = lerp(a.a, b.a, q)
    if (al <= 0.004) continue
    const ac = lerp(a.acc, b.acc, q)
    rr(cx, lerp(a.x, b.x, q), lerp(a.y, b.y, q), lerp(a.w, b.w, q), lerp(a.h, b.h, q), lerp(a.rad, b.rad, q))
    cx.fillStyle = ac > 0.5 ? col(1, al) : `rgba(226,229,234,${al})`
    cx.fill()
  }
  // 교재 없는 칸: 점선 빈 꼭지 줄 하나(장면 4에서만)
  const gh = lerp(A.ghost || 0, B.ghost || 0, p)
  if (gh > 0.004 && L.ghost) {
    const g = L.ghost
    cx.globalAlpha = gh; cx.setLineDash([6, 5]); cx.lineWidth = 1.5; cx.strokeStyle = '#9BA1AB'
    rr(cx, g.x + 0.75, g.y + 0.75, g.w - 1.5, g.h - 1.5, g.rad); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1
  }
  for (let k = 0; k < P.length; k++) {
    const d = P[k], a = A.p[k], b = B.p[k]
    const q = ease(clamp((raw - d.d * 0.28) / 0.72, 0, 1))
    const al = lerp(a.a, b.a, q)
    if (al <= 0.004) continue
    let x = lerp(a.x, b.x, q), y = lerp(a.y, b.y, q)
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy)
    if (dist > 1) { const o = Math.sin(Math.PI * q) * dist * 0.1 * d.bend; x += (-dy / dist) * o; y += (dx / dist) * o }
    const r = lerp(a.r, b.r, q), ac = lerp(a.acc, b.acc, q)
    cx.beginPath()
    if (d.ok) { cx.arc(x, y, r, 0, 6.2832); cx.fillStyle = col(ac, al); cx.fill() }
    else { const lw = clamp(r * 0.2, 1.2, 3.2); cx.arc(x, y, Math.max(r - lw / 2, 0.2), 0, 6.2832); cx.lineWidth = lw; cx.strokeStyle = col(ac, al); cx.stroke() }
  }
  const keysA = new Map(A.tx.map((t) => [t.k, t])), keysB = new Map(B.tx.map((t) => [t.k, t]))
  A.tx.forEach((t) => { const o = keysB.get(t.k); if (o) drawText(cx, family, { ...t, x: lerp(t.x, o.x, p), y: lerp(t.y, o.y, p), size: lerp(t.size, o.size, p) }, 1); else drawText(cx, family, t, clamp(1 - raw * 2.6, 0, 1)) })
  B.tx.forEach((t) => { if (!keysA.has(t.k)) drawText(cx, family, t, clamp(raw * 2.6 - 1.6, 0, 1)) })
  const lg = lerp(A.legend, B.legend, p)
  if (lg > 0.004) {
    const y = H - L.m * 0.55, x = L.m, ls = L.ls
    cx.globalAlpha = lg; cx.fillStyle = '#14161B'; cx.beginPath(); cx.arc(x + ls * 0.3, y - ls * 0.32, ls * 0.3, 0, 6.2832); cx.fill()
    cx.font = `500 ${ls}px ${family}`; cx.textAlign = 'left'; cx.fillStyle = TC.sec; cx.fillText('맞음', x + ls * 0.9, y)
    cx.beginPath(); cx.arc(x + ls * 4.1, y - ls * 0.32, ls * 0.25, 0, 6.2832); cx.lineWidth = 1.4; cx.strokeStyle = '#14161B'; cx.stroke(); cx.fillText('틀림', x + ls * 4.7, y)
    cx.globalAlpha = 1
  }
}
