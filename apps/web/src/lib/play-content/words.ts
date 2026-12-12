// apps/web/src/lib/play-content/words.ts
import type { KidsWord } from '@/components/kids/contracts'
import { CONTENT_WORDS } from '@/app/kids/_data/content-words'

export const EXPANSION_MEDIA = '/kids/media/expansion'
/** Authored meanings and original illustration coordinates; approval remains a DB gate. */
export const EXPANSION_DEFINITIONS = [
  ['bag','가방'],['bed','침대'],['box','상자'],['bread','빵'],['cake','케이크'],['car','자동차'],['door','문'],['tree','나무'],
  ['milk','우유'],['rice','밥'],['water','물'],['horse','말'],['mouse','생쥐'],['shoe','신발'],['hand','손'],['foot','발'],
  ['ear','귀'],['eye','눈'],['head','머리'],['mouth','입'],['hair','머리카락'],['arm','팔'],['leg','다리'],['baby','아기'],
  ['mom','엄마'],['dad','아빠'],['brother','남자 형제'],['sister','여자 형제'],['family','가족'],['happy','기쁜'],['sad','슬픈'],['sleep','잠자다'],
  ['run','달리다'],['sit','앉다'],['eat','먹다'],['up','위로'],['down','아래로'],['big','큰'],['small','작은'],['hot','뜨거운'],['cold','차가운'],
] as const
export const PLAY_WORDS: Readonly<Record<string, KidsWord>> = {
  ...CONTENT_WORDS,
  ...Object.fromEntries(EXPANSION_DEFINITIONS.map(([word,ko], index) => [word, {
    word, ko, kind: 'shape', value: 'box', audio: `${EXPANSION_MEDIA}/${word}.wav`,
    picture: { src: `${EXPANSION_MEDIA}/words-${Math.floor(index / 16) + 1}.webp`, x: index % 4, y: Math.floor(index % 16 / 4), columns: 4, rows: 4 },
  } satisfies KidsWord])),
}

/** 표시용: 그림이 없는 낱말이면 같은 낱말의 검토된 그림을 빌린다. 낱말·소리·정답은 그대로. */
export function withArt(word: KidsWord): KidsWord {
  const art = !word.picture ? PLAY_WORDS[word.word]?.picture : undefined
  return art ? { ...word, picture: art } : word
}

export function transferWord(word: KidsWord): KidsWord {
  if (!word.picture) return {...word}
  const src=word.picture.src.includes('/expansion/') ? word.picture.src.replace('/words-','/quiz-words-') : '/kids/media/curriculum/quiz-objects.webp'
  return {...word,picture:{...word.picture,src}}
}
