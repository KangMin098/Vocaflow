// apps/web/src/components/kids/papercut/motion/craft/cloth.ts
// 무늬 색을 입힐 천: 지금 입은 윗옷의 색만 골라 흰 펠트로 바꾼 겹. 결과 그늘은 그대로 두고 색은 Pixi 의 tint 가 곱해 입힌다.
// 새 그림 파일을 두지 않는다 — 열두 주인공의 조각에서 그때 오려 낸다(색을 말했을 때 한 번, 뒤에는 기억한 것).
export type Cloth = { canvas: HTMLCanvasElement; w: number; h: number }
type Box = { x: number; y: number; w: number; h: number }
const kept = new Map<string, Cloth | null>()
/** 그 화소가 천인가: 밝기를 뺀 색결이 윗옷과 같다. dark = 그늘에서도 같은 천으로 보는 폭 */
export function isCloth(r: number, g: number, b: number, top: readonly number[]): boolean {
  const l = 0.3 * r + 0.59 * g + 0.11 * b, t = 0.3 * top[0] + 0.59 * top[1] + 0.11 * top[2]; if (l < t * 0.45 || l > t * 1.35 + 12) return false
  return Math.hypot(r / l - top[0] / t, g / l - top[1] / t, b / l - top[2] / t) < 0.17
}
export function clothOf(key: string, image: CanvasImageSource, f: Box, top: readonly number[]): Cloth | null {
  const had = kept.get(key); if (had !== undefined) return had
  const canvas = document.createElement('canvas'); canvas.width = f.w; canvas.height = f.h; const c = canvas.getContext('2d', { willReadFrequently: true }); if (!c) return null
  c.drawImage(image, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); const d = c.getImageData(0, 0, f.w, f.h), p = d.data, t = 0.3 * top[0] + 0.59 * top[1] + 0.11 * top[2], on = new Uint8Array(f.w * f.h); let n = 0
  for (let i = 0; i < on.length; i++) if (p[i * 4 + 3] > 60 && isCloth(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], top)) { on[i] = 1; n++ }
  if (n < on.length * 0.03) { kept.set(key, null); return null }
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    // 이웃 아홉의 평균으로 가장자리를 부드럽게
    let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < f.w && Y < f.h) s += on[Y * f.w + X] }
    const i = (y * f.w + x) * 4, l = Math.min(255, ((0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / t) * 232); p[i] = p[i + 1] = p[i + 2] = l; p[i + 3] = (p[i + 3] * Math.min(1, Math.max(0, (s - 1.5) / 5)))
  }
  c.putImageData(d, 0, 0); const made = { canvas, w: f.w, h: f.h }; kept.set(key, made); return made
}
