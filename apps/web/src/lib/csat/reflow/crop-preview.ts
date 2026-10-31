// apps/web/src/lib/csat/reflow/crop-preview.ts
import type { CropRect } from './paper-marks'

/** Trim only blank raster margins; all printed text, underlines and figures remain. */
export function printedBounds(data: Uint8ClampedArray, width: number, height: number, padding = 8): CropRect | null {
  if (width < 1 || height < 1 || data.length !== width * height * 4) return null
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (data[i + 3] < 16 || (data[i] >= 250 && data[i + 1] >= 250 && data[i + 2] >= 250)) continue
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
  }
  if (right < left) return null
  left = Math.max(0, left - padding); right = Math.min(width, right + padding + 1)
  top = Math.max(0, top - padding); bottom = Math.min(height, bottom + padding + 1)
  return { left: left / width, top: top / height, width: (right - left) / width, height: (bottom - top) / height }
}

/** Keep highlights attached to the same ink after removing blank margins. */
export function previewRect(rect: CropRect, bounds: CropRect): CropRect {
  const left = Math.max(0, (rect.left - bounds.left) / bounds.width)
  const top = Math.max(0, (rect.top - bounds.top) / bounds.height)
  const right = Math.min(1, (rect.left + rect.width - bounds.left) / bounds.width)
  const bottom = Math.min(1, (rect.top + rect.height - bounds.top) / bounds.height)
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}
