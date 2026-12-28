// apps/web/src/components/kids/__tests__/kids-unit-quiz.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsQuizSupport, KidsUnitQuiz, type KidsQuizView } from '../KidsUnitQuiz'
import type { KidsWord } from '../contracts'

const mocks = vi.hoisted(() => ({ play: vi.fn(), refresh: vi.fn(), track: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: mocks.play, failed: false }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/test/train-sun.wav' }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio: '/kids/media/test/train-moon.wav' }
const quiz: KidsQuizView = {
  id: 'fixture-quiz', unitId: 'fixture-unit', revision: '1',
  questions: Array.from({ length: 5 }, (_, index) => ({ id: `question-${index + 1}`, promptAudio: `/kids/media/test/check-${index + 1}.wav`, choices: [sun, moon] })),
}
let host: HTMLDivElement
let root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
function find(label: string) { return [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === label) }
function button(label: string) { const result = find(label); if (!result) throw new Error(`Missing button: ${label}`); return result }
async function click(label: string) { await act(async () => button(label).click()) }
function progress() { return host.querySelector('.kids-progress')?.getAttribute('aria-label') }
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (reason: Error) => void; const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail }); return { promise, resolve, reject } }
async function firstFour() {
  await click('소리 찾기 시작')
  for (let index = 0; index < 4; index++) { await click(index % 2 ? '해' : '달'); await click('다음 소리') }
}
async function compareBoth(selected: '해' | '달' = '달') {
  await click('함께 소리 듣기'); await click('해 비교 듣기'); await click('달 비교 듣기')
  if (selected === '해') await click('해 비교 듣기')
}

describe('Kids independent unit quiz', () => {
  it('shuffles once at the start, keeps the order during a response and preserves authored choices', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0)
    try {
      const star: KidsWord = { word: 'star', ko: '별', kind: 'shape', value: 'star', audio: '/kids/media/test/star.wav' }
      const three: KidsQuizView = { ...quiz, questions: quiz.questions.map(question => ({ ...question, choices: [sun, moon, star] })) }
      await render(<KidsUnitQuiz quiz={three} onSubmit={vi.fn()} />)
      random.mockClear()
      const start = button('소리 찾기 시작')
      act(() => { start.dispatchEvent(new MouseEvent('click', { bubbles: true })); start.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
      const order = () => [...host.querySelectorAll<HTMLButtonElement>('.kids-choices button')].map(item => item.getAttribute('aria-label'))
      expect(random).toHaveBeenCalledTimes(10)
      expect(order()).toEqual(['달', '별', '해'])
      await click('달')
      expect(order()).toEqual(['달', '별', '해'])
      expect(three.questions[0].choices.map(word => word.word)).toEqual(['sun', 'moon', 'star'])
      await click('다음 소리')
      expect(order()).toEqual(['달', '별', '해'])
      expect(random).toHaveBeenCalledTimes(10)
    } finally { random.mockRestore() }
  })
  it('does not refresh a replacement child quiz when the previous save resolves', async () => {
    const pending = deferred<unknown>()
    const previous = vi.fn(() => pending.promise)
    const current = vi.fn()
    await render(<KidsUnitQuiz key="child-a" quiz={quiz} onSubmit={previous} />)
    await firstFour(); await click('해'); await click('다음 소리')
    await render(<KidsUnitQuiz key="child-b" quiz={quiz} onSubmit={current} />)
    await act(async () => pending.resolve({ saved: true }))
    expect(mocks.refresh).not.toHaveBeenCalled()
    expect(progress()).toBe('5개 소리 중 1번째')
    expect(find('소리 찾기 시작')).toBeDefined()
    expect(current).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')).toBeNull()
  })

  it('keeps the new attempt usable after an old save rejects, including StrictMode replay', async () => {
    const pending = deferred<unknown>()
    await render(<React.StrictMode><KidsUnitQuiz key="attempt-1" quiz={quiz} onSubmit={() => pending.promise} /></React.StrictMode>)
    await firstFour(); await click('해'); await click('다음 소리')
    const current = vi.fn().mockResolvedValue({})
    await render(<React.StrictMode><KidsUnitQuiz key="attempt-2" quiz={quiz} onSubmit={current} /></React.StrictMode>)
    await act(async () => pending.reject(new Error('old offline response')))
    expect(host.querySelector('[role="alert"]')).toBeNull()
    await firstFour(); await click('달'); await click('다음 소리')
    expect(current).toHaveBeenCalledOnce()
    expect(mocks.refresh).toHaveBeenCalledOnce()
  })

  it('starts audio only after the child gesture and contains no client answer or correctness', async () => {
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={vi.fn()} />)
    expect(mocks.play).not.toHaveBeenCalled()
    expect(find('해')).toBeUndefined()
    await click('소리 찾기 시작')
    expect(mocks.play).toHaveBeenCalledWith(quiz.questions[0].promptAudio)
    expect(find('해')).toBeDefined()
    expect(host.querySelector('[data-correct],[data-answer],.kids-correct,.kids-hint')).toBeNull()
    expect(host.textContent).not.toMatch(/정답|오답|숙달|점수/)
  })

  it('locks the first choice even for batched competing clicks without answer audio or feedback', async () => {
    const submit = vi.fn()
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} />)
    await click('소리 찾기 시작')
    mocks.play.mockClear()
    act(() => {
      button('달').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      button('해').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(button('달').getAttribute('aria-pressed')).toBe('true')
    expect(button('해').getAttribute('aria-pressed')).toBe('false')
    expect(button('해').disabled).toBe(true)
    expect(mocks.play).not.toHaveBeenCalled()
    expect(host.querySelector('[data-correct],.kids-correct,.kids-hint')).toBeNull()
    await click('다음 소리')
    expect(progress()).toBe('5개 소리 중 2번째')
    expect(submit).not.toHaveBeenCalled()
  })

  it('sends exactly five immutable first responses only after the fifth next action', async () => {
    const submit = vi.fn().mockResolvedValue({})
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} />)
    await firstFour()
    expect(submit).not.toHaveBeenCalled()
    expect(mocks.refresh).not.toHaveBeenCalled()
    await click('달')
    expect(submit).not.toHaveBeenCalled()
    await click('다음 소리')
    expect(submit).toHaveBeenCalledOnce()
    expect(submit).toHaveBeenCalledWith(quiz.questions.map((question, index) => ({ questionId: question.id, choiceWord: index % 2 ? 'sun' : 'moon' })))
    expect(mocks.refresh).toHaveBeenCalledOnce()
  })

  it('lets a parent that draws its own completion skip the server refresh (admin preview)', async () => {
    const submit = vi.fn().mockResolvedValue({})
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} refreshAfterSubmit={false} />)
    await firstFour()
    await click('달')
    await click('다음 소리')
    expect(submit).toHaveBeenCalledOnce()
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('prevents duplicate final transmissions while awaiting a server receipt', async () => {
    const pending = deferred<unknown>()
    const submit = vi.fn(() => pending.promise)
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} />)
    await firstFour(); await click('해')
    act(() => {
      button('다음 소리').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      button('다음 소리').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(submit).toHaveBeenCalledOnce()
    expect(button('다음 소리').disabled).toBe(true)
    expect(mocks.refresh).not.toHaveBeenCalled()
    await act(async () => pending.resolve({ saved: true }))
    expect(mocks.refresh).toHaveBeenCalledOnce()
    await click('다음 소리')
    expect(submit).toHaveBeenCalledOnce()
  })

  it('retries the identical five responses after saving fails without reopening the last choice', async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({})
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} />)
    await firstFour(); await click('달'); await click('다음 소리')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('저장하지 못했어요')
    expect(mocks.refresh).not.toHaveBeenCalled()
    expect(progress()).toBe('5개 소리 중 5번째')
    await click('해')
    expect(button('달').getAttribute('aria-pressed')).toBe('true')
    await click('같은 응답 다시 저장')
    expect(submit).toHaveBeenCalledTimes(2)
    expect(submit.mock.calls[1][0]).toEqual(submit.mock.calls[0][0])
    expect(submit.mock.calls[1][0]).toHaveLength(5)
    expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(host.textContent).not.toMatch(/정답|오답|숙달|점수/)
  })

  it('does not skip a question when next is activated twice before React renders', async () => {
    const submit = vi.fn()
    await render(<KidsUnitQuiz quiz={quiz} onSubmit={submit} />)
    await click('소리 찾기 시작'); await click('해')
    act(() => {
      button('다음 소리').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      button('다음 소리').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(progress()).toBe('5개 소리 중 2번째')
    expect(find('다음 소리')).toBeUndefined()
    expect(submit).not.toHaveBeenCalled()
  })
})

describe('Kids assisted comparison support', () => {
  it.each([true, false])('ignores a late support result after leaving the screen: correct=%s', async correct => {
    const pending = deferred<{ correct: boolean; state: unknown }>()
    await render(<KidsQuizSupport quiz={quiz} supportIndex={4} onContinue={() => pending.promise} />)
    await compareBoth(); await click('다시 만나기 다음')
    await render(<div>replacement screen</div>)
    mocks.play.mockClear()
    await act(async () => pending.resolve({ correct, state: {} }))
    expect(mocks.play).not.toHaveBeenCalled()
    expect(mocks.refresh).not.toHaveBeenCalled()
    expect(host.textContent).toBe('replacement screen')
  })

  it('does not leak a failed support save or selection into another child', async () => {
    const pending = deferred<{ correct: boolean; state: unknown }>()
    await render(<KidsQuizSupport key="child-a" quiz={quiz} onContinue={() => pending.promise} />)
    await compareBoth(); await click('다시 만나기 다음')
    const current = vi.fn().mockResolvedValue({ correct: true, state: {} })
    await render(<React.StrictMode><KidsQuizSupport key="child-b" quiz={quiz} supportIndex={2} onContinue={current} /></React.StrictMode>)
    await act(async () => pending.reject(new Error('old offline response')))
    expect(progress()).toBe('5개 다시 만나기 중 3번째')
    expect(find('다시 만나기 다음')).toBeUndefined()
    expect(host.querySelector('[role="alert"]')).toBeNull()
    await compareBoth(); await click('다시 만나기 다음')
    expect(current).toHaveBeenCalledWith('question-3', 'moon')
    expect(progress()).toBe('5개 다시 만나기 중 4번째')
  })

  it('resumes at the server support index without replaying or submitting previous questions', async () => {
    const next = vi.fn()
    await render(<KidsQuizSupport quiz={quiz} supportIndex={2} onContinue={next} />)
    expect(progress()).toBe('5개 다시 만나기 중 3번째')
    expect(next).not.toHaveBeenCalled()
    await click('함께 소리 듣기')
    expect(mocks.play).toHaveBeenLastCalledWith(quiz.questions[2].promptAudio)
    expect(host.querySelectorAll('.kids-progress [data-done="true"]')).toHaveLength(2)
  })

  it('requires prompt and both comparison voices before sending the explicitly selected word', async () => {
    const next = vi.fn().mockResolvedValue({ correct: false, state: {} })
    await render(<KidsQuizSupport quiz={quiz} onContinue={next} />)
    expect(find('다시 만나기 다음')).toBeUndefined()
    await click('해 비교 듣기'); await click('달 비교 듣기')
    expect(find('다시 만나기 다음')).toBeUndefined()
    await click('함께 소리 듣기'); await click('해 비교 듣기')
    expect(mocks.play.mock.calls.map(call => call[0])).toEqual([sun.audio, moon.audio, quiz.questions[0].promptAudio, sun.audio])
    expect(next).not.toHaveBeenCalled()
    await click('다시 만나기 다음')
    expect(next).toHaveBeenCalledOnce()
    expect(next).toHaveBeenCalledWith('question-1', 'sun')
  })

  it('keeps the server-rejected item and replays its prompt instead of inventing a correct result', async () => {
    const next = vi.fn().mockResolvedValue({ correct: false, state: { supportIndex: 0 } })
    await render(<KidsQuizSupport quiz={quiz} onContinue={next} />)
    await compareBoth(); await click('다시 만나기 다음')
    expect(progress()).toBe('5개 다시 만나기 중 1번째')
    expect(find('다시 만나기 다음')).toBeUndefined()
    expect(button('달 비교 듣기').getAttribute('aria-pressed')).toBe('false')
    expect(mocks.play).toHaveBeenLastCalledWith(quiz.questions[0].promptAudio)
    expect(mocks.refresh).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-correct,[data-correct="true"]')).toBeNull()
    await click('해 비교 듣기'); await click('다시 만나기 다음')
    expect(next).toHaveBeenLastCalledWith('question-1', 'sun')
  })

  it('advances only on server correct and clears comparison evidence for the next item', async () => {
    const next = vi.fn().mockResolvedValue({ correct: true, state: { supportIndex: 1 } })
    await render(<KidsQuizSupport quiz={quiz} onContinue={next} />)
    await compareBoth(); await click('다시 만나기 다음')
    expect(progress()).toBe('5개 다시 만나기 중 2번째')
    expect(find('다시 만나기 다음')).toBeUndefined()
    await click('함께 소리 듣기'); await click('해 비교 듣기')
    expect(find('다시 만나기 다음')).toBeUndefined()
    await click('달 비교 듣기')
    expect(find('다시 만나기 다음')).toBeDefined()
    expect(next).toHaveBeenCalledOnce()
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('blocks duplicate support sends and refreshes after the last accepted support item', async () => {
    const pending = deferred<{ correct: boolean; state: unknown }>()
    const next = vi.fn(() => pending.promise)
    await render(<KidsQuizSupport quiz={quiz} supportIndex={4} onContinue={next} />)
    await compareBoth('해')
    act(() => {
      button('다시 만나기 다음').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      button('다시 만나기 다음').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(next).toHaveBeenCalledOnce()
    expect(next).toHaveBeenCalledWith('question-5', 'sun')
    expect(button('다시 만나기 다음').disabled).toBe(true)
    expect(button('달 비교 듣기').disabled).toBe(true)
    expect(button('함께 소리 듣기').disabled).toBe(true)
    await click('달 비교 듣기')
    expect(button('해 비교 듣기').getAttribute('aria-pressed')).toBe('true')
    expect(mocks.refresh).not.toHaveBeenCalled()
    await act(async () => pending.resolve({ correct: true, state: { supportIndex: 5 } }))
    expect(mocks.refresh).toHaveBeenCalledOnce()
    // refresh is not an immediate unmount; the completed receipt must remain locked.
    await click('다시 만나기 다음')
    expect(next).toHaveBeenCalledOnce()
  })

  it('retains the current selection and stage for retry after a failed support save', async () => {
    const next = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ correct: true, state: {} })
    await render(<KidsQuizSupport quiz={quiz} supportIndex={1} onContinue={next} />)
    await compareBoth(); await click('다시 만나기 다음')
    expect(progress()).toBe('5개 다시 만나기 중 2번째')
    expect(button('달 비교 듣기').getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('저장하지 못했어요')
    expect(mocks.refresh).not.toHaveBeenCalled()
    await click('다시 만나기 다음')
    expect(next.mock.calls).toEqual([['question-2', 'moon'], ['question-2', 'moon']])
    expect(progress()).toBe('5개 다시 만나기 중 3번째')
  })

  it('labels comparison as assisted practice without promoting it to an independent score or mastery', async () => {
    const next = vi.fn()
    await render(<KidsQuizSupport quiz={quiz} lastQuiz={{ correct: 1, passed: false }} onContinue={next} />)
    expect(host.textContent).toContain('도움을 받은 연습')
    expect(host.textContent).not.toMatch(/숙달|점수|통과|정답률|100%/)
    await compareBoth()
    expect(next).not.toHaveBeenCalled()
    expect(mocks.refresh).not.toHaveBeenCalled()
  })
})

describe('Kids four-skill unit quiz (island 3+)', () => {
  const fourSkill: KidsQuizView = { id: 'four', unitId: 'four-unit', revision: '1', questions: [
    { id: 'q-listen', skill: 'listen', promptAudio: '/kids/media/test/check-1.wav', choices: [sun, moon] },
    { id: 'q-read', skill: 'read', promptAudio: '/kids/media/test/check-2.wav', text: 'I see the moon.', choices: [sun, moon] },
    { id: 'q-speak', skill: 'speak', promptAudio: '/kids/media/test/check-3.wav', choices: [], target: sun },
    { id: 'q-write', skill: 'write', promptAudio: '/kids/media/test/check-4.wav', choices: [], picture: { image: '/kids/media/test/sun.webp', imageAlt: '해' }, pieces: ['n', 's', 'u'], join: 'letters' },
    { id: 'q-cards', skill: 'write', promptAudio: '/kids/media/test/check-5.wav', choices: [], picture: { image: '/kids/media/test/sky.webp', imageAlt: '하늘' }, pieces: ['moon', 'big'], join: 'words' },
  ] }

  it('collects read, speech practice and placed pieces without showing an answer', async () => {
    const submit = vi.fn(async () => ({}))
    await render(<KidsUnitQuiz quiz={fourSkill} onSubmit={submit} />)
    await click('소리 찾기 시작'); await click('해'); await click('다음 소리')
    expect(host.textContent).toContain('I see the moon.')
    await click('달'); await click('다음 소리')
    await click('소리 내어 말했어요'); await click('다음 소리')
    expect(host.textContent).not.toMatch(/\bsun\b/)
    await click('s 놓기'); await click('처음부터 다시 놓기'); await click('s 놓기'); await click('u 놓기'); await click('n 놓기'); await click('다음 소리')
    await click('big 놓기'); await click('moon 놓기'); await click('다음 소리')
    expect(submit).toHaveBeenCalledWith([
      { questionId: 'q-listen', choiceWord: 'sun' }, { questionId: 'q-read', choiceWord: 'moon' }, { questionId: 'q-speak', choiceWord: 'practice' },
      { questionId: 'q-write', choiceWord: 'sun' }, { questionId: 'q-cards', choiceWord: 'big moon' },
    ])
  })
})
