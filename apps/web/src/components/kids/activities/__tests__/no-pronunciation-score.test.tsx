// apps/web/src/components/kids/activities/__tests__/no-pronunciation-score.test.tsx
// @vitest-environment happy-dom
// R9: 아이 말하기(그림 보고 말하기 · 문장 틀 말하기 · 장면 다시 말하기 · 따라 말하기)는 발음 점수를 내지 않는다.
// - 화면: 말한 뒤 보이는 글·화면 읽기 이름에 점수·정확도·백분율이 없다.
// - 보내는 값(onComplete)·서버 영수증(buildReceiptResponse): 숫자 점수 칸이 없고, 말하기 결과는 범주 값뿐이다.
//   말하기 결과의 정본은 'first'(첫 시도에 알아들음) | 'later'(다시 말해 알아들음) | 'none'(못 알아들었거나 인식기 없음) 셋이고,
//   이것이 firstCorrect(true|null) · assisted · independent(참/거짓)로만 옮겨진다.
// - 인식기 신뢰도(confidence)를 읽는 코드가 말하기 화면에 없다.
import { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsActivity, KidsAttempt, MottoActivity } from '../../contracts'
import { KidsActivityView } from '../../Activities'
import { configureSpeech } from '@/lib/play-device/speech'
import { MOTTO_PILOT_COURSE } from '@/lib/play-content/motto-pilot'
import { buildReceiptResponse, equalReceipt } from '@/app/kids/_data/receipt-response'

vi.mock('@/lib/play-content/sfx', () => ({ sfx: vi.fn() }))
vi.mock('@/lib/play-device/haptics', () => ({ haptic: vi.fn() }))
vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))

const of = <K extends MottoActivity['kind']>(kind: K) => MOTTO_PILOT_COURSE.activities.find(item => item.kind === kind) as Extract<KidsActivity, { kind: K }>
const sayPicture = of('say-picture')
const sayFrame = of('say-frame')
const retell: KidsActivity = { ...sayFrame, id: `${sayFrame.id}-retell`, retell: [1, 2, 3].map(n => ({ image: `/kids/media/books/the-race-b0cfe86a/page-0${n}.webp`, imageAlt: `scene ${n}`, keywords: ['race'] })) }
const repeat = { id: 'repeat-sun', kind: 'repeat', target: { word: 'sun', ko: '해', audio: '/a/sun.mp3', image: '/i/sun.png' } } as unknown as KidsActivity

/** 점수처럼 보이는 이름·값 */
const SCORE_KEY = /score|accura|pronunc|confiden|percent|rating|grade|point/i
const SCORE_TEXT = /\d+\s*%|\d+\s*점|점수|정확도|발음\s*\d|\bscore\b|\baccuracy\b|\bpercent\b|\d+\s*\/\s*100/i
/** 아이가 보내는 응답에 허용되는 칸(KidsAttempt) */
const ATTEMPT_KEYS = new Set(['activityId', 'kind', 'firstCorrect', 'assisted', 'firstResponse', 'independent'])
/** 영수증에 허용되는 칸(receipt-response 의 CORE_KEYS + MOTTO_KEYS) */
const RECEIPT_KEYS = new Set(['activityId', 'kind', 'firstResponse', 'assisted', 'correct', 'independent', 'unseen', 'heard', 'stair'])

function noScore(payload: Record<string, unknown>, allowed: Set<string>, numeric: readonly string[] = []) {
  for (const [key, value] of Object.entries(payload)) {
    expect(allowed.has(key), `unexpected key ${key}`).toBe(true)
    expect(key).not.toMatch(SCORE_KEY)
    if (!numeric.includes(key)) expect(typeof value, key).not.toBe('number')
    if (typeof value === 'string') expect(value).not.toMatch(SCORE_TEXT)
  }
}

describe('말하기 영수증 — 점수 칸이 없다', () => {
  const speaking = [sayPicture, sayFrame, retell, repeat]

  it.each(speaking.map(activity => [activity.id, activity] as const))('%s: 클라이언트가 점수를 붙여 보내도 영수증에는 범주 값만 남는다', (_id, activity) => {
    const attempt = { activityId: activity.id, kind: activity.kind, firstCorrect: true, assisted: false, independent: true, score: 97, accuracy: 0.97, pronunciationScore: 88, confidence: 0.91 } as unknown as KidsAttempt
    const receipt = buildReceiptResponse(activity, attempt, { stair: 2 })
    noScore(receipt, RECEIPT_KEYS, ['stair'])
    expect(JSON.stringify(receipt)).not.toMatch(/97|0\.97|88|0\.91/)
    // 말하기 틀은 「알아들었다」 참/거짓 하나(heard)만 — 따라 말하기는 노출 활동이라 정답 판정도 없다
    if (activity.kind === 'say-picture' || activity.kind === 'say-frame') expect(typeof receipt.heard).toBe('boolean')
    else { expect(receipt).not.toHaveProperty('heard'); expect(receipt.correct).toBeNull() }
  })

  it('저장된 영수증에 점수 칸이 섞여 있으면 같은 영수증으로 받지 않는다', () => {
    const attempt: KidsAttempt = { activityId: sayPicture.id, kind: 'say-picture', firstCorrect: true, assisted: false, independent: true }
    const receipt = buildReceiptResponse(sayPicture, attempt)
    expect(equalReceipt(receipt, receipt)).toBe(true)
    expect(equalReceipt({ ...receipt, pronunciationScore: 88 }, receipt)).toBe(false)
    expect(equalReceipt({ ...receipt, accuracy: 0.9 }, receipt)).toBe(false)
    expect(equalReceipt({ ...receipt, heard: 0.9 }, receipt)).toBe(false)
  })
})

describe('말하기 화면 — 점수를 보이지도, 보내지도 않는다', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
  afterEach(() => { act(() => root.unmount()); host.remove(); configureSpeech(null) })
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(item => (item.getAttribute('aria-label') === label || item.textContent?.trim() === label) && !item.disabled)
  const render = (activity: KidsActivity) => { const onComplete = vi.fn(); act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={onComplete} />)); return onComplete }
  /** 보이는 글 + aria-label·title 에 점수 표시가 없다 */
  const screenHasNoScore = () => {
    expect(host.textContent ?? '').not.toMatch(SCORE_TEXT)
    for (const el of host.querySelectorAll('[aria-label], [title]')) expect(`${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('title') ?? ''}`).not.toMatch(SCORE_TEXT)
    expect(host.querySelector('progress, meter, [role="meter"], [role="progressbar"]')).toBeNull()
  }
  const sentOnce = (onComplete: ReturnType<typeof vi.fn>) => { expect(onComplete).toHaveBeenCalledTimes(1); const payload = onComplete.mock.calls[0][0] as Record<string, unknown>; noScore(payload, ATTEMPT_KEYS); return payload }
  const heardState = () => host.querySelector('[data-heard]')?.getAttribute('data-heard')

  it.each([
    ['first', [['car']], { firstCorrect: true, assisted: false, independent: true }],
    ['later', [['banana'], ['car']], { firstCorrect: true, assisted: true, independent: false }],
    ['none', [['banana']], { firstCorrect: null, assisted: false, independent: false }],
  ] as const)('그림 보고 말하기: 결과 %s → 범주 값만 보낸다', async (state, heard, expected) => {
    let turn = 0
    configureSpeech({ available: async () => true, listen: async () => [...(heard[Math.min(turn++, heard.length - 1)] ?? [])], stop: async () => {} })
    const onComplete = render(sayPicture)
    await act(async () => {})
    for (let i = 0; i < heard.length; i += 1) await act(async () => button('모루에게 말하기')!.click())
    expect(heardState()).toBe(state)
    screenHasNoScore()
    await act(async () => button('Next activity')!.click())
    expect(sentOnce(onComplete)).toEqual({ activityId: sayPicture.id, kind: 'say-picture', ...expected })
  })

  it('모범 소리를 들은 뒤 첫 인식 성공은 도움 받은 성공이다', async () => {
    configureSpeech({ available: async () => true, listen: async () => ['car'], stop: async () => {} })
    const onComplete = render(sayPicture)
    await act(async () => {})
    await act(async () => button('I said it')!.click())
    await act(async () => button('Hear Moru')!.click())
    await act(async () => button('모루에게 말하기')!.click())
    await act(async () => button('Next activity')!.click())
    expect(sentOnce(onComplete)).toMatchObject({ firstCorrect: true, assisted: true, independent: false })
  })

  it('첫 독립 성공 뒤 모범을 다시 들어도 이미 한 독립 성공은 유지한다', async () => {
    configureSpeech({ available: async () => true, listen: async () => ['car'], stop: async () => {} })
    const onComplete = render(sayPicture)
    await act(async () => {})
    await act(async () => button('모루에게 말하기')!.click())
    await act(async () => button('Hear Moru')!.click())
    await act(async () => button('Next activity')!.click())
    expect(sentOnce(onComplete)).toMatchObject({ firstCorrect: true, assisted: false, independent: true })
  })

  it('인식기가 없는 기기: 「소리 내어 말했어요」 — 결과 none, 점수 없음', async () => {
    const onComplete = render(sayPicture)
    await act(async () => button('I said it')!.click())
    expect(heardState()).toBe('none')
    screenHasNoScore()
    await act(async () => button('Next activity')!.click())
    expect(sentOnce(onComplete)).toEqual({ activityId: sayPicture.id, kind: 'say-picture', firstCorrect: null, assisted: false, independent: false })
  })

  it('문장 틀 말하기: 결과는 first|later|none 중 하나, 보내는 값에 점수 없음', async () => {
    const onComplete = render(sayFrame)
    await act(async () => button('Pick cake')!.click())
    await act(async () => button('I said it')!.click())
    expect(['first', 'later', 'none']).toContain(heardState())
    screenHasNoScore()
    await act(async () => button('Next activity')!.click())
    sentOnce(onComplete)
  })

  it('장면 다시 말하기(세 장면): 장면마다 점수 없이 넘어가고, 보내는 값은 범주 값', async () => {
    const onComplete = render(retell)
    for (let scene = 0; scene < 2; scene += 1) {
      await act(async () => button('I said it')!.click())
      screenHasNoScore()
      await act(async () => button('Next picture')!.click())
    }
    await act(async () => button('I said it')!.click())
    screenHasNoScore()
    await act(async () => button('Next activity')!.click())
    expect(sentOnce(onComplete)).toMatchObject({ kind: 'say-frame', firstCorrect: null, independent: false })
  })

  it('따라 말하기: 녹음 없이 말해도 점수 없이 끝난다', async () => {
    const onComplete = render(repeat)
    screenHasNoScore()
    const done = [...host.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === '녹음 없이 소리 내어 말했어요' || b.textContent?.includes('녹음 없이'))!
    await act(async () => done.click())
    screenHasNoScore()
    expect(sentOnce(onComplete)).toEqual({ activityId: 'repeat-sun', kind: 'repeat', firstCorrect: null, assisted: false })
  })
})

describe('말하기 코드 — 인식기 신뢰도·발음 점수를 읽지 않는다', () => {
  const SRC = path.resolve(__dirname, '../../../..')
  const files = [
    'components/kids/activities/SpeakCheck.tsx', 'components/kids/activities/MottoActivity.tsx', 'components/kids/activities/RepeatActivity.tsx',
    'components/kids/PetPlay.tsx', 'components/kids/guide/StemEvidence.tsx', 'components/kids/guide/StemJourney.tsx',
    'lib/play-device/speech.ts', 'app/kids/_data/receipt-response.ts',
  ]
  it.each(files)('%s', file => {
    const code = readFileSync(path.join(SRC, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
    expect(code).not.toMatch(/\.confidence\b|pronunciation|accuracy|\bpercent/i)
  })
})
