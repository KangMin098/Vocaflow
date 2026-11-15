// apps/web/src/lib/csat/reflow/pdf-frags.ts
//
// PDF.js `getTextContent().items` → 글자 조각. 브라우저와 측정 스크립트가 **같은 함수**를 쓴다 —
// 두 벌이면 측정은 통과하는데 화면은 다르게 뽑는 일이 생긴다.
//
// `scripts/csat/pdf-anchors.mjs` 의 `pageItems` 와 같은 변환이다(좌표 색인이 그걸로 만들어졌다).

import type { HLine, PdfFrag } from './types'

interface RawItem {
  str?: unknown
  transform?: unknown
  width?: unknown
  height?: unknown
}

export function fragsOfContent(items: unknown[]): PdfFrag[] {
  const out: PdfFrag[] = []
  for (const raw of items) {
    const it = raw as RawItem
    if (typeof it.str !== 'string' || !it.str.length || !Array.isArray(it.transform)) continue
    const [a, , , d, e, f] = it.transform as number[]
    out.push({
      str: it.str,
      x: e,
      y: f,
      w: typeof it.width === 'number' ? it.width : 0,
      h: (typeof it.height === 'number' && it.height) || Math.abs(d) || Math.abs(a),
    })
  }
  return out
}

// ── 부드러운 붙임표 복원 (2026-11-16 · S19) ─────────────────────────────
// 학력평가 문제지는 낱말 속 붙임표(`thirteen-year-old`)를 **부드러운 붙임표 글자(U+00AD)** 로 그린다.
// PDF.js 의 글자층(`getTextContent`)은 그 글자를 버려 `thirteenyearold` 가 된다(선택지로 끌 수 없다 — 6.3 실측).
// 그리기 명령(`getOperatorList` 의 글리프)에는 남아 있으므로, 글리프 차례와 글자층 조각의 글자 차례를 맞춰 걸으며
// U+00AD 가 있던 자리에 붙임표를 되살린다.
//   · 같은 줄의 글자 사이(같은 조각 안 · 같은 줄의 다음 조각 앞) → 붙임표 `-`
//   · **줄 끝**(다음 글자가 다른 줄에 있다) → 되살리지 않는다(줄바꿈용 — 낱말을 이어 붙이는 것은 reflow 의 일이 아니다)
//   · 쪽에 U+00AD 가 하나도 없으면 **받은 배열을 그대로** 돌려준다(평가원 문제지는 글자까지 불변)
//   · 글리프와 글자층의 글자 차례가 어긋나면 그 쪽은 손대지 않는다(잘못 끼우는 것보다 빠진 채가 낫다)

export const SOFT_HYPHEN = '­'
type TextOpCodes = { showText: number; showSpacedText: number; nextLineShowText?: number; nextLineSetSpacingShowText?: number }
interface GlyphLike { unicode?: unknown }

/** 그리기 명령의 글리프 글자열(공백 제외 · U+00AD 는 남긴다) — 글자층과 견줄 수 있게 호환 정규화(ﬁ → fi)한다 */
export function glyphCharsOfOps(ops: Ops, OPS: TextOpCodes): string[] {
  const shows = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText].filter((x): x is number => typeof x === 'number'))
  const out: string[] = []
  for (let i = 0; i < ops.fnArray.length; i++) {
    if (!shows.has(ops.fnArray[i])) continue
    const args = ops.argsArray[i] as unknown[]
    const glyphs = Array.isArray(args?.[0]) ? (args[0] as unknown[]) : Array.isArray(args?.[args.length - 1]) ? (args[args.length - 1] as unknown[]) : []
    for (const g of glyphs) {
      if (!g || typeof g !== 'object') continue
      const u = (g as GlyphLike).unicode
      if (typeof u !== 'string' || !u) continue
      if (u === SOFT_HYPHEN) { out.push(SOFT_HYPHEN); continue }
      for (const ch of u.normalize('NFKC')) if (!/\s/.test(ch)) out.push(ch)
    }
  }
  return out
}

export interface SoftHyphenResult {
  items: unknown[]
  /** 되살린 붙임표 수 */
  restored: number
  /** 줄 끝이라 되살리지 않은 수 */
  lineEnd: number
  /** 글리프에 있던 U+00AD 수 */
  soft: number
  /** 글리프와 글자층의 글자 차례가 맞았는가(어긋나면 items 는 받은 그대로) */
  aligned: boolean
}

/** 같은 줄로 볼 기준선 차이(pt) */
const SAME_LINE = 2

export function restoreSoftHyphens(items: unknown[], ops: Ops, OPS: TextOpCodes): SoftHyphenResult {
  const glyphs = glyphCharsOfOps(ops, OPS)
  const soft = glyphs.reduce((n, c) => n + (c === SOFT_HYPHEN ? 1 : 0), 0)
  if (soft === 0) return { items, restored: 0, lineEnd: 0, soft: 0, aligned: true }
  const strs = items.map((raw) => (typeof (raw as RawItem).str === 'string' ? ((raw as RawItem).str as string) : null))
  const yOf = (k: number) => { const t = (items[k] as RawItem).transform; return Array.isArray(t) ? Number((t as number[])[5]) : NaN }
  // 조각마다 붙임표를 끼울 자리(글자 색인 → 그 앞에 끼운다. 길이와 같으면 끝에)
  const inserts = new Map<number, number[]>()
  let g = 0
  let prev: { k: number; end: number } | null = null
  let pending = 0
  let lineEnd = 0
  let restored = 0
  for (let k = 0; k < strs.length; k++) {
    const s = strs[k]
    if (s == null) continue
    for (let j = 0; j < s.length; ) {
      const cp = s.codePointAt(j) as number
      const raw = String.fromCodePoint(cp)
      const step = raw.length
      if (/\s/.test(raw)) { j += step; continue }
      for (const ch of raw.normalize('NFKC')) {
        if (/\s/.test(ch)) continue
        while (g < glyphs.length && glyphs[g] === SOFT_HYPHEN) { pending += 1; g += 1 }
        if (g >= glyphs.length || glyphs[g] !== ch) return { items, restored: 0, lineEnd: 0, soft, aligned: false }
        g += 1
      }
      if (pending > 0 && prev) {
        const sameLine = prev.k === k || Math.abs(yOf(prev.k) - yOf(k)) < SAME_LINE
        if (sameLine) {
          // 앞 글자 바로 뒤에 끼운다(같은 조각이면 그 자리 · 다른 조각이면 앞 조각의 그 글자 뒤)
          inserts.set(prev.k, [...(inserts.get(prev.k) ?? []), prev.end])
          restored += pending
        } else lineEnd += pending
      }
      pending = 0
      prev = { k, end: j + step }
      j += step
    }
  }
  if (restored === 0) return { items, restored: 0, lineEnd, soft, aligned: true }
  const out = items.map((raw, k) => {
    const at = inserts.get(k)
    const s = strs[k]
    if (!at || s == null) return raw
    let str = ''
    let last = 0
    for (const pos of at.slice().sort((a, b) => a - b)) { str += s.slice(last, pos) + '-'; last = pos }
    return { ...(raw as object), str: str + s.slice(last) }
  })
  return { items: out, restored, lineEnd, soft, aligned: true }
}

// ── 빈칸 선 (2026-09-25) ────────────────────────────────────────────────
// 시험지의 빈칸은 **글자가 아니라 그린 가로 선**이다 — 밑줄 문자 조각이 0개이고, 빈칸 문항 쪽에만
// 가로 선이 더 있다(`scripts/csat-learner/blank-probe.mts`). 글자만 읽으면 빈칸이 통째로 사라진다
// (`blank-audit.mts` 실측: R-BLANK 115 중 114). 그래서 선을 모아 빈칸 자리에 `______` 조각을 끼운다.

type Ops = { fnArray: number[]; argsArray: unknown[] }
type OpCodes = { save: number; restore: number; transform: number; constructPath: number }

/** 행렬 곱 m × n (PDF 6원소 행렬) */
function mul(m: number[], n: number[]): number[] {
  return [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5],
  ]
}
const apply = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

/**
 * 그리기 명령 → 쪽 좌표의 가로 선. pdf.js 6.x 는 선을 **가는 채움 사각형**으로 그리고
 * `constructPath` 인자의 마지막에 경계 상자 `[x0, y0, x1, y1]` 를 준다(지역 좌표 — CTM 을 따라간다).
 */
/** 빈칸 복원용 선 최소 폭(기존 값 그대로) · 밑줄 위치용 최소 폭(한 글자 밑줄 he · I 가 8pt 안팎 — F08 파일럿) */
export const BLANK_LINE_MIN = 12
export const MARK_LINE_MIN = 4

export function hlinesOfOps(ops: Ops, OPS: OpCodes, minWidth = BLANK_LINE_MIN): HLine[] {
  const out: HLine[] = []
  const stack: number[][] = []
  let ctm = [1, 0, 0, 1, 0, 0]
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i]
    const args = ops.argsArray[i] as unknown[]
    if (fn === OPS.save) stack.push(ctm)
    else if (fn === OPS.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (fn === OPS.transform) ctm = mul(args.map(Number), ctm)
    else if (fn === OPS.constructPath) {
      const mm = args[args.length - 1] as ArrayLike<number> | null
      if (!mm || mm.length !== 4) continue
      const [ax, ay] = apply(ctm, mm[0], mm[1])
      const [bx, by] = apply(ctm, mm[2], mm[3])
      const w = Math.abs(bx - ax)
      const h = Math.abs(by - ay)
      if (h < 1.6 && w >= minWidth) out.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), y: (ay + by) / 2 })
    }
  }
  return out
}

/**
 * 가로 선 중 **빈칸**인 것 → `______` 조각.
 *
 * 실측(blank-probe · M2706 5쪽): 빈칸 선은 같은 단 글자 기준선보다 **약 2.0pt 아래**에 있고 그 줄의
 * **글자 틈**을 메운다(글자가 선 바로 앞뒤에서 끝나고 시작한다). 어휘·함축의 **밑줄**은 약 3.1~3.4pt
 * 아래이고 글자가 선을 덮는다(91~97%). 상자선은 약 3.2pt 아래에 글자와 떨어져 있다. 그래서 셋을 본다:
 *   · 같은 단의 글자(선에서 가로 380pt 안)만 본다 — 다른 단의 같은 높이 글자에 속지 않게
 *   · 기준선이 선보다 0.8~2.8pt 위 · 선 위를 글자가 30% 넘게 덮지 않는다
 *   · 선 바로 앞(끝이 선 시작 10pt 안) 또는 바로 뒤(시작이 선 끝 10pt 안)에 글자가 붙어 있다
 * 같은 자리에 겹쳐 그린 선(이중선)은 하나로 친다.
 */
export function blankFrags(frags: PdfFrag[], lines: HLine[]): PdfFrag[] {
  const out: PdfFrag[] = []
  for (const ln of lines) {
    const width = ln.x1 - ln.x0
    if (width > 320) continue
    const row = frags.filter((f) => {
      const dy = f.y - ln.y
      return dy >= 0.8 && dy <= 2.8 && f.x < ln.x1 + 380 && f.x + f.w > ln.x0 - 380
    })
    if (!row.length) continue
    const covered = row.reduce((s, f) => s + Math.max(0, Math.min(f.x + f.w, ln.x1 - 1) - Math.max(f.x, ln.x0 + 1)), 0)
    if (covered > width * 0.3) continue
    const touches = row.some((f) => Math.abs(f.x + f.w - ln.x0) <= 10 || Math.abs(f.x - ln.x1) <= 10)
    if (!touches) continue
    const y = row[0].y
    if (out.some((b) => Math.abs(b.y - y) < 1 && Math.abs(b.x - ln.x0) < 2)) continue
    out.push({ str: '______', x: ln.x0, y, w: width, h: row[0].h })
  }
  return out
}
