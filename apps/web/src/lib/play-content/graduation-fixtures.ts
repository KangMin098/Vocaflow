// apps/web/src/lib/play-content/graduation-fixtures.ts
/**
 * 졸업 평가 재료 — 지금은 화면·계약 확인용 「초안(draft)」 한 세트뿐이다.
 * 정직하게 적는다: 이 세트는 §3 표의 꼴을 채우지 못한다.
 * - 듣기: 8~10문장 이야기 녹음이 없다. 이미 디스크에 있는 「The Race」 4쪽 소리를 대신 쓰고, 그 쪽의 원문 문장은 이 파일에 없다(문장 수 검사에서 걸린다).
 * - 읽기: 같은 책 1~3쪽(약 30낱말)이라 80~150낱말에 못 미치고, 아는 낱말 비율(coverage)은 측정하지 않아 0으로 둔다.
 * - 질문 소리는 전용 녹음이 없어 낱말 소리로 대신한다. 시범 하루(motto-pilot)와 같은 책이라 그 아이에게 「본 재료」일 수 있다.
 * 그래서 status 는 'draft' 이고, 실제 졸업 평가는 이 세트로 열리지 않는다(어드민 미리보기 전용).
 * 실제 재료는 어드민 큐레이션에서 사람이 검수한 뒤 status: 'reviewed' 로 더한다.
 */
import type { KidsPicture } from '@/components/kids/contracts'
import type { GraduationMaterialSet } from './graduation'
import { EXPANSION_MEDIA as M } from './words'

const BOOK = '/kids/media/books/the-race-b0cfe86a'
const page = (n: number) => `${BOOK}/page-0${n}`
const ALT = ['장난감 경주를 준비하는 네 친구', '초록 자동차와 노란 오토바이', '빨간 버스와 파란 트럭', '경주를 하는 친구들'] as const
const scene = (n: number): KidsPicture => ({ image: `${page(n)}.webp`, imageAlt: ALT[n - 1] })
const TEXT = ['Four friends want to have a race with their toys.', 'Veena has a green car. Meena has a yellow auto.', 'Sanju has a red bus. Manju has a blue lorry.'] as const

export const GRADUATION_DRAFT_RACE: GraduationMaterialSet = {
  id: 'graduation-draft-race-20261214',
  status: 'draft',
  note: '초안 · 미검수 — 디스크에 있는 The Race 자산 재사용, §3 길이 기준 미달. 미리보기 전용.',
  listen: {
    storyAudio: `${page(4)}.wav`,
    sentences: [],
    questions: [
      { id: 'l1', promptAudio: `${M}/car.wav`, choices: [scene(2), scene(3)], answer: scene(2).image },
      { id: 'l2', promptAudio: `${M}/red.wav`, choices: [scene(3), scene(1)], answer: scene(3).image },
      { id: 'l3', promptAudio: `${M}/guide-listen.wav`, choices: [scene(4), scene(1)], answer: scene(4).image },
    ],
  },
  read: {
    pages: [1, 2, 3].map(n => ({ image: `${page(n)}.webp`, imageAlt: ALT[n - 1], text: TEXT[n - 1], audio: `${page(n)}.wav` })),
    coverage: 0,
    questions: [
      { id: 'r1', promptAudio: `${M}/car.wav`, choices: [scene(2), scene(3)], answer: scene(2).image },
      { id: 'r2', promptAudio: `${M}/red.wav`, choices: [scene(1), scene(3)], answer: scene(3).image },
      { id: 'r3', promptAudio: `${M}/guide-book.wav`, choices: [scene(1), scene(2)], answer: scene(1).image },
    ],
  },
  speak: {
    scenes: [
      { image: scene(1).image, imageAlt: ALT[0], keywords: ['race', 'friends'] },
      { image: scene(2).image, imageAlt: ALT[1], keywords: ['car', 'green'] },
      { image: scene(3).image, imageAlt: ALT[2], keywords: ['bus', 'red'] },
    ],
  },
  write: {
    picture: scene(4),
    question: 'What did the friends do?',
    questionAudio: `${M}/guide-listen-order.wav`,
    sentences: [
      { starter: 'First', pieces: ['First', 'they', 'got', 'toys'], shown: [1, 3, 0, 2], allowed: ['First they got toys'] },
      { starter: 'Then', pieces: ['Then', 'they', 'had', 'a', 'race'], shown: [4, 1, 3, 0, 2], allowed: ['Then they had a race'] },
      { starter: 'At the end', pieces: ['At the end', 'they', 'were', 'happy'], shown: [2, 0, 3, 1], allowed: ['At the end they were happy'] },
    ],
  },
}

/** 모든 졸업 재료 세트. 실제 평가는 이 중 runnableForReal 인 것만 쓴다 — 지금은 하나도 없다. */
export const GRADUATION_MATERIAL_SETS: readonly GraduationMaterialSet[] = [GRADUATION_DRAFT_RACE]
