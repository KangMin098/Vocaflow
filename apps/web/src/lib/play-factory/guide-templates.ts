// apps/web/src/lib/play-factory/guide-templates.ts
// 이끎 대본 틀(L1, 2판) — 고리 유형 6 × 세 순간(열기·짚기·잇기). 정본 PLAY_GUIDE_PACK_CURATION_DESIGN §2.1a·§2.2·§5.
// 세 순간은 따로 묻지 않는다: 열기 = loop.question_en·options(어림), 짚기 = loop.check(손으로 확인), 잇기 = 그 고리의 잇기 꼴.
// 모든 문장은 플랫폼이 새로 쓴 글이다. 수업안·교사 안내 문장을 옮기지 않는다.
// 자리표시: {thing}(영어 이야기 낱말 — 셀 것·찾을 것) · {thingKo}(그 한국어) · {topic}(주제 이름).
// 섬 1~3 틀의 영어는 그 섬 낱말(ISLAND_WORDS)과 {thing} 만 쓴다. englishOutsideIsland 로 검사한다.

import {
  LATER_LINE_TEMPLATES,
  LOOP_KINDS,
  LOOP_RULES,
  type ActivityKind,
  type GuideLoop,
  type GuideMoment,
  type LinkKind,
  type LoopKind,
  type MomentKey,
} from './guide-pack'

/** 부모 도움말 기본 문장(지시문 C4). */
export const DEFAULT_PARENT_TIP = '어림이 틀려도 고쳐 주지 마세요. 세어 보면 스스로 압니다.'

// ── 섬 낱말(섬 1~3 영어의 범위) ──────────────────────────────────────────
/** 문장을 잇는 최소 기능어 — 모든 섬 공통(질문 꼴 How many / Where is / Which is 를 세우는 데 필요한 만큼만). */
const CORE_WORDS = ['a', 'the', 'is', 'are', 'it', 'how', 'many', 'where', 'which', 'here', 'yes', 'no', 'and', 'or', 'i', 'you', 'see', 'can', 'one', 'more']
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'black', 'white', 'brown', 'gray', 'grey']
const ANIMALS = ['cat', 'dog', 'bird', 'fish', 'cow', 'pig', 'duck', 'hen', 'frog', 'ant', 'bee', 'bug', 'lion', 'tiger', 'bear', 'monkey', 'elephant', 'horse', 'sheep', 'goat', 'rabbit', 'mouse', 'snake', 'animal']

/** 섬별 새 낱말 — 섬 n 은 1..n 의 합을 쓴다. */
const ISLAND_NEW: Record<1 | 2 | 3, readonly string[]> = {
  1: [...CORE_WORDS, ...NUMBERS, ...COLORS, 'big', 'small', ...ANIMALS],
  2: ['same', 'different', 'next'],
  3: ['long', 'short', 'tall', 'first', 'more'],
}

/** 섬 1~3 에서 쓸 수 있는 영어 낱말(누적). 섬 4 이상은 범위 검사를 하지 않는다. */
export const ISLAND_WORDS: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: [...new Set(ISLAND_NEW[1])],
  2: [...new Set([...ISLAND_NEW[1], ...ISLAND_NEW[2]])],
  3: [...new Set([...ISLAND_NEW[1], ...ISLAND_NEW[2], ...ISLAND_NEW[3]])],
}

const tokens = (text: string) => (text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [])
/** 복수·3인칭 -s/-es 를 걷은 후보(cats → cat, buses → bus). */
const stems = (w: string) => [w, w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ies$/, 'y')]

/**
 * 섬 1~3 영어 문장에서 그 섬 낱말·이야기 낱말 밖의 낱말을 돌려준다(겹침 없이, 나온 순서).
 * 섬 4 이상은 늘 빈 배열. storyWords 는 그 책 새 낱말 관문을 통과한 낱말이다.
 */
export function englishOutsideIsland(text: string, island: number, storyWords: readonly string[] = []): string[] {
  if (!Number.isInteger(island) || island < 1 || island > 3) return []
  const allowed = new Set([...ISLAND_WORDS[island as 1 | 2 | 3], ...storyWords.flatMap((s) => tokens(s))])
  const out: string[] = []
  for (const w of tokens(text)) {
    if (stems(w).some((s) => allowed.has(s))) continue
    if (!out.includes(w)) out.push(w)
  }
  return out
}

// ── 틀 ──────────────────────────────────────────────────────────────────
export interface TemplateMoment {
  parentKo: string
  parentTipKo: string
  en: string
  pipKo: string
}

export interface LoopTemplate {
  id: LoopKind
  kind: LoopKind
  lowestIsland: number
  /** 허용 잇기 — LOOP_RULES.links 그대로. */
  links: readonly LinkKind[]
  /** 잇기에 맞는 교사 자료 활동 유형 8 가운데 허용 목록. */
  activityKinds: readonly ActivityKind[]
  open: TemplateMoment
  point: TemplateMoment
  /** 잇기 — 허용 잇기 유형마다 한 벌. */
  link: Partial<Record<LinkKind, TemplateMoment>>
  laterLineKo: string
  replies: [string, string, string]
  example: { thing: string; thingKo: string; topic: string }
  /** 이 틀로 만든 초안에 넣지 않을 표현. 공용 BANNED_PHRASES 에 더해 본다. */
  banned: string[]
}

/** 모든 틀에 공통인 금지 표현 — 채점·비교·재촉·효과 주장. */
const COMMON_BANNED = ['틀렸어', '정답은', '왜 몰라', '빨리 해', '다른 애들은', '똑똑해진다', '머리가 좋아']
const REPLIES: [string, string, string] = ['직접 확인해 봤구나!', '끝까지 해 봤네.', '같이 해서 좋았어.']

/** 고리 유형별 잇기에 맞는 활동 유형(교사 자료 8 가운데). */
export const LOOP_ACTIVITY_KINDS: Record<LoopKind, readonly ActivityKind[]> = {
  find_count: ['observe', 'move', 'research'],
  sort_pattern: ['observe', 'draw', 'write'],
  compare_order: ['observe', 'move', 'experiment'],
  why: ['discuss', 'predict', 'draw', 'research'],
  compare_explain: ['discuss', 'observe', 'experiment', 'research'],
  investigate: ['experiment', 'predict', 'research', 'discuss'],
}

type Spec = Omit<LoopTemplate, 'id' | 'kind' | 'lowestIsland' | 'links' | 'activityKinds' | 'laterLineKo'>

const SPEC: Record<LoopKind, Spec> = {
  find_count: {
    open: {
      parentKo: '이 쪽에 {thingKo}가 몇이나 있을까? 세기 전에 먼저 어림해서 골라 봐.',
      parentTipKo: DEFAULT_PARENT_TIP,
      en: 'How many {thing}?',
      pipKo: '{thingKo}가 몇일까? 나는 셋일 것 같아. 너는?',
    },
    point: {
      parentKo: '이제 그림을 하나씩 눌러서 같이 세어 보자.',
      parentTipKo: DEFAULT_PARENT_TIP,
      en: 'How many {thing} here?',
      pipKo: '하나씩 눌러 세어 보자! 몇이었어?',
    },
    link: {
      find: { parentKo: '집 안에서 {thingKo}와 닮은 것을 찾아서 같이 세어 보자.', parentTipKo: '몇 개를 찾았든 함께 센 것으로 충분해요.', en: 'Where is a {thing}?', pipKo: '집에서 찾으면 몇 개인지 알려 줘!' },
      move: { parentKo: '{thingKo}의 수만큼 손뼉을 쳐 보자.', parentTipKo: '천천히, 수를 같이 소리 내어 세어 주세요.', en: 'How many? One, two, three!', pipKo: '나도 같이 손뼉 칠게!' },
    },
    replies: REPLIES,
    example: { thing: 'cats', thingKo: '고양이', topic: '수' },
    banned: ['몇 개인지도 몰라', '세지도 못해'],
  },
  sort_pattern: {
    open: {
      parentKo: '이 두 그림은 같을까, 다를까? 먼저 골라 봐.',
      parentTipKo: DEFAULT_PARENT_TIP.replace('세어 보면', '모아 보면'),
      en: 'Same or different?',
      pipKo: '나는 같은 것 같아. 너는 어떻게 생각해?',
    },
    point: {
      parentKo: '같은 {thingKo}끼리 끌어서 모아 보자. 다음 쪽에는 무엇이 올까?',
      parentTipKo: DEFAULT_PARENT_TIP.replace('세어 보면', '모아 보면'),
      en: 'Is it the same?',
      pipKo: '같은 것끼리 모아 보자! 다음은 뭘까?',
    },
    link: {
      find: { parentKo: '집에서 같은 색이나 같은 모양을 찾아 모아 보자.', parentTipKo: '아이가 정한 기준으로 모아도 좋아요.', en: 'Where is the same {thing}?', pipKo: '같은 것을 찾으면 나한테 보여 줘!' },
      draw: { parentKo: '같은 모양을 되풀이해서 줄무늬를 그려 보자. 다음은 무엇일까?', parentTipKo: '모양이 비뚤어도 괜찮아요. 차례만 같이 봐 주세요.', en: 'Which is next?', pipKo: '다음 모양은 뭘까? 같이 그려 보자!' },
    },
    replies: REPLIES,
    example: { thing: 'cube', thingKo: '네모 상자', topic: '모양' },
    banned: ['그것도 몰라', '다 틀렸네'],
  },
  compare_order: {
    open: {
      parentKo: '둘 가운데 어느 {thingKo}가 더 길까? 대어 보기 전에 먼저 골라 봐.',
      parentTipKo: DEFAULT_PARENT_TIP.replace('세어 보면', '대어 보면'),
      en: 'Which is long?',
      pipKo: '나는 이쪽이 더 길 것 같아. 너는?',
    },
    point: {
      parentKo: '두 그림을 나란히 대어 보자. 무엇이 먼저였는지 차례도 놓아 볼까?',
      parentTipKo: DEFAULT_PARENT_TIP.replace('세어 보면', '대어 보면'),
      en: 'Which is first?',
      pipKo: '나란히 대어 보자! 어느 쪽이었어?',
    },
    link: {
      find: { parentKo: '집에서 긴 것과 짧은 것을 하나씩 찾아 나란히 놓아 보자.', parentTipKo: '끝을 맞춰 대어 보는 것만 도와주세요.', en: 'Which is tall?', pipKo: '누가 더 긴지 나한테 알려 줘!' },
      move: { parentKo: '누가 더 큰지 등을 대고 서 보자.', parentTipKo: '넓은 자리에서 천천히 해 주세요.', en: 'Which is tall?', pipKo: '나도 쭉 서 볼게!' },
      together: { parentKo: '오늘 한 일을 먼저 한 것부터 차례로 말해 보자.', parentTipKo: '차례가 바뀌어도 함께 떠올린 것으로 충분해요.', en: 'Which is first?', pipKo: '처음에 뭘 했는지 알려 줘!' },
    },
    replies: REPLIES,
    example: { thing: 'snake', thingKo: '뱀', topic: '길이' },
    banned: ['키가 작아서', '그것도 못 맞혀'],
  },
  why: {
    open: {
      parentKo: '왜 그렇게 됐을까? 그림 하나를 골라 봐.',
      parentTipKo: '처음 생각이 달라도 고쳐 주지 마세요. 읽고 나서 다시 고르면 됩니다.',
      en: 'Why did it happen?',
      pipKo: '나는 이 그림 때문인 것 같아. 너는?',
    },
    point: {
      parentKo: '책에서 까닭이 나왔어. 다시 골라 볼래? 처음과 같아도, 바뀌어도 좋아.',
      parentTipKo: '생각을 바꾼 것을 칭찬해 주세요.',
      en: 'Do you want to choose again?',
      pipKo: '나는 생각이 바뀌었어! 너는 어때?',
    },
    link: {
      find: { parentKo: '집에서 {thingKo}와 비슷한 일이 왜 일어나는지 하나 찾아보자.', parentTipKo: '까닭을 한 낱말로 말해도 충분해요.', en: 'Can you find why at home?', pipKo: '찾은 까닭을 나한테 알려 줘!' },
      draw: { parentKo: '처음 생각과 바꾼 생각을 그림 두 장으로 그려 보자.', parentTipKo: '그림을 이야기로 들어 주세요.', en: 'Draw what you think now.', pipKo: '다 그리면 나도 보고 싶어!' },
    },
    replies: ['생각을 바꿔 봤구나!', '까닭을 찾았네.', '같이 생각해서 좋았어.'],
    example: { thing: 'rain', thingKo: '비', topic: '날씨' },
    banned: ['그것도 몰라', '처음부터 맞혀야'],
  },
  compare_explain: {
    open: {
      parentKo: '어느 쪽이 더 많을까? 고르고, 왜 그렇게 생각했는지도 골라 봐.',
      parentTipKo: DEFAULT_PARENT_TIP,
      en: 'Which one has more?',
      pipKo: '나는 이쪽이 더 많을 것 같아. 너는?',
    },
    point: {
      parentKo: '세어서 표에 놓아 보자. 어떻게 알았는지 말해 볼까?',
      parentTipKo: DEFAULT_PARENT_TIP,
      en: 'How do you know?',
      pipKo: '세어서 표에 놓아 보자!',
    },
    link: {
      find: { parentKo: '집에서 두 무리를 찾아 세어 견주어 보자.', parentTipKo: '센 수를 종이에 같이 적어 주세요.', en: 'Count and compare at home.', pipKo: '어느 쪽이 많았는지 알려 줘!' },
      together: { parentKo: '숟가락과 컵을 세어 어느 쪽이 많은지 같이 견주어 보자.', parentTipKo: '어른이 옆에서 함께해 주세요.', en: 'Let us count together.', pipKo: '같이 세어 보자!' },
    },
    replies: ['세어서 확인했구나!', '어떻게 알았는지 말했네.', '같이 해서 좋았어.'],
    example: { thing: 'apples', thingKo: '사과', topic: '많고 적음' },
    banned: ['그것도 몰라', '다시 세 봐'],
  },
  investigate: {
    open: {
      parentKo: '이렇게 하면 어떻게 될까? 미리 하나를 골라 봐.',
      parentTipKo: '미리 고른 것이 달라도 고쳐 주지 마세요. 이야기를 따라가면 알게 됩니다.',
      en: 'What will happen next?',
      pipKo: '나는 이렇게 될 것 같아. 너는?',
    },
    point: {
      parentKo: '이야기 속 차례를 따라가 보자. 무엇이 먼저 일어났어?',
      parentTipKo: '차례를 같이 손가락으로 짚어 주세요.',
      en: 'What happened first?',
      pipKo: '차례대로 놓아 보자!',
    },
    link: {
      together: { parentKo: '물 한 컵과 종이로 {thingKo}를 같이 살펴보자.', parentTipKo: '어른이 옆에서 함께해 주세요. 결과가 달라도 괜찮아요.', en: 'Let us try it together.', pipKo: '어떻게 됐는지 나한테도 알려 줘!' },
      find: { parentKo: '집에서 {thingKo}가 바뀌는 모습을 하나 찾아보자.', parentTipKo: '함께 찾아본 것 자체가 좋은 시간이에요.', en: 'Find one change at home.', pipKo: '찾은 것을 나한테 알려 줘!' },
    },
    replies: ['끝까지 알아봤구나!', '미리 생각하고 확인했네.', '같이 해서 좋았어.'],
    example: { thing: 'ice', thingKo: '얼음', topic: '물' },
    banned: ['혼자 해 봐', '실패하면'],
  },
}

function build(kind: LoopKind): LoopTemplate {
  const s = SPEC[kind]
  const r = LOOP_RULES[kind]
  return {
    ...s,
    id: kind,
    kind,
    lowestIsland: r.lowestIsland,
    links: r.links,
    activityKinds: LOOP_ACTIVITY_KINDS[kind],
    laterLineKo: LATER_LINE_TEMPLATES[kind],
    banned: [...COMMON_BANNED, ...s.banned],
  }
}

/** 6개 틀 — LOOP_KINDS 순서. */
export const LOOP_TEMPLATES: readonly LoopTemplate[] = LOOP_KINDS.map(build)

export function pickLoopTemplate(kind: LoopKind): LoopTemplate {
  const t = LOOP_TEMPLATES.find((x) => x.kind === kind)
  if (!t) throw new Error(`틀이 없습니다: ${kind}`)
  return t
}

/** 이 고리에 허용된 잇기인가(LOOP_RULES.links). */
export function linkAllowed(kind: LoopKind, link: LinkKind): boolean {
  return LOOP_RULES[kind].links.includes(link)
}

export interface TemplateFill { thing: string; thingKo: string; topic?: string }
const fill = (s: string, v: TemplateFill) =>
  s.replace(/\{thing\}/g, v.thing).replace(/\{thingKo\}/g, v.thingKo).replace(/\{topic\}/g, v.topic ?? '')
const fillMoment = (m: TemplateMoment, v: TemplateFill): TemplateMoment => ({
  parentKo: fill(m.parentKo, v), parentTipKo: fill(m.parentTipKo, v), en: fill(m.en, v), pipKo: fill(m.pipKo, v),
})

/**
 * 고리에서 세 순간을 끌어낸다(순간별 질문 없음). 열기·짚기에는 answer 를 두지 않는다 — loop 를 쓴다.
 * 잇기는 linkKind(없으면 그 고리의 첫 잇기)의 틀, answer 는 did_it.
 */
export function momentsFromLoop(loop: Pick<GuideLoop, 'kind'>, v: TemplateFill, linkKind?: LinkKind): { moments: Record<MomentKey, GuideMoment>; linkKind: LinkKind } {
  const t = pickLoopTemplate(loop.kind)
  const lk = linkKind && linkAllowed(loop.kind, linkKind) ? linkKind : t.links.find((l) => t.link[l]) ?? t.links[0]
  const linkT = t.link[lk]
  if (!linkT) throw new Error(`잇기 틀이 없습니다: ${loop.kind}.${lk}`)
  const extra = (m: TemplateMoment): GuideMoment => ({ ...fillMoment(m, v), laterLineKo: t.laterLineKo, replies: [...t.replies] })
  return {
    linkKind: lk,
    moments: {
      open: extra(t.open),
      point: extra(t.point),
      link: { ...extra(linkT), answer: { kind: 'did_it' } },
    },
  }
}

/** 틀의 모든 문장(예시 채움 포함) — 금지 표현 검사용. */
export function templateTexts(t: LoopTemplate): string[] {
  const ms = [t.open, t.point, ...Object.values(t.link)].filter((m): m is TemplateMoment => !!m)
  const raw = ms.flatMap((m) => [m.parentKo, m.parentTipKo, m.en, m.pipKo])
  return [...raw, ...raw.map((s) => fill(s, t.example)), t.laterLineKo, ...t.replies]
}

/** 틀의 영어 문장들(채우기 전). */
export function templateEnglish(t: LoopTemplate): string[] {
  return [t.open, t.point, ...Object.values(t.link)].filter((m): m is TemplateMoment => !!m).map((m) => m.en)
}
