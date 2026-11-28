// @vitest-environment happy-dom
// apps/web/src/components/csat/goal/v2/__tests__/RemainingCellsV2.test.tsx
// 남은 칸 → 근거 → 교재의 상태 전이 · 마지막 선택 · 키보드. 모션 값이 아니라 상태와 문구를 잰다.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { evidenceFixture } from '../../../../../../../../scripts/design/fixtures/goal-evidence'
import { RemainingCellsV2 } from '../RemainingCellsV2'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null, host: HTMLDivElement | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null })

function setup() {
  const f = evidenceFixture(), onBook = vi.fn(), onSelect = vi.fn()
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  act(() => root!.render(<RemainingCellsV2 view={f.view} goal={f.goal} bank={f.bank} sheets={f.sheets} onBook={onBook} onSelect={onSelect} />))
  return { onBook, onSelect }
}
const $ = <T extends Element = HTMLElement>(sel: string) => host!.querySelector(sel) as T | null
const buttonByText = (re: RegExp) => Array.from(host!.querySelectorAll('button')).find((b) => re.test(b.textContent ?? ''))!
const click = (el: Element) => act(() => { (el as HTMLElement).click() })
const road = () => $('[data-testid="remaining-cells"]')!
const esc = () => act(() => { road().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })

describe('남은 칸 → 근거 → 교재', () => {
  it('누르기 전: 현재→목표, 남은 칸 셋, 먼저 볼 칸의 이유가 보인다', () => {
    setup()
    expect($('h3')!.textContent).toContain('62점 · 4등급')
    expect(road().textContent).toContain('필수 능력 안정 11/14 · 남은 칸 3')
    expect(road().textContent).toContain('먼저 · 3등급 준비 단계 · 같은 단계에서 회당 평균 12.2점')
    expect(host!.querySelectorAll('button[aria-expanded="false"]').length).toBe(3)
  })
  it('칸을 누르면 그 칸의 회차별 정오(1/4 → 4/4)가 펼쳐지고, 교재로 이어진다', () => {
    const { onBook } = setup()
    click(buttonByText(/중심 의미/))
    const panel = () => $('[data-testid="cell-panel"]')!
    expect(panel().querySelector('[aria-label="1문항 맞음, 3문항 틀림"]')).not.toBeNull()
    expect(panel().querySelector('[aria-label="4문항 맞음, 0문항 틀림"]')).not.toBeNull()
    click(buttonByText(/이 칸의 교재로 이어 보기/))
    expect(panel().textContent).toContain('오늘 · 1단원 1꼭지 · 실제 2문항')
    expect(panel().textContent).toContain('근거 1/4 → 4/4 · 합 5/8')
    expect(document.activeElement?.textContent).toContain('주제 · 요지')
    click($('[data-testid="cell-book-open"]')!)
    expect(onBook).toHaveBeenCalledWith('R3-D2')
    click(buttonByText(/① 내 응답/))
    expect(panel().textContent).toContain('두 회차 합 5/8')
  })
  it('빠르게 칸을 바꿔 누르면 마지막 칸 하나만 펼쳐져 남는다', () => {
    const { onSelect } = setup()
    click(buttonByText(/중심 의미/)); click(buttonByText(/연결 · 흐름/)); click(buttonByText(/문맥 의미/))
    expect(host!.querySelectorAll('[data-testid="cell-panel"]').length).toBe(1)
    expect(road().dataset.open).toBe('V2-D2')
    expect($('[aria-label="0문항 맞음, 4문항 틀림"]')).not.toBeNull()
    expect(onSelect).toHaveBeenLastCalledWith('V2-D2')
  })
  it('Escape 로 교재 → 근거 → 닫기, 초점은 누른 칸으로 돌아온다', () => {
    setup()
    click(buttonByText(/중심 의미/)); click(buttonByText(/이 칸의 교재로 이어 보기/))
    esc(); expect(road().dataset.stage).toBe('evidence')
    esc(); expect(road().dataset.open).toBe('none')
    expect(document.activeElement?.id).toBe('cell-btn-R3-D2')
  })
  it('교재 꼭지가 없는 칸은 대기 지점에서 멈춘다', () => {
    setup()
    click(buttonByText(/연결 · 흐름/)); click(buttonByText(/이 칸의 교재로 이어 보기/))
    expect(road().textContent).toContain('교재 준비 대기')
    expect($('[data-testid="cell-book-open"]')).toBeNull()
  })
})
