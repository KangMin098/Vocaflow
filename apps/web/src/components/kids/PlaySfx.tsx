// apps/web/src/components/kids/PlaySfx.tsx
'use client'
import { useEffect, type RefObject } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'

const TAPPABLE = '.kids-button,.kids-answer,.play-space-card,.play-dock-place,.kids-course-card button,.play-game-tile,.play-gift-box'

/** 새로 나타난 화면 조각 → 효과음(축하가 겹치면 큰 것 하나만). */
export function sfxForAdded(node: Element): SfxName | null {
  const has = (selector: string) => node.matches(selector) || !!node.querySelector(selector)
  if (has('.play-ghost-crown')) return 'best'
  if (has('.play-complete-ribbon')) return 'finish'
  if (has('.play-gift-card')) return 'gift'
  if (has('.play-burst')) return 'burst'
  const moment = node.matches('.play-run-moment') ? node : node.querySelector('.play-run-moment')
  if (moment) { const id = moment.getAttribute('data-moment'); return id === 'last' ? 'last' : id === 'half' || id === 'near' ? 'half' : 'start' }
  const cheer = node.matches('.play-combo-cheer') ? node : node.querySelector('.play-combo-cheer')
  if (cheer) return cheer.closest('.play-combo')?.getAttribute('data-level') === 'hot' ? 'combo-hot' : 'combo'
  if (has('.play-space-sticker')) return 'stamp'
  if (has('.play-friend')) return 'flip'
  return null
}

/** 놀이 상태가 바뀐 자리 → 효과음. 활동마다 따로 연결하지 않아도 코스·놀이터가 같은 소리를 낸다. */
export function sfxForState(node: Element, attribute: string): SfxName | null {
  const value = node.getAttribute(attribute)
  if (attribute === 'data-state' && value === 'solved' && node.classList.contains('kids-activity-board')) return 'correct'
  if (attribute === 'data-choice-state') return value === 'out' ? 'retry' : value === 'hint' ? 'hint' : null
  if (attribute === 'data-matched' && value === 'true') return 'correct'
  if (attribute === 'data-face-up' && value === 'true') return 'flip'
  if (attribute === 'data-opened' && value === 'true') return 'mail'
  return null
}

/** 놀이 화면 전체에 효과음을 단다: 누를 때 톡, 맞히면 딩동, 축하가 나타나면 팡파르. */
export function PlaySfx({ root }: { root: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const host = root.current
    if (!host) return
    const last = new Map<SfxName, number>()
    const fire = (name: SfxName | null) => {
      if (!name) return
      const now = performance.now()
      if (now - (last.get(name) ?? -1e9) < 120) return
      last.set(name, now); sfx(name)
    }
    const tap = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest(TAPPABLE) as HTMLButtonElement | null
      if (target && !target.disabled && target.getAttribute('aria-disabled') !== 'true') fire('tap')
    }
    const observer = new MutationObserver(records => {
      let picked: SfxName | null = null
      for (const record of records) {
        if (record.type === 'attributes' && record.target instanceof Element) picked ??= sfxForState(record.target, record.attributeName ?? '')
        else for (const node of Array.from(record.addedNodes)) if (node instanceof Element) { const name = sfxForAdded(node); if (name) { picked = name; break } }
      }
      fire(picked)
    })
    observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'data-choice-state', 'data-matched', 'data-face-up', 'data-opened'] })
    host.addEventListener('pointerdown', tap)
    return () => { observer.disconnect(); host.removeEventListener('pointerdown', tap) }
  }, [root])
  return null
}
