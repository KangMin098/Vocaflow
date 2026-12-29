// apps/web/src/components/kids/__tests__/letter-sound-activities.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineReceipt, PlayOfflineError } from '@/app/kids/_data/offline-server'

// Only the pure receipt grader is exercised; its server neighbours are isolated.
vi.mock('server-only', () => ({}))
vi.mock('@/app/kids/_data/curriculum-server', () => ({ kidsCurriculumContext: vi.fn() }))
vi.mock('@/app/kids/_data/load-course', () => ({ loadKidsCourse: vi.fn() }))
vi.mock('@/app/kids/_data/bundle-server', () => ({ playBundlesEnabled: vi.fn() }))
vi.mock('@/app/kids/_data/rewards-server', () => ({ kidsRewardsContext: vi.fn(), kidsRewardsEnabled: vi.fn() }))
vi.mock('@/app/kids/actions', () => ({ saveKidsProgress: vi.fn() }))
vi.mock('@/app/kids/_data/profiles', () => ({ UUID: /^$/, guardianClient: vi.fn(), ownedChild: vi.fn() }))
import { KidsActivityView } from '../Activities'
import { ACTIVITY_REGISTRY } from '../activities/registry'
import { activityWords, courseAssets, expectedActivityResponse, isCourseReady, type KidsActivity, type KidsCourse, type KidsWord } from '../contracts'

const audio = '/kids/media/test/audio.wav'
const letter = (value: string) => ({ letter: value, audio: `/kids/media/test/letter-${value.toLowerCase()}.wav` })
const bag: KidsWord = { word: 'bag', ko: '가방', kind: 'shape', value: 'box', audio, picture: { src: '/kids/media/test/atlas.webp', x: 0, y: 0, columns: 4, rows: 4 } }
const base = { instruction: '소리를 듣고 골라요.', instructionAudio: audio }
const final: KidsActivity = { ...base, id: 'final-1', kind: 'final', target: bag, choices: [letter('B'), letter('G'), letter('T')], answer: 'G' }
const caseMatch: KidsActivity = { ...base, id: 'case-1', kind: 'case-match', letter: 'B', letterAudio: '/kids/media/test/letter-b.wav', choices: [letter('d'), letter('b'), letter('p')], answer: 'b' }

let root: Root, host: HTMLDivElement
const play = vi.fn(), complete = vi.fn(), feedback = vi.fn()
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); play.mockReset(); complete.mockReset(); feedback.mockReset(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(() => { act(() => root.unmount()); host.remove() })
function render(activity: KidsActivity) { act(() => root.render(<KidsActivityView activity={activity} play={play} onComplete={complete} onFeedback={feedback} />)) }
function button(name: string) { const node = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(item => item.getAttribute('aria-label') === name); if (!node) throw new Error(`Missing button ${name}`); return node }
function click(name: string) { act(() => button(name).click()) }
function course(activity: KidsActivity): KidsCourse {
  return { id: 'c', revision: '1', welcomeAudio: audio, completeAudio: audio, activities: Array.from({ length: 5 }, (_, index) => ({ ...activity, id: `${activity.id}-${index}` })) } as unknown as KidsCourse
}
const safe = new Set(['bag'])

describe('final sound and letter case activities', () => {
  it('registers both as graded response templates', () => {
    expect(ACTIVITY_REGISTRY.final).toMatchObject({ name: '끝소리 찾기', evidence: 'response' })
    expect(ACTIVITY_REGISTRY['case-match']).toMatchObject({ name: '대소문자 짝', evidence: 'response' })
  })

  it('final keeps the first wrong letter and marks help after two mistakes', async () => {
    render(final)
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    click('글자 B')
    expect(button('글자 B').dataset.choiceState).toBe('out')
    click('글자 T')
    expect(feedback).toHaveBeenLastCalledWith('help')
    expect(button('글자 G').dataset.choiceState).toBe('hint')
    click('글자 G')
    expect(play).toHaveBeenCalledWith(bag.audio)
    await act(async () => button('Next activity').click())
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete.mock.calls[0][0]).toEqual({ independent: true, activityId: 'final-1', kind: 'final', firstCorrect: false, assisted: true, firstResponse: ['B'] })
  })

  it('case match plays the capital letter and accepts the matching small letter', async () => {
    render(caseMatch)
    click('큰 글자 B 소리 듣기')
    expect(play).toHaveBeenCalledWith('/kids/media/test/letter-b.wav')
    click('작은 글자 b')
    await act(async () => button('Next activity').click())
    expect(complete.mock.calls[0][0]).toEqual({ independent: true, activityId: 'case-1', kind: 'case-match', firstCorrect: true, assisted: false, firstResponse: ['b'] })
  })

  it('validates answers against the word and letter shapes', () => {
    expect(isCourseReady(course(final), safe)).toBe(true)
    expect(isCourseReady(course({ ...final, answer: 'B' } as KidsActivity), safe)).toBe(false)
    expect(isCourseReady(course({ ...final, choices: [letter('B'), letter('P')] } as KidsActivity), safe)).toBe(false)
    expect(isCourseReady(course(caseMatch), safe)).toBe(true)
    expect(isCourseReady(course({ ...caseMatch, answer: 'd' } as KidsActivity), safe)).toBe(false)
    expect(isCourseReady(course({ ...caseMatch, choices: [letter('B'), letter('D')], answer: 'b' } as KidsActivity), safe)).toBe(false)
    expect(isCourseReady(course({ ...caseMatch, letterAudio: 'https://example.com/b.wav' } as KidsActivity), safe)).toBe(false)
  })

  it('exposes grading, words and offline assets for both kinds', () => {
    expect(expectedActivityResponse(final)).toEqual(['G'])
    expect(expectedActivityResponse(caseMatch)).toEqual(['b'])
    expect(activityWords(final)).toEqual([bag])
    expect(activityWords(caseMatch)).toEqual([])
    const assets = courseAssets(course(caseMatch))
    expect(assets).toEqual(expect.arrayContaining(['/kids/media/test/letter-b.wav', '/kids/media/test/letter-d.wav', '/kids/media/test/letter-p.wav']))
    expect(courseAssets(course(final))).toEqual(expect.arrayContaining(['/kids/media/test/letter-g.wav']))
  })

  it('offline receipts grade server-side and reject letters outside the choices', () => {
    expect(offlineReceipt(final, { activityId: 'final-1', kind: 'final', firstCorrect: true, assisted: false, firstResponse: ['B'] })).toMatchObject({ correct: false, firstResponse: ['B'] })
    expect(offlineReceipt(caseMatch, { activityId: 'case-1', kind: 'case-match', firstCorrect: false, assisted: false, firstResponse: ['b'] })).toMatchObject({ correct: true })
    expect(() => offlineReceipt(caseMatch, { activityId: 'case-1', kind: 'case-match', firstCorrect: true, assisted: false, firstResponse: ['z'] })).toThrow(PlayOfflineError)
  })
})
