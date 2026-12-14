// apps/web/src/app/kids/_data/motto-pilot-quiz.ts
import 'server-only'
// 섬 3 시범 네 기능 유닛 퀴즈(PLAY_MOTTO_DESIGN §5.1 「유닛 퀴즈는 네 기능을 한 문항 이상씩」) — 초안.
// 발행 꾸러미(섬 1~2)에는 넣지 않는다. 섬 3 꾸러미 개정 때 새 퀴즈 개정으로만 쓴다.
// 소리·그림은 이미 디스크에 있는 검토 자산을 다시 쓴다(새 녹음 없음). 정답은 이 서버 전용 파일에만 있다.
import { EXPANSION_MEDIA as M, PLAY_WORDS } from '@/lib/play-content/words'
import type { AuthoredKidsQuiz } from './quiz-catalog'

const BOOK = '/kids/media/books/the-race-b0cfe86a'

export const MOTTO_PILOT_QUIZ: AuthoredKidsQuiz = {
  id: 'motto-pilot-race-quiz-v0', unitId: 'motto-pilot-race', revision: 'motto-pilot-quiz-20261214',
  questions: [
    // 듣기: 낱말 소리를 듣고 그림을 고른다.
    { id: 'motto-pilot-quiz-listen', skill: 'listen', promptAudio: PLAY_WORDS.cake.audio, choices: [PLAY_WORDS.milk, PLAY_WORDS.cake, PLAY_WORDS.bread], answer: 'cake' },
    // 읽기: 문장을 소리 없이 읽고 그림을 고른다(promptAudio 는 안내 소리).
    { id: 'motto-pilot-quiz-read', skill: 'read', promptAudio: `${M}/guide-book.wav`, text: 'I like milk.', choices: [PLAY_WORDS.bread, PLAY_WORDS.bed, PLAY_WORDS.milk], answer: 'milk' },
    // 말하기: 그림을 보고 말한다. 인식기가 확인하면 car, 아니면 연습 — 틀림이 아니다.
    { id: 'motto-pilot-quiz-speak', skill: 'speak', promptAudio: `${M}/guide-repeat.wav`, choices: [], target: PLAY_WORDS.car, answer: 'car' },
    // 쓰기(글자 타일): 그림을 보고 낱말을 쓴다. 그림에는 영어 글이 없다.
    { id: 'motto-pilot-quiz-write-word', skill: 'write', promptAudio: `${M}/guide-word-find.wav`, choices: [], picture: { image: `${BOOK}/page-02.webp`, imageAlt: '초록 자동차와 노란 오토바이' }, pieces: ['r', 'a', 'c'], join: 'letters', answer: 'car' },
    // 쓰기(낱말 카드): 그림을 보고 두 낱말을 놓는다.
    { id: 'motto-pilot-quiz-write-cards', skill: 'write', promptAudio: `${M}/guide-listen-order.wav`, choices: [], picture: { image: `${BOOK}/page-03.webp`, imageAlt: '빨간 버스와 파란 트럭' }, pieces: ['bus', 'red'], join: 'words', answer: 'red bus' },
  ],
}
