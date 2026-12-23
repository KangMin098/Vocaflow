// apps/web/src/components/kids/papercut/game-art/__tests__/word-toys.test.tsx
// @vitest-environment happy-dom
// 낱말 놀잇감(r6 §3): 누르면 낱말 소리 · 짝 맞추기(카드 집기 → 물건 누르기) · 틀리면 카드가 남고 맞으면 꼬리표가 돋는다 · 평면 색 면 없이 판정 통과 원화만.
import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/play-content/sfx', () => ({ sfx: vi.fn(), sfxContext: vi.fn(() => null) }))
vi.mock('../../PapercutRoot', () => ({ wobble: vi.fn(), fold: vi.fn() }))

import { WordToys, type WordToySpec } from '../WordToys'

const TOYS: WordToySpec[] = [
  { word: 'moon', art: '/kids/papercut/words/moon.webp', layer: 'word-moon', audio: '/kids/media/expansion/moon.wav', x: 80, y: 20, h: '10vmin', tag: 'left' },
  { word: 'fish', art: '/kids/papercut/words/fish.webp', layer: 'word-fish', audio: '/kids/media/expansion/fish.wav', x: 40, y: 80, h: '10vmin', tag: 'right' },
]

let host: HTMLDivElement | null = null
afterEach(() => { if (host) { host.remove(); host = null } })

async function mount(node: React.ReactElement) {
  host = document.createElement('div')
  host.className = 'gm-host'
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(node) })
  // 쟁반은 효과(useEffect)에서 .gm-host 를 찾아 포털로 그린다
  await act(async () => {})
  return host
}

const click = async (el: Element | null) => { await act(async () => { (el as HTMLElement).click() }) }

describe('WordToys', () => {
  it('누르면 그 낱말 녹음을 낸다(onSay) · 원화 이름표를 단다', async () => {
    const onSay = vi.fn()
    const el = await mount(<WordToys toys={TOYS} onSay={onSay} />)
    const moon = el.querySelector('[data-word-target="moon"]')!
    expect(moon.getAttribute('aria-label')).toBe('moon 낱말 듣기')
    expect(moon.querySelector('img.wt-art')?.getAttribute('data-game-layer')).toBe('word-moon')
    expect(moon.querySelector('.wt-tag')?.textContent).toBe('moon')
    await click(moon)
    expect(onSay).toHaveBeenCalledWith('/kids/media/expansion/moon.wav')
    expect(moon.hasAttribute('data-saying')).toBe(true)
    // 짝 맞추기가 없으면 쟁반도 없다
    expect(el.querySelector('.wt-tray')).toBeNull()
  })

  it('짝 맞추기: 틀린 물건엔 붙지 않고, 맞는 물건엔 꼬리표가 돋으며, 다 붙이면 알린다', async () => {
    const el = await mount(<WordToys toys={TOYS} match={['moon', 'fish']} seed={3} onSay={vi.fn()} />)
    const tray = el.querySelector('.wt-tray')!
    expect(tray).not.toBeNull()
    // 소리만 듣고 찾도록 짝 물건의 꼬리표는 처음엔 숨는다
    expect(el.querySelector('[data-word-target="moon"]')!.hasAttribute('data-tag-hidden')).toBe(true)
    const moonCard = tray.querySelector('[data-card="moon"]')!
    await click(moonCard)
    expect(moonCard.getAttribute('aria-pressed')).toBe('true')
    expect(el.querySelector('[data-word-target="fish"]')!.getAttribute('aria-label')).toBe('moon 카드를 fish 그림에 붙이기')
    await click(el.querySelector('[data-word-target="fish"]'))
    expect(el.querySelector('[data-word-target="fish"]')!.hasAttribute('data-pinned')).toBe(false)
    await click(el.querySelector('[data-word-target="moon"]'))
    const moon = el.querySelector('[data-word-target="moon"]')!
    expect(moon.hasAttribute('data-pinned')).toBe(true)
    expect(moon.hasAttribute('data-tag-hidden')).toBe(false)
    expect((tray.querySelector('[data-card="moon"]') as HTMLButtonElement).disabled).toBe(true)
    expect(tray.querySelector('[aria-live]')!.textContent).toBe('')
    await click(tray.querySelector('[data-card="fish"]'))
    await click(el.querySelector('[data-word-target="fish"]'))
    expect(tray.querySelector('[aria-live]')!.textContent).toBe('모두 붙였어요')
  })

  it('꼬리표·카드·쟁반은 판정 통과 원화(prop-tag · prop-ribbon) 위에 그린다', async () => {
    const el = await mount(<WordToys toys={TOYS} match={['moon', 'fish']} />)
    expect(el.querySelector('.wt-tag-art')?.getAttribute('data-game-layer')).toBe('prop-tag')
    expect(el.querySelector('.wt-card-art')?.getAttribute('data-game-layer')).toBe('prop-tag')
    expect(el.querySelector('.wt-tray-art')?.getAttribute('data-game-layer')).toBe('prop-ribbon')
  })

  it('카드 차례는 물건 차례와 다르다(그대로 내려놓는 놀이가 되지 않게)', async () => {
    for (const seed of [1, 2, 3, 5, 7, 11]) {
      const el = await mount(<WordToys toys={TOYS} match={['moon', 'fish']} seed={seed} />)
      const order = [...el.querySelectorAll('[data-card]')].map(c => c.getAttribute('data-card'))
      expect(order).not.toEqual(['moon', 'fish'])
      host!.remove(); host = null
    }
  })
})
