// apps/web/src/components/kids/__tests__/play-free-choice.test.tsx
// @vitest-environment happy-dom
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsActivityProps } from '../activities/types'
import type { KidsCourse, KidsWord } from '../contracts'
import { PlayFreeChoice } from '../PlayFreeChoice'
let activityProps: KidsActivityProps | null = null
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../Activities', () => ({ KidsActivityView: (props: KidsActivityProps) => { activityProps = props; return <button aria-label="테스트 활동 마치기" onClick={() => props.onComplete({ activityId: props.activity.id, kind: props.activity.kind, firstCorrect: true, assisted: false })}>완료</button> } }))
const audio = '/kids/media/test/guide.wav'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const courses: KidsCourse[] = Array.from({ length: 8 }, (_, index) => ({ id: `course${index}`, revision: '1', title: '연습', unitId: index < 4 ? 'unit1' : 'unit2', welcomeAudio: audio, completeAudio: audio, activities: [{ id: `listen${index}`, kind: 'listen', target: sun, choices: [sun], instruction: '듣고 골라요', instructionAudio: `/kids/media/test/guide${index}.wav` }, { id: `trace${index}`, kind: 'trace', letter: 'S', letterAudio: audio, instruction: '써 봐요', instructionAudio: audio }] }))
let host: HTMLDivElement, root: Root
const play = vi.fn(), stop = vi.fn(), onClose = vi.fn()
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); HTMLDialogElement.prototype.showModal = vi.fn(); HTMLDialogElement.prototype.close = vi.fn(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); play.mockReset(); stop.mockReset(); onClose.mockReset(); activityProps = null })
afterEach(() => { act(() => root.unmount()); host.remove() })
function render(props: Partial<ComponentProps<typeof PlayFreeChoice>> = {}) { act(() => root.render(<PlayFreeChoice courses={courses} play={play} stop={stop} onClose={onClose} {...props} />)) }
function button(label: string) { const value = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(node => node.getAttribute('aria-label') === label); if (!value) throw new Error(`Missing ${label}`); return value }
function click(label: string) { act(() => button(label).click()) }
describe('published free choice and bounded practice', () => {
  it('offers picture speaking only for completed course revisions and revokes it when eligibility disappears', () => {
    const illustrated = { ...sun, picture: { src: '/kids/media/test/words.webp', x: 0, y: 0, columns: 4 as const, rows: 4 as const } }
    const completed: KidsCourse = { ...courses[0], activities: [{ id: 'pic', kind: 'picture-card', words: [illustrated], instruction: 'see', instructionAudio: audio }] }
    const eligible = [{ id: completed.id, revision: completed.revision }]
    render({ courses: [completed], speechPracticeCourses: eligible })
    click('그림 보고 말하기 연습')
    click('그림 보고 말하기 연습 1')
    expect(activityProps?.activity.kind).toBe('say-picture')
    expect(play).not.toHaveBeenCalledWith(illustrated.audio)
    expect(activityProps?.onBookBegin).toBeUndefined()
    expect(activityProps?.onBookPage).toBeUndefined()
    render({ courses: [completed], speechPracticeCourses: [...eligible] })
    expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).not.toBeNull()
    render({ courses: [completed], speechPracticeCourses: [] })
    expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).toBeNull()
    expect(host.querySelector('[aria-label="그림 보고 말하기 연습"]')).toBeNull()
  })
  it('does not add synthetic speaking to the challenge or to an uncompleted revision', () => {
    const illustrated = { ...sun, picture: { src: '/kids/media/test/words.webp', x: 0, y: 0, columns: 4 as const, rows: 4 as const } }
    const completed: KidsCourse = { ...courses[0], activities: [{ id: 'pic', kind: 'picture-card', words: [illustrated], instruction: 'see', instructionAudio: audio }] }
    render({ courses: [completed], speechPracticeCourses: [{ id: completed.id, revision: 'old' }] })
    expect(host.querySelector('[aria-label="그림 보고 말하기 연습"]')).toBeNull()
    render({ courses: [completed], speechPracticeCourses: [{ id: completed.id, revision: completed.revision }], mode: 'challenge' })
    expect(host.querySelector('[aria-label="그림 보고 말하기 연습"]')).toBeNull()
  })
  it('starts current unit first, filters without creating progress, and limits pages to six', () => { render({ currentUnitId: 'unit2' }); const select = host.querySelector('select')!; expect(select.value).toBe('unit2'); click('듣고 고르기'); expect(host.querySelectorAll('.play-choice-grid>button')).toHaveLength(4); act(() => { select.value = 'all'; select.dispatchEvent(new Event('change', { bubbles: true })) }); click('듣고 고르기'); expect(host.querySelectorAll('.play-choice-grid>button')).toHaveLength(6); click('다음 활동 목록'); expect(host.querySelectorAll('.play-choice-grid>button')).toHaveLength(2) })
  it('starts with the English target sound (not the Korean guide) and returns focus to shelf on completion without save callbacks', () => { render(); click('듣고 고르기'); click('듣고 고르기 1'); expect(play).toHaveBeenLastCalledWith(sun.audio); expect(play).not.toHaveBeenCalledWith('/kids/media/test/guide0.wav'); expect(activityProps?.onBookBegin).toBeUndefined(); expect(activityProps?.onBookPage).toBeUndefined(); click('테스트 활동 마치기'); expect(document.activeElement).toBe(button('듣고 고르기 1')) })
  it('offers response kinds only for a three distinct activity challenge and supports replay', () => { render({ mode: 'challenge' }); expect(host.querySelector('[aria-label="글자 그리기"]')).toBeNull(); click('듣고 고르기'); const ids: string[] = []; for (let index = 0; index < 3; index++) { ids.push(activityProps!.activity.id); click('테스트 활동 마치기') } expect(new Set(ids).size).toBe(3); expect(host.textContent).toContain('세 가지 연습을 해냈어요'); click('다시 도전'); expect(activityProps!.activity.id).toBe(ids[0]); expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).not.toBeNull() })
  it('ignores duplicate completion of the same mounted activity', () => { render({ mode: 'challenge' }); click('듣고 고르기'); const first = activityProps!; act(() => { const attempt = { activityId: first.activity.id, kind: first.activity.kind, firstCorrect: true, assisted: false }; first.onComplete(attempt); first.onComplete(attempt) }); expect(activityProps!.activity.id).toBe('listen1'); expect(host.querySelectorAll('[data-done=true]')).toHaveLength(1) })
  it('returns challenge back to kinds and always launches three rather than a one-item challenge', () => { render({ mode: 'challenge' }); click('듣고 고르기'); click('고르기로 돌아가기'); expect(host.querySelector('[aria-label="듣고 고르기 1"]')).toBeNull(); click('듣고 고르기'); for (let index = 0; index < 3; index++) click('테스트 활동 마치기'); click('다른 활동 고르기'); expect(host.querySelector('[aria-label="듣고 고르기"]')).not.toBeNull(); click('듣고 고르기'); expect(host.querySelectorAll('.play-choice-active nav>span')).toHaveLength(3) })
  it('blocks navigation while recording and stops audio on return, close and unmount', () => { render(); click('듣고 고르기'); click('듣고 고르기 1'); act(() => activityProps!.onCaptureChange!(true)); click('홈으로'); click('고르기로 돌아가기'); expect(onClose).not.toHaveBeenCalled(); expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).not.toBeNull(); act(() => activityProps!.onCaptureChange!(false)); click('고르기로 돌아가기'); expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).toBeNull(); click('홈으로'); expect(onClose).toHaveBeenCalledTimes(1); const calls = stop.mock.calls.length; act(() => root.render(null)); expect(stop).toHaveBeenCalledTimes(calls + 1) })
  it('handles an empty catalog and insufficient challenge content without launching a fake activity', () => { render({ courses: [], mode: 'challenge' }); expect(host.querySelector('[role=status]')?.textContent).toContain('준비된 활동이 없어요'); expect(activityProps).toBeNull(); render({ courses: courses.slice(0, 2), mode: 'challenge' }); expect(host.querySelector('[aria-label="듣고 고르기"]')).toBeNull() })
  it('provides picture controls for all and current unit without using the text select', () => { render({ currentUnitId: 'unit2' }); click('모든 유닛 그림 보기'); expect(host.querySelector('select')!.value).toBe('all'); click('지금 유닛 그림 보기'); expect(host.querySelector('select')!.value).toBe('unit2') })
  it('drops an active removed or revised published activity and stops its audio', () => { render(); click('듣고 고르기'); click('듣고 고르기 1'); const calls = stop.mock.calls.length; render({ courses: courses.slice(1) }); expect(host.querySelector('[aria-label="테스트 활동 마치기"]')).toBeNull(); expect(stop.mock.calls.length).toBeGreaterThan(calls) })
  it('deduplicates identical content with different day IDs and retains the current-unit source', () => {
    const source = courses[0].activities[0]
    const duplicates: KidsCourse[] = courses.slice(0, 3).map((course, index) => ({ ...course, unitId: index === 2 ? 'current' : 'earlier', activities: [{ ...source, id: `renamed-${index}` }] }))
    render({ courses: duplicates, mode: 'challenge', currentUnitId: 'current' }); expect(host.querySelector('[aria-label="듣고 고르기"]')).toBeNull()
    act(() => root.render(null)); render({ courses: duplicates, currentUnitId: 'current' }); click('듣고 고르기'); expect(host.querySelectorAll('.play-choice-grid>button')).toHaveLength(1); click('듣고 고르기 1'); expect(activityProps!.activity.id).toBe('renamed-2')
  })
  it('deduplicates object-key order while preserving different instructions or real media', () => {
    const source = courses[0].activities[0]
    const variations: KidsCourse[] = courses.slice(0, 4).map((course, index) => ({ ...course, activities: [index === 1 ? { ...Object.fromEntries(Object.entries(source).reverse()), id: 'reordered' } as typeof source : { ...source, id: `variation-${index}`, instructionAudio: index === 2 ? '/kids/media/test/different.wav' : source.instructionAudio, instruction: index === 3 ? '다른 안내' : source.instruction }] }))
    render({ courses: variations, mode: 'challenge' }); click('듣고 고르기'); const ids: string[] = []; for (let index = 0; index < 3; index++) { ids.push(activityProps!.activity.id); click('테스트 활동 마치기') } expect(ids).toEqual(['variation-0', 'variation-2', 'variation-3'])
  })
})
