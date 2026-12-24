// apps/web/src/lib/play-content/island3-readers.draft.ts
/**
 * 섬 3 레벨 11 읽기책 다섯 권 — 원고와 네 기능 재료 초안(PLAY_MOTTO_DESIGN §6). 상태 = 초안(draft, 사람 검수 전).
 * 그림·낭독 소리가 아직 없어 질문·다시 말하기는 「낱말」로 적는다. 자산이 생기면 toBookMaterials 에 그림 경로 함수를 넘겨 꾸러미 재료로 바꾼다.
 * 낭독(narration)은 자체 녹음 전까지 비워 둔다 — materialReadiness 가 central 을 거짓으로 낸다(의도).
 */
import type { BookMaterials } from './motto'
import { knowledgeWords } from './word-tokens'

export type DraftQuestion = { prompt: string; answer: string; others: string[] }
export type IslandReaderDraft = {
  unitId: string
  title: string
  level: 3
  pages: { text: string; words: string[] }[]
  questions: DraftQuestion[]
  retell: { word: string; keywords: string[] }[]
  patterns: { frame: string; slot: string[] }[]
  allowed_sentences: string[]
  guardian: { talkKo: string; missionKo: string }
}

// 앎 판정(knowledgeWords) — 쪽 낱말은 섬 낱말 범위 판정에 쓴다: 줄임꼴은 풀어 부분마다(don't → do·not), 굽은 따옴표도 같게.
export const draftPageWords = (text: string) => [...new Set(knowledgeWords(text))]
const page = (text: string) => ({ text, words: draftPageWords(text) })

export const ISLAND3_READER_DRAFTS: readonly IslandReaderDraft[] = [
  {
    unitId: 'i3-l11-u1', title: 'Pip and the Shop', level: 3,
    pages: ['Pip is a shy cat.', 'Pip has cash.', 'Pip is at the shop.', 'The shop has a red ship.', 'The shop has fresh fish.', 'The ship is big.', 'Pip has a wish.', 'Pip has the ship. Pip is not shy!'].map(page),
    questions: [
      { prompt: 'Where does Pip go?', answer: 'shop', others: ['ship', 'fish'] },
      { prompt: 'What does Pip want?', answer: 'ship', others: ['fish', 'cash'] },
      { prompt: 'What does the shop have?', answer: 'fish', others: ['cat', 'bus'] },
    ],
    retell: [{ word: 'cash', keywords: ['Pip', 'cash'] }, { word: 'shop', keywords: ['shop', 'ship'] }, { word: 'ship', keywords: ['wish', 'ship'] }],
    patterns: [{ frame: 'The shop has ___.', slot: ['a ship', 'fish', 'cake'] }],
    allowed_sentences: ['The shop has a ship.', 'The shop has fish.', 'The shop has cake.', 'Pip is shy.', 'Pip has cash.'],
    guardian: { talkKo: '가게에서 무엇을 사고 싶은지 영어 낱말로 말해 보게 해 주세요.', missionKo: '집 안에서 sh 소리가 나는 물건을 하나 찾아 보세요(예: shoe).' },
  },
  {
    unitId: 'i3-l11-u2', title: 'Pip and the Chocolate', level: 3,
    pages: ['Pip sits on a chair.', 'It is lunch.', 'Pip can choose.', 'Pip can have fish.', 'Pip can have chocolate.', 'Pip picks the chocolate.', 'Mom: "Catch!"', 'Pip can catch it.'].map(page),
    questions: [
      { prompt: 'Where does Pip sit?', answer: 'chair', others: ['bed', 'bus'] },
      { prompt: 'What does Pip pick?', answer: 'chocolate', others: ['fish', 'milk'] },
      { prompt: 'What does Pip do?', answer: 'catch', others: ['wash', 'sing'] },
    ],
    retell: [{ word: 'chair', keywords: ['chair', 'lunch'] }, { word: 'chocolate', keywords: ['choose', 'chocolate'] }, { word: 'catch', keywords: ['Mom', 'catch'] }],
    patterns: [{ frame: 'I choose ___.', slot: ['chocolate', 'fish', 'milk'] }],
    allowed_sentences: ['I choose chocolate.', 'I choose fish.', 'I choose milk.', 'Pip sits on a chair.', 'Pip can catch it.'],
    guardian: { talkKo: '점심으로 무엇을 고를지 「I choose ___.」로 말해 보게 해 주세요.', missionKo: '공을 던지며 "Catch!" 하고 함께 말해 보세요.' },
  },
  {
    unitId: 'i3-l11-u3', title: 'Pip and the Grandfather', level: 3,
    pages: ['Pip has a grandfather.', 'Grandfather has a thing.', 'Is it a cup? No.', 'Pip has to think.', 'Is it a hat? No.', 'Is it a map? Yes!', 'The map shows north and south.', 'Pip and Grandfather run north.'].map(page),
    questions: [
      { prompt: 'Who has a thing?', answer: 'grandfather', others: ['cat', 'mom'] },
      { prompt: 'Is it a cup? No.', answer: 'map', others: ['hat', 'bus'] },
      { prompt: 'Where do they run?', answer: 'north', others: ['south', 'shop'] },
    ],
    retell: [{ word: 'grandfather', keywords: ['grandfather', 'thing'] }, { word: 'think', keywords: ['think', 'hat'] }, { word: 'map', keywords: ['map', 'north'] }],
    patterns: [{ frame: 'Is it a ___?', slot: ['hat', 'map', 'cup'] }],
    allowed_sentences: ['Is it a hat?', 'Is it a map?', 'Is it a cup?', 'Pip has a grandfather.', 'They go north.'],
    guardian: { talkKo: '상자에 물건을 숨기고 아이가 「Is it a ___?」로 맞혀 보게 해 주세요.', missionKo: 'th 소리를 낼 때 혀끝이 이 사이로 살짝 나오는지 거울로 함께 보세요.' },
  },
  {
    unitId: 'i3-l11-u4', title: 'Pip and the Bath', level: 3,
    pages: ['It is morning.', 'Pip is a child cat.', 'Pip can sing.', 'Mom: "Bath!"', 'Pip runs a long run.', 'Mom is strong.', 'Mom brings Pip to the bath.', 'Pip sings in the bath!'].map(page),
    questions: [
      { prompt: 'When is it?', answer: 'morning', others: ['lunch', 'month'] },
      { prompt: 'What can Pip do?', answer: 'sing', others: ['wash', 'kick'] },
      { prompt: 'Where does Pip sing?', answer: 'bath', others: ['shop', 'chair'] },
    ],
    retell: [{ word: 'sing', keywords: ['morning', 'sing'] }, { word: 'long', keywords: ['run', 'long'] }, { word: 'bath', keywords: ['bath', 'sing'] }],
    patterns: [{ frame: 'Pip likes to ___.', slot: ['sing', 'run', 'swim'] }],
    allowed_sentences: ['Pip can sing.', 'Pip likes to run.', 'Pip likes to swim.', 'It is morning.', 'Mom is strong.'],
    guardian: { talkKo: '아이가 좋아하는 일을 「I like to ___.」로 말해 보게 해 주세요.', missionKo: '목욕 시간에 짧은 영어 노래를 한 줄 함께 불러 보세요.' },
  },
  {
    unitId: 'i3-l11-u5', title: 'Pip and the Track', level: 3,
    pages: ['Pip has a ticket.', 'The ticket is for the track.', 'Pip can kick a ball.', 'Pip can pick up a pen.', 'A chicken is on the track!', 'Pip calls, "Come!"', 'The chicken runs to Pip.', 'Pip and the chicken run on the track.'].map(page),
    questions: [
      { prompt: 'What does Pip have?', answer: 'ticket', others: ['map', 'cash'] },
      { prompt: 'Who is on the track?', answer: 'chicken', others: ['cat', 'fish'] },
      { prompt: 'What can Pip kick?', answer: 'ball', others: ['stick', 'chair'] },
    ],
    retell: [{ word: 'ticket', keywords: ['ticket', 'track'] }, { word: 'chicken', keywords: ['chicken', 'track'] }, { word: 'call', keywords: ['call', 'come'] }],
    patterns: [{ frame: 'Pip can ___.', slot: ['kick', 'pick', 'run'] }],
    allowed_sentences: ['Pip can kick.', 'Pip can pick.', 'Pip can run.', 'Pip has a ticket.', 'A chicken is on the track.'],
    guardian: { talkKo: '아이가 할 수 있는 일을 「I can ___.」로 말해 보게 해 주세요.', missionKo: '공을 차며 "kick!" 을, 물건을 주우며 "pick!" 을 함께 말해 보세요.' },
  },
]

/** 그림 경로가 생기면 꾸러미 재료로 바꾼다. picture(word) 가 없으면(null) 그 재료는 빼서 「부족」으로 남긴다. */
export function toBookMaterials(draft: IslandReaderDraft, picture: (word: string) => { image: string; imageAlt: string } | null, questionAudio: (index: number) => string | null): BookMaterials {
  const out: BookMaterials = {
    level: draft.level,
    page_words: draft.pages.map((p, i) => ({ page: i + 1, text: p.text, words: p.words })),
    patterns: draft.patterns,
    allowed_sentences: draft.allowed_sentences,
    guardian: draft.guardian,
  }
  const questions = draft.questions.map((q, index) => {
    const choices = [q.answer, ...q.others].map(picture)
    const audio = questionAudio(index)
    if (!audio || choices.some(c => !c)) return null
    return { promptAudio: audio, prompt: q.prompt, choices: choices as { image: string; imageAlt: string }[], answer: choices[0]!.image }
  })
  if (questions.every(Boolean)) out.questions = questions as NonNullable<BookMaterials['questions']>
  const retell = draft.retell.map(scene => { const pic = picture(scene.word); return pic ? { ...pic, keywords: scene.keywords } : null })
  if (retell.every(Boolean)) out.retell = retell as NonNullable<BookMaterials['retell']>
  return out
}
