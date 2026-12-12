// apps/web/src/lib/library/catalog/language.test.ts
import { describe, expect, it } from 'vitest'
import { guessLanguage, nonEnglishHoldReason } from './language'

describe('guessLanguage', () => {
  it('Telugu 제목·소개 우세는 te, 영어 글의 인용 단어는 영어로 유지한다', () => {
    const telugu = 'లోక్‌సభ స్థానాలను పెంచడాన్ని కాంగ్రెస్ ఎంపీ శశి థరూర్'
    expect(guessLanguage({ title: telugu, description: telugu })?.language).toBe('te')
    expect(guessLanguage({ title: 'The meaning of Telugu', description: `This is an English article about the word ${telugu.slice(0, 6)} and its meaning for the reader.` })?.language).toBe('en')
  })
  it('프랑스어 소개 → fr', () => {
    expect(guessLanguage({ title: 'Beethoven', description: 'Une courte biographie de Ludwig van Beethoven, avec une partie de sa correspondance et une bibliographie. Il est le plus grand de la musique et de son temps.' })?.language).toBe('fr')
  })
  it('독일어 원문 뒤 영어 번역 소개(Musil) → de', () => {
    const d = 'Der Roman ist ein „Ideenroman“, der in der Endphase der österreichisch-ungarischen Monarchie spielt. Die Handlung weicht häufig in allegorische Exkurse zu verschiedensten existenziellen Themen ab. The novel is a "story of ideas", which takes place in the time of the monarchy and the last days of the empire, with a particular concern for the values of truth and opinion.'
    expect(guessLanguage({ title: 'Der Mann ohne Eigenschaften', description: d })?.language).toBe('de')
  })
  it('출판사 Verlag + 독일어 제목 → de', () => {
    expect(guessLanguage({ title: 'Laura Wunderl: Münchner Novellen', description: 'Geschichten von Liebe und Leid.', publisher: 'S. Fischer Verlag' })?.language).toBe('de')
  })
  it('영어 본문에 외국어 제목(SCP-4028) → 비영어로 판정하지 않음', () => {
    const g = guessLanguage({ title: 'SCP-4028: La Historia de Don Quixote de la Mancha', description: 'A knight errant who believes he is the hero of the story.' })
    expect(g?.language ?? 'en').toBe('en')
  })
  it('영어 → en', () => {
    expect(guessLanguage({ title: 'Animal Farm', description: 'The animals of the farm rise up against the farmer and run it for themselves, but the pigs take power.' })?.language).toBe('en')
  })
})

describe('nonEnglishHoldReason', () => {
  it('en·null 은 사유 없음, 그 밖은 사유', () => {
    expect(nonEnglishHoldReason('en')).toBeNull()
    expect(nonEnglishHoldReason(null)).toBeNull()
    expect(nonEnglishHoldReason('English')).toBeNull()
    expect(nonEnglishHoldReason('en-US')).toBeNull()
    expect(nonEnglishHoldReason('French')).toMatch(/영어 원문 아님/)
    expect(nonEnglishHoldReason('de')).toMatch(/영어 원문 아님/)
  })
})
