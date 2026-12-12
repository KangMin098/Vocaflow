// scripts/textbook/cover-art-checks.mjs
// 표지 그림 후보 자동 검사(지시서 COVER-IMAGE-WORKORDER §6) — 사람이 보기 전에 거른다.
//
//   const r = await runChecks('plate.png', { brandHue: 28, textZones: [{x:0.08,y:0.06,w:0.84,h:0.18}], siblingsPhash: ['a1b2…'] })
//   → { passed, checks: { file, text, contrast, hue, similarity }, reasons[] }
//
// 탈락(passed=false): 파일 불량 · 글자 검출 YES · 글자 검출 판정 불가(unknown) · 브랜드 색 이탈.
// 표시만(탈락 아님): 대비 미달 → needsScrim(글자 자리에 판을 깐다) · 닮음 → warn.
//
// 디코딩은 루트 의존성 jimp(이미 있음 — 새 의존성 없음). sharp 는 저장소에 없다.
// 글자 검출: 저장소의 OCR 경로(scripts/comic/pd/ocr.mjs)는 IA 가 준 hOCR 을 컷에 배분할 뿐
// 엔진이 없고 tesseract 도 설치돼 있지 않다 → codex exec -i 이미지 첨부 닫힌 질문.
// 실행 파일은 bank-codex-review.mjs 와 같이 CODEX_BIN(없으면 PATH 의 codex).
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { Jimp } from 'jimp'

// ─── 임계값 ───────────────────────────────────────────────────────
export const ASPECT = 2 / 3 // 너비/높이
export const ASPECT_TOL = 0.03 // ±3%
export const MIN_SIDE = 600 // 표지 카드 최대 표시 폭(약 300px)의 2배 — 레티나에서 뭉개지지 않는 하한
export const MIN_BYTES = 20_000 // 단색·깨진 출력 거름. 견본 1024x1536 PNG 는 수 MB 이고 단색 PNG 는 수 KB 다
export const CONTRAST_MIN = 4.5 // WCAG AA 본문 — series-ink.ts 와 같은 자
// 브랜드 색 이탈 허용 폭(도). 견본(주황 연, 브랜드 주황) 실측: 주조 hue 와 픽셀 hue 의 가중 표준편차가
// 3.8° 로 좁았지만(주조 28.7°), 생성 모델의 조명 따라 주조색이 한 색상 이웃(주황↔노랑주황 30°)까지 흔들린다.
// 색상환 12 등분 한 칸(30°)을 넘으면 다른 색 이름이 되므로 30° 를 경계로 둔다.
export const HUE_TOL = 30
export const SAT_MIN = 0.25 // 이보다 흐린 픽셀(종이·회색 그림자)은 주조색 계산에서 뺀다
export const PHASH_WARN = 10 // dHash 64bit 해밍 거리 ≤10 이면 사실상 같은 그림(통상 관례 5~10)

// series-ink.ts 와 같은 식(WCAG 상대 휘도 · 대비비). TS 파일을 .mjs 에서 바로 못 불러 식을 옮긴다.
export const COVER_PAPER = '#F4F0E9'
export const COVER_INK = '#1A1714'
const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
export const lumRgb = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const hexLum = (hex) => { const n = parseInt(hex.slice(1), 16); return lumRgb((n >> 16) & 255, (n >> 8) & 255, n & 255) }
export const contrastFromLum = (a, b) => { const [hi, lo] = a > b ? [a, b] : [b, a]; return (hi + 0.05) / (lo + 0.05) }

export function rgbToHs(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6
  else if (max === G) h = ((B - R) / d + 2) / 6
  else h = ((R - G) / d + 4) / 6
  return { h: h * 360, s, l }
}
export const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }

export function hamming(a, b) {
  let x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0
  while (x) { n += Number(x & 1n); x >>= 1n }
  return n
}

/** dHash 64bit: 9x8 회색 축소 → 가로 이웃 비교. 16자리 hex. */
export async function dHash(img) {
  const s = img.clone().resize({ w: 9, h: 8 }).greyscale()
  const d = s.bitmap.data
  let bits = 0n
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const i = (y * 9 + x) * 4
    bits = (bits << 1n) | (d[i] > d[i + 4] ? 1n : 0n)
  }
  return bits.toString(16).padStart(16, '0')
}

/** 주조 hue: 채도 있는 픽셀의 36칸(10°) 히스토그램 최빈 칸 → 그 칸 ±1 칸의 원형 평균. */
export function dominantHue(bitmap, step = 4) {
  const { data, width, height } = bitmap
  const bins = new Array(36).fill(0)
  const pts = []
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
    const i = (y * width + x) * 4
    const { h, s, l } = rgbToHs(data[i], data[i + 1], data[i + 2])
    if (s < SAT_MIN || l < 0.12 || l > 0.92) continue
    bins[Math.floor(h / 10) % 36] += s
    pts.push([h, s])
  }
  const total = pts.length
  if (!total) return { hue: null, saturatedShare: 0 }
  const top = bins.indexOf(Math.max(...bins))
  let sx = 0, sy = 0, w = 0
  for (const [h, s] of pts) {
    const b = Math.floor(h / 10) % 36
    if (Math.min((b - top + 36) % 36, (top - b + 36) % 36) > 1) continue
    sx += Math.cos((h * Math.PI) / 180) * s; sy += Math.sin((h * Math.PI) / 180) * s; w += s
  }
  const hue = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360
  let spread = 0
  for (const [h, s] of pts) { const b = Math.floor(h / 10) % 36; if (Math.min((b - top + 36) % 36, (top - b + 36) % 36) <= 1) spread += s * hueDiff(h, hue) ** 2 }
  return { hue: +hue.toFixed(1), spread: +Math.sqrt(spread / w).toFixed(1), saturatedShare: +(total / Math.ceil(height / step) / Math.ceil(width / step)).toFixed(3) }
}

/** 글자 자리(비율 좌표) 평균 휘도 → 실제 글자색(zone.inks) 대비, 없으면 종이색·잉크 중 나은 쪽 대비. */
export function zoneContrast(bitmap, zone) {
  const { data, width, height } = bitmap
  const x0 = Math.max(0, Math.floor(zone.x * width)), y0 = Math.max(0, Math.floor(zone.y * height))
  const x1 = Math.min(width, Math.ceil((zone.x + zone.w) * width)), y1 = Math.min(height, Math.ceil((zone.y + zone.h) * height))
  let sum = 0, n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * width + x) * 4; sum += lumRgb(data[i], data[i + 1], data[i + 2]); n++ }
  const lum = n ? sum / n : 0
  const paper = contrastFromLum(lum, hexLum(COVER_PAPER)), ink = contrastFromLum(lum, hexLum(COVER_INK))
  const out = { zone, meanLum: +lum.toFixed(4), paper: +paper.toFixed(2), ink: +ink.toFixed(2), useInk: ink >= paper ? 'ink' : 'paper' }
  // 표지가 그 자리에 실제로 쓰는 글자색(zone.inks)이 있으면 그 색들과의 최소 대비로 판정한다 — 표지는 글자색을
  // 그림 따라 뒤집지 않는다(짙은 그림 위 짙은 글자 = 신원 층이 묻힌다). 없으면 종이색·잉크 중 나은 쪽(예전 동작).
  if (Array.isArray(zone.inks) && zone.inks.length) {
    const actual = Math.min(...zone.inks.map((h) => contrastFromLum(lum, hexLum(h))))
    return { ...out, actual: +actual.toFixed(2), inks: zone.inks, ok: actual >= CONTRAST_MIN }
  }
  return { ...out, ok: Math.max(paper, ink) >= CONTRAST_MIN }
}

export const TEXT_PROMPT = 'Look at the attached image. Is any text, letter, number, digit, signature, watermark or logo visible anywhere in it? Answer with exactly one word: YES or NO.'

/** codex exec -i <이미지> 닫힌 질문. 반환 'yes' | 'no' | 'unknown'. */
export function askCodexText(filePath, { bin = process.env.CODEX_BIN || 'codex', timeoutMs = 180_000 } = {}) {
  // 지시는 stdin('-')으로 넘긴다 — Windows 의 npm codex.cmd 는 shell 이 필요하고 shell 은 공백 든 인자를 쪼갠다.
  const shell = process.platform === 'win32' && !/\.exe$/i.test(bin)
  const img = shell ? `"${filePath}"` : filePath
  const r = spawnSync(bin, ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '-i', img, '-'], {
    input: TEXT_PROMPT, encoding: 'utf8', timeout: timeoutMs, stdio: ['pipe', 'pipe', 'pipe'], shell,
  })
  if (r.error || r.status !== 0) return { answer: 'unknown', detail: String(r.error?.message ?? `exit ${r.status}`).slice(0, 200) }
  return { answer: parseYesNo(r.stdout), detail: r.stdout.trim().split(/\r?\n/).slice(-1)[0]?.slice(0, 200) ?? '' }
}
/** 마지막 줄의 YES/NO 한 단어만 받는다. 둘 다 있거나 없으면 unknown. */
export function parseYesNo(out) {
  const last = String(out ?? '').trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] ?? ''
  const yes = /\bYES\b/i.test(last), no = /\bNO\b/i.test(last)
  return yes === no ? 'unknown' : yes ? 'yes' : 'no'
}

/**
 * @param {string} filePath
 * @param {{brandHue?: number, textZones?: {x:number,y:number,w:number,h:number}[], siblingsPhash?: string[], askText?: (p:string)=>{answer:string,detail?:string}|Promise<any>}} ctx
 */
export async function runChecks(filePath, ctx = {}) {
  const reasons = []
  const checks = { file: null, text: null, contrast: null, hue: null, similarity: null }
  const bytes = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0
  let img
  try { img = await Jimp.read(filePath) } catch (e) {
    checks.file = { ok: false, bytes, error: String(e.message).slice(0, 200) }
    return { passed: false, checks, reasons: ['file:unreadable'] }
  }
  const { width, height } = img.bitmap
  const aspect = width / height
  const aspectErr = Math.abs(aspect / ASPECT - 1)
  checks.file = { ok: true, bytes, width, height, aspect: +aspect.toFixed(4), aspectErr: +aspectErr.toFixed(4) }
  if (aspectErr > ASPECT_TOL) reasons.push('file:aspect')
  if (Math.min(width, height) < MIN_SIDE) reasons.push('file:small')
  if (bytes < MIN_BYTES) reasons.push('file:bytes')
  checks.file.ok = !reasons.length

  const ask = ctx.askText ?? askCodexText
  let t
  try { t = await ask(filePath) } catch (e) { t = { answer: 'unknown', detail: String(e.message).slice(0, 200) } }
  checks.text = { answer: t.answer, detail: t.detail ?? '', ok: t.answer === 'no' }
  if (t.answer === 'yes') reasons.push('text:found')
  else if (t.answer !== 'no') reasons.push('text:unknown')

  const zones = (ctx.textZones ?? []).map((z) => zoneContrast(img.bitmap, z))
  checks.contrast = { zones, needsScrim: zones.some((z) => !z.ok), min: CONTRAST_MIN }

  const dom = dominantHue(img.bitmap)
  if (ctx.brandHue == null) checks.hue = { ...dom, brandHue: null, diff: null, ok: true, skipped: true }
  else if (dom.hue == null) { checks.hue = { ...dom, brandHue: ctx.brandHue, diff: null, ok: false }; reasons.push('hue:none') }
  else {
    const diff = +hueDiff(dom.hue, ctx.brandHue).toFixed(1)
    checks.hue = { ...dom, brandHue: ctx.brandHue, diff, tol: HUE_TOL, ok: diff <= HUE_TOL }
    if (diff > HUE_TOL) reasons.push('hue:off-brand')
  }

  const phash = await dHash(img)
  const dists = (ctx.siblingsPhash ?? []).map((h) => hamming(phash, h))
  const nearest = dists.length ? Math.min(...dists) : null
  checks.similarity = { phash, nearest, threshold: PHASH_WARN, warn: nearest != null && nearest <= PHASH_WARN }

  return { passed: reasons.length === 0, checks, reasons }
}
