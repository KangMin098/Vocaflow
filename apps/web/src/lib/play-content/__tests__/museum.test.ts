// apps/web/src/lib/play-content/__tests__/museum.test.ts
import { describe, expect, it } from 'vitest'
import { HUB_STATE_MAX_CHARS } from '../hub-sync'
import { compactDonated, compactSeen, donationCheck, hallClaimable, MUSEUM_SEEN_MAX, museumRevivedKey, museumSentence, parseRevived, reviveQuestion, reviveWord, sentenceCheck, serializeRevived } from '../museum'
import { balancedColumns, buildMuseum, completedHalls, curatorLine, CURATOR_LINES, donatedFromSeenSlots, donationBatch, donationLine, donationSpeech, hallNeighbors, hallOfWord, hallSeenId, museumDonatedKey, museumTour, museumWords, newlyDonated, stripEdges, MISC_BASE, MISC_WING_NAME, MUSEUM_GOAL, MUSEUM_HALLS, markSeen, museumPreview, museumQuiz, newlyCompleted, MUSEUM_TOTAL, museumSeenKey, newlyFilled, openHalls, parseSeen, THEMED_TOTAL, TOPIC_WING_TOTAL, TOPIC_WINGS, visibleSlotCount, WING_COUNT, WING_ROW } from '../museum'
import { SPECIMEN_TOPICS, topicWords } from '../museum-specimen'
import { PLAY_WORDS } from '../words'
import { knownWordList } from '../growth'

const g = (known: number) => ({ words: { known, met: known, next: 10, previous: 0 } })

describe('museum', () => {
  it('비어 있으면 아무 칸도 채우지 않는다', () => {
    const m = buildMuseum(g(0))
    expect(m.donated).toBe(0)
    expect(m.halls.every(h => !h.complete && h.plaque === null)).toBe(true)
  })
  it('수 방식: 기억 수만큼 전시실 차례로 칸만 켜고, 어떤 낱말인지 모르므로 칸에 낱말을 적지 않는다', () => {
    const m = buildMuseum(g(10))
    expect(m.mode).toBe('count')
    expect(m.donated).toBe(10)
    expect(m.fading).toBe(0)
    expect(m.halls[0].complete).toBe(true)
    expect(m.halls[0].plaque).toContain('Animals Hall')
    expect(m.halls[1].filled).toBe(2)
    // bear·bird… 를 순서대로 「기증」 표시하지 않는다(안다는 증거가 없다) — 빈 칸도 실루엣 낱말 없이
    expect(m.halls.flatMap(h => h.slots).every(s => s.word === '')).toBe(true)
    expect(museumWords(m)).toEqual([])
    expect(museumTour(m.halls[0])).toEqual([])
    // 칸이 다 켜져도 낱말 이름 없이 「전시실 완성」을 주장하지 않는다(의식·완성 수 없음)
    expect(hallClaimable(m, m.halls[0])).toBe(false)
    expect(newlyCompleted(m, [])).toEqual([])
    expect(completedHalls(m).done).toBe(0)
    expect(hallClaimable(buildMuseum(g(0), [...MUSEUM_HALLS[0].words]), buildMuseum(g(0), [...MUSEUM_HALLS[0].words]).halls[0])).toBe(true)
    // learned 가 있으면 수는 learned(쉬어도 줄지 않는 누계)
    expect(buildMuseum({ words: { known: 2, learned: 9, met: 9, next: 10, previous: 0 } }).donated).toBe(9)
  })
  it('기억 수가 전체를 넘어도 전체에서 멈추고, 주제 칸을 넘는 수는 표본실 차례로 이어 놓는다', () => {
    expect(buildMuseum(g(9999)).donated).toBe(MUSEUM_TOTAL)
    expect(buildMuseum(g(9999)).total).toBe(MUSEUM_TOTAL)
    expect(buildMuseum(g(-3)).donated).toBe(0)
    const m = buildMuseum(g(THEMED_TOTAL + 5))
    const first = m.halls.find(h => h.id === TOPIC_WINGS[0].id)!
    expect(first.id).toBe('wing-animal')
    expect(first.filled).toBe(5)
    expect(first.slots[0]).toEqual({ id: 'wing-animal:0', filled: true, word: '' })
    // 첫 표본실을 넘치면 다음 표본실로
    const spill = buildMuseum(g(THEMED_TOTAL + TOPIC_WINGS[0].words.length + 2))
    expect(spill.halls.find(h => h.id === TOPIC_WINGS[1].id)!.filled).toBe(2)
  })
  it('낱말 목록이 있으면 그 낱말만 해당 전시실에 놓는다', () => {
    const m = buildMuseum(g(50), ['Cat', 'happy', 'sad', 'hot', 'cold', 'big', 'small', 'zebra'])
    expect(m.mode).toBe('words')
    expect(m.donated).toBe(8)
    const feeling = m.halls.find(h => h.id === 'feeling')!
    expect(feeling.complete).toBe(true)
    expect(m.halls[0].slots.find(s => s.filled)?.word).toBe('cat')
    // 주제 밖 낱말(zebra)은 분류 표본실(동물 표본실)에 낱말 id 로
    const wing = m.halls.find(h => h.id === 'wing-animal')!
    expect(wing.name).toBe('동물 표본실')
    expect(wing.slots[0]).toEqual({ id: 'new:zebra', filled: true, word: 'zebra' })
    expect(wing.filled).toBe(1)
  })
  it('표본실: 주제 밖 낱말은 분류별 표본실에, 분류에 없는 낱말은 여러 낱말관에 놓는다(채운 칸이 앞)', () => {
    const m = buildMuseum(g(0), ['zebra', 'kite', 'apple', 'museum', 'quokka', 'purple', 'cat'])
    const wordsOf = (id: string) => m.halls.find(h => h.id === id)!.slots.filter(s => s.filled).map(s => s.word)
    expect(wordsOf('wing-animal')).toEqual(['zebra'])
    expect(wordsOf('wing-toy')).toEqual(['kite'])
    expect(wordsOf('wing-food')).toEqual(['apple'])
    expect(wordsOf('wing-place')).toEqual(['museum'])
    expect(wordsOf('wing-misc')).toEqual(['purple', 'quokka'])
    expect(wordsOf('animal')).toEqual(['cat'])
    expect(m.donated).toBe(7)
    // 채운 칸이 표본실 앞쪽에 모인다(빈 받침대는 뒤)
    const animalWing = m.halls.find(h => h.id === 'wing-animal')!
    expect(animalWing.slots.findIndex(s => !s.filled)).toBe(1)
    expect(animalWing.slots.slice(1).every(s => !s.filled && s.word === '' && s.id.startsWith('wing-animal:'))).toBe(true)
    expect(hallOfWord('Cat')).toBe('animal')
    expect(hallOfWord('zebra')).toBe('wing-animal')
    expect(hallOfWord('quokka')).toBe('wing-misc')
    expect(hallOfWord('123')).toBeNull()
  })
  it('낱말 방식 표본실: 새 낱말이 앞에 끼어도 본 기록(예전 new:낱말 id)은 그 낱말을 가리킨다', () => {
    const before = buildMuseum(g(0), ['quokka', 'axolotl'])
    const seen = newlyFilled(before, [])
    expect(seen).toEqual(['new:axolotl', 'new:quokka'])
    const after = buildMuseum(g(0), ['quokka', 'axolotl', 'jigsaw'])
    expect(newlyFilled(after, seen)).toEqual(['new:jigsaw'])
    expect(after.halls.find(h => h.id === 'wing-misc')!.slots.slice(0, 3).map(s => s.word)).toEqual(['axolotl', 'jigsaw', 'quokka'])
    // 예전 가나다순 새 낱말관에서 본 기록(new:zebra)은 동물 표본실로 옮겨도 다시 비추지 않는다
    expect(newlyFilled(buildMuseum(g(0), ['zebra']), ['new:zebra'])).toEqual([])
    // 낱말 꼴이 아닌 값은 진열하지 않는다
    expect(buildMuseum(g(0), ['', '  ', '123', '<b>']).donated).toBe(0)
  })
  it('여러 낱말관은 기억 낱말이 기본 칸보다 많으면 줄 단위로 늘어나고 버리지 않는다', () => {
    const many = Array.from({ length: MISC_BASE + 5 }, (_, i) => `qx${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`)
    const m = buildMuseum(g(0), many)
    const misc = m.halls.find(h => h.id === 'wing-misc')!
    expect(misc.filled).toBe(many.length)
    expect(misc.slots.length).toBe(Math.ceil(many.length / WING_ROW) * WING_ROW)
    expect(m.total).toBe(MUSEUM_TOTAL - MISC_BASE + misc.slots.length)
    expect(m.donated).toBe(many.length)
  })
  it('새로 채운 칸과 본 기록', () => {
    const m = buildMuseum(g(3))
    expect(newlyFilled(m, ['animal:0'])).toEqual(['animal:1', 'animal:2'])
    expect(markSeen(['animal:0'], ['animal:0', 'animal:1'])).toEqual(['animal:0', 'animal:1'])
    expect(parseSeen('not json')).toEqual([])
    expect(parseSeen('["a",1]')).toEqual(['a'])
    expect(museumSeenKey('c1')).toBe('everyen-play-museum-seen:c1')
  })
  it('기존 7개 전시실의 낱말 순서는 그대로 두고 뒤에만 붙인다(기기의 본 칸 id 유지)', () => {
    const legacy: Record<string, string[]> = {
      animal: ['bear', 'bird', 'cat', 'cow', 'dog', 'fish', 'horse', 'mouse'],
      food: ['bread', 'rice', 'milk', 'water', 'cake'],
      color: ['red', 'blue', 'yellow', 'green', 'orange', 'pink', 'brown', 'black', 'white'],
      action: ['run', 'sit', 'eat', 'sleep'],
      feeling: ['happy', 'sad', 'hot', 'cold', 'big', 'small'],
      family: ['mom', 'dad', 'brother', 'sister', 'baby'],
      body: ['hand', 'foot', 'ear', 'eye', 'head', 'mouth', 'arm', 'leg', 'hair'],
    }
    for (const [id, words] of Object.entries(legacy)) {
      const hall = MUSEUM_HALLS.find(h => h.id === id)!
      expect(hall.words.slice(0, words.length)).toEqual(words)
    }
  })
  it('전시 규모: 앱 낱말 전부가 주제 전시실에 한 번씩, 전체 칸은 초등 누계 목표 이상', () => {
    expect(MUSEUM_HALLS.map(h => h.id)).toEqual(['animal', 'food', 'color', 'action', 'feeling', 'family', 'body', 'number', 'sky', 'thing'])
    const all = MUSEUM_HALLS.flatMap(h => [...h.words])
    expect(new Set(all).size).toBe(all.length)
    expect(new Set(all)).toEqual(new Set(Object.keys(PLAY_WORDS)))
    expect(THEMED_TOTAL).toBe(Object.keys(PLAY_WORDS).length)
    expect(MUSEUM_GOAL).toBe(600)
    expect(MUSEUM_TOTAL).toBe(THEMED_TOTAL + TOPIC_WING_TOTAL + MISC_BASE)
    expect(MUSEUM_TOTAL).toBeGreaterThanOrEqual(MUSEUM_GOAL)
    expect(MUSEUM_TOTAL - WING_ROW).toBeLessThan(MUSEUM_GOAL)
    expect(buildMuseum(g(0)).halls).toHaveLength(MUSEUM_HALLS.length + WING_COUNT)
    expect(buildMuseum(g(0)).total).toBe(MUSEUM_TOTAL)
  })
  it('표본실 칸 수는 분류표 자료에서 센다(주제 전시실 낱말 제외 · 낱말마다 한 칸 · 전시실끼리 겹치지 않음)', () => {
    const themed = new Set<string>(MUSEUM_HALLS.flatMap(h => [...h.words]))
    expect(TOPIC_WINGS.map(w => w.topic)).toEqual(SPECIMEN_TOPICS.map(t => t.id).filter(id => topicWords(id).some(word => !themed.has(word))))
    for (const wing of TOPIC_WINGS) {
      expect(wing.words).toEqual(topicWords(wing.topic).filter(word => !themed.has(word)))
      expect(wing.name).toMatch(/ 표본실$/)
    }
    expect(TOPIC_WING_TOTAL).toBe(TOPIC_WINGS.reduce((sum, w) => sum + w.words.length, 0))
    const all = TOPIC_WINGS.flatMap(w => [...w.words])
    expect(new Set(all).size).toBe(all.length)
    expect(all.some(word => themed.has(word))).toBe(false)
    const m = buildMuseum(g(0))
    for (const wing of TOPIC_WINGS) expect(m.halls.find(h => h.id === wing.id)!.slots).toHaveLength(wing.words.length)
    const misc = m.halls[m.halls.length - 1]
    expect([misc.id, misc.name, misc.kind, misc.slots.length]).toEqual(['wing-misc', MISC_WING_NAME, 'wing', MISC_BASE])
    expect(m.halls.find(h => h.id === 'wing-time')!.name).toBe('날·시간 표본실')
  })
  it('처음 완성한 전시실만 의식 대상이고 본 뒤에는 다시 나오지 않는다', () => {
    const m = buildMuseum(g(0), ['mom', 'dad', 'brother', 'sister', 'baby', 'family', 'cat'])
    expect(newlyCompleted(m, [])).toEqual(['family'])
    expect(newlyCompleted(m, [hallSeenId('family', 6)])).toEqual([])
    expect(completedHalls(m)).toEqual({ done: 1, total: MUSEUM_HALLS.length + WING_COUNT })
    expect(newlyFilled(m, [])).toHaveLength(7)
    expect(newlyCompleted(buildMuseum(g(0), ['cat']), [])).toEqual([])
  })
  it('완성 기록 id: 크기가 그대로인 전시실은 예전 id, 커진 전시실은 새로 축하한다', () => {
    expect(hallSeenId('animal', 8)).toBe('hall:animal')
    expect(hallSeenId('animal')).toBe('hall:animal')
    expect(hallSeenId('family', 6)).toBe('hall:family:6')
    expect(hallSeenId('number', 10)).toBe('hall:number:10')
    const animals = buildMuseum(g(0), [...MUSEUM_HALLS[0].words])
    expect(newlyCompleted(animals, ['hall:animal'])).toEqual([])
    const family = buildMuseum(g(0), [...MUSEUM_HALLS.find(h => h.id === 'family')!.words])
    expect(newlyCompleted(family, ['hall:family'])).toEqual(['family'])
  })
})

describe('museum unlock · preview · quiz', () => {
  it('전시실은 단계별로 열린다(기증 문턱 또는 그 전시실 낱말 하나)', () => {
    expect(openHalls(buildMuseum(g(0))).map(h => h.id)).toEqual(['animal'])
    expect(openHalls(buildMuseum(g(3))).map(h => h.id)).toEqual(['animal', 'food'])
    expect(openHalls(buildMuseum(g(14))).map(h => h.id)).toEqual(['animal', 'food', 'color', 'action', 'feeling'])
    expect(openHalls(buildMuseum(g(0), ['ten'])).map(h => h.id)).toEqual(['animal', 'number'])
    expect(openHalls(buildMuseum(g(0), ['kite'])).map(h => h.id)).toEqual(['animal', 'wing-toy'])
    const unlocks = buildMuseum(g(0)).halls.map(h => h.unlockAt)
    expect(unlocks).toEqual([...unlocks].sort((a, b) => a - b))
  })
  it('잠긴 다음 전시실: 문턱까지 남은 수(문턱 방식은 앞 빈 칸 + 1 과 작은 쪽)', () => {
    const m = buildMuseum(g(1))
    const p = museumPreview(m)
    expect(p?.kind).toBe('locked')
    expect(p?.hall.id).toBe('food')
    expect(p && p.kind === 'locked' && p.need).toBe(2)
    const w = museumPreview(buildMuseum(g(0), ['cat']))
    expect(w && w.kind === 'locked' && [w.hall.id, w.need]).toEqual(['food', 2])
  })
  it('모두 완성이면 null', () => {
    expect(museumPreview(buildMuseum(g(99999)))).toBeNull()
  })
  it('열 수: 마지막 줄이 비지 않게, 같으면 열이 많은 쪽', () => {
    expect(balancedColumns(8, 4)).toBe(4)
    expect(balancedColumns(8, 6)).toBe(4)
    expect(balancedColumns(6, 6)).toBe(6)
    expect(balancedColumns(10, 6)).toBe(5)
    expect(balancedColumns(9, 6)).toBe(5)
    expect(balancedColumns(9, 4)).toBe(3)
    expect(balancedColumns(5, 6)).toBe(5)
    expect(balancedColumns(2, 4)).toBe(2)
    for (const hall of MUSEUM_HALLS) expect(balancedColumns(hall.words.length, 6)).toBeGreaterThanOrEqual(3)
  })
  it('표본실은 채운 칸 + 다음 빈 줄까지만 보인다', () => {
    const wing = buildMuseum(g(THEMED_TOTAL + 13)).halls.find(h => h.id === 'wing-animal')!
    expect(visibleSlotCount(wing, 12)).toBe(24)
    expect(visibleSlotCount({ ...wing, filled: 0 }, 12)).toBe(12)
    expect(visibleSlotCount({ ...wing, filled: wing.slots.length }, 12)).toBe(wing.slots.length)
    const theme = buildMuseum(g(0)).halls[0]
    expect(visibleSlotCount(theme, 4)).toBe(theme.slots.length)
  })
  it('되짚기 문제: 같은 전시실 오답 2개, 정답 포함, 결정적', () => {
    const ko = (w: string) => ({ cat: '고양이', dog: '개', bird: '새' } as Record<string, string>)[w] ?? `뜻-${w}`
    const word = MUSEUM_HALLS[0].words[1]
    const q = museumQuiz('animal', word, ko)!
    expect(q.choices).toHaveLength(3)
    expect(q.choices).toContain(ko(word))
    expect(new Set(q.choices).size).toBe(3)
    expect(museumQuiz('animal', word, ko)).toEqual(q)
    expect(museumQuiz('animal', word, () => undefined)).toBeNull()
  })
  it('표본실 되짚기는 그 관에 진열된 낱말에서만, 뜻이 모자라면 null', () => {
    const ko = (w: string) => `뜻-${w}`
    expect(museumQuiz('wing-misc', 'kite', ko, ['apple', 'kite', 'zebra'])?.choices).toHaveLength(3)
    expect(museumQuiz('wing-misc', 'kite', ko, ['kite', 'zebra'])).toBeNull()
    expect(museumQuiz('wing-animal', 'zebra', ko)).toBeNull()
  })
})

describe('knownWordList', () => {
  it('기억 기준(두 번 넘게 · 90% 이상)과 같은 낱말만, 소문자·정렬·중복 없음', () => {
    const list = knownWordList([
      { word: 'Dog', reviews: 3, retrievability: 0.95 },
      { word: 'cat', reviews: 2, retrievability: 0.9 },
      { word: 'cow', reviews: 1, retrievability: 0.99 },
      { word: 'bird', reviews: 4, retrievability: 0.5 },
      { word: 'dog', reviews: 2, retrievability: 0.97 },
    ])
    expect(list).toEqual(['cat', 'dog'])
  })
})

describe('museum curator · tour · strip · route', () => {
  it('관장 해설: 주제 전시실·표본실마다 영어 한 문장, 여러 낱말관은 예전 새 낱말관 해설', () => {
    for (const hall of buildMuseum(g(0)).halls) expect(curatorLine(hall.id).en).toMatch(/^[A-Z][A-Za-z ,'!]+!$/)
    expect(curatorLine('animal').en).toBe('These are animals you know!')
    expect(curatorLine('wing-animal').en).not.toBe(curatorLine('animal').en)
    expect(curatorLine('wing-misc')).toEqual(CURATOR_LINES.wing)
  })
  it('관람 투어: 완성 전시실 낱말로 3문제, 보기 3개(정답 포함·중복 없음·같은 전시실), 결정적', () => {
    const hall = buildMuseum(g(0), [...MUSEUM_HALLS[0].words]).halls[0]
    const tour = museumTour(hall)
    expect(tour).toHaveLength(3)
    expect(new Set(tour.map(q => q.word)).size).toBe(3)
    for (const q of tour) {
      expect(q.choices).toHaveLength(3)
      expect(new Set(q.choices).size).toBe(3)
      expect(q.choices).toContain(q.word)
      for (const choice of q.choices) expect(MUSEUM_HALLS[0].words).toContain(choice)
    }
    expect(new Set(tour.map(q => q.choices.indexOf(q.word))).size).toBeGreaterThan(1)
    expect(museumTour(hall)).toEqual(tour)
  })
  it('관람 투어: 진열 낱말이 3개 미만이거나 낱말이 없는 칸(문턱 방식 표본실)은 문제를 만들지 않는다', () => {
    expect(museumTour({ slots: [{ id: 'a', filled: true, word: 'cat' }, { id: 'b', filled: true, word: 'dog' }] })).toEqual([])
    expect(museumTour(buildMuseum(g(9999)).halls.find(h => h.id === 'wing-animal')!)).toEqual([])
    const three = museumTour({ slots: ['cat', 'dog', 'cow'].map(word => ({ id: word, filled: true, word })) })
    expect(three).toHaveLength(3)
    for (const q of three) expect([...q.choices].sort()).toEqual(['cat', 'cow', 'dog'])
  })
  it('관람 투어: 완성한 표본실 낱말로도 3문제', () => {
    const transport = TOPIC_WINGS.find(w => w.topic === 'transport')!
    const hall = buildMuseum(g(0), [...transport.words]).halls.find(h => h.id === transport.id)!
    expect(hall.complete).toBe(true)
    const tour = museumTour(hall)
    expect(tour).toHaveLength(3)
    for (const q of tour) for (const choice of q.choices) expect(transport.words).toContain(choice)
  })
  it('칩 띠 끝 표시: 넘칠 때만, 끝까지 밀면 사라진다', () => {
    expect(stripEdges(0, 800, 800)).toEqual({ start: false, end: false })
    expect(stripEdges(0, 800, 1400)).toEqual({ start: false, end: true })
    expect(stripEdges(300, 800, 1400)).toEqual({ start: true, end: true })
    expect(stripEdges(600, 800, 1400)).toEqual({ start: true, end: false })
    expect(stripEdges(599.5, 800, 1400)).toEqual({ start: true, end: false })
  })
  it('동선: 열린 전시실 차례의 앞·뒤', () => {
    const open = openHalls(buildMuseum(g(6)))
    expect(hallNeighbors(open, 'animal')).toEqual({ prev: null, next: expect.objectContaining({ id: 'food' }) })
    expect(hallNeighbors(open, 'color')).toEqual({ prev: expect.objectContaining({ id: 'food' }), next: null })
    expect(hallNeighbors(open, 'body')).toEqual({ prev: null, next: null })
  })
})

describe('museum donation ceremony', () => {
  it('기증 한마디: 낱말이 놓일 전시실로 정하고, 모든 전시실에 영어 한 줄이 있다', () => {
    const m = buildMuseum(g(0))
    for (const hall of m.halls) {
      const word = hall.kind === 'theme' ? MUSEUM_HALLS.find(h => h.id === hall.id)!.words[0] : TOPIC_WINGS.find(w => w.id === hall.id)?.words[0] ?? 'quokka'
      const line = donationLine(word)
      expect(line.hall).toBe(hall.id)
      expect(line.en).toMatch(/^[A-Z][A-Za-z ,'!]+!$/)
      expect(line.ko).toContain(hall.name)
    }
  })
  it('관장 부엉이 말: 한 낱말은 낱말 + 한마디, 여럿은 앞 3개 + 전체 수', () => {
    expect(donationSpeech([])).toBeNull()
    expect(donationSpeech(['cat'])).toEqual({ en: 'cat! A new animal for our museum!', ko: '동물관에 새 진열품이 왔어요' })
    expect(donationSpeech(['cat', 'dog'])?.en).toBe('cat, dog! 2 new words for our museum!')
    expect(donationSpeech(['a', 'b', 'c', 'd', 'e'])).toEqual({ en: 'a, b, c, and more! 5 new words for our museum!', ko: '새 낱말 5개가 박물관에 왔어요' })
    expect(donationBatch(['a', 'b', 'c', 'd', 'e'])).toEqual({ shown: ['a', 'b', 'c'], more: 2 })
    expect(donationBatch(['a'])).toEqual({ shown: ['a'], more: 0 })
  })
  it('새로 기억한 낱말만(기기마다 낱말당 한 번), 문턱 방식은 없음', () => {
    const m = buildMuseum(g(0), ['dog', 'cat', 'zebra'])
    expect(museumWords(m)).toEqual(['cat', 'dog', 'zebra'])
    expect(newlyDonated(m, [])).toEqual(['cat', 'dog', 'zebra'])
    expect(newlyDonated(m, ['cat', 'zebra'])).toEqual(['dog'])
    expect(newlyDonated(m, ['cat', 'dog', 'zebra', 'old'])).toEqual([])
    expect(newlyDonated(buildMuseum(g(5)), [])).toEqual([])
    expect(museumDonatedKey('c1')).toBe('everyen-play-museum-donated:c1')
  })
  it('기증 기록이 없는 기기는 예전 본 칸 기록이 가리키는 낱말을 본 것으로 친다', () => {
    const m = buildMuseum(g(0), ['cat', 'dog', 'zebra'])
    expect(donatedFromSeenSlots(m, ['animal:2', 'new:zebra', 'hall:animal', 'food:0'])).toEqual(['cat', 'zebra'])
    expect(newlyDonated(m, donatedFromSeenSlots(m, ['animal:2', 'new:zebra']))).toEqual(['dog'])
  })
})

describe('museum 영구 전시 · 빛이 바랜 전시물 · 예문 · 상한', () => {
  const lg = (learnedWords: string[] | undefined, knownWords: string[] | undefined) => ({ words: { known: knownWords?.length ?? 0, learned: learnedWords?.length ?? 0, met: 0, next: 10, previous: 0 }, learnedWords, knownWords })
  it('한 번 기억한 낱말은 쉬어도 진열에 남고 완성 명판도 유지된다 — 지금 기억 목록에 없는 전시물만 dim', () => {
    const family = [...MUSEUM_HALLS.find(h => h.id === 'family')!.words]
    const before = buildMuseum(lg(family, family))
    const after = buildMuseum(lg(family, ['mom']))
    const hall = after.halls.find(h => h.id === 'family')!
    expect(hall.complete).toBe(true)
    expect(hall.plaque).toBe(before.halls.find(h => h.id === 'family')!.plaque)
    expect(hall.filled).toBe(family.length)
    expect(hall.slots.filter(s => s.dim).map(s => s.word)).toEqual(family.filter(w => w !== 'mom'))
    expect(hall.slots.find(s => s.word === 'mom')).toEqual({ id: 'family:0', filled: true, word: 'mom' })
    expect(after.fading).toBe(family.length - 1)
    expect(after.donated).toBe(before.donated)
    // 채운 칸 id 는 그대로라 다시 비추거나 완성 의식을 되풀이하지 않는다
    const seen = [...newlyFilled(before, []), hallSeenId('family', family.length)]
    expect(newlyFilled(after, seen)).toEqual([])
    expect(newlyCompleted(after, seen)).toEqual([])
  })
  it('표본실 낱말도 learned 로 남고 dim 은 낱말 id 칸에 붙는다', () => {
    const m = buildMuseum(lg(['zebra', 'kite'], ['kite']))
    expect(m.halls.find(h => h.id === 'wing-animal')!.slots[0]).toEqual({ id: 'new:zebra', filled: true, word: 'zebra', dim: true })
    expect(m.halls.find(h => h.id === 'wing-toy')!.slots[0]).toEqual({ id: 'new:kite', filled: true, word: 'kite' })
  })
  it('learnedWords 만 있으면 dim 판단 없이 모두 진열 · 지금 기억 목록이 learned 에 없어도 진열', () => {
    const m = buildMuseum(lg(['cat', 'dog'], undefined))
    expect(m.mode).toBe('words')
    expect(m.fading).toBe(0)
    expect(museumWords(m)).toEqual(['cat', 'dog'])
    expect(museumWords(buildMuseum(lg(['cat'], ['cow'])))).toEqual(['cat', 'cow'])
  })
  it('기증 기록(kept)은 낱말 방식에서만 진열에 남긴다 — 예전 서버(learned 없음)에서 쉬어도 사라지지 않는다', () => {
    const m = buildMuseum(g(1), ['cat'], ['cat', 'dog', '<b>'])
    expect(museumWords(m)).toEqual(['cat', 'dog'])
    expect(m.halls[0].slots.find(s => s.word === 'dog')?.dim).toBe(true)
    expect(m.halls[0].slots.find(s => s.word === 'cat')?.dim).toBeUndefined()
    // 수 방식은 kept 를 쓰지 않는다(목록 없이 낱말을 보이지 않는다)
    expect(museumWords(buildMuseum(g(1), null, ['cat', 'dog']))).toEqual([])
    // knownWords 인자가 없으면 growth.knownWords 를 지금 기억 목록으로 읽는다
    expect(buildMuseum({ ...g(1), knownWords: ['cat'] }, null, ['dog']).fading).toBe(1)
  })
  it('빛이 바랜 전시물은 새 기증 의식에 올리지 않는다', () => {
    const m = buildMuseum(lg(['cat', 'dog'], ['cat']))
    expect(newlyDonated(m, [])).toEqual(['cat'])
  })
  it('다시 만나기: 셋 중 고르기 — 같은 전시실 진열 낱말이 먼저, 모자라면 전시실 낱말 · 결정적', () => {
    const animal = buildMuseum(lg(['cat', 'dog', 'cow', 'bird'], ['cat'])).halls[0]
    const q = reviveQuestion(animal, 'dog')!
    expect(q.word).toBe('dog')
    expect(q.choices).toHaveLength(3)
    expect(new Set(q.choices).size).toBe(3)
    expect(q.choices).toContain('dog')
    for (const choice of q.choices) expect(['cat', 'dog', 'cow', 'bird']).toContain(choice)
    expect(reviveQuestion(animal, 'dog')).toEqual(q)
    // 진열 낱말이 하나뿐이면 전시실 낱말로 채운다
    const lone = buildMuseum(lg(['horse'], [])).halls[0]
    const solo = reviveQuestion(lone, 'horse')!
    expect(solo.choices).toContain('horse')
    for (const choice of solo.choices) expect(MUSEUM_HALLS[0].words).toContain(choice)
    // 여러 낱말관은 정해진 낱말이 없어, 진열 낱말이 모자라면 문제를 만들지 않는다
    const misc = buildMuseum(lg(['quokka'], [])).halls.find(h => h.id === 'wing-misc')!
    expect(reviveQuestion(misc, 'quokka')).toBeNull()
  })
  it('오늘 다시 반짝인 기록: 오늘 날짜일 때만 읽고, 허브 동기화 키(everyen-play-) 밖이다', () => {
    expect(museumRevivedKey('c1')).toBe('everyen-local-museum-revived:c1')
    expect(museumRevivedKey('c1').startsWith('everyen-play-')).toBe(false)
    const raw = serializeRevived(100, reviveWord(reviveWord([], 'Cat'), 'cat'))
    expect(parseRevived(raw, 100)).toEqual(['cat'])
    expect(parseRevived(raw, 101)).toEqual([])
    expect(parseRevived('nope', 100)).toEqual([])
    expect(parseRevived('["cat"]', 100)).toEqual([])
  })
  it('예문: 앱 낱말·분류 표본 낱말마다 그 낱말이 든 바른 꼴의 영어 한 문장, 결정적', () => {
    const words = [...MUSEUM_HALLS.flatMap(h => [...h.words]), ...TOPIC_WINGS.flatMap(w => [...w.words]), 'purple', 'twenty', 'zero']
    for (const word of words) {
      const sentence = museumSentence(word)
      expect(sentence, word).toMatch(/^[A-Z][A-Za-z ,'!?.]*[a-z][.!?]$/)
      expect(sentence!.toLowerCase(), word).toContain(word)
      expect(sentence, word).not.toMatch(/ a [aeiou]/)
    }
    expect(museumSentence('cat')).toBe('I see a cat.')
    expect(museumSentence('elephant')).toBe('I see an elephant.')
    expect(museumSentence('Red')).toBe('It is red.')
    expect(museumSentence('one')).toBe('I see one star.')
    expect(museumSentence('five')).toBe('I see five stars.')
    expect(museumSentence('mom')).toBe('This is my mom.')
    expect(museumSentence('monday')).toBe('Today is Monday.')
    expect(museumSentence('english')).toBe('I like English.')
    expect(museumSentence('jump')).toBe('I can jump.')
    expect(museumSentence('egg')).toBe('I like eggs.')
    // 분류를 모르는 낱말은 예문을 지어내지 않는다
    expect(museumSentence('quokka')).toBeNull()
    expect(museumSentence('123')).toBeNull()
  })
  it('본 칸 기록은 상한을 넘을 때만 정리하고, 완성 id 와 지금 채운 칸은 지킨다', () => {
    const m = buildMuseum(lg(['cat', 'zebra'], ['cat']))
    const live = newlyFilled(m, [])
    const small = [...live, 'hall:animal', 'wing-animal:3']
    expect(compactSeen(m, small)).toEqual(small)
    const stale = Array.from({ length: MUSEUM_SEEN_MAX }, (_, i) => `wing-misc:${i}`)
    expect(compactSeen(m, [...live, 'hall:animal', ...stale])).toEqual([...live, 'hall:animal'])
    expect(compactDonated(['cat', 'cat', ' Dog ', '1'])).toEqual(['cat', 'dog'])
  })
  it('기록 크기: 초등 누계 목표(600)의 두 배를 기억해도 본 칸 + 기증 기록이 허브 상한(9만 자)의 절반 아래', () => {
    const letter = (n: number) => String.fromCharCode(97 + (n % 26))
    const many = Array.from({ length: MUSEUM_GOAL * 2 }, (_, i) => `qx${letter(Math.floor(i / 676))}${letter(Math.floor(i / 26))}${letter(i)}`)
    const m = buildMuseum(lg(many, many))
    const seen = compactSeen(m, markSeen([], [...newlyFilled(m, []), ...m.halls.map(h => hallSeenId(h.id, h.slots.length))]))
    const donated = compactDonated(newlyDonated(m, []))
    expect(donated).toHaveLength(many.length)
    expect(JSON.stringify(seen).length + JSON.stringify(donated).length).toBeLessThan(HUB_STATE_MAX_CHARS / 2)
  })
  it('문장 속 낱말 찾기: 예문을 낱말 조각으로 나누고 그 낱말(복수형 포함) 자리를 정한다, 헷갈리면 만들지 않는다', () => {
    expect(sentenceCheck('cat')).toEqual({ word: 'cat', sentence: 'I see a cat.', tokens: ['I', 'see', 'a', 'cat.'], answer: 3 })
    expect(sentenceCheck('Egg')).toEqual({ word: 'egg', sentence: 'I like eggs.', tokens: ['I', 'like', 'eggs.'], answer: 2 })
    expect(sentenceCheck('monday')?.answer).toBe(2)
    expect(sentenceCheck('quokka')).toBeNull()
    // 두 조각뿐인 예문(Look up!)은 고를 거리가 모자라 만들지 않는다
    expect(sentenceCheck('up')).toBeNull()
    // 그 밖의 주제 전시실 낱말은 모두 한 문제를 만들고, 정답 조각은 정확히 그 낱말(또는 복수형)이다
    for (const word of MUSEUM_HALLS.flatMap(h => [...h.words]).filter(word => word !== 'up' && word !== 'down')) {
      const check = sentenceCheck(word)
      expect(check, word).not.toBeNull()
      expect(check!.tokens.length, word).toBeGreaterThanOrEqual(3)
      expect([word, `${word}s`, `${word}es`], word).toContain(check!.tokens[check!.answer].toLowerCase().replace(/[^a-z']/g, ''))
    }
    // 기증 묶음: 보이는 낱말 차례로 문장을 만들 수 있는 첫 낱말
    expect(donationCheck(['quokka', 'dog'])?.word).toBe('dog')
    expect(donationCheck(['quokka'])).toBeNull()
    expect(donationCheck(['a1', 'b2', 'c3', 'cat'])).toBeNull()
  })
})
