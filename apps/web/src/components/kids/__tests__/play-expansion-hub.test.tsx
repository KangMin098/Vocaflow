// apps/web/src/components/kids/__tests__/play-expansion-hub.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayAssessmentView, PlayExpansionHub, type PlayExpansionBindings } from '../PlayExpansionHub'
import type { PlayAssessment, PlayExpansionState } from '@/app/kids/_data/expansion'
const mocks = vi.hoisted(() => ({ refresh: vi.fn(), track: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('../KidsFigure', () => ({ KidsFigure: ({ word }: { word: { word: string } }) => <span data-word={word.word} /> }))
vi.mock('../PlaySpaces', () => ({ PlaySpaces: ({ kind, onClose }: { kind: string; onClose: () => void }) => <section aria-label={`space-${kind}`}><button aria-label="공간 닫기" onClick={onClose} /></section> }))
vi.mock('../PlayFreeChoice', () => ({ PlayFreeChoice: ({ courses, currentUnitId, mode, onClose }: { courses: unknown[]; currentUnitId: string; mode: string; onClose: () => void }) => <section data-practice={mode} data-count={courses.length} data-unit={currentUnitId}><button aria-label="자유 연습 닫기" onClick={onClose} /></section> }))
const words = [{ word: 'sun', ko: '해', kind: 'shape' as const, value: 'sun', audio: '/kids/media/curriculum/sun.wav' }, { word: 'moon', ko: '달', kind: 'shape' as const, value: 'moon', audio: '/kids/media/curriculum/moon.wav' }]
const state: PlayExpansionState = { available: true, favorites: [], praise: [], assessments: [], adjustments: [] }
const assessment: PlayAssessment = { id: 'assessment-one', kind: 'placement', levelId: 'level-one', quiz: { id: 'quiz-one', unitId: 'unit-one', revision: '1', questions: Array.from({ length: 5 }, (_, i) => ({ id: `q-${i}`, promptAudio: `/kids/media/curriculum/check-${i}.wav`, choices: words })) } }
const bindings = (): PlayExpansionBindings => ({ childId: 'child-a', state, islands: [{ id: 'sound-island', title: '소리 섬', vLevel: 0, levels: [{ id: 'level-one', title: '첫 여행', order: 1, vLevel: 0, unitIds: ['unit-one'] }] }], units: [{ id: 'unit-one', title: '해와 달', courseIds: [], wordIds: ['sun'], quizId: 'quiz-one' }], words, currentUnitId: 'unit-one', completedUnitIds: [], onFavorite: vi.fn().mockResolvedValue(state), onPraise: vi.fn().mockResolvedValue(state), onOpenPraise: vi.fn().mockResolvedValue(state), onLoadAssessment: vi.fn().mockResolvedValue(assessment), onSubmitAssessment: vi.fn().mockResolvedValue(state), onLevel: vi.fn().mockResolvedValue(state) })
let root: Root, host: HTMLDivElement
const play = vi.fn(), stop = vi.fn(), close = vi.fn()
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true }); vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false }) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
function button(label: string) { const b = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label); if (!b) throw new Error(`Missing ${label}`); return b }
async function click(label: string) { await act(async () => button(label).click()) }
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }
async function firstFour() { await click('평가 소리 듣기 시작'); for (let i = 0; i < 4; i++) { await click(i % 2 ? '달' : '해'); await click('다음 평가 소리') } }
describe('expansion home routes and world content', () => {
  it.each([['자유 활동 고르기', 'free', 'free_choice_open'], ['세 걸음 소리 도전', 'challenge', 'challenge_open']])('opens %s from server-gated sources without progress callbacks', async (label, mode, action) => {
    const binding = bindings()
    binding.practiceCourses = [{ id: 'safe-course', revision: 'r1', title: 'Safe', welcomeAudio: words[0].audio, completeAudio: words[0].audio, unitId: 'unit-one', activities: [] }]
    await render(<PlayExpansionHub bindings={binding} books={[]} play={play} stop={stop} onBook={vi.fn()} onRoom={vi.fn()} onAdult={vi.fn()} canFree />)
    await click(label)
    expect(host.querySelector(`[data-practice="${mode}"]`)?.getAttribute('data-count')).toBe('1')
    expect(host.querySelector(`[data-practice="${mode}"]`)?.getAttribute('data-unit')).toBe('unit-one')
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action, activity: 'none' } })
    expect(binding.onSubmitAssessment).not.toHaveBeenCalled()
    await click('자유 연습 닫기'); expect(host.querySelector('[data-practice]')).toBeNull()
  })
  it('revokes practice sources when the daily limit closes', async () => {
    const binding = bindings(), props = { bindings: binding, books: [], play, stop, onBook: vi.fn(), onRoom: vi.fn(), onAdult: vi.fn() }
    await render(<PlayExpansionHub {...props} canFree />); await click('자유 활동 고르기')
    await render(<PlayExpansionHub {...props} canFree={false} />)
    expect(button('자유 활동 고르기').disabled).toBe(true); expect(button('세 걸음 소리 도전').disabled).toBe(true)
    expect(host.querySelector('[data-practice]')?.getAttribute('data-count')).toBe('0')
  })
  it('binds all six primary destinations and returns from each separate space', async () => {
    const book = vi.fn(), room = vi.fn(), adult = vi.fn()
    await render(<PlayExpansionHub bindings={bindings()} books={[]} play={play} stop={stop} onBook={book} onRoom={room} onAdult={adult} canFree />)
    expect(host.querySelectorAll('.play-expansion-dock button')).toHaveLength(6)
    await click('그림책 도서관 열기'); await click('나의 방'); await click('보호자 안내')
    expect(book).toHaveBeenCalledOnce(); expect(room).toHaveBeenCalledOnce(); expect(adult).toHaveBeenCalledOnce()
    for (const [label, kind] of [['그림 이야기 극장', 'theater'], ['내 단어 그림 사전', 'words'], ['놀이터 열기', 'games']]) { await click(label); expect(host.querySelector(`[aria-label="space-${kind}"]`)).not.toBeNull(); await click('공간 닫기'); expect(host.querySelector(`[aria-label="space-${kind}"]`)).toBeNull() }
  })
  it('keeps guardian access when free activity time closes', async () => {
    const adult = vi.fn()
    await render(<PlayExpansionHub bindings={bindings()} books={[]} play={play} stop={stop} onBook={vi.fn()} onRoom={vi.fn()} onAdult={adult} canFree={false} />)
    expect([...host.querySelectorAll<HTMLButtonElement>('.play-expansion-dock button')].slice(0, 5).every(b => b.disabled)).toBe(true)
    await click('보호자 안내'); expect(adult).toHaveBeenCalledOnce()
  })
  it('keeps completed covers and gives units without words a visible number', async () => {
    const b = bindings()
    b.words = []
    b.completedUnitIds = ['unit-one']
    b.islands[0].levels[0].unitIds.push('unit-two')
    await render(<PlayExpansionHub bindings={b} books={[]} play={play} stop={stop} onBook={vi.fn()} onRoom={vi.fn()} onAdult={vi.fn()} canFree />)
    await click('세계 지도 열기')
    await click('소리 섬 길 보기')
    expect(host.querySelector('.play-unit-tile [data-word="sun"]')).toBeTruthy()
    expect(host.querySelector('.play-unit-done')).toBeTruthy()
    expect(button('unit-two 유닛 소리 듣기').textContent).toBe('2')
    await click('unit-one 유닛 소리 듣기')
    await click('세계 지도로')
    expect(host.querySelector('.play-unit-preview')).toBeNull()
  })
  it('shows six islands, a live unit path and only its real words without advancing progress', async () => {
    const b = bindings()
    await render(<PlayExpansionHub bindings={b} books={[]} play={play} stop={stop} onBook={vi.fn()} onRoom={vi.fn()} onAdult={vi.fn()} canFree />)
    await click('세계 지도 열기'); expect(host.querySelectorAll('.play-map-island:not(.play-map-sea)')).toHaveLength(6); expect(host.querySelector('[data-zone="open-sea"]')?.getAttribute('aria-label')).toBe('열린 바다 곧 열려요')
    await click('글자 섬 준비 소식 듣기'); expect(play).toHaveBeenLastCalledWith('/kids/media/expansion/map.wav')
    await click('소리 섬 길 보기'); expect(button('unit-one 유닛 소리 듣기').getAttribute('aria-current')).toBe('step')
    expect(button('unit-one 유닛 소리 듣기').querySelector('[data-word="sun"]')).toBeTruthy()
    await click('unit-one 유닛 소리 듣기'); expect(host.querySelectorAll('.play-unit-preview [data-word]')).toHaveLength(1)
    expect(play).toHaveBeenLastCalledWith(words[0].audio)
    expect(host.querySelector('.play-level-path .play-unit-preview h2')?.textContent).toBe('해와 달')
    await click('해 소리 미리 듣기'); expect(play).toHaveBeenLastCalledWith(words[0].audio)
    expect(b.onLevel).not.toHaveBeenCalled(); expect(b.onSubmitAssessment).not.toHaveBeenCalled()
  })
  it('does not play a late assessment load after the home boundary unmounts', async () => {
    const pending = deferred<PlayAssessment | null>(), b = bindings(); b.onLoadAssessment = vi.fn(() => pending.promise)
    await render(<PlayExpansionHub bindings={b} books={[]} play={play} stop={stop} onBook={vi.fn()} onRoom={vi.fn()} onAdult={vi.fn()} canFree />)
    // 처음 시작 정하기는 독립 경로(/assessment?kind=placement · M7 17)로 간다 — 허브 안에서 불러오는 것은 레벨 소리 찾기다.
    await click('레벨 소리 찾기와 빠른 길'); await render(null)
    await act(async () => pending.resolve(assessment))
    expect(play).not.toHaveBeenCalled(); expect(host.textContent).toBe('')
  })
})
describe('assessment first-response and session boundaries', () => {
  const view = (submit = vi.fn().mockResolvedValue(state), childId = 'child-a') => <PlayAssessmentView key={childId} childId={childId} assessment={assessment} onSubmit={submit} onClose={close} play={play} stop={stop} />
  it('starts only on gesture, shows no answer keys and preserves the first batched pick', async () => {
    await render(view()); expect(play).not.toHaveBeenCalled(); await click('평가 소리 듣기 시작')
    await act(async () => { button('해').click(); button('달').click() })
    expect(button('해').getAttribute('aria-pressed')).toBe('true'); expect(button('달').getAttribute('aria-pressed')).toBe('false')
    expect(host.querySelector('[data-correct],[data-answer],[data-target]')).toBeNull()
    await click('다음 평가 소리')
    expect(JSON.parse(sessionStorage.getItem('everyen-play-assessment:child-a:assessment-one')!)).toEqual([{ questionId: 'q-0', choiceWord: 'sun' }])
  })
  it('submits exactly five raw ordered choices once and never client-grades them', async () => {
    const pending = deferred<PlayExpansionState>(), submit = vi.fn(() => pending.promise)
    await render(view(submit)); await firstFour(); await click('해')
    await act(async () => { button('다음 평가 소리').click(); button('다음 평가 소리').click() })
    expect(submit).toHaveBeenCalledOnce()
    expect(submit.mock.calls[0]).toEqual(['assessment-one', Array.from({ length: 5 }, (_, i) => ({ questionId: `q-${i}`, choiceWord: i % 2 ? 'moon' : 'sun' }))])
    expect(button('다음 평가 소리').disabled).toBe(true)
    await act(async () => pending.resolve(state)); expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(sessionStorage.getItem('everyen-play-assessment:child-a:assessment-one')).toBeNull()
  })
  it('retries the same five answers after a rejected save', async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(state)
    await render(view(submit)); await firstFour(); await click('달'); await click('다음 평가 소리')
    expect(button('달').disabled).toBe(true); expect(button('해').disabled).toBe(true)
    await click('평가 응답 다시 저장')
    expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0]); expect(mocks.refresh).toHaveBeenCalledOnce()
  })
  it('standalone route keeps its done screen without a refresh that would hand out the next attempt', async () => {
    const submit = vi.fn().mockResolvedValue(state)
    await render(<PlayAssessmentView childId="child-a" assessment={assessment} onSubmit={submit} onClose={close} play={play} stop={stop} refreshAfterSubmit={false} />)
    await firstFour(); await click('해'); await click('다음 평가 소리')
    expect(submit).toHaveBeenCalledOnce(); expect(mocks.refresh).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-label="소리 여행 홈으로"]')).not.toBeNull()
  })
  it('does not refresh or play completion after closing a pending submission', async () => {
    const pending = deferred<PlayExpansionState>(), submit = vi.fn(() => pending.promise)
    await render(view(submit)); await firstFour(); await click('해'); await click('다음 평가 소리'); await render(null)
    play.mockClear(); await act(async () => pending.resolve(state))
    expect(mocks.refresh).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled()
  })
  it('resumes valid same-child responses and keeps another child at its own first item', async () => {
    await render(view()); await click('평가 소리 듣기 시작'); await click('해'); await click('다음 평가 소리')
    await render(view(undefined, 'child-b')); await click('평가 소리 듣기 시작')
    expect(play).toHaveBeenLastCalledWith(assessment.quiz.questions[0].promptAudio)
    await render(view(undefined, 'child-a')); await click('평가 소리 듣기 시작')
    expect(play).toHaveBeenLastCalledWith(assessment.quiz.questions[1].promptAudio)
  })
  it('rejects forged cache entries and wrong question identity', async () => {
    sessionStorage.setItem('everyen-play-assessment:child-a:assessment-one', JSON.stringify([{ questionId: 'other', choiceWord: 'sun' }]))
    await render(view()); await click('평가 소리 듣기 시작')
    expect(play).toHaveBeenLastCalledWith(assessment.quiz.questions[0].promptAudio)
  })
})
