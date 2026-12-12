// apps/web/src/lib/play-content/__tests__/museum.test.ts
import { describe, expect, it } from 'vitest'
import { buildMuseum, completedHalls, hallSeenId, MUSEUM_HALLS, markSeen, museumPreview, museumQuiz, newlyCompleted, MUSEUM_TOTAL, museumSeenKey, newlyFilled, openHalls, parseSeen } from '../museum'

const g = (known: number) => ({ words: { known, met: known, next: 10, previous: 0 } })

describe('museum', () => {
  it('비어 있으면 아무 칸도 채우지 않는다', () => {
    const m = buildMuseum(g(0))
    expect(m.donated).toBe(0)
    expect(m.halls.every(h => !h.complete && h.plaque === null)).toBe(true)
  })
  it('문턱 방식: 기억 수만큼 순서대로 채우고 칸마다 전시실 낱말을 놓는다', () => {
    const m = buildMuseum(g(10))
    expect(m.mode).toBe('count')
    expect(m.donated).toBe(10)
    expect(m.halls[0].complete).toBe(true)
    expect(m.halls[0].plaque).toContain('동물관')
    expect(m.halls[1].filled).toBe(2)
    expect(m.halls[0].slots.map(s => s.word)).toEqual([...MUSEUM_HALLS[0].words])
    expect(m.halls.flatMap(h => h.slots).every(s => typeof s.word === 'string' && s.word.length > 0)).toBe(true)
  })
  it('기억 수가 전체를 넘어도 전체에서 멈춘다', () => {
    expect(buildMuseum(g(999)).donated).toBe(MUSEUM_TOTAL)
    expect(buildMuseum(g(-3)).donated).toBe(0)
  })
  it('낱말 목록이 있으면 그 낱말만 해당 전시실에 놓는다', () => {
    const m = buildMuseum(g(50), ['Cat', 'happy', 'sad', 'hot', 'cold', 'big', 'small', 'zebra'])
    expect(m.mode).toBe('words')
    expect(m.donated).toBe(7)
    const feeling = m.halls.find(h => h.id === 'feeling')!
    expect(feeling.complete).toBe(true)
    expect(m.halls[0].slots.find(s => s.filled)?.word).toBe('cat')
  })
  it('새로 채운 칸과 본 기록', () => {
    const m = buildMuseum(g(3))
    expect(newlyFilled(m, ['animal:0'])).toEqual(['animal:1', 'animal:2'])
    expect(markSeen(['animal:0'], ['animal:0', 'animal:1'])).toEqual(['animal:0', 'animal:1'])
    expect(parseSeen('not json')).toEqual([])
    expect(parseSeen('["a",1]')).toEqual(['a'])
    expect(museumSeenKey('c1')).toBe('everyen-play-museum-seen:c1')
  })
  it('전시실 확장: 마음관 6칸 + 가족관·몸관, 낱말 중복 없음', () => {
    expect(MUSEUM_HALLS.map(h => h.id)).toEqual(['animal', 'food', 'color', 'action', 'feeling', 'family', 'body'])
    expect(MUSEUM_HALLS.find(h => h.id === 'feeling')!.words.length).toBe(6)
    expect(MUSEUM_HALLS.find(h => h.id === 'family')!.words.length).toBe(5)
    expect(MUSEUM_HALLS.find(h => h.id === 'body')!.words.length).toBe(9)
    expect(MUSEUM_TOTAL).toBe(46)
    const all = MUSEUM_HALLS.flatMap(h => [...h.words])
    expect(new Set(all).size).toBe(all.length)
  })
  it('처음 완성한 전시실만 의식 대상이고 본 뒤에는 다시 나오지 않는다', () => {
    const m = buildMuseum(g(0), ['mom', 'dad', 'brother', 'sister', 'baby', 'cat'])
    expect(newlyCompleted(m, [])).toEqual(['family'])
    expect(newlyCompleted(m, [hallSeenId('family')])).toEqual([])
    expect(completedHalls(m)).toEqual({ done: 1, total: 7 })
    expect(newlyFilled(m, [hallSeenId('family')])).toHaveLength(6)
    expect(newlyCompleted(buildMuseum(g(0), ['cat']), [])).toEqual([])
  })
})

describe('museum preview · quiz', () => {
  it('잠긴 다음 전시실: 문턱 방식은 앞 빈 칸 + 1', () => {
    const m = buildMuseum(g(3))
    expect(openHalls(m).map(h => h.id)).toEqual(['animal'])
    const p = museumPreview(m)
    expect(p?.kind).toBe('locked')
    expect(p?.hall.id).toBe('food')
    expect(p && p.kind === 'locked' && p.need).toBe(MUSEUM_HALLS[0].words.length - 3 + 1)
  })
  it('모두 열리면 남은 칸, 모두 완성이면 null', () => {
    const words = MUSEUM_HALLS.map(h => h.words[0])
    const p = museumPreview(buildMuseum(g(0), words))
    expect(p?.kind).toBe('progress')
    expect(museumPreview(buildMuseum(g(999)))).toBeNull()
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
})
