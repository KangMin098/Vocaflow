// apps/web/src/app/kids/_data/__tests__/start-finder.test.ts
// M7 17 시작 섬 찾기 — 두 번 놓치면 멈춤 · 섬 정하기 · 섞기 · 꾸러미 안으로 맞춤 · 건너뛴 섬 낱말 씨앗 · 보호자 낮추기만.
import { describe, expect, it } from 'vitest'
import { activityWords, type KidsActivity, type KidsWord } from '@/components/kids/contracts'
import { buildStartFinder, clampStartIsland, gradeStartFinder, lowerStartIslands, placementSeedMetAt, playStartFinderEnabled, seededShuffle, skippedIslandWords, startFinderProgress, validLowerStart, type StartFinderCatalog, type StartFinderItem } from '../start-finder'
import { placementSeedFrom, seededReview, type AssignmentRow } from '../start-finder-server'
import { knownWordList, learnedWordList } from '@/lib/play-content/growth'
import { wordMemory } from '../word-memory'

const word = (name: string): KidsWord => ({ word: name, ko: `뜻-${name}`, kind: 'object', value: name, audio: `/kids/media/${name}.wav` } as unknown as KidsWord)
const listen = (id: string, target: string, others: string[]): KidsActivity => ({ id, kind: 'listen', instruction: '', instructionAudio: '', target: word(target), choices: [word(target), ...others.map(word)] })
const readPick = (id: string, target: string, others: string[]): KidsActivity => ({ id, kind: 'read-pick', instruction: '', instructionAudio: '', target: word(target), choices: [word(target), ...others.map(word)] })

/** 섬 n 개 · 섬마다 레벨 1 · 유닛 1 · 코스 1(듣고 고르기 2 + 읽고 고르기 1). 낱말 이름에 섬 번호를 붙인다. */
function catalog(islands: number): StartFinderCatalog {
  const out = { islands: [] as StartFinderCatalog['islands'][number][], units: [] as { id: string; courseIds: string[] }[], courses: [] as { id: string; activities: KidsActivity[] }[] }
  for (let n = 1; n <= islands; n++) {
    out.islands.push({ levels: [{ id: `level-${n}`, title: '', order: n, vLevel: 0, unitIds: [`unit-${n}`] }] })
    out.units.push({ id: `unit-${n}`, courseIds: [`course-${n}`] })
    const w = (name: string) => `${name}${n}`
    out.courses.push({ id: `course-${n}`, activities: [listen(`a${n}`, w('cat'), [w('dog'), w('sun'), w('hat')]), listen(`b${n}`, w('pig'), [w('cat'), w('dog')]), readPick(`c${n}`, w('sun'), [w('hat'), w('pig'), w('dog')])] })
  }
  return out
}
const answerAll = (items: StartFinderItem[], misses: number[]) => items.map((item, index) => ({ questionId: item.id, choiceWord: misses.includes(index) ? item.choices.find(choice => choice.word !== item.target.word)!.word : item.target.word }))

describe('시작 섬 찾기 문항', () => {
  it('섬 1→4 차례로 섬마다 듣고 고르기 → 읽고 고르기, 꾸러미 섬이 많아도 4까지', () => {
    const items = buildStartFinder(catalog(6), 'child-a')
    expect(items.map(item => `${item.island}:${item.kind}`)).toEqual(['1:listen', '1:read', '2:listen', '2:read', '3:listen', '3:read', '4:listen', '4:read'])
    for (const item of items) {
      expect(item.choices).toHaveLength(3)
      expect(item.choices.some(choice => choice.word === item.target.word)).toBe(true)
      expect(item.target.word.endsWith(String(item.island))).toBe(true) // 그 섬 코스 낱말
    }
    expect(items.find(item => item.kind === 'read' && item.island === 1)!.target.word).toBe('sun1') // read-pick 을 먼저 쓴다
  })
  it('같은 씨앗이면 같은 문항(서버 재채점), 보기 자리는 씨앗에 따라 섞인다', () => {
    expect(buildStartFinder(catalog(4), 'child-a')).toEqual(buildStartFinder(catalog(4), 'child-a'))
    const orders = new Set(Array.from({ length: 12 }, (_, i) => buildStartFinder(catalog(4), `seed-${i}`)[0].choices.map(choice => choice.word).join(',')))
    expect(orders.size).toBeGreaterThan(1)
    const positions = new Set(Array.from({ length: 12 }, (_, i) => buildStartFinder(catalog(4), `seed-${i}`)[0].choices.findIndex(choice => choice.word === 'cat1')))
    expect(positions.size).toBeGreaterThan(1) // 정답 자리가 늘 같지 않다
  })
  it('seededShuffle 은 원본을 바꾸지 않고 같은 원소를 돌려준다', () => {
    const list = [1, 2, 3, 4, 5]
    const shuffled = seededShuffle(list, 42)
    expect(list).toEqual([1, 2, 3, 4, 5])
    expect([...shuffled].sort()).toEqual(list)
  })
})

describe('두 번 놓치면 멈추고 섬을 정한다', () => {
  const items = buildStartFinder(catalog(6), 'child-b')
  it('놓침 없이 마치면 섬 4', () => {
    expect(gradeStartFinder(items, answerAll(items, [])).island).toBe(4)
  })
  it('한 번 놓쳐도 계속 — 마치면 섬 4', () => {
    expect(gradeStartFinder(items, answerAll(items, [1])).island).toBe(4)
  })
  it('두 번째 놓친 문항의 섬에서 시작, 그 뒤 응답은 받지 않는다', () => {
    expect(gradeStartFinder(items, answerAll(items, [0, 1]).slice(0, 2)).island).toBe(1)
    expect(gradeStartFinder(items, answerAll(items, [1, 4]).slice(0, 5)).island).toBe(3)
    expect(gradeStartFinder(items, answerAll(items, [2, 3]).slice(0, 4)).island).toBe(2)
    expect(() => gradeStartFinder(items, answerAll(items, [0, 1]).slice(0, 3))).toThrow()
  })
  it('멈추지 않았는데 중간에서 끊긴 응답 · 보기 밖 선택 · 차례가 다른 응답은 던진다', () => {
    expect(() => gradeStartFinder(items, answerAll(items, []).slice(0, 3))).toThrow()
    expect(() => gradeStartFinder(items, [{ questionId: items[0].id, choiceWord: 'zebra' }])).toThrow()
    expect(() => gradeStartFinder(items, [{ questionId: items[1].id, choiceWord: items[1].target.word }])).toThrow()
  })
  it('화면용 진행 판정은 멈춤 여부만 — 둘째 놓침 · 끝에서 참', () => {
    const one = answerAll(items, [0, 3])
    expect(startFinderProgress(items, one.slice(0, 1))).toEqual({ stop: false })
    expect(startFinderProgress(items, one.slice(0, 3))).toEqual({ stop: false })
    expect(startFinderProgress(items, one.slice(0, 4))).toEqual({ stop: true })
    expect(startFinderProgress(items, answerAll(items, []))).toEqual({ stop: true })
  })
})

describe('꾸러미 안으로 맞춤', () => {
  it('꾸러미에 섬 1만 있으면 찾기 결과와 관계없이 섬 1(조용한 떨어짐이 아니라 가장 높은 섬으로 맞춤)', () => {
    expect(clampStartIsland(4, 1)).toBe(1)
    expect(clampStartIsland(3, 2)).toBe(2)
    expect(clampStartIsland(3, 6)).toBe(3)
    expect(clampStartIsland(9, 6)).toBe(4)
    expect(clampStartIsland(0, 6)).toBe(1)
  })
  it('섬 1만 있는 꾸러미의 찾기는 섬 1 문항만 만든다', () => {
    const items = buildStartFinder(catalog(1), 'child-c')
    expect(items.map(item => item.island)).toEqual([1, 1])
    expect(clampStartIsland(gradeStartFinder(items, answerAll(items, [])).island, 1)).toBe(1)
  })
})

describe('건너뛴 섬 낱말 → 다시 만나기 씨앗(배운 낱말로 세지 않는다)', () => {
  const cat = { ...catalog(6), islands: catalog(6).islands.map((island, index) => ({ ...island, id: `island-${index + 1}`, title: `섬 ${index + 1}`, vLevel: 0 as const })) } as unknown as Parameters<typeof placementSeedFrom>[1] & StartFinderCatalog
  const placedAt = '2026-12-20T03:00:00.000Z'
  const rows = (extra: AssignmentRow[] = []): AssignmentRow[] => [{ id: 'p', level_id: 'level-3', source: 'placement', created_at: placedAt }, ...extra]

  it('섬 3 시작이면 섬 1·2 코스 낱말만, 코스 차례대로', () => {
    const words = skippedIslandWords(cat, 3, activityWords).map(item => item.word)
    expect(words).toEqual(['cat1', 'dog1', 'sun1', 'hat1', 'pig1', 'cat2', 'dog2', 'sun2', 'hat2', 'pig2'])
    expect(skippedIslandWords(cat, 1, activityWords)).toEqual([])
  })
  it('보호자가 섬 2로 낮추면 씨앗은 섬 1 낱말만', () => {
    const seed = placementSeedFrom(rows([{ id: 'g', level_id: 'level-2', source: 'guardian', created_at: '2026-12-21T00:00:00.000Z' }]), cat)
    expect([...seed.words.keys()]).toEqual(['cat1', 'dog1', 'sun1', 'hat1', 'pig1'])
  })
  it('옛 배치(섬 1 안)나 시작 정하기 기록이 없으면 씨앗이 없다', () => {
    expect(placementSeedFrom([{ id: 'p', level_id: 'level-1', source: 'placement', created_at: placedAt }], cat).words.size).toBe(0)
    expect(placementSeedFrom([{ id: 'g', level_id: 'level-3', source: 'guardian', created_at: placedAt }], cat).words.size).toBe(0)
  })
  it('시작을 정한 날에는 묻지 않고, 다음 날부터 남은 자리만큼 코스 차례로 다시 만난다', () => {
    const seed = placementSeedFrom(rows(), cat)
    expect(seededReview(seed, [], new Map(), new Date('2026-12-20T05:00:00.000Z'), 2)).toEqual([])
    const next = seededReview(seed, [], new Map(), new Date('2026-12-21T05:00:00.000Z'), 2)
    expect(next.map(item => item.word)).toEqual(['cat1', 'dog1'])
    expect(seededReview(seed, [], new Map(), new Date('2026-12-21T05:00:00.000Z'), 0)).toEqual([])
  })
  it('이미 코스에서 만난 낱말 · 이미 다시 만난 낱말은 씨앗에서 빠진다', () => {
    const seed = placementSeedFrom(rows(), cat)
    const now = new Date('2026-12-22T05:00:00.000Z')
    const met = new Map([['cat1', word('cat1')]])
    const evidence = [{ word: 'dog1', correct: true, at: new Date('2026-12-21T05:00:00.000Z') }]
    expect(seededReview(seed, evidence, met, now, 3).map(item => item.word)).toEqual(['sun1', 'hat1', 'pig1'])
  })
  it('씨앗 자체는 기억 증거가 아니다 — 아는 낱말 · 배운 낱말 목록에 오르지 않는다', () => {
    const seed = placementSeedFrom(rows(), cat)
    expect(seed.metAt.get('cat1')!.getTime()).toBeLessThan(seed.metAt.get('dog1')!.getTime())
    const memory = [...wordMemory([], new Date('2026-12-25T00:00:00.000Z')).values()]
    expect(knownWordList(memory)).toEqual([])
    expect(learnedWordList(memory)).toEqual([])
    expect(placementSeedMetAt([word('a'), word('b')], new Date(placedAt)).size).toBe(2)
  })
})

describe('보호자 낮추기만', () => {
  it('지금 섬보다 낮은 섬만 고를 수 있다', () => {
    expect(lowerStartIslands(4)).toEqual([1, 2, 3])
    expect(lowerStartIslands(1)).toEqual([])
    expect(validLowerStart(3, 2)).toBe(true)
    expect(validLowerStart(3, 3)).toBe(false)
    expect(validLowerStart(3, 4)).toBe(false)
    expect(validLowerStart(3, 0)).toBe(false)
    expect(validLowerStart(3, 1.5)).toBe(false)
  })
})

describe('개발에만 켜짐(운영 여부는 사용자 결정)', () => {
  it('운영 배포에서는 값이 없으면 꺼지고, 1/0 으로 바꿀 수 있다', () => {
    expect(playStartFinderEnabled({})).toBe(true)
    expect(playStartFinderEnabled({ VERCEL_ENV: 'production' })).toBe(false)
    expect(playStartFinderEnabled({ NEXT_PUBLIC_VERCEL_ENV: 'production' })).toBe(false)
    expect(playStartFinderEnabled({ VERCEL_ENV: 'production', PLAY_START_FINDER: '1' })).toBe(true)
    expect(playStartFinderEnabled({ PLAY_START_FINDER: '0' })).toBe(false)
  })
})
