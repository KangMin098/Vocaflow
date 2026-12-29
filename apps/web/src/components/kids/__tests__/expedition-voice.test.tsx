// apps/web/src/components/kids/__tests__/expedition-voice.test.tsx
// @vitest-environment happy-dom
// 탐험 — 먼 곳(낱말 사다리·다시 잠기지 않음) · 엽서 장면 컷(실제 한 놀이) · 엽서 소리 내어 읽기 녹음(기기에만, 그때 vs 지금)
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayExpedition } from '../PlayExpedition'
import { PlayLocalRecordingsProvider, type PlayLocalRecordingRecord, type PlayLocalRecordingStore } from '../PlayLocalRecordings'
import { TRIP_CUT_ART_IDS } from '../PlayExpeditionArt'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import { postcardVoiceKey, TRIP_CUTS, tripCuts, WORLD_BADGE, type AlbumCard, type PlaceId } from '@/lib/play-content/expedition'
import type { PlayGrowth } from '@/lib/play-content/growth'
vi.mock('@/lib/play-content/speak', () => import('./speak-test-double'))

vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {} }))

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth = (learned: number, known = learned): PlayGrowth => ({ skills: { listen: s(0), speak: s(0), read: s(0), write: s(0) }, words: { known, learned, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0 })
const momo = COMPANIONS.find(item => item.id === 'momo')!
const buddy = { companion: momo, stage: 3, trained: 30, next: null, today: 0, progress: 0 } as CompanionState
const KEY = 'everyen-play-trip:kid-1'
const TODAY = 20_000
const DAY = 86_400_000
const NOW = TODAY * DAY

let root: Root
let host: HTMLDivElement
const spoken: string[] = []

function render(node: React.ReactElement) {
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root.render(node) })
}
async function flush() {
  await act(async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 0)) })
}
const card = (place: PlaceId, n: number, extra: Partial<AlbumCard> = {}): AlbumCard => ({ place, companionId: 'momo', souvenir: '', en: 'It is dark here.', ko: '여기는 깜깜해.', n, stage: 2, ...extra })

/** 기기 저장소 흉내 — 열쇠별 기록 */
function memoryStore(initial: Record<string, PlayLocalRecordingRecord> = {}) {
  const data = new Map(Object.entries(initial))
  const writes: PlayLocalRecordingRecord[] = []
  const store: PlayLocalRecordingStore = {
    read: async childId => data.get(childId) ?? null,
    write: async record => { writes.push(record); data.set(record.childId, record) },
  }
  return { store, writes, data }
}
const audio = (text = 'voice') => new Blob([text], { type: 'audio/webm' })

class FakeRecorder {
  static isTypeSupported = () => true
  state = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public stream: unknown) {}
  start() { this.state = 'recording' }
  stop() { this.state = 'inactive'; this.ondataavailable?.({ data: audio() }); this.onstop?.() }
}
function allowMic(state: 'granted' | 'denied' = 'granted') {
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } })
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state, addEventListener() {}, removeEventListener() {} }) } })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  spoken.length = 0
  class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
  Object.assign(window, {
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: { getVoices: () => [{ lang: 'en-US' }], cancel: () => {}, speak: (u: Utterance) => spoken.push(u.text), addEventListener: () => {}, removeEventListener: () => {} },
  })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  let next = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:http://localhost/clip-${++next}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.stubGlobal('fetch', async () => ({ blob: async () => audio() }))
})

afterEach(() => {
  act(() => { root.unmount() })
  host.remove()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'mediaDevices')
  Reflect.deleteProperty(navigator, 'permissions')
})

describe('PlayExpedition far places', () => {
  it('shows ten places; far places wait on the learned-word ladder and say what is next', () => {
    render(<PlayExpedition growth={growth(10)} childId="kid-1" companion={buddy} today={TODAY} />)
    const spots = [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')]
    expect(spots).toHaveLength(10)
    const garden = spots.find(spot => spot.textContent?.includes('Rainbow Garden'))!
    expect(garden.hasAttribute('data-locked')).toBe(true)
    expect(garden.hasAttribute('data-far')).toBe(true)
    expect(garden.getAttribute('aria-label')).toBe('Rainbow Garden, locked')
    expect(host.querySelector('.play-trip-next')?.textContent).toContain('Rainbow Garden')
    expect(host.querySelector('.play-trip-next')?.textContent).not.toMatch(/\d+\s*\/\s*\d+/) // 남은 수는 보이지 않는다(검수 07)
  })

  it('remembers a far place once opened and keeps it open when the record comes back lower', async () => {
    render(<PlayExpedition growth={growth(70)} childId="kid-1" companion={buddy} today={TODAY} />)
    await flush()
    expect(JSON.parse(localStorage.getItem(KEY)!).opened).toContain('rainbow-garden')
    act(() => { root.unmount() }); host.remove()
    render(<PlayExpedition growth={growth(0, 0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const garden = [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('Rainbow Garden'))!
    expect(garden.hasAttribute('data-locked')).toBe(false)
    act(() => { garden.click() })
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Go!'))!.click() })
    expect(JSON.parse(localStorage.getItem(KEY)!).trip).toMatchObject({ place: 'rainbow-garden' })
  })

  it('keeps the World Explorer chip for the first six places', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-badges')?.textContent).toContain(WORLD_BADGE.en)
  })
})

describe('PlayExpedition postcard scene cuts', () => {
  it('draws one cut per skill actually played on the trip, most played first, and reads it aloud', () => {
    const fresh = card('echo-cave', 1, { plays: { listen: 1, read: 4, write: 2 } })
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [fresh] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const cuts = [...host.querySelectorAll<HTMLButtonElement>('.play-trip-album .play-postcard-cut')]
    expect(cuts.map(cut => cut.querySelector('.play-postcard-cut-tag')?.textContent)).toEqual(['Read ×4', 'Write ×2', 'Listen ×1'])
    expect(cuts[0].querySelector('svg.play-trip-cut-art')).not.toBeNull()
    const expected = tripCuts(fresh)
    act(() => { cuts[0].click() })
    expect(spoken.at(-1)).toBe(expected[0].en)
    for (const kinds of Object.values(TRIP_CUTS)) for (const kind of kinds) expect(TRIP_CUT_ART_IDS).toContain(kind.id)
  })

  it('shows no cut strip for an old card without trip records', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('word-forest', 1)] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-postcard-cuts')).toBeNull()
  })
})

describe('PlayExpedition postcard read-aloud recording (device only)', () => {
  it('hides recording when the device cannot record', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1)] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-postcard-record')).toBeNull()
  })

  it('hides recording when the microphone permission is denied', async () => {
    allowMic('denied')
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1)] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    await flush()
    expect(host.querySelector('.play-postcard-record')).toBeNull()
  })

  it('records the postcard sentence and keeps it on this device only when the guardian turned voice keeping on', async () => {
    allowMic()
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1), card('echo-cave', 2)] }))
    const guardian = memoryStore({ 'kid-1': { childId: 'kid-1', enabled: true, clips: [] } })
    const voices = memoryStore()
    render(<PlayLocalRecordingsProvider childId="kid-1" store={guardian.store}>
      <PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} voiceStore={voices.store} now={() => NOW} />
    </PlayLocalRecordingsProvider>)
    await flush()
    // 앨범에서는 곳마다 가장 최근 엽서 한 장에만 녹음 칸
    const records = host.querySelectorAll<HTMLButtonElement>('.play-postcard-record')
    expect(records).toHaveLength(1)
    expect(records[0].getAttribute('aria-label')).toContain('It is dark here.')
    await act(async () => { records[0].click() })
    await flush()
    expect(records[0].getAttribute('aria-label')).toBe('Stop recording')
    await act(async () => { records[0].click() })
    await flush()
    expect([...host.querySelectorAll('button')].some(button => button.getAttribute('aria-label') === 'Play my voice')).toBe(true)
    expect(voices.writes).toHaveLength(1)
    expect(voices.writes[0].childId).toBe(postcardVoiceKey('kid-1'))
    expect(voices.writes[0].clips[0]).toMatchObject({ place: 'echo-cave', card: 2, createdAt: NOW })
    // 보호자 목소리 기록(같은 저장소의 다른 칸)은 건드리지 않는다
    expect(guardian.writes).toHaveLength(0)
    expect(host.querySelector('.play-postcard-voice-note')?.textContent).toContain('Saved on this device')
  })

  it('does not ask for the microphone until the guardian turns voice keeping on: no record button, a short note only', async () => {
    allowMic()
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop() {} }] }))
    const query = vi.fn(async () => ({ state: 'granted', addEventListener() {}, removeEventListener() {} }))
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query } })
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1)] }))
    const guardian = memoryStore({ 'kid-1': { childId: 'kid-1', enabled: false, clips: [] } })
    const voices = memoryStore()
    render(<PlayLocalRecordingsProvider childId="kid-1" store={guardian.store}>
      <PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} voiceStore={voices.store} now={() => NOW} />
    </PlayLocalRecordingsProvider>)
    await flush()
    expect(host.querySelector('.play-postcard-record')).toBeNull()
    expect(host.querySelector('.play-postcard-voice-off')?.textContent).toContain('Ask a grown-up')
    for (const button of host.querySelectorAll<HTMLButtonElement>('button')) await act(async () => { button.click() })
    await flush()
    expect(getUserMedia).not.toHaveBeenCalled()
    expect(query).not.toHaveBeenCalled()
    expect(voices.writes).toHaveLength(0)
  })

  it('also stays silent without any guardian provider (no keeping setting at all)', async () => {
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop() {} }] }))
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1)] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    await flush()
    expect(host.querySelector('.play-postcard-record')).toBeNull()
    expect(host.querySelector('.play-postcard-voice-off')).not.toBeNull()
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('plays the first and the latest recording of the same place side by side as then vs now', async () => {
    allowMic()
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [card('echo-cave', 1), card('word-forest', 2), card('echo-cave', 3)] }))
    const voices = memoryStore({ [postcardVoiceKey('kid-1')]: { childId: postcardVoiceKey('kid-1'), enabled: true, clips: [
      { id: 'echo-cave-1-a', place: 'echo-cave', card: 1, createdAt: NOW - 9 * DAY, blob: audio('then') },
      { id: 'echo-cave-3-b', place: 'echo-cave', card: 3, createdAt: NOW, blob: audio('now') },
      { id: 'word-forest-2-c', place: 'word-forest', card: 2, createdAt: NOW - DAY, blob: audio('forest') },
    ] as unknown as PlayLocalRecordingRecord['clips'] } })
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} voiceStore={voices.store} now={() => NOW} />)
    await flush()
    const pairs = host.querySelectorAll('.play-postcard-thennow .play-then-now')
    expect(pairs).toHaveLength(1)
    expect(pairs[0].textContent).toContain('9 days')
    expect(pairs[0].querySelectorAll('button')).toHaveLength(2)
    // 녹음이 하나뿐이거나 7일이 안 된 곳은 지난 목소리 하나와 안내
    const last = host.querySelector('.play-postcard-voice-last')!
    expect(last.textContent).toContain('My last voice')
    expect(last.textContent).toContain('next week')
  })
})
