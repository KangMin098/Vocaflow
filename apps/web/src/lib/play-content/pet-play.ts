// apps/web/src/lib/play-content/pet-play.ts
// 동료와 직접 노는 짧은 놀이 — 장난감 놀이(공 물어 오기·털실 굴리기·오리 목욕·요술봉 별 긋기)와 「영어 재주」 명령 카드(누르기·말하기).
// 장난감 놀이는 10초 안에 끝나고(느린 입력·접근성 설정이면 시간 제한 없음), 성장·숙달·기분·금화에 산입하지 않는다(놀이 반응만).
// 재주는 실제 말하기 누적 횟수로만 배운다. 무작위·뽑기·손실 없음 — 위치와 차례는 입력과 차례 번호로만 정해진다.
// 좌표는 놀이 마당 안의 비율(0~1)이다. 화면 그리기는 components/kids/PetPlay.tsx.

import type { CompanionId } from './companions'
import type { CareId } from './pet-care'
import type { Phrase } from './companion-phrases'
import { normalizeQuotes } from './word-tokens'

// ── 간식 영어 한 마디 ─────────────────────────────────────────

export type SnackId = Extract<CareId, 'cookie' | 'berries' | 'milk' | 'cake'>
export type ToyId = Extract<CareId, 'ball' | 'yarn' | 'duck' | 'wand'>

/** 간식을 먹을 때 동료가 하는 영어 한 마디(쉬운 낱말 · 짧은 문장) */
export const SNACK_PHRASES: Record<SnackId, Phrase> = {
  cookie: { en: 'Yummy cookie!', ko: '맛있는 쿠키다!' },
  berries: { en: 'Sweet berries!', ko: '달콤한 베리야!' },
  milk: { en: 'I like milk.', ko: '나는 우유가 좋아.' },
  cake: { en: 'Party time!', ko: '파티 시간이다!' },
}
/** 제일 좋아하는 간식을 받았을 때 */
export const FAVOURITE_PHRASE: Phrase = { en: 'My favorite!', ko: '제일 좋아하는 거야!' }

export function isSnack(id: CareId): id is SnackId { return id in SNACK_PHRASES }
export function isToy(id: CareId): id is ToyId { return id in TOY_GAMES }

/** 간식 반응 한 마디 */
export function snackPhrase(id: SnackId, favourite: boolean): Phrase {
  return favourite ? FAVOURITE_PHRASE : SNACK_PHRASES[id]
}

// ── 장난감 놀이 ─────────────────────────────────────────────

/** 놀이 한 판의 최대 길이(밀리초). 끝 인사까지 포함해 10초를 넘지 않는다 */
export const TOY_SESSION_MS = 9_000
export const TOY_GOODBYE_MS = 900

/** 한 판 길이를 정하는 신호 — 화면이 기기 저장값을 읽어 넘긴다(여기서는 저장소를 읽지 않는다) */
export interface ToyPace {
  /** 키보드·스위치(Enter/Space 누르기)로 놀이를 열었는가 */
  keyboard?: boolean
  /** 보호자가 이 기기에 「움직임 더 줄이기」를 켰는가 */
  motionReduced?: boolean
  /** 보호자가 이 기기에 편한 손을 정해 두었는가(손·움직임 설정을 쓰는 기기) */
  handSet?: boolean
}

/**
 * 장난감 놀이 한 판 제한 시간. 느린 입력(키보드·스위치)이나 보호자의 접근성 설정이 있으면 시간 제한을 두지 않고(null)
 * 정한 횟수를 다 하거나 「그만 놀기」를 누를 때 끝낸다. 그 밖에는 10초 안(TOY_SESSION_MS).
 */
export function toySessionMs(pace: ToyPace = {}): number | null {
  return pace.keyboard || pace.motionReduced || pace.handSet ? null : TOY_SESSION_MS
}

export interface ToyGame {
  id: ToyId
  /** 놀이 이름 */
  title: string
  /** 어떻게 노는지(아이 눈높이 한 줄) */
  how: string
  /** 키보드로 노는 법 */
  keys: string
  /** 한 판에 몇 번 하면 끝나는지 */
  rounds: number
  /** 한 번 성공할 때 동료가 하는 영어 한 마디 */
  cheer: Phrase
}

export const TOY_GAMES: Record<ToyId, ToyGame> = {
  ball: { id: 'ball', title: '공 물어 오기', how: '공을 앞으로 끌었다 놓으면 날아가요', keys: '화살표로 거리를 고르고 Enter 로 던져요', rounds: 3, cheer: { en: 'Fetch!', ko: '물어 올게!' } },
  yarn: { id: 'yarn', title: '털실 굴리기', how: '털실을 오른쪽 끝까지 굴려 보세요', keys: '오른쪽 화살표로 굴려요', rounds: 3, cheer: { en: 'Roll, roll!', ko: '데굴데굴!' } },
  duck: { id: 'duck', title: '오리 목욕', how: '오리를 물통에 넣고 눌러 보세요', keys: 'Enter 로 물통에 넣고 다시 Enter 로 꽥', rounds: 3, cheer: { en: 'Quack, quack!', ko: '꽥꽥!' } },
  wand: { id: 'wand', title: '별 그리기 마법', how: '요술봉으로 별 다섯 개를 모두 지나가요', keys: 'Tab 으로 별을 고르고 Enter 로 켜요', rounds: 2, cheer: { en: 'Magic!', ko: '마법이다!' } },
}

export interface Point { x: number; y: number }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))

/** 마당 안 좌표로 자르기 */
export function clampPoint(point: Point, margin = 0.06): Point {
  return { x: clamp(point.x, margin, 1 - margin), y: clamp(point.y, margin, 1 - margin) }
}

// 공 물어 오기 ────────────────────────────────

export const PET_HOME: Point = { x: 0.14, y: 0.66 }
export const BALL_HOME: Point = { x: 0.3, y: 0.72 }
export type ThrowPower = 'near' | 'mid' | 'far'
export const THROW_POWERS: readonly ThrowPower[] = ['near', 'mid', 'far']
export const POWER_LABEL: Record<ThrowPower, string> = { near: '가까이', mid: '중간', far: '멀리' }
const POWER_X: Record<ThrowPower, number> = { near: 0.5, mid: 0.7, far: 0.9 }

/** 키보드·탭으로 던질 때 떨어지는 곳 */
export function landingFor(power: ThrowPower): Point { return { x: POWER_X[power], y: BALL_HOME.y } }

/** 끌어서 던지기: 앞(오른쪽)으로 끈 거리가 길수록 멀리 간다. 거의 안 끌면(탭) 중간 거리 */
export function throwLanding(from: Point, to: Point): { landing: Point; power: ThrowPower } {
  const dx = (Number.isFinite(to.x) ? to.x : from.x) - from.x
  const dy = (Number.isFinite(to.y) ? to.y : from.y) - from.y
  const pull = Math.hypot(dx, dy)
  if (pull < 0.04 || dx <= 0) return { landing: landingFor('mid'), power: 'mid' }
  const x = clamp(BALL_HOME.x + dx * 1.6 + 0.1, 0.45, 0.92)
  const power: ThrowPower = x < 0.6 ? 'near' : x < 0.8 ? 'mid' : 'far'
  return { landing: { x, y: BALL_HOME.y }, power }
}

/** 공 놀이 단계별 시간(밀리초): 날아감 → 쫓아감 → 물고 돌아옴 */
export const FETCH_STEPS = { fly: 650, chase: 650, back: 700 } as const

/** 화살표로 거리 바꾸기(끝에서 멈춘다) */
export function nextPower(power: ThrowPower, step: 1 | -1): ThrowPower {
  const index = THROW_POWERS.indexOf(power) + step
  return THROW_POWERS[clamp(index, 0, THROW_POWERS.length - 1)]
}

// 털실 굴리기 ────────────────────────────────

export const YARN_START = 0.3
export const YARN_END = 0.86
/** 털실 위치(가로 비율) — 마당 안에서만 */
export function rollTo(x: number): number { return clamp(x, 0.2, 0.92) }
/** 키보드로 한 칸 굴리기 */
export function rollStep(x: number, step: 1 | -1): number { return rollTo(x + step * 0.14) }
/** 굴러간 거리만큼 도는 각도(도) — 둘레 비율로 계산해 미끄러지지 않게 보인다 */
export function yarnSpin(x: number): number { return Math.round((x - YARN_START) * 1080) }
/** 털실 목표선(가로 비율) — 영어 지시가 「멀리」면 끝, 「조금」이면 가운데 */
export const YARN_NEAR = 0.62
export function yarnGoal(target: ThrowPower | undefined): number { return target === 'near' ? YARN_NEAR : YARN_END }
/** 목표선까지 굴렸는지(기본: 끝) */
export function rolledOut(x: number, goal: number = YARN_END): boolean { return x >= goal }
/** 동료가 털실 뒤를 쫓는 자리 */
export function chaserX(yarnX: number): number { return clamp(yarnX - 0.16, PET_HOME.x, 0.78) }

// 오리 목욕 ─────────────────────────────────

export interface Zone { x0: number; x1: number; y0: number; y1: number }
export const DUCK_HOME: Point = { x: 0.3, y: 0.7 }
export const TUB: Zone = { x0: 0.6, x1: 0.94, y0: 0.45, y1: 0.95 }
export const DUCK_FLOAT: Point = { x: 0.77, y: 0.66 }
export function inZone(point: Point, zone: Zone): boolean {
  return point.x >= zone.x0 && point.x <= zone.x1 && point.y >= zone.y0 && point.y <= zone.y1
}

// 별 긋기 ──────────────────────────────────

/** 별 다섯 꼭짓점(한 붓 그리기 순서) */
export const STAR_POINTS: readonly Point[] = [
  { x: 0.5, y: 0.14 }, { x: 0.68, y: 0.8 }, { x: 0.22, y: 0.38 }, { x: 0.78, y: 0.38 }, { x: 0.32, y: 0.8 },
]

/**
 * 요술봉 끝이 아직 안 켠 꼭짓점 가까이 왔으면 그 번호(순서 상관없음). 없으면 null.
 * aspect = 마당 가로/세로 — 비율 좌표를 실제 거리로 맞춘다.
 */
export function starHit(point: Point, lit: readonly boolean[], aspect = 1, radius = 0.09, points: readonly Point[] = STAR_POINTS): number | null {
  let best: number | null = null
  let bestDistance = Infinity
  points.forEach((star, index) => {
    if (lit[index]) return
    const distance = Math.hypot((point.x - star.x) * aspect, point.y - star.y)
    if (distance <= radius * Math.max(1, aspect) && distance < bestDistance) { best = index; bestDistance = distance }
  })
  return best
}

/** 다음에 켤 꼭짓점(키보드 안내용) */
export function nextStar(lit: readonly boolean[]): number | null {
  const index = STAR_POINTS.findIndex((_, i) => !lit[i])
  return index < 0 ? null : index
}

// 장난감 놀이 영어 지시 ─────────────────────────

/** 한 차례 시작에 동료가 영어로 하는 지시 한 줄(소리로도 들려준다). target 은 공·털실의 목표 거리 */
export interface ToyOrder extends Phrase { target?: ThrowPower }

/** 놀이마다 지시 — 차례 번호로만 고른다(무작위 없음). 공·털실은 지시에 따라 목표 거리가 바뀐다 */
export const TOY_ORDERS: Record<ToyId, readonly ToyOrder[]> = {
  ball: [
    { en: 'Throw it far!', ko: '멀리 던져!', target: 'far' },
    { en: 'Throw it near me!', ko: '나한테 가까이 던져!', target: 'near' },
    { en: 'Throw it to the middle!', ko: '가운데로 던져!', target: 'mid' },
  ],
  yarn: [
    { en: 'Roll it far!', ko: '멀리 굴려!', target: 'far' },
    { en: 'Roll it a little!', ko: '조금만 굴려!', target: 'near' },
    { en: 'Roll it all the way!', ko: '끝까지 굴려!', target: 'far' },
  ],
  duck: [
    { en: 'Put the duck in the water!', ko: '오리를 물에 넣어!' },
    { en: 'Make the duck quack!', ko: '오리를 꽥 울려!' },
  ],
  wand: [
    { en: 'Touch all the stars!', ko: '별을 모두 만져!' },
    { en: 'Make a big star!', ko: '큰 별을 만들어!' },
  ],
}

/**
 * round 번째 차례(0부터)의 지시. 오리는 물에 넣기 전이면 「물에 넣어」, 뜬 뒤면 「꽥 울려」.
 * 나머지는 차례 번호를 지시 수로 나눈 나머지 — 같은 판에서 같은 지시가 이어지지 않는다.
 */
export function toyOrder(toy: ToyId, round: number, floating = false): ToyOrder {
  const orders = TOY_ORDERS[toy]
  if (toy === 'duck') return floating ? orders[1] : orders[0]
  const safe = Number.isInteger(round) && round >= 0 ? round : 0
  return orders[safe % orders.length]
}

/** 지시한 거리에 맞게 던졌는지(맞으면 동료가 한 마디 더 칭찬 — 안 맞아도 잃는 것은 없다) */
export function matchesOrder(order: ToyOrder, power: ThrowPower): boolean { return !!order.target && order.target === power }

/** 지시대로 던졌을 때 동료의 칭찬 */
export const ORDER_PRAISE: Record<ThrowPower, Phrase> = {
  far: { en: 'Wow, so far!', ko: '와, 정말 멀리!' },
  near: { en: 'Yes, near me!', ko: '맞아, 가까이!' },
  mid: { en: 'Yes, the middle!', ko: '맞아, 가운데!' },
}

// ── 영어 재주(명령 카드) ───────────────────────────────
// 말하기 성장 = 동료의 재주. 실제 말하기 누적 횟수(growth.skills.speak.total — 쉬어도 줄지 않는다)가 문턱을 넘을 때마다
// 영어 명령 재주를 하나씩 배운다. 표는 고정이고(무작위·뽑기 없음), 배운 재주는 사라지지 않는다.

export type PetAction = 'sit' | 'spin' | 'jump' | 'fly' | 'bow' | 'wave' | 'dance'

export interface PetCommand { action: PetAction; en: string; ko: string }

/** 재주 한 줄: 말하기 누적 at 번이면 배운다 */
export interface PetTrick extends PetCommand { at: number }

/** 재주 표(배우는 순서 고정). 세 번째 재주는 나는 동료면 「Fly high!」, 나머지는 「Jump high!」 */
export const TRICKS: readonly PetTrick[] = [
  { at: 0, action: 'sit', en: 'Sit!', ko: '앉아!' },
  { at: 10, action: 'spin', en: 'Spin!', ko: '한 바퀴 돌아!' },
  { at: 30, action: 'jump', en: 'Jump high!', ko: '높이 뛰어!' },
  { at: 60, action: 'bow', en: 'Bow!', ko: '꾸벅 인사해!' },
  { at: 100, action: 'wave', en: 'Wave hello!', ko: '손 흔들어 인사해!' },
  { at: 160, action: 'dance', en: 'Dance!', ko: '춤춰!' },
]
const FLY_HIGH: PetTrick = { at: 30, action: 'fly', en: 'Fly high!', ko: '높이 날아!' }

/** 날개·별빛으로 나는 동료 — 「Jump high!」 대신 「Fly high!」 */
const FLYERS: readonly CompanionId[] = ['dragon', 'lumi', 'nova']

/** 이 동료의 재주 표 전체(배우는 순서) */
export function tricksFor(id: CompanionId): PetTrick[] {
  return TRICKS.map(trick => (trick.action === 'jump' && FLYERS.includes(id) ? FLY_HIGH : trick))
}

/** 말하기 누적 횟수 정리 — 숫자가 아니거나 음수면 0 */
function speakCount(total: number): number { return Number.isFinite(total) && total > 0 ? Math.floor(total) : 0 }

/**
 * 이 동료가 지금 할 줄 아는 재주(명령 카드). speakTotal = 말하기 누적 횟수.
 * speakTotal 을 넘기지 않으면 재주 표 전체(도감·안내용)를 준다. 첫 재주(Sit!)는 처음부터 안다.
 */
export function commandsFor(id: CompanionId, speakTotal?: number): PetCommand[] {
  const all = tricksFor(id)
  const known = speakTotal === undefined ? all : all.filter(trick => speakCount(speakTotal) >= trick.at)
  return known.map(({ action, en, ko }) => ({ action, en, ko }))
}

/** 다음에 배울 재주와 남은 말하기 횟수. 모두 배웠으면 null */
export function nextTrick(id: CompanionId, speakTotal: number): { trick: PetTrick; left: number } | null {
  const count = speakCount(speakTotal)
  const trick = tricksFor(id).find(entry => entry.at > count)
  return trick ? { trick, left: trick.at - count } : null
}

/**
 * 새로 배운 재주 축하: 이 기기에서 본 재주 수(seen)보다 지금 배운 수가 많으면 가장 최근 재주를 한 번 축하한다.
 * 처음 보는 기기(seen 없음)는 첫 재주(Sit!)만 본 것으로 친다. 다음에 저장할 값(next)도 함께 준다.
 */
export function freshTrick(id: CompanionId, speakTotal: number, seen: number | null): { trick: PetTrick | null; next: number } {
  const learned = commandsFor(id, speakTotal).length
  const before = seen !== null && Number.isFinite(seen) && seen >= 1 ? Math.floor(seen) : 1
  if (learned <= before) return { trick: null, next: Math.max(before, learned) }
  return { trick: tricksFor(id)[learned - 1], next: learned }
}

/** 「듣고 맞히기」는 재주가 이만큼 있어야 열린다(보기가 너무 적으면 맞히기가 아니다) */
export const LISTEN_MIN_TRICKS = 3

/** 동작 한 번 길이(밀리초) */
export const ACTION_MS = 1_400

/**
 * 「듣고 맞히기」 n번째 문제(0부터) — 정해진 걸음으로 돌아 바로 앞 문제와 겹치지 않는다(무작위 없음).
 * 걸음은 카드 수 − 1(카드 수와 늘 서로소)이라 카드 수만큼의 문제 동안 모든 카드가 한 번씩 나온다.
 */
export function listenTarget(turn: number, commands: readonly PetCommand[]): PetCommand {
  const n = commands.length
  const safe = Number.isInteger(turn) && turn >= 0 ? turn : 0
  if (n <= 1) return commands[0]
  return commands[(safe * (n - 1) + 1) % n]
}

/** 듣고 고른 카드가 맞는지 — 틀려도 잃는 것 없이 다시 들을 수 있다 */
export function isHeard(target: PetCommand, picked: PetCommand): boolean { return target.action === picked.action }

// ── 말해서 부르기(음성 인식 글 → 명령) ─────────────────────────

/** 명령마다 알아듣는 핵심 낱말(소문자). 인식된 글에 하나라도 있으면 그 동작을 한다 — 채점이 아니라 알아듣기만 */
export const COMMAND_WORDS: Record<PetAction, readonly string[]> = {
  sit: ['sit', 'sits', 'sitting', 'seat'],
  spin: ['spin', 'spins', 'spinning', 'turn', 'turns', 'turning', 'around'],
  jump: ['jump', 'jumps', 'jumping', 'jumped'],
  fly: ['fly', 'flies', 'flying'],
  bow: ['bow', 'bows', 'bowing', 'bowed'],
  wave: ['wave', 'waves', 'waving', 'waved', 'hello', 'hi', 'hey', 'hallo', 'hullo'],
  dance: ['dance', 'dances', 'dancing', 'danced'],
}

/**
 * 인식된 글을 낱말로 나눈다(소문자 · 영문자와 ' 만). 명령 낱말 찾기용 겉 낱말 — 앎 판정이 아니라 줄임꼴은 풀지 않는다(let's 그대로),
 * 굽은 따옴표(’ ‘ ʼ)만 곧은 ' 로 바꾼다.
 */
export function spokenWords(transcript: string): string[] {
  if (typeof transcript !== 'string') return []
  return normalizeQuotes(transcript.toLowerCase()).split(/[^a-z']+/).map(word => word.replace(/^'+|'+$/g, '')).filter(Boolean)
}

/**
 * 인식된 글에서 이 동료 카드 중 알아들은 명령. 여러 개가 들리면 먼저 말한 것. 없으면 null.
 * 카드에 없는 명령(예: Fly 가 없는 동료에게 fly)은 고르지 않는다.
 */
export function heardCommand(transcript: string, commands: readonly PetCommand[]): PetCommand | null {
  const words = spokenWords(transcript)
  for (const word of words) {
    const hit = commands.find(command => COMMAND_WORDS[command.action].includes(word))
    if (hit) return hit
  }
  return null
}

// ── 낱말 몸짓(기억 놀이 반응) ─────────────────────────────
// 아이가 「Remember ___?」에서 떠올린(또는 흐려진) 낱말을 동료가 몸으로 흉내 낸다 — 재주 표(TRICKS)의 동작만 쓴다.
// 표는 고정이고(무작위 없음), 낱말은 실제 기억 기록(learnedWords)에서 나온 것만 화면이 넘긴다. 표에 없는 낱말은 몸짓 없음(null).
// 성장·금화·숙달에는 산입하지 않는다(반응만).

/** 낱말 → 그 낱말을 흉내 내는 재주 동작(검토된 놀이 낱말 사전에 있는 낱말만) */
export const WORD_ACTIONS: Readonly<Record<string, PetAction>> = {
  // 하늘·위 → 날기(날지 못하는 동료는 높이 뛰기)
  bird: 'fly', up: 'fly', star: 'fly', moon: 'fly',
  // 달리고 뛰는 것 → 높이 뛰기
  horse: 'jump', run: 'jump', foot: 'jump', leg: 'jump', big: 'jump', hot: 'jump',
  // 쉬고 앉는 것 → 앉기
  sit: 'sit', bed: 'sit', sleep: 'sit', down: 'sit', book: 'sit', eat: 'sit', small: 'sit',
  // 손·가족 → 손 흔들기
  hand: 'wave', arm: 'wave', mom: 'wave', dad: 'wave', baby: 'wave', family: 'wave', brother: 'wave', sister: 'wave',
  // 빙글 도는 것 → 한 바퀴
  car: 'spin', fish: 'spin', cat: 'spin', dog: 'spin', mouse: 'spin',
  // 머리·모자 → 꾸벅 인사
  hat: 'bow', head: 'bow',
  // 기쁜 날 → 춤
  happy: 'dance', rain: 'dance', cake: 'dance', sun: 'dance',
}

export interface WordAct {
  /** 흉내 낸 낱말(소문자) */
  word: string
  /** 동료 동작 */
  action: PetAction
  /** 동료가 하는 영어 한 마디 — 「Bird! Fly high!」 */
  phrase: Phrase
}

/**
 * 낱말 몸짓: 표에 있는 낱말이면 그 낱말을 흉내 내는 재주와 영어 한 마디. 날지 못하는 동료의 날기는 「Jump high!」로 바꾼다.
 * companionId 를 모르면 재주 표 기본(날기 그대로). 표에 없거나 낱말 모양이 아니면 null.
 */
export function wordAct(word: unknown, companionId?: CompanionId): WordAct | null {
  if (typeof word !== 'string') return null
  const key = word.trim().toLowerCase()
  if (!Object.prototype.hasOwnProperty.call(WORD_ACTIONS, key)) return null
  const wanted = WORD_ACTIONS[key]
  const action: PetAction = wanted === 'fly' && companionId && !FLYERS.includes(companionId) ? 'jump' : wanted
  const trick = action === 'fly' ? FLY_HIGH : TRICKS.find(entry => entry.action === action)!
  return { word: key, action, phrase: { en: `${key[0].toUpperCase()}${key.slice(1)}! ${trick.en}`, ko: trick.ko } }
}

// ── 문질러 쓰다듬기 ─────────────────────────────────────
// 동료 위를 끌면(포인터 이동 거리) 쓰다듬기, 거의 안 움직이면 탭(지금처럼 한 번 반응). 머리·몸은 끈 자리의 평균 높이로 가른다.
// 계속 문지르면 단계가 오른다: 1 눈 감기 → 2 하트 → 3 뒹굴기. 좌표는 동료 칸 안의 비율(0~1) — 칸 크기와 상관없이 같은 손맛.
// 성장·금화·기분(하트)에는 산입하지 않는다(반응만). 무작위 없음.

export type StrokePart = 'head' | 'body'
/** 1 눈 감기 · 2 하트 · 3 뒹굴기 */
export type StrokeLevel = 1 | 2 | 3

/** 이만큼 끌어야 쓰다듬기 — 그 아래는 탭 */
export const STROKE_MIN = 0.12
/** 단계 문턱(누적 이동 거리): 눈 감기 · 하트 · 뒹굴기 */
export const STROKE_STEPS: readonly [number, number, number] = [STROKE_MIN, 0.7, 1.6]
/** 이 높이(칸 위에서부터 비율)보다 위를 문지르면 머리 */
export const HEAD_LINE = 0.45
/** 키보드: Enter(또는 Space) 한 번이 이만큼 문지른 것과 같다 — 첫 번은 탭, 2번째부터 쓰다듬기 */
export const KEY_STROKE_STEP = 0.35
/** 손을 뗀(또는 키를 멈춘) 뒤 반응을 남겨 두는 시간(밀리초) */
export const STROKE_HOLD_MS = 1_600

export interface StrokeReaction {
  kind: 'tap' | 'stroke'
  part: StrokePart
  /** 0 = 탭(쓰다듬기 아님) */
  level: 0 | StrokeLevel
  /** 누적 이동 거리(칸 비율) */
  distance: number
}

const finitePoint = (point: Point | null | undefined): point is Point => !!point && Number.isFinite(point.x) && Number.isFinite(point.y)

/** 끈 길이(칸 비율) — 칸 밖으로 나간 점은 칸 끝으로 자른다 */
export function strokeDistance(path: readonly Point[]): number {
  const points = Array.isArray(path) ? path.filter(finitePoint).map(point => clampPoint(point, 0)) : []
  let total = 0
  for (let index = 1; index < points.length; index++) total += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y)
  return total
}

function levelFor(distance: number): 0 | StrokeLevel {
  return distance >= STROKE_STEPS[2] ? 3 : distance >= STROKE_STEPS[1] ? 2 : distance >= STROKE_STEPS[0] ? 1 : 0
}

/** 문지른 자리(점들)로 반응: 탭/쓰다듬기 · 머리/몸 · 단계. 빈 경로는 몸 탭 */
export function strokeReaction(path: readonly Point[]): StrokeReaction {
  const points = Array.isArray(path) ? path.filter(finitePoint).map(point => clampPoint(point, 0)) : []
  const distance = strokeDistance(points)
  const level = levelFor(distance)
  const y = points.length === 0 ? 1 : level === 0 ? points[0].y : points.reduce((sum, point) => sum + point.y, 0) / points.length
  return { kind: level === 0 ? 'tap' : 'stroke', part: y < HEAD_LINE ? 'head' : 'body', level, distance }
}

/** 손가락이 처음 이만큼(칸 비율) 움직이면 방향을 정한다 — 그 전에는 아직 모름 */
export const STROKE_AXIS_SLOP = 0.06

/**
 * 끈 방향: 'pending' 아직 모름 · 'across' 옆으로(쓰다듬기) · 'scroll' 주로 위아래(화면 스크롤에 양보).
 * 처음 점과 마지막 점의 변위로 가른다 — 세로가 가로보다 크면 스크롤. 쓰다듬기는 옆으로 문지르는 손짓이다.
 */
export function strokeAxis(path: readonly Point[]): 'pending' | 'across' | 'scroll' {
  const points = Array.isArray(path) ? path.filter(finitePoint) : []
  if (points.length < 2) return 'pending'
  const dx = points[points.length - 1].x - points[0].x
  const dy = points[points.length - 1].y - points[0].y
  if (Math.hypot(dx, dy) < STROKE_AXIS_SLOP) return 'pending'
  return Math.abs(dy) > Math.abs(dx) ? 'scroll' : 'across'
}

/** 키보드로 쓰다듬기: 잇따라 누른 횟수(presses) → 반응. 첫 번은 탭, 그 뒤로 누를수록 단계가 오른다. 키보드는 머리를 쓰다듬는다 */
export function keyStrokeReaction(presses: number): StrokeReaction {
  const count = Number.isFinite(presses) && presses > 0 ? Math.floor(presses) : 0
  const distance = Math.max(0, count - 1) * KEY_STROKE_STEP
  const level = levelFor(distance)
  return { kind: level === 0 ? 'tap' : 'stroke', part: 'head', level, distance }
}

/** 쓰다듬기 단계마다 동료의 영어 한 마디 — 머리와 몸이 다르다 */
export const STROKE_PHRASES: Record<StrokePart, Record<StrokeLevel, Phrase>> = {
  head: {
    1: { en: 'Mmm, nice.', ko: '음, 좋다.' },
    2: { en: 'I love you!', ko: '사랑해!' },
    3: { en: 'Wheee!', ko: '야호, 데굴데굴!' },
  },
  body: {
    1: { en: 'That tickles!', ko: '간지러워!' },
    2: { en: 'Hee hee!', ko: '히히!' },
    3: { en: 'Roll over!', ko: '뒹굴뒹굴!' },
  },
}

// ── 혼자 사는 동료(조용할 때 자발 행동) ─────────────────────────
// 8~12초 동안 아무도 만지지 않으면 동료가 혼자 무언가를 한다: 가진 장난감 꺼내 놀기 → 배운 재주 혼자 연습 → 영어 혼잣말 한 줄.
// 차례 번호(turn)로만 정한다(무작위 없음). 가진 장난감·배운 재주가 없으면 그 차례는 다음 종류로 넘어간다. 성장·금화에 산입하지 않는다.

export type IdleKind = 'toy' | 'trick' | 'talk'

export interface IdleAct {
  kind: IdleKind
  /** kind = toy: 꺼내 노는 장난감 */
  toy?: ToyId
  /** kind = trick: 혼자 연습하는 재주 동작 */
  action?: PetAction
  phrase: Phrase
}

/** 조용히 기다리는 시간: 8초 · 10초 · 12초를 차례로 */
export const IDLE_MIN_MS = 8_000
export const IDLE_MAX_MS = 12_000
/** 자발 행동 한 번 길이(밀리초) */
export const IDLE_ACT_MS = 2_600

const IDLE_KINDS: readonly IdleKind[] = ['toy', 'trick', 'talk']

/** 혼잣말(쉬운 낱말 · 짧은 문장) */
export const IDLE_TALK: readonly Phrase[] = [
  { en: 'What a nice day!', ko: '정말 좋은 날이야!' },
  { en: 'I am so happy.', ko: '나는 정말 행복해.' },
  { en: 'La la la, I can sing!', ko: '랄랄라, 나 노래할 수 있어!' },
  { en: 'Where is my friend?', ko: '내 친구는 어디 있지?' },
  { en: 'I want to play.', ko: '놀고 싶다.' },
]

const safeTurn = (turn: number) => (Number.isInteger(turn) && turn >= 0 ? turn : 0)

/** turn 번째(0부터) 자발 행동까지 기다리는 시간 — 8 · 10 · 12초 */
export function idleDelay(turn: number): number {
  return IDLE_MIN_MS + (safeTurn(turn) % 3) * ((IDLE_MAX_MS - IDLE_MIN_MS) / 2)
}

/**
 * turn 번째 자발 행동. owned = 가진 장난감, tricks = 배운 재주(commandsFor 결과).
 * 종류는 장난감 → 재주 → 혼잣말 순으로 돌고, 같은 종류 안에서는 turn/3 번째 것을 고른다. 없는 종류는 건너뛴다(혼잣말은 늘 있다).
 */
export function idleAct(turn: number, owned: Iterable<CareId>, tricks: readonly PetCommand[]): IdleAct {
  const safe = safeTurn(turn)
  const have = new Set<CareId>(owned ?? [])
  const toys = (Object.keys(TOY_GAMES) as ToyId[]).filter(id => have.has(id))
  const known = Array.isArray(tricks) ? tricks.filter(trick => trick && trick.action in COMMAND_WORDS) : []
  const round = Math.floor(safe / IDLE_KINDS.length)
  for (let step = 0; step < IDLE_KINDS.length; step++) {
    const kind = IDLE_KINDS[(safe + step) % IDLE_KINDS.length]
    if (kind === 'toy' && toys.length > 0) {
      const toy = toys[round % toys.length]
      return { kind, toy, phrase: TOY_GAMES[toy].cheer }
    }
    if (kind === 'trick' && known.length > 0) {
      const trick = known[round % known.length]
      return { kind, action: trick.action, phrase: { en: trick.en, ko: `혼자 연습 중 — ${trick.ko}` } }
    }
    if (kind === 'talk') break
  }
  return { kind: 'talk', phrase: IDLE_TALK[round % IDLE_TALK.length] }
}
