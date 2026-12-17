// apps/web/src/components/kids/PlaySfx.tsx
'use client'
import { useEffect, type RefObject } from 'react'
import { sfx, suspendSfx, warmPlaySounds, type SfxName } from '@/lib/play-content/sfx'
import { haptic } from '@/lib/play-device/haptics'
import { playCheer, type CheerMoment } from '@/lib/play-content/voice'

/** 효과음 위에 얹는 핍의 영어 응원(있을 때만). */
const CHEER_OF: Partial<Record<SfxName, CheerMoment>> = { finish: 'finish', best: 'best', 'combo-hot': 'combo', gift: 'gift' }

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
  if (cheer) return cheer.closest('.play-combo')?.getAttribute('data-level')?.match(/hot|blaze/) ? 'combo-hot' : 'combo'
  if (has('.play-space-sticker')) return 'stamp'
  if (has('.play-friend')) return 'flip'
  if (has('.play-game-menu')) return 'open'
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
  if (attribute === 'data-miss' && value === 'true') return 'retry'
  return null
}

const SPARK_COLORS = ['#ffd23f', '#ff4f8b', '#22b573', '#2f80ed', '#ff8a1f', '#7b3fe4']
/** 누른 자리에서 작은 색 반짝이가 팡 퍼진다(장식 — 화면 읽기에서 빠지고, 움직임 줄이기에서는 나오지 않는다). */
export function spark(host: HTMLElement, x: number, y: number): HTMLElement | null {
  if (document.documentElement.dataset.reducedMotion === 'on' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null
  const burst = document.createElement('span')
  burst.className = 'play-tap-spark'; burst.setAttribute('aria-hidden', 'true')
  burst.style.left = `${x}px`; burst.style.top = `${y}px`
  for (let index = 0; index < 6; index++) {
    const dot = document.createElement('i')
    dot.style.setProperty('--spark-angle', `${index * 60 + 15}deg`); dot.style.background = SPARK_COLORS[index]
    burst.append(dot)
  }
  host.append(burst)
  window.setTimeout(() => burst.remove(), 650)
  return burst
}

/** 놀이 화면 전체에 효과음을 단다: 누를 때 톡, 맞히면 딩동, 축하가 나타나면 팡파르. */
export function PlaySfx({ root }: { root: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const host = root.current
    if (!host) return
    const cancelWarmup = warmPlaySounds()
    const last = new Map<SfxName, number>()
    const fire = (name: SfxName | null) => {
      if (!name) return
      const now = performance.now()
      if (now - (last.get(name) ?? -1e9) < 120) return
      last.set(name, now); sfx(name); haptic(name)
      const cheer = CHEER_OF[name]
      if (cheer) window.setTimeout(() => playCheer(cheer), 450)
    }
    const tap = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest(TAPPABLE) as HTMLButtonElement | null
      if (target && !target.disabled && target.getAttribute('aria-disabled') !== 'true') { fire('tap'); spark(host, event.clientX, event.clientY) }
    }
    const observer = new MutationObserver(records => {
      let picked: SfxName | null = null
      for (const record of records) {
        if (record.type === 'attributes' && record.target instanceof Element) picked ??= sfxForState(record.target, record.attributeName ?? '')
        else for (const node of Array.from(record.addedNodes)) if (node instanceof Element) { const name = sfxForAdded(node); if (name) { picked = name; break } }
      }
      fire(picked)
    })
    observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'data-choice-state', 'data-matched', 'data-face-up', 'data-opened', 'data-miss'] })
    // 패드 앱이 뒤로 가면 효과음 장치를 재운다(배터리·다른 앱 소리 보호). 다음 소리에서 다시 깨운다.
    const hidden = () => { if (document.visibilityState === 'hidden') suspendSfx() }
    host.addEventListener('pointerdown', tap); document.addEventListener('visibilitychange', hidden)
    return () => { cancelWarmup?.(); observer.disconnect(); host.removeEventListener('pointerdown', tap); document.removeEventListener('visibilitychange', hidden) }
  }, [root])
  return null
}
