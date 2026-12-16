// apps/web/src/components/kids/guide/__tests__/guide-round2.test.tsx
// @vitest-environment happy-dom
// 앱 지시 2(CLAUDE_CODE_PLAY_APP_ROUND2_INSTRUCTION) — N2 다시 읽기·N4 받아쓰기 글 가리기·N5 꺼 둘 것·P4 섬 4부터 한국어 한 줄.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GuideDictation } from '../GuideDictation'
import { GuideLinkCard } from '../GuideLinkCard'
import { GuideBookReader } from '../GuideBookReader'
import type { GuideBook, GuideView } from '../guide-types'
import { emptyMoments, finishedBookIds, guideGrowthReceipts, isReread, type GuideMomentsRow } from '@/lib/play-content/guide-moments'

vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const btn = (text: RegExp) => [...host.querySelectorAll('button')].find(b => text.test(b.textContent ?? '') || text.test(b.getAttribute('aria-label') ?? ''))!
/** 화면 글과 접근성 이름(aria-label·alt) 모두 */
const everything = () => [host.textContent ?? '', ...[...host.querySelectorAll('[aria-label],[alt]')].flatMap(el => [el.getAttribute('aria-label') ?? '', el.getAttribute('alt') ?? ''])].join(' | ')

const row = (bookId: string, readAt: string, patch: Partial<GuideMomentsRow['moments']> = {}): GuideMomentsRow => ({ childId: 'c', bookId, readAt, moments: { ...emptyMoments(1), ...patch } })

describe('N2 읽은 책·다시 읽기 — 책 읽기 기록에서', () => {
  it('finished = ended or later line; most recent first, no duplicates; unfinished reads do not count', () => {
    const rows = [
      row('b', '2026-12-16T03:00:00.000Z', { endedAt: '2026-12-16T03:05:00.000Z', reread: true }),
      row('c', '2026-12-16T02:00:00.000Z'),
      row('a', '2026-12-16T01:00:00.000Z', { laterLine: '오늘 …' }),
      row('b', '2026-12-15T01:00:00.000Z', { endedAt: '2026-12-15T01:05:00.000Z' }),
    ]
    expect(finishedBookIds(rows)).toEqual(['b', 'a'])
    expect(isReread(rows, 'b', '2026-12-16T03:00:00.000Z')).toBe(true)
    expect(isReread(rows, 'a', '2026-12-16T01:00:00.000Z')).toBe(false)
    expect(isReread(rows, 'c', '2026-12-17T00:00:00.000Z')).toBe(false)
  })
  it('a reread never becomes independent evidence or a stair receipt (even with a dictation record)', () => {
    const check = { method: 'tap_find', firstResponse: ['i0'], correct: true, assisted: false, independent: true, unseen: true, island: 2 }
    const dictation = { kind: 'fill-blank' as const, page: 0, firstResponse: ['x'], correct: true, assisted: false, replays: 0 }
    expect(guideGrowthReceipts([row('b', '2026-12-16T03:00:00.000Z', { reread: true, check, dictation })])).toEqual([])
    expect(guideGrowthReceipts([row('b', '2026-12-15T03:00:00.000Z', { check, dictation })]).length).toBe(2)
  })
})

describe('N4 받아쓰는 동안 책의 글을 가린다', () => {
  const pages = [{ text: 'The loom goes clack clack.', audio: 'b.mp3' }, { text: 'Big red machines make cloth.', audio: 'c.mp3' }]
  for (const kind of [/듣고 빈칸 채우기/, /듣고 낱말 쓰기/, /듣고 문장 만들기/]) {
    it(`${kind.source}: the whole sentence is not on screen or in accessible names until the answer`, async () => {
      await act(async () => root.render(<GuideDictation pages={pages} page={0} seed="s" play={vi.fn()} onAnswer={async () => ({ correct: true })} onDone={vi.fn()} />))
      await act(async () => btn(kind).click())
      expect(everything()).not.toContain('The loom goes clack clack.')
      expect(host.querySelector('img')).toBeNull()
      // 다 놓으면 끝 — 그 뒤에 들은 문장을 보여 준다
      for (let i = 0; i < 30 && !host.querySelector('.guide-dictation-after'); i++) {
        const tile = host.querySelector<HTMLButtonElement>('.guide-dictation-tile:not([disabled])')
        if (!tile) break
        await act(async () => tile.click())
      }
      expect(host.querySelector('.guide-dictation-after')?.textContent).toContain('The loom goes clack clack.')
    })
  }
})

describe('N5 꺼 둘 것 — 빈 단추·죽은 메뉴 없음', () => {
  const book: GuideBook = {
    id: 'b', title: 'How Many?', revision: 2, level: 1, devOnly: true, guide: null, narrationMissing: false, meet: [], names: [],
    pages: [{ image: '/p1.jpg', imageAlt: 'p1', text: 'One fish. Two fish.', audio: '/a-1' }],
  }
  it('no word light, chunk or character-voice controls; word-by-word reading hidden while no word clips exist', async () => {
    await act(async () => root.render(<GuideBookReader book={book} island={1} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    const labels = [...host.querySelectorAll('button')].map(b => b.getAttribute('aria-label') ?? b.textContent ?? '')
    expect(labels.join('|')).not.toMatch(/낱말 불빛|덩이|끊어|인물|목소리 바꾸/)
    expect(host.querySelector('button[aria-label="낱말마다 짚어 읽기"]')).toBeNull()
    expect(host.querySelector('button:disabled[data-unavailable]:not(.guide-reader-mode)')).toBeNull()
  })
})

describe('P4 잇기 카드 — 섬 4부터만 한국어 한 줄', () => {
  const view = (island: number): GuideView => ({
    bookId: 'b', revision: 1, island, kind: 'find_count', learnKo: '', questionEn: 'Q?', options: [], openPage: 0, evidencePage: 1, method: 'tap_find', items: [], cue: null, groups: [], countChoices: [],
    moments: { open: null, point: null, link: { parentKo: '', parentTipKo: '', en: 'Find one at home.', pipKo: '집에서 찾아봐!', clip: null } }, linkKind: 'find', materialsKo: null, silent: true,
  })
  it('islands 1~3: English only', async () => {
    for (const island of [1, 2, 3]) {
      await act(async () => root.render(<GuideLinkCard guide={view(island)} lead="pip" play={vi.fn()} onClose={vi.fn()} />))
      expect(host.textContent).not.toMatch(/[가-힣]/)
      expect(host.textContent).toContain('Find one at home.')
    }
  })
  it('island 4+: one short Korean line', async () => {
    await act(async () => root.render(<GuideLinkCard guide={view(4)} lead="pip" play={vi.fn()} onClose={vi.fn()} />))
    expect(host.textContent).toContain('집에서 찾아봐!')
  })
})

describe('검토 후속 — 섬 1~3 받아쓰기는 한국어 글 없이', () => {
  it('korean=false 면 다시 듣기·다음이 아이콘과 aria 로만', async () => {
    const { GuideDictation } = await import('../GuideDictation')
    const host = document.createElement('div'); document.body.append(host)
    const { createRoot } = await import('react-dom/client'); const { act } = await import('react')
    const root = createRoot(host)
    await act(async () => root.render(<GuideDictation pages={[{ text: 'The cat sat on the mat.', audio: null }]} page={0} seed="s" play={() => undefined} onAnswer={async () => null} onDone={() => undefined} />))
    expect(host.textContent ?? '').not.toMatch(/[가-힣]/)
    expect(host.querySelector('[aria-label="듣고 빈칸 채우기"]')).not.toBeNull()
    act(() => root.unmount()); host.remove()
  })
})
