// apps/web/src/components/kids/__tests__/play-spaces.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExposureGame, PlaySpaces, groupWordsByUnit, type PlaySpacesProps } from '../PlaySpaces'
import type { KidsWord } from '../contracts'
import { PLAY_PICNIC_STORY, PLAY_STORIES } from '@/lib/play-content/stories'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const voice = vi.hoisted(() => ({ status: 'idle', recording: null, start: vi.fn(), cancel: vi.fn(), stopRecording: vi.fn() }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => voice }))

const audio = '/kids/media/test/word.wav'
const words: KidsWord[] = [{ word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }, { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }, { word: 'star', ko: '별', kind: 'shape', value: 'star', audio }, { word: 'box', ko: '상자', kind: 'shape', value: 'box', audio }]
const play = vi.fn(), stop = vi.fn(), close = vi.fn()
const props: PlaySpacesProps = { kind: 'words', words, books: [{ courseId: 'day-1', revision: '1', activity: { id: 'book', kind: 'book', instruction: '이야기 들어요.', instructionAudio: audio, pages: [{ image: '/kids/media/test/scene.webp', imageAlt: '소리 섬', audio, words: words.slice(0, 2), hotspots: [{ wordIndex: 0, x: 20, y: 40 }] }] } }], completedUnitIds: [], praise: [], play, stop, onClose: close }
let host: HTMLDivElement, root: Root
beforeEach(() => { voice.status = 'idle'; vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); play.mockClear(); stop.mockClear(); close.mockClear(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); HTMLDialogElement.prototype.showModal = function () { this.open = true }; HTMLDialogElement.prototype.close = function () { this.open = false } })
afterEach(() => { act(() => root.unmount()); host.remove() })
function render(node: React.ReactNode) { act(() => root.render(node)) }
function button(label: string) { const element = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(item => item.getAttribute('aria-label') === label); if (!element) throw new Error(`Missing ${label}`); return element }
function click(label: string) { act(() => button(label).click()) }

describe('separate learning spaces', () => {
  it('uses the current source unit for free chants instead of the global first words', () => {
    const units = [{ id: 'first', title: 'first', courseIds: [], quizId: 'first-q', wordIds: ['sun','moon'] }, { id: 'current', title: 'current', courseIds: [], quizId: 'current-q', wordIds: ['star','box'] }]
    render(<PlaySpaces {...props} kind="chant" units={units} currentUnitId="current" />)
    expect(button('별 듣기')).toBeTruthy(); expect(button('상자 듣기')).toBeTruthy()
    expect(host.querySelector('[aria-label="해 듣기"]')).toBeNull()
    click('Pick another chant'); expect(button('Hear the first chant')).toBeTruthy()
  })
  it('never substitutes global words for an explicit empty or wholly unsafe unit list', () => {
    render(<PlaySpaces {...props} kind="chant" units={[]} />)
    expect(host.querySelector('.play-exposure-cards')).toBeNull(); expect(host.querySelector('[role=status]')).toBeTruthy()
    render(<PlaySpaces {...props} kind="chant" units={[{ id: 'unsafe', title: 'unsafe', courseIds: [], quizId: 'unsafe-q', wordIds: ['sun','missing'] }]} />)
    expect(host.querySelector('.play-exposure-cards')).toBeNull()
  })
  it.each(['theater', 'chant', 'words', 'games', 'stickers', 'inbox'] as const)('%s opens an accessible nonempty space with gesture audio and home', kind => {
    render(<PlaySpaces {...props} kind={kind} audioRecovery={<button aria-label="소리 다시 준비">소리</button>} />)
    expect(host.querySelector('dialog')?.open).toBe(true)
    expect(play).not.toHaveBeenCalled()
    click('이 공간 안내 듣기'); expect(play).toHaveBeenCalledWith(`/kids/media/expansion/space-${kind}.wav`)
    click('홈으로'); expect(stop).toHaveBeenCalled(); expect(close).toHaveBeenCalledOnce()
    expect(button('소리 다시 준비')).toBeTruthy()
  })
  it('theater plays its authored narrative and opens local speaking without saving a course or book reward', () => {
    render(<PlaySpaces {...props} words={PLAY_PICNIC_STORY.scenes.flatMap(scene => [...scene.words])} kind="theater" />); click('핍의 소풍 이야기 시작')
    expect(host.querySelector('.play-story-frame')).toBeTruthy()
    click('장면을 따라 말하기'); expect(button('장면 속 낱말 내 목소리로 말하기')).toBeTruthy()
    click('다음 이야기 장면'); expect(host.querySelector('.play-story-dots')?.getAttribute('aria-label')).toBe('4개 장면 중 2번째')
  })
  it('does not expose a static narrative until every story word is server-vetted', () => {
    render(<PlaySpaces {...props} kind="theater" />)
    expect(host.querySelector('.play-story-theater')).toBeNull()
    click('소리 섬 이야기 보기'); expect(host.querySelector('.kids-book-picture')).toBeTruthy()
  })
  it('offers vetted picture covers without autoplay and restores the selected cover focus', () => {
    const allWords = PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words]))
    render(<PlaySpaces {...props} words={allWords} kind="theater" />)
    expect(host.querySelectorAll('[data-story-cover]')).toHaveLength(PLAY_STORIES.length)
    expect(host.querySelector('.play-story-theater')).toBeNull(); expect(play).not.toHaveBeenCalled()
    const story = PLAY_STORIES[1]
    click(`${story.title} 이야기 보기`)
    expect(host.querySelector('[data-story]')?.getAttribute('data-story')).toBe(story.id)
    click(`${story.title} 이야기 시작`); expect(play).toHaveBeenLastCalledWith(story.scenes[0].audio)
    click('다음 이야기 장면'); click('목록으로')
    expect(document.activeElement).toBe(button(`${story.title} 이야기 보기`))
    click(`${story.title} 이야기 보기`)
    expect(host.querySelector('.play-story-dots')?.getAttribute('aria-label')).toContain('1번째')
  })
  it('never shows a story cover with even one unvetted word', () => {
    const allWords = PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words])).filter(word => word.word !== 'milk')
    render(<PlaySpaces {...props} words={allWords} kind="theater" />)
    expect(host.querySelectorAll('[data-story-cover]')).toHaveLength(0)
    expect(host.querySelector('[data-story]')?.getAttribute('data-story')).toBe(PLAY_PICNIC_STORY.id)
  })
  it('blocks shelf, home, guide and Escape during microphone capture, including batched navigation', () => {
    const allWords = PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words]))
    render(<PlaySpaces {...props} words={allWords} kind="theater" />)
    click(`${PLAY_STORIES[1].title} 이야기 보기`); click('장면을 따라 말하기'); play.mockClear()
    act(() => { button('장면 속 낱말 내 목소리로 말하기').click(); button('목록으로').click(); button('홈으로').click(); button('이 공간 안내 듣기').click() })
    expect(voice.start).toHaveBeenCalledOnce(); expect(close).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled()
    voice.status = 'requesting'; render(<PlaySpaces {...props} words={allWords} kind="theater" />)
    expect(button('목록으로').disabled).toBe(true); expect(button('홈으로').disabled).toBe(true)
    const cancel = new Event('cancel', { cancelable: true }); act(() => host.querySelector('dialog')!.dispatchEvent(cancel))
    expect(cancel.defaultPrevented).toBe(true)
    click('마이크 요청 취소'); voice.status = 'idle'; render(<PlaySpaces {...props} words={allWords} kind="theater" />)
    click('목록으로'); expect(host.querySelectorAll('[data-story-cover]')).toHaveLength(PLAY_STORIES.length)
  })
  it('dictionary uses approved pictures/audio and local speech, and returns to the same list', () => {
    render(<PlaySpaces {...props} kind="words" />); click('해 낱말 카드')
    expect(play).toHaveBeenLastCalledWith(audio)
    expect(button('내 목소리 녹음')).toBeTruthy()
    click('목록으로'); expect(button('해 낱말 카드')).toBeTruthy()
  })
  it('dictionary marks learned words and can show only them', () => {
    const units = [{ id: 'u1', title: 'u1', courseIds: [], quizId: 'q', wordIds: ['sun'] }]
    render(<PlaySpaces {...props} kind="words" units={units} completedUnitIds={['u1']} />)
    expect(button('해 낱말 카드, 배운 낱말')).toBeTruthy()
    expect(button('달 낱말 카드')).toBeTruthy()
    click('배운 낱말만 보기, 1개')
    expect(host.querySelector('[aria-label="달 낱말 카드"]')).toBeNull()
    click('모든 낱말 보기'); expect(button('달 낱말 카드')).toBeTruthy()
  })
  it('dictionary shows the book scene where the word appears and plays its narration', () => {
    render(<PlaySpaces {...props} kind="words" />); click('해 낱말 카드')
    click('책 속 장면 듣기: 소리 섬')
    expect(play).toHaveBeenLastCalledWith(audio)
    click('목록으로'); click('상자 낱말 카드')
    expect(host.querySelector('[aria-label^="책 속 장면 듣기"]')).toBeNull()
  })
  it('dictionary listen-and-find walks met words with three pictures and records nothing', async () => {
    render(<PlaySpaces {...props} kind="words" />); click('소리 듣고 낱말 찾기')
    expect(host.querySelectorAll('.kids-answer')).toHaveLength(3)
    expect(host.querySelector('[aria-label="해 낱말 카드"]')).toBeNull()
    click('해')
    await act(async () => button('Next activity').click())
    expect(host.querySelectorAll('.kids-answer')).toHaveLength(3)
    click('목록으로'); expect(button('해 낱말 카드')).toBeTruthy()
  })
  it('dictionary groups words by unit, current unit first, leftovers last', () => {
    const units = [{ id: 'u1', title: '하늘', courseIds: [], quizId: 'q1', wordIds: ['sun', 'moon'] }, { id: 'u2', title: '상자 놀이', courseIds: [], quizId: 'q2', wordIds: ['box'] }]
    const groups = groupWordsByUnit(words, units, 'u2')
    expect(groups.map(g => [g.title, g.words.map(w => w.word)])).toEqual([['상자 놀이', ['box']], ['하늘', ['sun', 'moon']], ['다른 낱말', ['star']]])
    expect(groupWordsByUnit(words, undefined)).toHaveLength(1)
    render(<PlaySpaces {...props} kind="words" units={units} currentUnitId="u2" />)
    expect(Array.from(host.querySelectorAll('.play-word-group-title')).map(h => h.textContent)).toEqual(['상자 놀이', '하늘', '다른 낱말'])
    expect(button('해 낱말 카드')).toBeTruthy()
  })
  it('chant advances through words by rhythm taps without any mastery receipt', async () => {
    render(<PlaySpaces {...props} kind="chant" />)
    for (let i = 0; i < words.length; i++) click('박자에 맞춰 다음 낱말 듣기')
    expect(host.querySelectorAll('[data-visited=true]')).toHaveLength(4)
    await act(async () => button('Next activity').click())
    expect(close).toHaveBeenCalledOnce()
  })
  it('sticker count is derived from distinct completed unit ids only', () => {
    render(<PlaySpaces {...props} kind="stickers" completedUnitIds={['unit-a', 'unit-a', 'unit-b']} />)
    expect(host.querySelectorAll('[data-unit]')).toHaveLength(2)
  })
  it('mail marks opened only after one confirmed write and keeps retry available', async () => {
    let resolve!: () => void
    const open = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise<void>(done => { resolve = done }))
    render(<PlaySpaces {...props} kind="inbox" praise={[{ id: 'message', kind: 'heart', openedAt: null, createdAt: '2026-12-08T00:00:00Z' }]} onOpenPraise={open} />)
    await act(async () => button('새 칭찬 편지').click())
    expect(host.querySelector('[data-opened=true]')).toBeNull()
    await act(async () => { button('새 칭찬 편지').click(); button('새 칭찬 편지').click() })
    expect(open).toHaveBeenCalledTimes(2)
    await act(async () => resolve())
    expect(host.querySelector('[data-opened=true]')).toBeTruthy()
  })
  it('a late mail response after closing plays no stale sound', async () => {
    let resolve!: () => void
    render(<PlaySpaces {...props} kind="inbox" praise={[{ id: 'message', kind: 'hug', openedAt: null, createdAt: '2026-12-08T00:00:00Z' }]} onOpenPraise={() => new Promise<void>(done => { resolve = done })} />)
    click('새 칭찬 편지'); act(() => root.render(null)); await act(async () => resolve())
    expect(play).not.toHaveBeenCalled()
  })
})

describe('three independent exposure games', () => {
  it('pairs hides unmatched pictures, keeps real pairs and requires all pairs before restart', () => {
    render(<ExposureGame kind="pairs" words={words.slice(0, 2)} play={play} />)
    expect(host.querySelectorAll('[data-face-up=false]')).toHaveLength(4)
    click('1번째 카드'); click('4번째 카드')
    expect(host.querySelectorAll('[data-matched=true]')).toHaveLength(2)
    click('2번째 카드'); click('3번째 카드')
    expect(host.querySelector('[data-finished=true]')).toBeTruthy()
    click('같은 놀이 다시 하기'); expect(host.querySelectorAll('[data-face-up=false]')).toHaveLength(4)
  })
  it('a mismatched pair closes on the next distinct card without false matching', () => {
    render(<ExposureGame kind="pairs" words={words.slice(0, 2)} play={play} />)
    click('1번째 카드'); click('2번째 카드'); click('3번째 카드')
    expect(host.querySelectorAll('[data-face-up=true]')).toHaveLength(1)
    expect(host.querySelectorAll('[data-matched=true]')).toHaveLength(0)
  })
  it.each(['fishing', 'bingo'] as const)('%s uses an audio target and never advances on a wrong picture or repeat tap', kind => {
    render(<ExposureGame kind={kind} words={words} play={play} />)
    click('찾을 낱말 듣기'); expect(play).toHaveBeenCalledWith(audio)
    click('달'); expect(host.querySelectorAll('[data-matched=true]')).toHaveLength(0)
    click('해'); click('해'); expect(host.querySelectorAll('[data-matched=true]')).toHaveLength(1)
    click('달'); click('별'); click('상자'); expect(host.querySelector('[data-finished=true]')).toBeTruthy()
  })
})

describe('놀이터 첫 화면 오늘의 놀이', () => {
  it('shows at most four tiles first and opens the rest on request', () => {
    render(<PlaySpaces {...props} kind="games" />)
    const tiles = () => Array.from(host.querySelectorAll<HTMLButtonElement>('.play-game-named'))
    const visible = () => tiles().filter(tile => !tile.hidden).length
    expect(tiles().length).toBeGreaterThan(4)
    expect(visible()).toBeGreaterThan(0)
    expect(visible()).toBeLessThanOrEqual(4)
    const more = host.querySelector<HTMLButtonElement>('.play-game-all')!
    expect(more.getAttribute('aria-expanded')).toBe('false')
    act(() => more.click())
    expect(visible()).toBe(tiles().length)
    expect(more.getAttribute('aria-expanded')).toBe('true')
  })
})
