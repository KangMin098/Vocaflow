// apps/web/src/lib/play-factory/__tests__/listen-read-v14.test.ts
// 계약 판 14(16차 · 2026-12-24 사용자 결정) — 이름은 모르는 낱말로 세지 않는다 · 섬 4부터 들으며 읽기 95% · 개발 열림 nameWords.
import { describe, expect, it, vi } from 'vitest'
import { devOpenOf, type StockBook } from '../band-stock'
import { readAloudMaterial } from '../band-stock-server'
import { LISTEN_READ_THRESHOLD, LISTEN_READ_MIN_ISLAND, SOLO_READ_THRESHOLD, listenReadChoice } from '../read-aloud-words'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('쓰지 않음') } }))

const lemmas = Array.from({ length: 20 }, (_, i) => `w${i}`)
const knownBut = (n: number) => new Set(lemmas.slice(0, 20 - n))

describe('listenReadChoice — 섬 4부터 들으며 읽기', () => {
  it('출발값', () => {
    expect([LISTEN_READ_THRESHOLD, SOLO_READ_THRESHOLD, LISTEN_READ_MIN_ISLAND]).toEqual([0.95, 0.98, 4])
  })
  it('모름 0 → 혼자 · 모름 1(95%) + 또렷한 벌 → 들으며 읽기 · 낭독 없으면 열지 않음 · 모름 2(90%) → 열지 않음', () => {
    expect(listenReadChoice({ lemmas, known: knownBut(0), island: 4, hasClear: false }).mode).toBe('solo')
    const one = listenReadChoice({ lemmas, known: knownBut(1), island: 4, hasClear: true })
    expect(one).toEqual({ mode: 'listen_read', ratio: 0.95, pressWords: ['w19'] })
    expect(listenReadChoice({ lemmas, known: knownBut(1), island: 4, hasClear: false }).mode).toBeNull()
    expect(listenReadChoice({ lemmas, known: knownBut(2), island: 5, hasClear: true }).mode).toBeNull()
  })
  it('섬 1~3 은 이 함수로 열지 않는다(지금 읽어 주기 규칙 그대로)', () => {
    expect(listenReadChoice({ lemmas, known: knownBut(1), island: 3, hasClear: true }).mode).toBeNull()
  })
  it('이름은 아는 낱말로 센다(분모에 남김 · 원형 포함) · 미리 만나기도 아는 낱말', () => {
    const r = listenReadChoice({ lemmas: ['pip', 'dog', 'run', 'tamarind'], known: new Set(['dog']), premeet: ['run'], names: ['Pip'], island: 4, hasClear: true })
    expect(r.ratio).toBe(0.75)
    expect(r.pressWords).toEqual(['tamarind'])
  })
})

describe('개발 열림 nameWords(판 14 · 선택 칸)', () => {
  it('premeet.names → 소문자 중복 없이, 없으면 빈 배열 · 다른 칸 그대로', () => {
    const m = readAloudMaterial({ premeet: { words: [{ word: 'Run', page: 1 }], names: ['Pip', 'pip', ' Anna '] } }, [{ idx: 0, alt: 'Pip and Anna run.' }])
    expect(m.nameWords).toEqual(['pip', 'anna'])
    expect(m.premeetWords).toEqual(['run'])
    expect(readAloudMaterial({}, []).nameWords).toEqual([])
    const b: StockBook = {
      bookId: 'b', title: 'B', island: 4, status: 'approved', release: 'prod', ageBand: 'kids', licenseOk: true,
      narration: { sentences: 2, clearDone: 2, storyDone: 2 }, usage: ({ read: { status: 'confirmed', bands: ['3-4'] } }) as unknown as StockBook['usage'],
      seaStage: null, wordCount: 20, meaningLemmas: ['dog'], premeetWords: [],
    }
    expect(devOpenOf([b])[0].nameWords).toEqual([])
    expect(devOpenOf([{ ...b, nameWords: ['pip'] }])[0].nameWords).toEqual(['pip'])
  })
})
