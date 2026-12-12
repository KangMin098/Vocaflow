// apps/web/src/lib/play-content/companion-phrases.ts
// 동료가 단계마다 새로 배우는 영어 한 마디 — 단계가 오를수록 낱말 → 짧은 문장 → 긴 문장으로 길어진다.
// 성장이 「영어가 늘었다」로 보이게 하는 장치다. 쓰다듬으면 배운 말을 차례로 말한다(무작위 아님). 성장에 산입하지 않는다.

import type { CompanionId } from './companions'
import { SKILLS, type PlayGrowth, type Skill } from './growth'
import { CARE_ITEMS, type CareId } from './pet-care'

export interface Phrase { en: string; ko: string }

/** 동료별 5단계 영어 한 마디(인덱스 = 단계 - 1) */
export const COMPANION_PHRASES: Record<CompanionId, readonly [Phrase, Phrase, Phrase, Phrase, Phrase]> = {
  dragon: [{ en: 'Rawr!', ko: '어흥!' }, { en: 'Hello!', ko: '안녕!' }, { en: 'I can fly.', ko: '나는 날 수 있어.' }, { en: 'Let’s speak together.', ko: '같이 말해 보자.' }, { en: 'Your voice gives me wings!', ko: '네 목소리가 나에게 날개를 줘!' }],
  lumi: [{ en: 'Hoo!', ko: '부엉!' }, { en: 'Listen!', ko: '들어 봐!' }, { en: 'I hear a song.', ko: '노래가 들려.' }, { en: 'Can you hear the moon?', ko: '달 소리가 들리니?' }, { en: 'Every sound tells a story.', ko: '모든 소리는 이야기를 들려줘.' }],
  momo: [{ en: 'Book!', ko: '책!' }, { en: 'Read with me.', ko: '나랑 읽자.' }, { en: 'I love this page.', ko: '이 쪽이 정말 좋아.' }, { en: 'What happens next?', ko: '다음엔 무슨 일이 생길까?' }, { en: 'Books open doors to new worlds.', ko: '책은 새로운 세상으로 가는 문을 열어 줘.' }],
  kiko: [{ en: 'Draw!', ko: '그려!' }, { en: 'Write it.', ko: '써 봐.' }, { en: 'My brush is magic.', ko: '내 붓은 마법이야.' }, { en: 'Let’s write a word.', ko: '낱말을 하나 써 보자.' }, { en: 'Your words shine on the page.', ko: '네 낱말이 종이 위에서 빛나.' }],
  nova: [{ en: 'Star!', ko: '별!' }, { en: 'I remember.', ko: '기억해.' }, { en: 'Words are stars.', ko: '낱말은 별이야.' }, { en: 'Look how many we know!', ko: '우리가 아는 게 이렇게 많아!' }, { en: 'Together we made a galaxy.', ko: '우리가 함께 은하를 만들었어.' }],
  sera: [{ en: 'Hi, partner!', ko: '안녕, 짝꿍!' }, { en: 'Ready to go?', ko: '갈 준비 됐어?' }, { en: 'Let’s explore the map.', ko: '지도를 탐험하자.' }, { en: 'We make a great team.', ko: '우리는 멋진 팀이야.' }, { en: 'No adventure is too big for us.', ko: '우리에게 너무 큰 모험은 없어.' }],
  jun: [{ en: 'Hey!', ko: '야호!' }, { en: 'Good job!', ko: '잘했어!' }, { en: 'I will protect you.', ko: '내가 지켜 줄게.' }, { en: 'Never give up, okay?', ko: '절대 포기하지 마, 알았지?' }, { en: 'A true knight keeps learning.', ko: '진짜 기사는 계속 배워.' }],
  mina: [{ en: 'Yay!', ko: '야호!' }, { en: 'So pretty!', ko: '너무 예뻐!' }, { en: 'I like stickers.', ko: '나는 스티커가 좋아.' }, { en: 'Let’s sing a song!', ko: '노래 부르자!' }, { en: 'You make every day sparkle.', ko: '네가 매일을 반짝이게 해.' }],
  doha: [{ en: 'Go!', ko: '가자!' }, { en: 'Dinosaur!', ko: '공룡이다!' }, { en: 'I am fast.', ko: '나는 빨라.' }, { en: 'Can we play again?', ko: '또 놀아도 돼?' }, { en: 'Lightning heroes never stop!', ko: '번개 영웅은 멈추지 않아!' }],
  ara: [{ en: 'Hi there!', ko: '안녕!' }, { en: 'Tell me more.', ko: '더 얘기해 줘.' }, { en: 'Every word has a story.', ko: '모든 낱말엔 이야기가 있어.' }, { en: 'Let’s write our own news.', ko: '우리만의 소식을 써 보자.' }, { en: 'Your story can change the world.', ko: '네 이야기가 세상을 바꿀 수 있어.' }],
  rio: [{ en: 'Hello!', ko: '안녕!' }, { en: 'Let me fix it.', ko: '내가 고쳐 볼게.' }, { en: 'This plane can fly.', ko: '이 비행기는 날 수 있어.' }, { en: 'Look at the stars tonight.', ko: '오늘 밤 별을 봐.' }, { en: 'Great ideas start with one word.', ko: '멋진 생각은 한 낱말에서 시작돼.' }],
}

/** 지금 단계까지 배운 말(1단계 이상). 0단계(아직 못 만남)는 빈 목록 */
export function learnedPhrases(id: CompanionId, stage: number): Phrase[] {
  return COMPANION_PHRASES[id].slice(0, Math.max(0, Math.min(5, stage)))
}

/** n번째 쓰다듬기에 할 말 — 가장 최근에 배운 말부터 차례로 돈다(무작위 없음) */
export function phraseFor(id: CompanionId, stage: number, n: number): Phrase | null {
  const learned = learnedPhrases(id, stage)
  if (learned.length === 0) return null
  return learned[(learned.length - 1 - ((n - 1) % learned.length) + learned.length) % learned.length]
}

// ── 동료 성격: 이름 · 좋아하는 간식 · 오늘 기억 ─────────────────────────

/** 동료 이름 최대 글자 수 */
export const PET_NAME_MAX = 10

/** 이름 입력 정리: 앞뒤 공백 제거 · 10자 · 비면 null(기본 이름 사용) */
export function cleanPetName(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const name = [...input.trim().replace(/\s+/g, ' ')].slice(0, PET_NAME_MAX).join('')
  return name.length > 0 ? name : null
}

/** 동료마다 정해진 제일 좋아하는 간식(id 로 결정, 무작위 없음) */
export function favouriteSnack(id: CompanionId): CareId {
  const snacks = CARE_ITEMS.filter(item => item.kind === 'snack')
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return snacks[hash % snacks.length].id
}

export const FAVOURITE_LINE = '제일 좋아하는 거야!'

const SKILL_KO: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

/** 오늘 실제 기록으로만 만드는 기억 한 마디 — 오늘 가장 많이 한 영역. 아무것도 안 했으면 탓하지 않는 초대 */
export function recallLine(growth: Pick<PlayGrowth, 'skills'>): string {
  let best: Skill | null = null
  for (const skill of SKILLS) if (growth.skills[skill].today > 0 && (!best || growth.skills[skill].today > growth.skills[best].today)) best = skill
  if (!best) return '오늘은 뭐 하고 놀까? 같이 해 보자!'
  return `오늘 ${SKILL_KO[best]} ${growth.skills[best].today}번 같이 했지!`
}

/** n번째 쓰다듬기에 기억을 말할 차례인지(세 번에 한 번, 무작위 없음) */
export function isRecallTurn(n: number): boolean { return n > 0 && n % 3 === 0 }
