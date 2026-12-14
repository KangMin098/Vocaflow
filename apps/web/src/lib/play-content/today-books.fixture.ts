// apps/web/src/lib/play-content/today-books.fixture.ts
/**
 * 오늘의 책 임시 서가 — DB(승인 ①)와 섬별 책 공급 전까지만 쓴다.
 * 그림·낭독은 public 에 이미 있는 섬 1 그림책 자산(자체 음성)을 그대로 쓴다. 쪽 글은 scripts/kids/curriculum/media.json 과 같다.
 * 질문(임시): 책에 나온 낱말 소리를 듣고, 그 낱말이 나온 책 그림을 고른다 — 사람 검수 질문이 들어오면 바꾼다.
 */
import type { KidsWord } from '@/components/kids/contracts'
import type { TodayBook } from './book-reads'

const M = '/kids/media/curriculum'
const THEMES = { animals: '동물 그림책', colors: '색깔 그림책', numbers: '숫자 그림책', things: '하늘과 물건 그림책' } as const
type Theme = keyof typeof THEMES
const PAGES: Record<Theme, string[]> = {
  animals: ['Bear. Bird.', 'Cat. Cow.', 'Dog. Fish.', 'Sun. Moon.', 'Red. Blue.'],
  colors: ['Red. Blue.', 'Yellow. Green.', 'Orange. Pink.', 'Brown. Black.', 'White. Star.'],
  numbers: ['One. Two.', 'Three. Four.', 'Five. Six.', 'Seven. Eight.', 'Nine. Ten.'],
  things: ['Sun. Moon.', 'Star. Rain.', 'Book. Cup.', 'Hat. Egg.', 'Red. Blue.'],
}
const ASK: Record<Theme, [string, string, string]> = { animals: ['cat', 'dog', 'bear'], colors: ['green', 'pink', 'black'], numbers: ['three', 'seven', 'ten'], things: ['cup', 'hat', 'rain'] }
/** 쪽 낱말 그림 — island-one 코스 책 쪽과 같은 값(objects.webp 4×4 조각·색·수). 낭독은 그 낱말 소리. */
const sprite = (x: number, y: number) => ({ src: `${M}/objects.webp`, x, y, columns: 4 as const, rows: 4 as const })
const ART: Record<string, Omit<KidsWord, 'word' | 'audio'>> = {
  bear: { ko: '곰', kind: 'shape', value: 'bear', picture: sprite(0, 2) }, bird: { ko: '새', kind: 'shape', value: 'bird', picture: sprite(1, 2) },
  cat: { ko: '고양이', kind: 'shape', value: 'cat', picture: sprite(2, 2) }, cow: { ko: '소', kind: 'shape', value: 'cow', picture: sprite(3, 2) },
  dog: { ko: '개', kind: 'shape', value: 'dog', picture: sprite(0, 3) }, fish: { ko: '물고기', kind: 'shape', value: 'fish', picture: sprite(1, 3) },
  sun: { ko: '해', kind: 'shape', value: 'sun' }, moon: { ko: '달', kind: 'shape', value: 'moon' },
  star: { ko: '별', kind: 'shape', value: 'star', picture: sprite(2, 0) }, rain: { ko: '비', kind: 'shape', value: 'rain', picture: sprite(3, 0) },
  book: { ko: '책', kind: 'shape', value: 'book', picture: sprite(0, 1) }, cup: { ko: '컵', kind: 'shape', value: 'cup', picture: sprite(1, 1) },
  hat: { ko: '모자', kind: 'shape', value: 'hat', picture: sprite(2, 1) }, egg: { ko: '달걀', kind: 'shape', value: 'egg', picture: sprite(3, 1) },
  red: { ko: '빨강', kind: 'color', value: '#C8423A' }, blue: { ko: '파랑', kind: 'color', value: '#3A6BC8' }, yellow: { ko: '노랑', kind: 'color', value: '#E6C23A' },
  green: { ko: '초록', kind: 'color', value: '#3E8E5A' }, orange: { ko: '주황', kind: 'color', value: '#E08A33' }, pink: { ko: '분홍', kind: 'color', value: '#E89AB4' },
  brown: { ko: '갈색', kind: 'color', value: '#7A5233' }, black: { ko: '검정', kind: 'color', value: '#222222' }, white: { ko: '하양', kind: 'color', value: '#FFFFFF' },
  one: { ko: '하나', kind: 'number', value: 1 }, two: { ko: '둘', kind: 'number', value: 2 }, three: { ko: '셋', kind: 'number', value: 3 }, four: { ko: '넷', kind: 'number', value: 4 },
  five: { ko: '다섯', kind: 'number', value: 5 }, six: { ko: '여섯', kind: 'number', value: 6 }, seven: { ko: '일곱', kind: 'number', value: 7 }, eight: { ko: '여덟', kind: 'number', value: 8 },
  nine: { ko: '아홉', kind: 'number', value: 9 }, ten: { ko: '열', kind: 'number', value: 10 },
}
export const pageWords = (text: string): KidsWord[] => (text.toLowerCase().match(/[a-z]+/g) ?? []).map(word => {
  const art = ART[word]
  if (!art) throw new Error(`today-books fixture: no art for ${word}`)
  return { word, audio: `${M}/${word}.wav`, ...art } as KidsWord
})
const others = (theme: Theme): Theme[] => (Object.keys(THEMES) as Theme[]).filter(item => item !== theme)

function book(theme: Theme): TodayBook {
  const pick = (t: Theme) => ({ image: `${M}/${t}.webp`, imageAlt: THEMES[t] })
  return {
    id: `fixture-${theme}`,
    title: THEMES[theme],
    level: 1,
    cover: `${M}/${theme}.webp`,
    pages: PAGES[theme].map((text, index) => { const words = pageWords(text); return { image: `${M}/${theme}.webp`, imageAlt: `${THEMES[theme]} — ${words.map(word => word.ko).join('·')} 그림`, text, audio: `${M}/${theme}-page-${index + 1}.wav`, words } }),
    questions: ASK[theme].map((word, index) => {
      const wrong = others(theme)
      const choices = [pick(theme), pick(wrong[index % wrong.length]), pick(wrong[(index + 1) % wrong.length])]
      return { promptAudio: `${M}/${word}.wav`, prompt: `Which book has "${word}"?`, choices: index === 1 ? [choices[1], choices[0], choices[2]] : index === 2 ? [choices[1], choices[2], choices[0]] : choices, answer: `${M}/${theme}.webp` }
    }),
    guardian: { talkKo: `「${THEMES[theme]}」에서 아이가 아는 낱말을 하나 말해 달라고 해 보세요.` },
  }
}

export const TODAY_BOOKS_FIXTURE: readonly TodayBook[] = (['animals', 'colors', 'numbers', 'things'] as const).map(book)
