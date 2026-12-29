// apps/web/src/components/kids/papercut/game-art/__tests__/desk-cave-stage.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameArtSwitchContext } from '../context'
import { activityStageKey } from '../use-activity-stage'
import { PaperIslandContext, PaperScreenContext } from '../../screen-context'
import { PaperInvitation } from '../../PaperFrame'
import { TraceActivity } from '../../../activities/TraceActivity'
import { RepeatActivity } from '../../../activities/RepeatActivity'
import { LetterTilesActivity } from '../../../activities/LetterFrames'
import type { KidsActivity } from '../../../contracts'

vi.mock('../../../PlayLocalRecordings', () => ({ usePlayLocalRecordings: () => null, usePlayClipCourse: () => null }))
vi.mock('@/lib/play-content/sfx', async original => ({ ...await original<object>(), sfx: vi.fn(), sfxStep: vi.fn() }))
const target = { word: 'cat', ko: '고양이', kind: 'shape' as const, value: 'cat', audio: '/test/cat.wav' }
const tiles: Extract<KidsActivity, { kind: 'letter-tiles' }> = { id: 'tiles', kind: 'letter-tiles', target, tiles: [...'act'].map(letter => ({ letter })), instruction: '', instructionAudio: '' }
const trace: Extract<KidsActivity, { kind: 'trace' }> = { id: 'trace', kind: 'trace', letter: 'S', letterAudio: '', instruction: '', instructionAudio: '' }
const repeat: Extract<KidsActivity, { kind: 'repeat' }> = { id: 'repeat', kind: 'repeat', target, instruction: '', instructionAudio: '' }
let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(island: string, kind: 'trace' | 'repeat' | 'letter-tiles', invite = false, complete = vi.fn(), paper = true, art = true) {
  const activity = kind === 'trace' ? trace : kind === 'repeat' ? repeat : tiles
  const props = { play: vi.fn(), onComplete: complete }
  const content = invite ? <PaperInvitation activity={activity} onStart={vi.fn()} busy={false} /> : kind === 'trace' ? <TraceActivity {...props} activity={trace} /> : kind === 'repeat' ? <RepeatActivity {...props} activity={repeat} /> : <LetterTilesActivity {...props} activity={tiles} />
  await act(async () => root.render(<GameArtSwitchContext.Provider value={art}><PaperIslandContext.Provider value={island}><PaperScreenContext.Provider value={paper ? 'activity' : null}>{content}</PaperScreenContext.Provider></PaperIslandContext.Provider></GameArtSwitchContext.Provider>))
}
const image = () => host.querySelector<HTMLImageElement>('.pc-invite-stage,.pc-activity-stage,.pc-tiles-stage')
describe('desk and cave reuse in actual activity controllers', () => {
  for (const [island, n] of [['letter-island', 2], ['phonics-island', 3]] as const) {
    for (const kind of ['trace', 'repeat', 'letter-tiles'] as const) for (const invite of [true, false]) {
      it(`${island} ${kind} ${invite ? 'invitation' : 'body'} falls back on an image error`, async () => {
        const stem = kind === 'repeat' ? 'cave' : 'desk'
        await render(island, kind, invite)
        expect(image()?.getAttribute('src')).toBe(`/kids/papercut/stage-${stem}-island${n}.webp`)
        await act(async () => image()!.dispatchEvent(new Event('error')))
        expect(image()?.getAttribute('src')).toBe(`/kids/papercut/stage-${stem}-island1.webp`)
      })
    }
    it(`${island} preserves the first wrong tile response after solving`, async () => {
      const done = vi.fn()
      await render(island, 'letter-tiles', false, done)
      for (const letter of 'taccat') await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="글자 ${letter}"]`)!.click())
      await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Next activity"]')!.click())
      expect(done).toHaveBeenCalledWith({ independent: true, activityId: 'tiles', kind: 'letter-tiles', firstCorrect: false, assisted: false, firstResponse: ['t', 'a', 'c'] })
    })
  }
  it('retains default, unregistered, classic and art-off behavior', async () => {
    expect(activityStageKey('write', 'letter-island', () => false)).toBe('stage-desk-island1')
    expect(activityStageKey('speak', 'phonics-island', () => false)).toBe('stage-cave-island1')
    await render('sound-island', 'repeat'); expect(image()?.getAttribute('src')).toBe('/kids/papercut/stage-cave-island1.webp')
    await render('letter-island', 'repeat', false, vi.fn(), false); expect(image()).toBeNull()
    await render('letter-island', 'repeat', false, vi.fn(), true, false); expect(image()).toBeNull()
  })
})
