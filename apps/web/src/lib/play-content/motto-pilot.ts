// apps/web/src/lib/play-content/motto-pilot.ts
// 「스스로」 여섯 틀의 시범 하루(PLAY_MOTTO_DESIGN §5). 발행 코스(섬 1~2)에는 넣지 않는다 — 화면·계약 검증용 고정 자료.
// 소리·그림은 모두 이미 디스크에 있는 검토 자산을 다시 쓴다(새 녹음 없음). 질문 소리는 전용 녹음이 오기 전까지 낱말 소리로 대신한다.
import type { KidsCourse, KidsPicture } from '@/components/kids/contracts'
import { EXPANSION_MEDIA as M, PLAY_WORDS } from './words'

const BOOK = '/kids/media/books/the-race-b0cfe86a'
const CURRICULUM = '/kids/media/curriculum'
const page = (n: number) => `${BOOK}/page-0${n}`
const scene = (n: number, imageAlt: string): KidsPicture => ({ image: `${page(n)}.webp`, imageAlt })
const RACE_TEXT = ['Four friends want to have a race with their toys.', 'Veena has a green car. Meena has a yellow auto.', 'Sanju has a red bus. Manju has a blue lorry.'] as const
const ALT = ['장난감 경주를 준비하는 네 친구', '초록 자동차와 노란 오토바이', '빨간 버스와 파란 트럭'] as const

/** 시범 하루가 쓰는 낱말 — 안전 낱말 집합(테스트의 kid_safe 집합)과 같다. */
export const MOTTO_PILOT_WORDS = ['car', 'bread', 'cake', 'milk', 'bed'] as const

export const MOTTO_PILOT_COURSE: KidsCourse = {
  id: 'motto-pilot-race', revision: 'motto-pilot-20261214', title: '스스로 해 보는 경주 이야기',
  welcomeAudio: `${CURRICULUM}/welcome.wav`, completeAudio: `${CURRICULUM}/complete.wav`,
  activities: [
    { id: 'motto-pilot-1', kind: 'listen-story', instruction: '이야기를 한 번 듣고, 들은 그림을 골라요.', instructionAudio: `${M}/guide-listen.wav`,
      audio: `${page(3)}.wav`, withPictures: false, scenes: [], promptAudio: `${M}/red.wav`, choices: [scene(3, ALT[2]), scene(1, ALT[0])], answer: `${page(3)}.webp` },
    { id: 'motto-pilot-2', kind: 'read-alone', instruction: '혼자 읽어요. 어려우면 읽어 주기를 눌러요.', instructionAudio: `${M}/guide-book.wav`,
      pages: [0, 1].map(i => ({ image: `${page(i + 1)}.webp`, imageAlt: ALT[i], text: RACE_TEXT[i], audio: `${page(i + 1)}.wav` })), promptAudio: `${M}/car.wav`, choices: [scene(2, ALT[1]), scene(3, ALT[2])], answer: `${page(2)}.webp` },
    { id: 'motto-pilot-3', kind: 'say-picture', instruction: '그림을 보고 영어로 말해요.', instructionAudio: `${M}/guide-repeat.wav`, target: PLAY_WORDS.car },
    { id: 'motto-pilot-4', kind: 'say-frame', instruction: '좋아하는 것을 골라 문장으로 말해요.', instructionAudio: `${M}/guide-picture-card.wav`, frame: 'I like ___.', choices: [PLAY_WORDS.bread, PLAY_WORDS.cake, PLAY_WORDS.milk] },
    { id: 'motto-pilot-5', kind: 'write-picture', instruction: '그림을 보고 글자를 놓아 낱말을 써요.', instructionAudio: `${M}/guide-word-find.wav`, target: PLAY_WORDS.bed, tiles: [{ letter: 'd' }, { letter: 'b' }, { letter: 'e' }] },
    { id: 'motto-pilot-6', kind: 'write-frame', instruction: '낱말 카드로 문장을 만들어요.', instructionAudio: `${M}/guide-listen-order.wav`, frame: '___ and ___', pieces: ['cake', 'and', 'milk'], shown: [1, 0, 2], allowed: ['cake and milk', 'milk and cake'] },
    { id: 'motto-pilot-7', kind: 'repeat', instruction: '듣고 따라 말해요.', instructionAudio: `${M}/guide-repeat.wav`, target: PLAY_WORDS.cake },
  ],
}
