// apps/web/src/lib/csat/reflow/__tests__/crop-preview.test.ts
import { describe, expect, it } from 'vitest'
import { printedBounds, previewRect } from '../crop-preview'

describe('원본 여백 제거와 밑줄 좌표 보존', () => {
  it('투명·흰 여백만 제거하고 떨어진 도형과 흐린 인쇄선까지 포함한다', () => {
    const data = new Uint8ClampedArray(100 * 100 * 4).fill(255)
    const ink = (x: number, y: number, gray: number) => data.set([gray, gray, gray, 255], (y * 100 + x) * 4)
    ink(20, 30, 0); ink(70, 80, 0); ink(90, 10, 245)
    data.set([0, 0, 0, 0], 0)
    expect(printedBounds(data, 100, 100, 0)).toEqual({ left: .2, top: .1, width: .71, height: .71 })
  })
  it('빈 그림이나 잘못된 픽셀 데이터는 잘라내지 않는다', () => {
    expect(printedBounds(new Uint8ClampedArray(400).fill(255), 10, 10)).toBeNull()
    expect(printedBounds(new Uint8ClampedArray(1), 10, 10)).toBeNull()
  })
  it('같은 인쇄 위치의 강조 상자를 새 이미지의 비율 좌표로 옮긴다', () => {
    const r = previewRect({ left: .3, top: .4, width: .2, height: .1 }, { left: .1, top: .2, width: .8, height: .5 })
    expect(r.left).toBeCloseTo(.25)
    expect(r.top).toBeCloseTo(.4)
    expect(r.width).toBeCloseTo(.25)
    expect(r.height).toBeCloseTo(.2)
  })
})
