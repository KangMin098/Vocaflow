// apps/web/src/components/kids/__tests__/sight-pop.test.tsx
// @vitest-environment happy-dom
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, validSightPop } from '../contracts'
import { KidsActivityView } from '../Activities'
import { SIGHT_WORD_LIST, sightPopActivity } from '@/lib/play-content/sight-words'
import manifest from '@/lib/play-content/sight-words.json'
import { scoredWords } from '@/app/kids/_data/word-memory'

const guide = '/kids/media/t/guide.wav'
const list = ['the', 'and', 'is', 'see', 'can'].map(word => ({ word, audio: `/kids/media/sight/${word}.mp3` }))

describe('sight-pop', () => {
  it('lists only baked words: real files with matching hashes, unique, tiers 1-5 easiest-first', () => {
    const words = manifest.words as Record<string, { audio: string; sha256: string; tier?: number }>
    const names = Object.keys(words)
    expect(new Set(names.map(word => word.toLowerCase())).size).toBe(names.length)
    for (const [word, item] of Object.entries(words)) {
      expect(item.audio).toBe(`/kids/media/sight/${word.toLowerCase()}.mp3`)
      const file = resolve(__dirname, '../../../../public', item.audio.slice(1))
      expect(existsSync(file), item.audio).toBe(true)
      expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(item.sha256)
      expect(item.tier).toBeGreaterThanOrEqual(1)
      expect(item.tier).toBeLessThanOrEqual(5)
    }
    const tiers = SIGHT_WORD_LIST.map(item => item.tier ?? 0)
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b))
    // 목록이 있으면 놀이터 첫 판(앞 5낱말)이 모두 만들어진다
    if (SIGHT_WORD_LIST.length >= 4) expect(SIGHT_WORD_LIST.slice(0, 5).every(word => sightPopActivity(word, SIGHT_WORD_LIST, 'x', guide) && validSightPop(sightPopActivity(word, SIGHT_WORD_LIST, 'x', guide)!))).toBe(true)
  })
  it('builds four distinct bubbles including the heard word', () => {
    const activity = sightPopActivity(list[0], list, 's', guide)!
    expect(activity.bubbles).toHaveLength(4)
    expect(activity.bubbles).toContain('the')
    expect(validSightPop(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(['the'])
    expect(scoredWords(activity)).toEqual([])
    expect(sightPopActivity(list[0], list.slice(0, 3), 's2', guide)).toBeNull()
    expect(validSightPop({ ...activity, audio: 'https://example.com/x.mp3' })).toBe(false)
  })
  describe('view', () => {
    let host: HTMLDivElement, root: Root
    beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
    afterEach(() => { act(() => root.unmount()); host.remove() })
    it('pops the heard word', () => {
      const onComplete = vi.fn()
      act(() => root.render(<KidsActivityView activity={sightPopActivity(list[0], list, 's', guide)!} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />))
      act(() => host.querySelector<HTMLButtonElement>('.kids-answer[aria-label="풍선 the"]')!.click())
      act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
      expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sight-pop', firstCorrect: true, firstResponse: ['the'] }))
    })
  })
})
