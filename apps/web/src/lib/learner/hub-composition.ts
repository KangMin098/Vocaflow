// apps/web/src/lib/learner/hub-composition.ts
//
// 오늘(/hub) 구간별 구성 — 순수 모델(segment-design 3막 G · L). DB·시계·브라우저를 읽지 않는다.
//
//   · 미취학 = 큰 카드 셋(소리 · 그림 낱말 · 한 줄 책)만
//   · 초등   = 오늘 할 것 셋 + 읽을 책 한 권
//   · 중등·고등 = 기존 오늘 + 칸 사다리 띠 「다음 칸까지」(진단된 칸이 있을 때만)
//   · 일반   = 목적 트랙 입구를 먼저, 그 아래 기존 오늘
//   · 구간 모름 = 기존 오늘 그대로
// 구간은 상한이 아니다 — 칸이 구간의 흔한 범위를 넘으면 다음 구간 화면을 「한 번 묻는다」(L). 강제하지 않는다.
// 없는 화면·자산은 있는 것처럼 꾸미지 않는다 — 카드는 `ready:false` 면 「준비 중」을 적는다.

import { bandById, nextBand } from '@/lib/curriculum/bands'

import { AUDIENCE_BANDS, type AudienceBand } from './audience'

export type HubMode = 'preschool' | 'elementary' | 'ladder' | 'track' | 'default'

export interface HubCard {
  key: 'sound' | 'picture_word' | 'line_book' | 'phonics' | 'word_cards' | 'sound_play'
  title: string
  /** 한 줄 — 지금 할 행동 */
  action: string
  /** 화면이 없으면 null(카드는 눌리지 않는다) */
  href: string | null
  /** 화면·자산이 실제로 있는가 — false 면 「준비 중」 */
  ready: boolean
}

export interface HubComposition {
  mode: HubMode
  /** 기존 오늘 화면을 그리는가 */
  showExisting: boolean
  /** 기존 오늘 위에 놓을 카드(미취학 셋 · 초등 셋) */
  cards: HubCard[]
  /** 초등 — 읽을 책 한 권 자리 */
  showBook: boolean
  /** 중등·고등 — 사다리 띠 */
  showLadder: boolean
  /** 일반 — 목적 트랙 입구 */
  showTrack: boolean
}

/**
 * 과정 화면이 실제로 열렸는가 — 다른 갈래(H·I·K)가 본체를 넣으면 여기서 true 로 바꾼다.
 * 지금 `/play` · `/phonics` · `/track` 은 「준비 중」 안내 화면이다.
 */
export const COURSE_READY: Readonly<Record<'/play' | '/phonics' | '/track', boolean>> = {
  '/play': true,
  '/phonics': true,
  '/track': true,
}

export interface CompositionInput {
  band: AudienceBand | null
  diagnosed: boolean
  vLevel: number | null
  /** 미취학 한 줄 책 — 이 구간 서가에서 읽히는 책이 있으면 그 주소 */
  kidsBookHref?: string | null
  ready?: Partial<Record<keyof typeof COURSE_READY, boolean>>
}

export function asAudienceBand(v: unknown): AudienceBand | null {
  return typeof v === 'string' && (AUDIENCE_BANDS as readonly string[]).includes(v) ? (v as AudienceBand) : null
}

function readyOf(input: CompositionInput, route: keyof typeof COURSE_READY): boolean {
  return input.ready?.[route] ?? COURSE_READY[route]
}

export function preschoolCards(input: CompositionInput): HubCard[] {
  const play = readyOf(input, '/play')
  const book = input.kidsBookHref ?? null
  return [
    { key: 'sound', title: '소리', action: '듣고 짚어요', href: '/play', ready: play },
    { key: 'picture_word', title: '그림 낱말', action: '그림과 낱말을 짝지어요', href: '/play', ready: play },
    { key: 'line_book', title: '한 줄 책', action: '한 줄씩 따라 읽어요', href: book, ready: book !== null },
  ]
}

export function elementaryCards(input: CompositionInput): HubCard[] {
  return [
    { key: 'phonics', title: '파닉스', action: '소리 규칙 하나', href: '/phonics', ready: readyOf(input, '/phonics') },
    { key: 'word_cards', title: '낱말 카드', action: '담은 낱말 다시 보기', href: '/flashcard', ready: true },
    { key: 'sound_play', title: '소리 놀이', action: '듣고 짚기', href: '/play', ready: readyOf(input, '/play') },
  ]
}

export function composeHub(input: CompositionInput): HubComposition {
  const base: HubComposition = {
    mode: 'default',
    showExisting: true,
    cards: [],
    showBook: false,
    showLadder: false,
    showTrack: false,
  }
  switch (input.band) {
    case 'preschool':
      return { ...base, mode: 'preschool', showExisting: false, cards: preschoolCards(input) }
    case 'elementary':
      return { ...base, mode: 'elementary', showExisting: false, cards: elementaryCards(input), showBook: true }
    case 'middle':
    case 'high':
      // 근거 데이터(진단된 칸)가 없으면 띠를 그리지 않는다 — 기존 오늘만.
      return input.diagnosed && normLevel(input.vLevel) !== null ? { ...base, mode: 'ladder', showLadder: true } : base
    case 'general':
      return { ...base, mode: 'track', showTrack: true }
    default:
      return base
  }
}

function normLevel(v: number | null): number | null {
  if (v == null || !Number.isFinite(v)) return null
  return Math.max(0, Math.min(11, Math.trunc(v)))
}

export interface LadderStrip {
  current: number
  /** 다음 칸 — V11 이면 null */
  next: number | null
  /** 지나온 칸(현재 포함) */
  passed: number[]
}

/** 「다음 칸까지」 띠 — 진단된 칸이 없으면 null(지어낸 위치를 찍지 않는다). */
export function ladderStrip(vLevel: number | null, diagnosed: boolean, passed: readonly number[] = []): LadderStrip | null {
  const cur = diagnosed ? normLevel(vLevel) : null
  if (cur === null) return null
  const set = new Set<number>(passed.filter((l) => Number.isInteger(l) && l >= 0 && l <= cur))
  set.add(cur)
  return { current: cur, next: cur < 11 ? cur + 1 : null, passed: [...set].sort((a, b) => a - b) }
}

// ── L 구간 전환 ─────────────────────────────────────────────────────────

export interface BandTransition {
  from: AudienceBand
  to: AudienceBand
  level: number
  /** 저장 키 — 같은 구간·같은 제안은 한 번만 묻는다 */
  dismissKey: string
}

/**
 * 칸이 구간의 흔한 범위(typical.max)를 넘었으면 다음 구간을 제안한다.
 * 진단 전 · 구간 모름 · 일반(흔한 범위 없음) · 다음 구간 없음이면 null.
 */
export function bandTransition(band: AudienceBand | null, vLevel: number | null, diagnosed: boolean): BandTransition | null {
  if (!band || !diagnosed) return null
  const level = normLevel(vLevel)
  if (level === null) return null
  const def = bandById(band)
  if (!def?.typical || level <= def.typical.max) return null
  const next = nextBand(band)
  if (!next) return null
  return { from: band, to: next.band, level, dismissKey: bandTransitionDismissKey(band, next.band) }
}

export function bandTransitionDismissKey(from: AudienceBand, to: AudienceBand): string {
  return `vf:hub:band-transition:${from}>${to}`
}

/** 사용자별 저장 키 — 같은 브라우저의 다른 계정과 섞이지 않게 사용자 id 를 붙인다. */
export function userDismissKey(key: string, userId: string): string {
  return `${key}:${userId}`
}

/** 서버 액션 입력 — `{ to }` 만 받는다(사용자 id 는 받지 않는다). */
export function parseBandChange(raw: unknown): { to: AudienceBand } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const to = asAudienceBand((raw as Record<string, unknown>)['to'])
  return to ? { to } : null
}
