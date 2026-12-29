// apps/web/src/components/kids/papercut/motion/day/course-pictures.ts
import type { Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

// 시트의 HTTP 성공만으로는 빈 칸을 알 수 없다. 별도 판정·발행 여부와는 무관한 표시 검사다.
export function hasInk(rgba: Uint8ClampedArray) {
  let count = 0
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 64) count++
  return count > rgba.length / 4 * .01
}

type Picture = { sheet?: string; cell: number; single?: boolean }

// 사전 확인과 실제 그리기가 같은 영역을 보게 한다. 단독 개발 보기의 여러 장 연속 번호는 16칸 단위다.
export function pictureFrame(p: Picture, width: number, height: number) {
  const side = p.single ? 1 : 4
  const w = width / side, h = height / side
  const n = p.sheet ? p.cell : p.cell % 16
  return [n % side * w, Math.floor(n / side) * h, w, h] as const
}

export async function canShowCells(cards: readonly Picture[], signal: AbortSignal) {
  const groups = new Map<string, Set<number>>()
  const singles = new Set<string>()
  for (const { sheet, cell, single } of cards) {
    if (!sheet || !Number.isInteger(cell) || cell < 0 || cell > (single ? 0 : 15)) return false
    if (groups.has(sheet) && singles.has(sheet) !== !!single) return false
    if (single) singles.add(sheet)
    if (!groups.has(sheet)) groups.set(sheet, new Set())
    groups.get(sheet)!.add(cell)
  }
  const results = await Promise.all([...groups].map(async ([src, cells]) => {
    const image = new Image()
    image.src = src
    await image.decode()
    if (signal.aborted) return false
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    for (const i of cells) {
      ctx.clearRect(0, 0, 48, 48)
      const rect = pictureFrame({ sheet: src, cell: i, single: singles.has(src) }, image.naturalWidth, image.naturalHeight)
      ctx.drawImage(image, ...rect, 0, 0, 48, 48)
      if (!hasInk(ctx.getImageData(0, 0, 48, 48).data)) return false
    }
    return true
  }))
  return results.length > 0 && results.every(Boolean)
}

// Pixi가 관리하는 원본은 그대로 두고 잘라 쓴 텍스처만 정리한다.
export function coursePictures(PIXI: SceneContext['PIXI'], sheets: string[]) {
  const cells = new Map<string, Texture>()
  return {
    get(p: Picture) {
      const src = p.sheet ?? sheets[Math.floor(p.cell / 16)]
      const key = src + '#' + (p.single ? 'whole' : p.cell)
      const known = cells.get(key)
      if (known) return known
      const sheet = PIXI.Assets.get<Texture>(src)
      const frame = new PIXI.Rectangle(...pictureFrame(p, sheet.width, sheet.height))
      const texture = new PIXI.Texture({ source: sheet.source, frame })
      cells.set(key, texture)
      return texture
    },
    destroy() { for (const texture of cells.values()) texture.destroy(false) },
  }
}
