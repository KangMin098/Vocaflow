// apps/web/src/components/kids/papercut/motion/craft/cut-picture.ts
// 낱말 그림을 몸에 붙일 조각으로: 빈 가장자리를 잘라 내고, 납작한 그림판의 칸에는 펠트 결을 얹고, 색 낱말이 붙으면 밝기와 결은 두고 색만 갈아입힌다.
import type { PlacePicture } from '../grow/progress'
import { COLORS, type ColorWord } from './say'

export type Cut = { canvas: HTMLCanvasElement; w: number; h: number }
const SIDE = 360, done = new Map<string, Promise<Cut | null>>(), images = new Map<string, Promise<HTMLImageElement>>()
const image = (src: string) => { let p = images.get(src); if (!p) { p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { images.delete(src); rej(new Error(src)) }; i.src = src }); images.set(src, p) } return p }
/** 한 화소를 색 낱말의 색으로. 아주 어두운 곳(눈 · 선)은 그대로 둔다 */
export function dye(r: number, g: number, b: number, mean: number, c: number): [number, number, number] {
  const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255, to = [(c >> 16) & 255, (c >> 8) & 255, c & 255]; if (L < 0.2) return [r, g, b]
  const t = Math.max(-0.5, Math.min(0.5, (L - mean) * 0.85)), k = Math.min(1, (L - 0.2) / 0.1)
  return to.map((v, i) => { const n = t < 0 ? v * (1 + t * 1.25) : v + (255 - v) * t * 1.1; return Math.round([r, g, b][i] * (1 - k) + n * k) }) as [number, number, number]
}
/** 바탕이 칠해진 그림(네모 카드)이면 가장자리에서 이어진 바탕색을 투명하게 걷는다. 물건 안의 같은 색은 이어져 있지 않으므로 남는다. 걷었으면 참 */
export function clearGround(q: Uint8ClampedArray, W: number, H: number): boolean {
  const at = (x: number, y: number) => (y * W + x) * 4, m = 3, corners = [at(m, m), at(W - 1 - m, m), at(m, H - 1 - m), at(W - 1 - m, H - 1 - m)]; if (corners.some(i => q[i + 3] < 250)) return false
  const g = [0, 1, 2].map(k => corners.reduce((s, i) => s + q[i + k], 0) / 4), far = (i: number) => Math.hypot(q[i] - g[0], q[i + 1] - g[1], q[i + 2] - g[2]); if (corners.some(i => far(i) > 26)) return false // 네 귀가 한 색이 아니면 풍경이다
  const seen = new Uint8Array(W * H), todo: number[] = [], push = (n: number) => { if (!seen[n] && far(n * 4) < 40) { seen[n] = 1; todo.push(n) } }
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x) } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1) }
  while (todo.length) { const n = todo.pop()!, x = n % W; if (x) push(n - 1); if (x < W - 1) push(n + 1); if (n >= W) push(n - W); if (n < W * (H - 1)) push(n + W) }
  // 물건과 맞닿은 테는 바탕색이 섞인 만큼만 옅게
  for (let n = 0; n < seen.length; n++) { if (seen[n]) { q[n * 4 + 3] = 0; continue } const x = n % W; if ((x && seen[n - 1]) || (x < W - 1 && seen[n + 1]) || (n >= W && seen[n - W]) || seen[n + W]) q[n * 4 + 3] = Math.min(255, Math.max(0, (far(n * 4) - 24) * 4)) }
  return true
}
async function make(p: PlacePicture, color?: ColorWord): Promise<Cut | null> {
  const src = typeof p === 'string' ? p : p.src, img = await image(src), cell = typeof p === 'string' ? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } : { x: (p.x * img.naturalWidth) / p.columns, y: (p.y * img.naturalHeight) / p.rows, w: img.naturalWidth / p.columns, h: img.naturalHeight / p.rows }
  const k = SIDE / Math.max(cell.w, cell.h), W = Math.round(cell.w * k), H = Math.round(cell.h * k), a = document.createElement('canvas'); a.width = W; a.height = H
  const c = a.getContext('2d', { willReadFrequently: true }); if (!c) return null; c.imageSmoothingQuality = 'high'; c.drawImage(img, cell.x, cell.y, cell.w, cell.h, 0, 0, W, H)
  const d = c.getImageData(0, 0, W, H), q = d.data, bare = clearGround(q, W, H); if (bare) c.putImageData(d, 0, 0); let x0 = W, y0 = H, x1 = -1, y1 = -1, sum = 0, n = 0
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (q[i + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; const L = (0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2]) / 255; if (L >= 0.2) { sum += L; n++ } }
  if (x1 - x0 < 8 || y1 - y0 < 8) return null // 빈 칸
  const mean = n ? sum / n : 0.6, flat = typeof p !== 'string'
  if (color || flat) { let seed = 7; for (let i = 0; i < q.length; i += 4) { if (!q[i + 3]) continue; if (color) [q[i], q[i + 1], q[i + 2]] = dye(q[i], q[i + 1], q[i + 2], mean, COLORS[color]); if (flat) { seed = (seed * 16807) % 2147483647; const g = ((seed & 255) / 255 - 0.5) * 17; q[i] += g; q[i + 1] += g; q[i + 2] += g } } c.putImageData(d, 0, 0) }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = document.createElement('canvas'), pad = 10; out.width = w + pad * 2; out.height = h + pad * 2; const o = out.getContext('2d'); if (!o) return null
  // 몸 위에 얹힌 것으로 보이게: 아래로 옅은 그늘 한 겹
  o.shadowColor = 'rgba(48,22,10,.42)'; o.shadowBlur = 7; o.shadowOffsetY = 4; o.drawImage(a, x0, y0, w, h, pad, pad, w, h)
  return { canvas: out, w, h }
}
/** 같은 그림과 색은 한 번만 만든다. 그림이 비었거나 못 받으면 null */
export function cutPicture(p: PlacePicture, color?: ColorWord): Promise<Cut | null> { const k = `${typeof p === 'string' ? p : `${p.src}#${p.x},${p.y}`}|${color ?? ''}`; let v = done.get(k); if (!v) { v = make(p, color).catch(() => { done.delete(k); return null }); done.set(k, v) } return v }
export const CUT_PAD = 10
