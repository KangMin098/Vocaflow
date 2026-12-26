// apps/web/src/components/kids/__tests__/chant-sing-along.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChantSingAlong } from '../PlayChantLibrary'
import { chantAudio, chantLine, chantLyric } from '@/lib/play-content/chant-lines'
import manifest from '@/lib/play-content/chant-lines.json'
import { validReadAlong } from '../activities/readAlong'
import { UNIT_WORDS } from '@/app/kids/_data/content-words'
import { projectPlayChantUnits } from '@/lib/play-content/chants'
import type { KidsUnit, KidsWord } from '../contracts'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const track = vi.hoisted(() => vi.fn())
vi.mock('@/lib/analytics/client', () => ({ track }))
const kid = (word: string) => ({ word, ko: word, kind: 'shape', value: word, audio: `/kids/media/${word}.wav` }) as KidsWord
const lines = (manifest as { lines: Record<string, { text: string; cues: number[]; sha256: string }> }).lines

describe('chant lyric and baked lines', () => {
  it('repeats each word and closes with a natural list', () => {
    expect(chantLyric(['book', 'cup', 'hat'])).toBe('Book, book, book! Cup, cup, cup! Hat, hat, hat! Book, cup and hat!')
    expect(chantLyric(['sun', 'moon'])).toBe('Sun, sun, sun! Moon, moon, moon! Sun and moon!')
    expect(chantLyric(['sun'])).toBe('')
    expect(chantAudio(['sun', 'moon'])).toBe('/kids/media/chants/sun-moon.mp3')
  })
  it('has a valid, hash-matching baked line for every curriculum chant group', () => {
    const units = Object.entries(UNIT_WORDS).map(([id, wordIds]) => ({ id, title: id, courseIds: [], quizId: `${id}-q`, wordIds: [...wordIds] })) as KidsUnit[]
    const words = [...new Set(Object.values(UNIT_WORDS).flat())].map(kid)
    const groups = projectPlayChantUnits(units, words).flatMap(unit => unit.groups.map(group => group.map(word => word.word)))
    expect(groups.length).toBeGreaterThan(0)
    for (const group of groups) {
      const sung = chantLine(group)
      expect(sung, group.join('-')).not.toBeNull()
      expect(validReadAlong(sung!.line)).toBe(true)
      const file = join(process.cwd(), 'public', sung!.audio)
      expect(existsSync(file)).toBe(true)
      expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(lines[sung!.audio].sha256)
    }
  })
  it('every baked entry (curriculum + published units) is a valid line over its own lyric and file', () => {
    expect(Object.keys(lines).length).toBeGreaterThanOrEqual(12)
    for (const [audio, entry] of Object.entries(lines)) {
      const words = audio.replace('/kids/media/chants/', '').replace('.mp3', '').split('-')
      expect(chantLine(words)?.audio, audio).toBe(audio)
      expect(createHash('sha256').update(readFileSync(join(process.cwd(), 'public', audio))).digest('hex')).toBe(entry.sha256)
    }
  })
  it('refuses a line whose lyric no longer matches the group', () => {
    const audio = chantAudio(['sun', 'moon'])
    expect(chantLine(['sun', 'moon'], { [audio]: { text: 'Sun and moon!', cues: [0, 0.2, 0.4], sha256: 'x' } })).toBeNull()
  })
})

describe('ChantSingAlong', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  const group = ['sun', 'moon', 'star', 'rain'].map(kid)
  it('plays the baked chant and lights the word being sung', async () => {
    const play = vi.fn(), stop = vi.fn()
    act(() => root.render(<ChantSingAlong words={group} play={play} stop={stop} />))
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Sing the chant"]')!.click())
    expect(stop).toHaveBeenCalled(); expect(play).toHaveBeenCalledWith('/kids/media/chants/sun-moon-star-rain.mp3')
    expect(track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'chant_sing', activity: 'chant' } })
    const cues = lines['/kids/media/chants/sun-moon-star-rain.mp3'].cues
    act(() => root.render(<ChantSingAlong words={group} play={play} stop={stop} playingAudio="/kids/media/chants/sun-moon-star-rain.mp3" audioPosition={() => cues[3] + 0.01} />))
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 40)) })
    const spans = host.querySelectorAll('.play-chant-line span')
    expect(spans[3].getAttribute('data-lit')).toBe('true')
    expect(spans[3].textContent?.trim()).toBe('Moon,')
  })
  it('renders nothing for a group without a baked line', () => {
    act(() => root.render(<ChantSingAlong words={['box', 'fox'].map(kid)} play={vi.fn()} stop={vi.fn()} />))
    expect(host.innerHTML).toBe('')
  })
})
