// apps/web/src/components/wordvault/__tests__/listen-panel-shuffle-toggle.test.tsx
// @vitest-environment node
// T-0495 — 듣기 모드 셔플 토글: 44px · aria-pressed · 색 아닌 켜짐 표시. 다른 재생 조작은 그대로.
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { ListenPanel, type ListenPanelProps } from '../ListenPanel'
import type { ListenSettings, WordItem } from '../types'

const word = { id: 1, word: 'harbor', pos: 'n.', meaning: '항구', exampleEn: 'The harbor was calm.', level: 'A2', levelClass: 'a2', mastery: 1 } as unknown as WordItem
const settings = (shuffle: boolean): ListenSettings => ({ content: 'word-meaning', speed: 1, gap: 2, repeat: 1, shuffle } as unknown as ListenSettings)
const props = (shuffle: boolean, onSettingsChange = vi.fn()): ListenPanelProps => ({
  allWords: [word], selectedIds: new Set([1]), settings: settings(shuffle), onSettingsChange,
  onStartPlay: vi.fn(), onStop: vi.fn(), onTogglePause: vi.fn(), onNext: vi.fn(), onPrev: vi.fn(),
  isPlaying: true, isPaused: false, currentIndex: 0, queueLength: 1, currentWord: word,
})
const button = (html: string, label: string) => html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? ''

describe('ListenPanel shuffle toggle', () => {
  it('(a) exposes its state with aria-pressed (false / true)', () => {
    expect(button(renderToString(<ListenPanel {...props(false)} />), '셔플')).toContain('aria-pressed="false"')
    expect(button(renderToString(<ListenPanel {...props(true)} />), '셔플')).toContain('aria-pressed="true"')
  })

  it('(b) is a 44px target like its siblings, not 34px', () => {
    const b = button(renderToString(<ListenPanel {...props(false)} />), '셔플')
    expect(b).toContain('h-11 w-11')
    expect(b).not.toContain('h-[34px]')
    expect(b).toContain('type="button"')
  })

  it('(c) "on" has a non-colour cue (ring) present only when on', () => {
    const on = button(renderToString(<ListenPanel {...props(true)} />), '셔플')
    const off = button(renderToString(<ListenPanel {...props(false)} />), '셔플')
    expect(on).toMatch(/\bring-2\b/)
    expect(off).not.toMatch(/\bring-2\b/)
  })

  it('(d) click still toggles once; other playback controls unchanged (44px, labels)', () => {
    const onSettingsChange = vi.fn()
    // 실제 렌더 트리에서 셔플 단추의 onClick 을 찾아 부른다
    const find = (node: unknown): ReactElement<{ onClick: () => void }> | null => {
      if (!node || typeof node !== 'object') return null
      if (Array.isArray(node)) { for (const n of node) { const r = find(n); if (r) return r } return null }
      const el = node as ReactElement<Record<string, unknown>>
      if (el.props?.['aria-label'] === '셔플') return el as ReactElement<{ onClick: () => void }>
      return find(el.props?.children)
    }
    const tree = ListenPanel(props(false, onSettingsChange)) as ReactElement
    find(tree)!.props.onClick()
    expect(onSettingsChange).toHaveBeenCalledTimes(1)
    expect(onSettingsChange).toHaveBeenCalledWith(expect.objectContaining({ shuffle: true }))
    const html = renderToString(<ListenPanel {...props(false)} />)
    for (const label of ['이전', '일시정지/재개', '다음', '정지']) expect(button(html, label)).toContain('h-11 w-11')
  })
})
