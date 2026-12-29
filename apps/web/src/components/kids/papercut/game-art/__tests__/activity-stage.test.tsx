// apps/web/src/components/kids/papercut/game-art/__tests__/activity-stage.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { GameArtSwitchContext } from '../context'
import { activityStageKey } from '../use-activity-stage'
import { PaperIslandContext, PaperScreenContext, usePaperIslandId } from '../../screen-context'
import { PapercutRoot } from '../../PapercutRoot'
import { PaperInvitation } from '../../PaperFrame'
import { ChoiceActivity } from '../../../activities/ChoiceActivity'
import type { KidsActivity, KidsWord } from '../../../contracts'

vi.mock('@/lib/play-content/sfx', async original => ({ ...await original<object>(), sfx: vi.fn(), sfxStep: vi.fn() }))
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/test/sun.wav' }
const moon: KidsWord = { ...sun, word: 'moon', ko: '달', value: 'moon' }
const activity: Extract<KidsActivity, { kind: 'listen' }> = { id: 'theme-listen', kind: 'listen', instruction: 'Listen', instructionAudio: sun.audio, target: sun, choices: [sun, moon] }
let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(island: string, invite = false, onComplete = vi.fn()) {
  await act(async () => root.render(<GameArtSwitchContext.Provider value><PaperIslandContext.Provider value={island}><PaperScreenContext.Provider value="activity">{invite ? <PaperInvitation activity={activity} onStart={() => {}} busy={false} /> : <ChoiceActivity activity={activity} play={() => {}} onComplete={onComplete} />}</PaperScreenContext.Provider></PaperIslandContext.Provider></GameArtSwitchContext.Provider>))
}
const stage = () => host.querySelector<HTMLImageElement>('.pc-invite-stage,.pc-choice-stage:not(.pc-choice-sway)')!
async function click(selector: string) { await act(async () => host.querySelector<HTMLElement>(selector)!.click()) }

describe('activity island stages', () => {
  it('forwards cosmetic identity through the actual root', async () => {
    function Probe() { return <output>{usePaperIslandId() ?? 'default'}</output> }
    await act(async () => root.render(<PapercutRoot screen="activity" islandId="letter-island"><Probe /></PapercutRoot>))
    expect(host.querySelector('output')?.textContent).toBe('letter-island')
    await act(async () => root.render(<PapercutRoot screen="activity"><Probe /></PapercutRoot>))
    expect(host.querySelector('output')?.textContent).toBe('default')
  })
  it('keeps defaults for missing variants, other islands and other scene types', () => {
    expect(activityStageKey('choose', 'letter-island', () => false)).toBe('stage-stump-island1')
    expect(activityStageKey('choose', 'phonics-island', () => false)).toBe('stage-stump-island1')
    expect(activityStageKey('choose', null)).toBe('stage-stump-island1')
    expect(activityStageKey('book', 'letter-island')).toBe('stage-book-island1')
    expect(activityStageKey(null, 'letter-island')).toBe('')
  })
  for (const [id, n] of [['letter-island', 2], ['phonics-island', 3]] as const) {
    for (const invite of [true, false]) it(`shares ${id} stage and image-error fallback in ${invite ? 'invitation' : 'choice'}`, async () => {
      await render(id, invite)
      expect(stage().getAttribute('src')).toBe(`/kids/papercut/stage-stump-island${n}.webp`)
      expect(host.querySelector('.pc-choice-sway')).toBeNull()
      await act(async () => stage().dispatchEvent(new Event('error')))
      expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-stump-island1.webp')
    })
    it(`preserves first-answer evidence and completion under ${id}`, async () => {
      const complete = vi.fn()
      await render(id, false, complete)
      await click('[aria-label="달"]')
      expect(complete).not.toHaveBeenCalled()
      await click('[aria-label="해"]')
      await click('[aria-label^="Next"]')
      expect(complete).toHaveBeenCalledTimes(1)
      expect(complete.mock.calls[0][0]).toEqual({ independent: true, activityId: activity.id, kind: 'listen', firstCorrect: false, assisted: false, firstResponse: ['moon'] })
    })
  }
})
