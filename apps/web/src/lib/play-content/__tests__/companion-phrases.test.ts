// apps/web/src/lib/play-content/__tests__/companion-phrases.test.ts
import { describe, expect, it } from 'vitest'
import { careMoodLine, COMPANION_PHRASES, isRecalled, learnedPhrases, phraseFor, recallLine } from '../companion-phrases'
import { COMPANIONS } from '../companions'

const words = (en: string) => en.split(/\s+/).length

describe('동료의 영어 한 마디 — 단계가 오를수록 말이 길어진다', () => {
  it('모든 동료가 5단계 말을 갖고, 마지막 말이 첫 말보다 길다', () => {
    for (const companion of COMPANIONS) {
      const phrases = COMPANION_PHRASES[companion.id]
      expect(phrases).toHaveLength(5)
      expect(words(phrases[4].en)).toBeGreaterThan(words(phrases[0].en))
      for (const phrase of phrases) { expect(phrase.en.trim()).not.toBe(''); expect(phrase.ko.trim()).not.toBe('') }
    }
  })

  it('지금 단계까지만 배우고, 쓰다듬으면 최근 말부터 차례로 돈다', () => {
    expect(learnedPhrases('sera', 0)).toEqual([])
    expect(phraseFor('sera', 0, 1)).toBeNull()
    expect(learnedPhrases('sera', 3)).toHaveLength(3)
    const p = COMPANION_PHRASES.sera
    expect([1, 2, 3, 4].map(n => phraseFor('sera', 3, n)?.en)).toEqual([p[2].en, p[1].en, p[0].en, p[2].en])
  })
})

describe('기억 회상 「Remember ___?」 — 흐려진 낱말만, 근거 있는 보기 셋', () => {
  const bank = {
    cat: { ko: '고양이', picture: { src: 'a' } },
    dog: { ko: '개', picture: { src: 'b' } },
    sun: { ko: '해', picture: { src: 'c' } },
    milk: { ko: '우유', picture: { src: 'd' } },
    happy: { ko: '기쁜' },
  }
  const growth = (learnedWords?: string[], knownWords?: string[]) => ({ learnedWords, knownWords })

  it('낱말 기록이 없거나(서버 기록 아님) 흐려진 낱말이 없으면 보이지 않는다', () => {
    expect(recallLine(growth(undefined, ['cat']), 0, bank)).toBeNull()
    expect(recallLine(growth(['cat', 'dog', 'sun'], undefined), 0, bank)).toBeNull()
    expect(recallLine(growth([], []), 0, bank)).toBeNull()
    expect(recallLine(growth(['cat', 'dog', 'sun'], ['cat', 'dog', 'sun']), 0, bank)).toBeNull()
  })

  it('지금 기억(knownWords)에 없는 낱말을 묻고, 보기는 기억했던 낱말 중 사전에 뜻이 있는 것만', () => {
    const quiz = recallLine(growth(['cat', 'dog', 'sun', 'zebra'], ['cat', 'sun']), 0, bank)!
    expect(quiz.word).toBe('dog')
    expect(quiz.prompt.en).toBe('Remember dog?')
    expect(quiz.options).toHaveLength(3)
    expect(new Set(quiz.options).size).toBe(3)
    expect(quiz.options).toContain('dog')
    // 사전에 없는 낱말(zebra)은 정답 근거가 없어 쓰지 않는다
    expect(quiz.options).not.toContain('zebra')
    for (const option of quiz.options) expect(['cat', 'dog', 'sun']).toContain(option)
    expect(quiz.show).toBe('picture')
    expect(isRecalled(quiz, 'dog')).toBe(true)
    expect(isRecalled(quiz, 'cat')).toBe(false)
  })

  it('근거 있는 낱말이 셋이 안 되면 묻지 않는다', () => {
    expect(recallLine(growth(['cat', 'dog', 'zebra'], []), 0, bank)).toBeNull()
  })

  it('차례 번호로만 정한다 — 같은 차례는 같은 문제, 흐려진 낱말을 돌아가며 묻고 정답 자리도 바뀐다', () => {
    const g = growth(['cat', 'dog', 'sun', 'milk'], [])
    expect(recallLine(g, 2, bank)).toEqual(recallLine(g, 2, bank))
    const words = [0, 1, 2, 3].map(turn => recallLine(g, turn, bank)!.word)
    expect(new Set(words).size).toBe(4)
    const places = [0, 1, 2].map(turn => { const quiz = recallLine(g, turn, bank)!; return quiz.options.indexOf(quiz.word) })
    expect(new Set(places).size).toBeGreaterThan(1)
    expect(recallLine(g, -3, bank)).toEqual(recallLine(g, 0, bank))
  })

  it('그림 없는 낱말은 묻지도, 보기로 쓰지도 않는다 — 아이 화면에 한국어 뜻 보기를 내지 않는다(R9)', () => {
    // happy 는 그림이 없다 — 흐려졌어도 묻지 않는다
    expect(recallLine(growth(['HAPPY', 'happy', ' cat ', 'dog', 'sun', 42 as unknown as string], ['cat', 'dog', 'sun']), 0, bank)).toBeNull()
    // 대소문자·중복·이상한 값은 정리하고, 보기는 그림 있는 낱말로만 채운다
    const quiz = recallLine(growth(['HAPPY', 'happy', ' CAT ', 'dog', 'sun', 42 as unknown as string], ['dog', 'sun']), 0, bank)!
    expect(quiz.word).toBe('cat')
    expect(quiz.show).toBe('picture')
    expect(quiz.options).not.toContain('happy')
    expect(new Set(quiz.options).size).toBe(3)
  })
  it('같은 그림을 두 보기로 내지 않는다 — 그림이 다른 보기가 셋이 안 되면 묻지 않는다', () => {
    const twins = { cat: { ko: '고양이', picture: { src: 'a' } }, kitty: { ko: '아기 고양이', picture: { src: 'a' } }, dog: { ko: '개', picture: { src: 'b' } } }
    expect(recallLine(growth(['cat', 'kitty', 'dog'], ['kitty', 'dog']), 0, twins)).toBeNull()
  })
})

describe('기분 한 줄 — 돌봄 하트 하나의 근거', () => {
  it('하트 0이면 「같이 놀자!」 초대만(배고픔·탓 없음)', () => {
    expect(careMoodLine({ hearts: 0 })).toEqual({ mood: 'calm', bubble: '같이 놀자!', en: "Let's play!" })
    expect(careMoodLine({ hearts: 0, sleepy: true }).bubble).toBe('같이 놀자!')
    expect(careMoodLine({ hearts: 0, levelledUp: true }).bubble).toBe('같이 놀자!')
    expect(careMoodLine({ hearts: Number.NaN }).bubble).toBe('같이 놀자!')
  })
  it('하트가 늘수록 기분이 오르고, 하트 줄과 어긋나는 말(배고픔)은 하지 않는다', () => {
    expect(careMoodLine({ hearts: 1 }).mood).toBe('happy')
    expect(careMoodLine({ hearts: 2 }).bubble).toBe('기분 좋아요')
    expect(careMoodLine({ hearts: 4 }).mood).toBe('excited')
    for (const hearts of [0, 1, 2, 3, 4]) expect(careMoodLine({ hearts }).bubble).not.toMatch(/배고|간식 생각|슬퍼/)
  })
  it('방금 받은 돌봄·단계 오름은 잠깐 신나는 반응, 밤에 아직 안 놀았으면 졸린 표정', () => {
    expect(careMoodLine({ hearts: 1, recent: 'toy' }).mood).toBe('excited')
    expect(careMoodLine({ hearts: 1, recent: 'snack' }).mood).toBe('happy')
    expect(careMoodLine({ hearts: 2, levelledUp: true }).mood).toBe('excited')
    expect(careMoodLine({ hearts: 2, sleepy: true }).mood).toBe('sleepy')
  })
})
