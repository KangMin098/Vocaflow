// apps/web/src/components/kids/papercut/motion/picture.ts
// 앱의 낱말 그림을 틀에 끼운다 — 한 장짜리(pics/<낱말>.webp)든 4×4 묶음의 한 칸이든 빈 가장자리를 잘라 하나의 텍스처로 만든다.
// 묶음 칸(납작한 카드 그림)에는 흰 종이 테를 둘러 종이 무대와 맞춘다. 펠트 입체 한 장짜리에는 테를 두르지 않는다.
import type { Texture } from 'pixi.js'
import type { SceneContext } from './PixiStage'
import type { Cut } from './home/parts'

export type PictureRef = { src: string; x?: number; y?: number; columns?: number; rows?: number }
const TALL = 460, RIM = 13

export function pictureTexture(PIXI: SceneContext['PIXI'], sheet: Texture, ref: PictureRef): Texture {
  try {
    const n = ref.columns ?? 1, m = ref.rows ?? 1, W = sheet.source.pixelWidth / n, H = sheet.source.pixelHeight / m, image = sheet.source.resource as CanvasImageSource, cell = document.createElement('canvas')
    cell.width = Math.round(W); cell.height = Math.round(H)
    const g = cell.getContext('2d', { willReadFrequently: true }); if (!g) return sheet
    g.drawImage(image, (ref.x ?? 0) * W, (ref.y ?? 0) * H, W, H, 0, 0, cell.width, cell.height)
    const d = g.getImageData(0, 0, cell.width, cell.height).data
    let x0 = cell.width, x1 = 0, y0 = cell.height, y1 = 0
    for (let y = 0; y < cell.height; y++) for (let x = 0; x < cell.width; x++) if (d[(y * cell.width + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    if (x1 <= x0 || y1 <= y0) return sheet
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = TALL / Math.max(w, h), rim = n * m > 1 ? RIM : 0, out = document.createElement('canvas'); out.width = Math.ceil(w * k) + 2 * rim; out.height = Math.ceil(h * k) + 2 * rim
    const o = out.getContext('2d'); if (!o) return sheet
    o.imageSmoothingQuality = 'high'
    if (rim) {
      const white = document.createElement('canvas'); white.width = out.width; white.height = out.height
      const q = white.getContext('2d')!; q.drawImage(cell, x0, y0, w, h, rim, rim, w * k, h * k); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fffdf6'; q.fillRect(0, 0, white.width, white.height)
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; o.drawImage(white, rim * 0.8 * Math.cos(a), rim * 0.8 * Math.sin(a)) }
    }
    o.drawImage(cell, x0, y0, w, h, rim, rim, w * k, h * k)
    return new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: out }) })
  } catch { return sheet }
}
/** 부품 시트에서 오리는 함수와 같은 모양 — 틀은 어느 쪽인지 모른다 */
export function pictureCut(PIXI: SceneContext['PIXI'], sheet: Texture, ref: PictureRef): Cut<string> {
  const t = pictureTexture(PIXI, sheet, ref)
  return (_name, ax = 0.5, ay = 0.5) => { const s = new PIXI.Sprite(t); s.anchor.set(ax, ay); return s }
}
