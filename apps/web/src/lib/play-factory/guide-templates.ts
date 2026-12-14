// apps/web/src/lib/play-factory/guide-templates.ts
// 이끎 대본 틀(L1) — 활동 유형 8 × 섬 구간 3 = 24개. 정본 PLAY_GUIDE_PACK_CURATION_DESIGN §5.
// 모든 문장은 플랫폼이 새로 쓴 글이다. 수업안·교사 안내 문장을 옮기지 않는다.
// 자리표시: {topic}(주제 이름) · {word}(섬 낱말) · {child}(아이 이름 자리, 부모가 읽는다).
// 섬 1~3 의 「짚기」는 생각 바꾸기를 요구하지 않는다 — 같은 그림을 다시 찾는다.

import { ACTIVITY_KINDS, type ActivityKind, type LinkKind } from './guide-pack'

export type IslandBand = '1-2' | '3-4' | '5-6'
export const ISLAND_BANDS: readonly IslandBand[] = ['1-2', '3-4', '5-6']

export interface TemplateMoment {
  parentKo: string
  parentTipKo: string
  en: string
  pipKo: string
}

export interface GuideTemplate {
  id: string // `${kind}.${band}`
  kind: ActivityKind
  band: IslandBand
  linkKind: LinkKind
  /** 짚기가 생각 바꾸기를 요구하는가 — 섬 1~3 에는 false 만 쓴다. */
  pointChangesBelief: boolean
  open: TemplateMoment
  point: TemplateMoment
  link: TemplateMoment
  /** 자리표시를 채운 예시 한 벌(검수자가 틀의 쓰임을 본다). */
  example: { topic: string; word: string; open: string; point: string; link: string }
  /** 이 틀로 만든 초안에 넣지 않을 표현. 공용 BANNED_PHRASES 에 더해 본다. */
  banned: string[]
}

/** 모든 틀에 공통인 금지 표현 — 채점·비교·재촉·효과 주장. */
const COMMON_BANNED = ['틀렸어', '정답은', '왜 몰라', '빨리 해', '다른 애들은', '똑똑해진다', '머리가 좋아']

interface KindSpec {
  linkKind: LinkKind
  openKo: string
  openEn: string
  openPip: string
  linkKo: string
  linkEn: string
  linkPip: string
  linkTip: string
  banned: string[]
  example: { topic: string; word: string }
}

/** 유형별 열기·잇기 재료. 잇기에는 불·칼·작은 물건·약품을 쓰지 않는다. */
const KIND: Record<ActivityKind, KindSpec> = {
  discuss: {
    linkKind: 'together',
    openKo: '이 그림에서 {topic} 이야기가 나올 것 같아. 어떤 장면이 먼저 나올까?',
    openEn: 'What will happen first?',
    openPip: '나는 이 그림이 궁금해! 너는 어떤 그림을 골랐어?',
    linkKo: '오늘 본 {word} 이야기를 저녁에 식구에게 한 가지 들려주자.',
    linkEn: 'Tell me about the {word}.',
    linkPip: '집에서 누구에게 이야기해 줄 거야?',
    linkTip: '아이가 고른 장면 하나만 말해도 충분해요.',
    banned: ['발표해 봐', '말 잘해야'],
    example: { topic: '날씨', word: 'rain' },
  },
  predict: {
    linkKind: 'find',
    openKo: '{topic} 책이야. 마지막에 어떻게 될지 그림 하나를 골라 볼까?',
    openEn: 'What do you think will happen?',
    openPip: '나는 이 그림일 것 같아. 너는?',
    linkKo: '집 안에서 {word}와 닮은 것을 하나 찾아보자.',
    linkEn: 'Can you find a {word}?',
    linkPip: '찾으면 나한테 보여 줘!',
    linkTip: '찾지 못해도 함께 둘러본 것으로 충분해요.',
    banned: ['맞혀야 해', '한 번에 맞혀'],
    example: { topic: '씨앗', word: 'seed' },
  },
  draw: {
    linkKind: 'draw',
    openKo: '{topic} 그림을 보자. 어떤 그림이 가장 마음에 들어?',
    openEn: 'Which picture do you like?',
    openPip: '나는 색이 많은 그림이 좋아. 너는?',
    linkKo: '오늘 본 {word}를 종이에 그려 보자.',
    linkEn: 'Let us draw a {word}.',
    linkPip: '다 그리면 나도 보고 싶어!',
    linkTip: '모양이 달라도 괜찮아요. 그린 것을 이야기로 들어 주세요.',
    banned: ['예쁘게 그려', '똑같이 그려'],
    example: { topic: '바다', word: 'fish' },
  },
  observe: {
    linkKind: 'find',
    openKo: '{topic} 그림 속에 무엇이 보여? 하나를 골라 봐.',
    openEn: 'What can you see here?',
    openPip: '나는 작은 것을 하나 찾았어. 너는?',
    linkKo: '밖이나 창가에서 {word}를 천천히 살펴보자.',
    linkEn: 'Look at the {word} closely.',
    linkPip: '무슨 색이었는지 알려 줘!',
    linkTip: '보이는 것을 그대로 말하게 해 주세요.',
    banned: ['자세히 안 보면'],
    example: { topic: '나무', word: 'leaf' },
  },
  experiment: {
    linkKind: 'together',
    openKo: '{topic} 책이야. 이렇게 하면 어떻게 될지 그림 하나를 골라 볼까?',
    openEn: 'What will change, do you think?',
    openPip: '나는 이렇게 될 것 같아. 너는?',
    linkKo: '물 한 컵과 종이로 {word}를 같이 살펴보자.',
    linkEn: 'Let us try it together.',
    linkPip: '어떻게 됐는지 나한테도 알려 줘!',
    linkTip: '어른이 옆에서 함께해 주세요. 결과가 달라도 괜찮아요.',
    banned: ['혼자 해 봐', '실패하면'],
    example: { topic: '물', word: 'water' },
  },
  move: {
    linkKind: 'move',
    openKo: '{topic} 그림이야. 누가 가장 빨리 움직일 것 같아?',
    openEn: 'Who moves like this?',
    openPip: '나는 이 친구처럼 뛰고 싶어!',
    linkKo: '{word}처럼 몸을 움직여 보자. 천천히 세 번!',
    linkEn: 'Move like a {word}.',
    linkPip: '나도 따라 할게!',
    linkTip: '넓은 자리에서 천천히 해 주세요.',
    banned: ['더 빨리', '제대로 해'],
    example: { topic: '동물', word: 'frog' },
  },
  write: {
    linkKind: 'draw',
    openKo: '{topic} 이야기야. 어떤 그림에 글을 붙이고 싶어?',
    openEn: 'Which picture tells the story?',
    openPip: '나는 이 그림에 이름을 붙이고 싶어!',
    linkKo: '종이에 {word}를 쓰고 그 옆에 그림을 그려 보자.',
    linkEn: 'Can you write {word}?',
    linkPip: '쓴 글자를 나한테 보여 줘!',
    linkTip: '철자가 달라도 괜찮아요. 쓴 것을 소리 내어 같이 읽어 주세요.',
    banned: ['글씨가 엉망', '다시 써'],
    example: { topic: '가족', word: 'mom' },
  },
  research: {
    linkKind: 'find',
    openKo: '{topic}에 대해 이 책이 알려 줄 거야. 무엇이 궁금해? 그림 하나를 골라 봐.',
    openEn: 'What do you want to know?',
    openPip: '나는 이 그림이 제일 궁금해!',
    linkKo: '다른 책이나 사진에서 {word}를 하나 더 찾아보자.',
    linkEn: 'Find one more {word}.',
    linkPip: '찾은 것을 나한테 알려 줘!',
    linkTip: '함께 찾아본 것 자체가 좋은 시간이에요.',
    banned: ['검색해 봐', '외워'],
    example: { topic: '달', word: 'moon' },
  },
}

/** 짚기 — 섬 구간별. 1~2·3~4 는 같은 그림 다시 찾기, 5~6 만 처음 생각과 견주기. */
const POINT: Record<IslandBand, TemplateMoment & { changesBelief: boolean }> = {
  '1-2': {
    parentKo: '아까 고른 그림이 책에 또 나왔어! 같은 그림을 다시 찾아볼까?',
    parentTipKo: '찾으면 함께 손가락으로 짚어 주세요.',
    en: 'Can you find it again?',
    pipKo: '아까 그 그림이다! 어디 있는지 짚어 줄래?',
    changesBelief: false,
  },
  '3-4': {
    parentKo: '{word}가 나온 쪽이야. 아까 본 그림과 같은 그림을 찾아보자.',
    parentTipKo: '아이가 찾은 그림을 따라 읽어 주세요.',
    en: 'Point to the same picture.',
    pipKo: '같은 그림을 찾았어? 나한테 짚어 줘!',
    changesBelief: false,
  },
  '5-6': {
    parentKo: '책에서 답이 나왔어. 처음에 고른 그림과 같아, 달라?',
    parentTipKo: '생각이 바뀌어도 좋은 일이라고 말해 주세요.',
    en: 'Is it the same as before?',
    pipKo: '나는 처음 생각이 바뀌었어! 너는 어때?',
    changesBelief: true,
  },
}

/** 섬 구간별 열기 도움말 — 길이와 기다림만 다르다. */
const OPEN_TIP: Record<IslandBand, string> = {
  '1-2': '그림을 손가락으로 가리키기만 해도 충분해요.',
  '3-4': '고른 까닭을 한 낱말로 들어 주세요.',
  '5-6': '고른 까닭을 한 문장으로 들어 주세요.',
}

const fill = (s: string, v: { topic: string; word: string }) => s.replace(/\{topic\}/g, v.topic).replace(/\{word\}/g, v.word)

function build(kind: ActivityKind, band: IslandBand): GuideTemplate {
  const k = KIND[kind]
  const p = POINT[band]
  const open: TemplateMoment = { parentKo: k.openKo, parentTipKo: OPEN_TIP[band], en: k.openEn, pipKo: k.openPip }
  const point: TemplateMoment = { parentKo: p.parentKo, parentTipKo: p.parentTipKo, en: p.en, pipKo: p.pipKo }
  const link: TemplateMoment = { parentKo: k.linkKo, parentTipKo: k.linkTip, en: k.linkEn, pipKo: k.linkPip }
  return {
    id: `${kind}.${band}`,
    kind,
    band,
    linkKind: k.linkKind,
    pointChangesBelief: p.changesBelief,
    open,
    point,
    link,
    example: { ...k.example, open: fill(open.parentKo, k.example), point: fill(point.parentKo, k.example), link: fill(link.parentKo, k.example) },
    banned: [...COMMON_BANNED, ...k.banned],
  }
}

/** 24개 틀 — 유형 순서 × 구간 순서. */
export const GUIDE_TEMPLATES: readonly GuideTemplate[] = ACTIVITY_KINDS.flatMap((k) => ISLAND_BANDS.map((b) => build(k, b)))

export function islandBand(island: number): IslandBand {
  if (!Number.isInteger(island) || island < 1 || island > 6) throw new Error(`섬 번호가 1~6 이 아닙니다: ${island}`)
  return island <= 2 ? '1-2' : island <= 4 ? '3-4' : '5-6'
}

/** 유형과 섬으로 틀 하나. 섬 1~3 에는 생각 바꾸기 짚기가 오지 않는다(구간 1-2·3-4 는 모두 다시 찾기). */
export function pickTemplate(kind: ActivityKind, island: number): GuideTemplate {
  const t = GUIDE_TEMPLATES.find((x) => x.kind === kind && x.band === islandBand(island))
  if (!t) throw new Error(`틀이 없습니다: ${kind}`)
  if (island <= 3 && t.pointChangesBelief) throw new Error(`섬 ${island} 에 생각 바꾸기 틀: ${t.id}`)
  return t
}

/** 틀의 모든 문장(예시 포함) — 금지 표현 검사용. */
export function templateTexts(t: GuideTemplate): string[] {
  return [t.open, t.point, t.link].flatMap((m) => [m.parentKo, m.parentTipKo, m.en, m.pipKo]).concat([t.example.open, t.example.point, t.example.link])
}
