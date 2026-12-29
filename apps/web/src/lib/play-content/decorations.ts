// apps/web/src/lib/play-content/decorations.ts
// 동료 둥지 꾸미기 아이템 — 실제 학습 이정표에 닿아야만 열린다(구매·뽑기·광고 없음).
// 아이템마다 쓰는 곳(place)이 정해져 있다 — wear 는 동료가 착용, home 은 동료의 집 격자, garden 은 정원 꾸미기 줄.
// 착용은 이 기기에만 저장하고 최대 4개. 꾸미기는 성장에 산입하지 않는다.

import type { PlayGrowth, Skill } from './growth'
import { learnedCount } from './growth'

export type DecorationId = 'star-lamp' | 'ribbon-cushion' | 'flower-pot' | 'note-mobile' | 'mic-flag' | 'pencil-fence' | 'rainbow-mat' | 'book-tower' | 'moon-bell' | 'star-cape' | 'crown' | 'treasure'
  | 'explorer-hat' | 'red-glasses' | 'green-scarf' | 'abc-bag' | 'headphones' | 'wizard-hat' | 'laurel' | 'tiara'
  | 'blossom-crown' | 'straw-hat' | 'maple-scarf' | 'snow-beanie' | 'moon-lantern' | 'new-year-kite' | 'holiday-tree' | 'pumpkin-lantern'

/** 해금 조건은 모두 누적값(쉬어도 줄지 않음) — 한 번 열린 아이템은 다시 잠기지 않는다 */
type Rule = { kind: 'words'; at: number } | { kind: 'skill'; skill: Skill; at: number } | { kind: 'days'; at: number }
  /** 계절·명절 이벤트 퀘스트로만 받는다(seasons.ts) — 기록 문턱으로는 열리지 않는다 */
  | { kind: 'event'; at: number }

/** 등급: 해금 문턱이 높을수록 높은 등급 — 1 보통 · 2 반짝 · 3 빛나는 · 4 전설 */
export type DecorationTier = 1 | 2 | 3 | 4
export const TIER_NAMES: Record<DecorationTier, string> = { 1: '보통', 2: '반짝', 3: '빛나는', 4: '전설' }

/** 아이템을 쓰는 곳: 착용(동료) · 집(방 격자) · 정원(꾸미기 줄) */
export type DecorPlace = 'wear' | 'home' | 'garden'
export const PLACE_LABEL: Record<DecorPlace, string> = { wear: '착용', home: '집', garden: '정원' }

/** place: 쓰는 곳 · wear: 착용 자리(place 가 wear 일 때만) · cheer: 착용했을 때 동료가 하는 말 */
/** en: 아이 화면에 보이는 영어 이름(name 은 보호자 화면용 한국어) */
export interface Decoration { id: DecorationId; en: string; name: string; rule: Rule; tier: DecorationTier; cheer: string; place: DecorPlace; wear?: WearSlot }

/** 착용 자리 — 한 자리에는 하나만(새로 쓰면 같은 자리 것을 벗는다) */
export type WearSlot = 'head' | 'back' | 'face' | 'neck' | 'side'

export const MAX_EQUIPPED = 4

export const DECORATIONS: readonly Decoration[] = [
  { id: 'star-lamp', en: 'Star lamp', name: '별 등불', rule: { kind: 'words', at: 10 }, tier: 1, cheer: '반짝반짝, 밤에도 환해!', place: 'home' },
  { id: 'ribbon-cushion', en: 'Ribbon cushion', name: '리본 방석', rule: { kind: 'days', at: 3 }, tier: 1, cheer: '푹신푹신, 여기 앉을래', place: 'home' },
  { id: 'flower-pot', en: 'Flower pot', name: '꽃 화분', rule: { kind: 'skill', skill: 'read', at: 10 }, tier: 1, cheer: '꽃 냄새 좋다!', place: 'home' },
  { id: 'mic-flag', en: 'Mic flag', name: '마이크 깃발', rule: { kind: 'skill', skill: 'speak', at: 10 }, tier: 1, cheer: '마이크다! 크게 말해 볼까?', place: 'garden' },
  { id: 'pencil-fence', en: 'Pencil fence', name: '연필 울타리', rule: { kind: 'skill', skill: 'write', at: 10 }, tier: 1, cheer: '연필 울타리 멋지다', place: 'garden' },
  { id: 'note-mobile', en: 'Music mobile', name: '음표 모빌', rule: { kind: 'skill', skill: 'listen', at: 20 }, tier: 2, cheer: '딩동딩동, 노래 같아', place: 'home' },
  { id: 'rainbow-mat', en: 'Rainbow mat', name: '무지개 매트', rule: { kind: 'words', at: 30 }, tier: 2, cheer: '무지개 위에서 뒹굴뒹굴', place: 'home' },
  { id: 'book-tower', en: 'Book tower', name: '책 탑', rule: { kind: 'skill', skill: 'read', at: 30 }, tier: 2, cheer: '책이 이렇게 높아!', place: 'home' },
  { id: 'star-cape', en: 'Star cape', name: '별 망토', rule: { kind: 'skill', skill: 'speak', at: 30 }, tier: 2, cheer: '망토 펄럭, 별이 쏟아져', wear: 'back', place: 'wear' },
  { id: 'moon-bell', en: 'Moon bell', name: '달 종', rule: { kind: 'skill', skill: 'listen', at: 60 }, tier: 3, cheer: '달 종소리가 들려', place: 'home' },
  { id: 'crown', en: 'Shiny crown', name: '반짝 왕관', rule: { kind: 'words', at: 60 }, tier: 3, cheer: '왕관이다! 어울려?', wear: 'head', place: 'wear' },
  { id: 'treasure', en: 'Jewel box', name: '보석 보관함', rule: { kind: 'words', at: 100 }, tier: 4, cheer: '보석이 훤히 다 보이는 보관함이야, 반짝반짝!', place: 'home' },
  { id: 'explorer-hat', en: 'Explorer hat', name: '탐험 모자', rule: { kind: 'days', at: 7 }, tier: 1, cheer: '모험 갈 준비 완료!', wear: 'head', place: 'wear' },
  { id: 'red-glasses', en: 'Red glasses', name: '빨간 안경', rule: { kind: 'skill', skill: 'read', at: 20 }, tier: 1, cheer: '글씨가 또렷하게 보여', wear: 'face', place: 'wear' },
  { id: 'green-scarf', en: 'Striped scarf', name: '줄무늬 목도리', rule: { kind: 'skill', skill: 'write', at: 20 }, tier: 1, cheer: '따뜻하다, 고마워', wear: 'neck', place: 'wear' },
  { id: 'abc-bag', en: 'ABC bag', name: 'ABC 가방', rule: { kind: 'words', at: 20 }, tier: 1, cheer: '낱말 카드 넣고 출발!', wear: 'side', place: 'wear' },
  { id: 'headphones', en: 'Music headphones', name: '음표 헤드폰', rule: { kind: 'skill', skill: 'listen', at: 40 }, tier: 2, cheer: '영어 노래가 쏙쏙 들려', wear: 'head', place: 'wear' },
  { id: 'wizard-hat', en: 'Moon wizard hat', name: '달 마법 모자', rule: { kind: 'words', at: 80 }, tier: 3, cheer: '낱말 마법을 부려 볼까?', wear: 'head', place: 'wear' },
  { id: 'laurel', en: 'Gold laurel', name: '금빛 월계관', rule: { kind: 'days', at: 30 }, tier: 3, cheer: '한 달 모험가의 증표야', wear: 'head', place: 'wear' },
  { id: 'tiara', en: 'Rainbow tiara', name: '무지개 티아라', rule: { kind: 'words', at: 150 }, tier: 4, cheer: '전설의 낱말 왕이다!', wear: 'head', place: 'wear' },
  { id: 'blossom-crown', en: 'Blossom crown', name: '벚꽃 화관', rule: { kind: 'event', at: 1 }, tier: 2, cheer: '봄바람에 꽃향기가 솔솔', wear: 'head', place: 'wear' },
  { id: 'straw-hat', en: 'Shell straw hat', name: '조개 밀짚모자', rule: { kind: 'event', at: 1 }, tier: 2, cheer: '햇볕 쨍쨍, 바닷가 가자!', wear: 'head', place: 'wear' },
  { id: 'maple-scarf', en: 'Maple scarf', name: '단풍 목도리', rule: { kind: 'event', at: 1 }, tier: 2, cheer: '단풍처럼 포근해', wear: 'neck', place: 'wear' },
  { id: 'snow-beanie', en: 'Snow beanie', name: '눈꽃 털모자', rule: { kind: 'event', at: 1 }, tier: 2, cheer: '눈 오는 날에도 따뜻해', wear: 'head', place: 'wear' },
  { id: 'moon-lantern', en: 'Full moon lantern', name: '보름달 등불', rule: { kind: 'event', at: 1 }, tier: 3, cheer: '한가위 달빛이 환해', place: 'home' },
  { id: 'new-year-kite', en: 'New Year kite', name: '새해 방패연', rule: { kind: 'event', at: 1 }, tier: 3, cheer: '연이 하늘 높이 올라가!', place: 'garden' },
  { id: 'holiday-tree', en: 'Starry tree', name: '별빛 트리', rule: { kind: 'event', at: 1 }, tier: 3, cheer: '트리에 별이 반짝', place: 'garden' },
  { id: 'pumpkin-lantern', en: 'Purple pumpkin lantern', name: '보라 호박등', rule: { kind: 'event', at: 1 }, tier: 3, cheer: '호박등 친구 안녕!', place: 'garden' },
]

export function placeOf(id: DecorationId): DecorPlace {
  return DECORATIONS.find(item => item.id === id)?.place ?? 'home'
}

/** 열린 아이템 중 그 자리에 놓을 수 있는 것 */
export function decorationsFor(place: DecorPlace, growth: PlayGrowth, granted: readonly DecorationId[] = []): DecorationId[] {
  return decorationStates(growth, granted).filter(state => state.unlocked && state.decoration.place === place).map(state => state.decoration.id)
}

const SKILL_LABEL: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

function progress(rule: Rule, growth: PlayGrowth): number {
  if (rule.kind === 'words') return learnedCount(growth)
  if (rule.kind === 'days') return growth.playDays ?? growth.daysThisWeek
  if (rule.kind === 'event') return 0
  return growth.skills[rule.skill].total
}

/** 해금 조건 문장 */
export function ruleText(rule: Rule): string {
  if (rule.kind === 'words') return `낱말 ${rule.at}개 기억하기`
  if (rule.kind === 'days') return `${rule.at}일 놀기`
  if (rule.kind === 'event') return '계절 이벤트 선물'
  return `${SKILL_LABEL[rule.skill]} ${rule.at}번`
}

export interface DecorationState { decoration: Decoration; unlocked: boolean; left: number }

/** granted: 도장 선물로 직접 고른 아이템(기록과 관계없이 열림) */
export function decorationStates(growth: PlayGrowth, granted: readonly DecorationId[] = []): DecorationState[] {
  return DECORATIONS.map(decoration => {
    const now = progress(decoration.rule, growth)
    const gift = granted.includes(decoration.id)
    return { decoration, unlocked: gift || now >= decoration.rule.at, left: gift ? 0 : Math.max(0, decoration.rule.at - now) }
  })
}

/** 저장된 장착 목록을 정리: 없는 id·잠긴 아이템·착용이 아닌 아이템(옛 저장값의 집·정원 아이템)·중복 제거, 최대 4개 */
export function cleanEquipped(saved: readonly string[], growth: PlayGrowth, granted: readonly DecorationId[] = []): DecorationId[] {
  const open = new Set(decorationStates(growth, granted).filter(state => state.unlocked && state.decoration.place === 'wear').map(state => state.decoration.id))
  return [...new Set(saved)].filter((id): id is DecorationId => open.has(id as DecorationId)).slice(0, MAX_EQUIPPED)
}

/** 장착 토글: 이미 있으면 빼고, 없으면 넣는다(가득 차면 가장 오래된 것을 뺀다). 착용 아이템이 아니면 그대로. */
export function toggleEquipped(list: readonly DecorationId[], id: DecorationId): DecorationId[] {
  if (list.includes(id)) return list.filter(item => item !== id)
  if (placeOf(id) !== 'wear') return [...list]
  const slot = DECORATIONS.find(item => item.id === id)?.wear
  const kept = slot ? list.filter(item => DECORATIONS.find(other => other.id === item)?.wear !== slot) : list
  return [...kept, id].slice(-MAX_EQUIPPED)
}

// ── 가로 패드 아이 화면에 보이는 영어(한국어 name·TIER_NAMES·ruleText 는 화면 읽기용으로 그대로) ──
export const DECORATION_EN: Record<DecorationId, string> = {
  'star-lamp': 'Star lamp', 'ribbon-cushion': 'Ribbon cushion', 'flower-pot': 'Flower pot', 'mic-flag': 'Mic flag', 'pencil-fence': 'Pencil fence',
  'note-mobile': 'Music mobile', 'rainbow-mat': 'Rainbow mat', 'book-tower': 'Book tower', 'star-cape': 'Star cape', 'moon-bell': 'Moon bell',
  crown: 'Sparkle crown', treasure: 'Jewel box', 'explorer-hat': 'Explorer hat', 'red-glasses': 'Red glasses', 'green-scarf': 'Striped scarf',
  'abc-bag': 'ABC bag', headphones: 'Music headphones', 'wizard-hat': 'Moon wizard hat', laurel: 'Gold laurel', tiara: 'Rainbow tiara',
  'blossom-crown': 'Blossom crown', 'straw-hat': 'Shell straw hat', 'maple-scarf': 'Maple scarf', 'snow-beanie': 'Snowflake beanie',
  'moon-lantern': 'Full moon lantern', 'new-year-kite': 'New Year kite', 'holiday-tree': 'Starry tree', 'pumpkin-lantern': 'Purple pumpkin lamp',
}
export const TIER_NAMES_EN: Record<DecorationTier, string> = { 1: 'Common', 2: 'Shiny', 3: 'Glowing', 4: 'Legend' }
const SKILL_EN: Record<string, string> = { listen: 'Listen', speak: 'Speak', read: 'Read', write: 'Write' }
export function ruleTextEn(rule: Rule): string {
  if (rule.kind === 'words') return `Know ${rule.at} words`
  if (rule.kind === 'days') return `Play ${rule.at} days`
  if (rule.kind === 'event') return 'Season gift'
  return `${SKILL_EN[rule.skill] ?? rule.skill} ${rule.at} times`
}
