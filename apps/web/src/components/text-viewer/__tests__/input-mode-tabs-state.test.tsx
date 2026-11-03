// apps/web/src/components/text-viewer/__tests__/input-mode-tabs-state.test.tsx
// T-0492 — 고른 입력 방식을 색 · 점만으로 알리지 않는다. 실제 InputModeTabs 를 SSR 로 그린다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { InputModeTabs, type InputMode } from '../InputModeTabs'

const render = (value: InputMode) => renderToStaticMarkup(<InputModeTabs value={value} onChange={() => undefined} />)
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0])

describe('InputModeTabs 선택 상태', () => {
  it('묶음 이름 role=group aria-label=입력 방식', () => {
    expect(render('text')).toMatch(/^<div role="group" aria-label="입력 방식"/)
  })

  it.each([
    ['text', 0],
    ['file', 1],
    ['url', 2],
  ] as const)('%s 선택 → 그 버튼만 aria-pressed=true', (value, idx) => {
    const b = buttons(render(value))
    expect(b).toHaveLength(3)
    b.forEach((tag, i) => expect(tag).toContain(`aria-pressed="${i === idx}"`))
  })

  it('라벨 문구는 그대로', () => {
    const html = render('text')
    for (const t of ['텍스트', '파일', 'URL', '직접 입력 또는 붙여넣기', 'PDF · DOCX · TXT', '웹 페이지 가져오기']) expect(html).toContain(t)
  })
})
