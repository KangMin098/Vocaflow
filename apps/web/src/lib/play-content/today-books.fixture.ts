// apps/web/src/lib/play-content/today-books.fixture.ts
/**
 * 오늘의 책 임시 서가 — DB(승인 ①)와 섬별 책 공급 전까지만 쓴다.
 * 그림·낭독은 public 에 이미 있는 섬 1 그림책 자산(자체 음성)을 그대로 쓴다. 쪽 글은 scripts/kids/curriculum/media.json 과 같다.
 * 질문(임시): 책에 나온 낱말 소리를 듣고, 그 낱말이 나온 책 그림을 고른다 — 사람 검수 질문이 들어오면 바꾼다.
 */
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
const others = (theme: Theme): Theme[] => (Object.keys(THEMES) as Theme[]).filter(item => item !== theme)

function book(theme: Theme): TodayBook {
  const pick = (t: Theme) => ({ image: `${M}/${t}.webp`, imageAlt: THEMES[t] })
  return {
    id: `fixture-${theme}`,
    title: THEMES[theme],
    level: 1,
    cover: `${M}/${theme}.webp`,
    pages: PAGES[theme].map((text, index) => ({ image: `${M}/${theme}.webp`, imageAlt: THEMES[theme], text, audio: `${M}/${theme}-page-${index + 1}.wav` })),
    questions: ASK[theme].map((word, index) => {
      const wrong = others(theme)
      const choices = [pick(theme), pick(wrong[index % wrong.length]), pick(wrong[(index + 1) % wrong.length])]
      return { promptAudio: `${M}/${word}.wav`, prompt: word, choices: index === 1 ? [choices[1], choices[0], choices[2]] : index === 2 ? [choices[1], choices[2], choices[0]] : choices, answer: `${M}/${theme}.webp` }
    }),
    guardian: { talkKo: `「${THEMES[theme]}」에서 아이가 아는 낱말을 하나 말해 달라고 해 보세요.` },
  }
}

export const TODAY_BOOKS_FIXTURE: readonly TodayBook[] = (['animals', 'colors', 'numbers', 'things'] as const).map(book)
