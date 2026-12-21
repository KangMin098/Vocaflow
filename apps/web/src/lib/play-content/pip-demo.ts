// apps/web/src/lib/play-content/pip-demo.ts
// 핍이 먼저 해 보이는 시범(2차 지시 §1.1): 활동 종류마다 2~3초 — 핍의 손이 누를 곳으로 가서 한 번 눌러 보이고 물러난다.
// 아이가 그 종류를 처음 세 번 만날 때만 보인다(횟수는 기기 보관 lib/play-device/pip-demo-seen.ts).
// 시범은 겹침 층의 그림일 뿐이다 — 실제 단추를 누르지 않으므로 응답·기억 기록에 들어가지 않는다.
//
// 정답을 알려 주지 않는다(첫 응답 판정 보호): 고르는 활동은 「소리 단추를 누르고 → 고를 그림들을 쓸어 보이기」로 보여 주고,
// 특정 보기를 눌러 보이지 않는다. 읽기 활동(read-*·라임·다른 하나)은 소리 듣기가 도움으로 기록되므로 고를 자리만 쓸어 보인다.
// 노출 활동(그림 카드·챈트·그림책·따라 말하기)만 실제 누를 첫 자리를 눌러 보인다.

import type { KidsActivity } from '@/components/kids/contracts'

type Kind = KidsActivity['kind']

/** tap = 한 자리를 눌러 보이기 · sweep = 누른 채 자리 위를 쓸어 보이기(고를 곳 전체 · 따라 그리기). */
export type PipDemoAction = 'tap' | 'sweep'
/** target 은 활동 무대 안에서 찾는 CSS 선택자. 못 찾으면 FALLBACK(활동 판 전체)을 쓴다. */
export interface PipDemoStep { target: string; action: PipDemoAction }
export interface PipDemo { kind: Kind; steps: readonly PipDemoStep[]; durationMs: number }

/** 처음 세 번만 보인다. */
export const PIP_DEMO_TIMES = 3
/** 대상 자리를 못 찾을 때 — 활동 판. */
export const PIP_DEMO_FALLBACK = '.kids-activity-board'
/** 한 자리 시범과 두 자리 시범의 길이(2~3초). */
export const PIP_DEMO_ONE_STEP_MS = 2200
export const PIP_DEMO_TWO_STEP_MS = 2800
/** 손이 물러나며 사라지는 시간(시범 길이 뒤). */
export const PIP_DEMO_EXIT_MS = 400

const PROMPT = '.kids-prompt'
const tap = (target: string): PipDemoStep => ({ target, action: 'tap' })
const sweep = (target: string): PipDemoStep => ({ target, action: 'sweep' })
const listenThenChoose = (area: string) => [tap(PROMPT), sweep(area)] as const

/**
 * 발행 코스(섬 1 · 섬 2)에 쓰이는 활동 종류 23가지. 섬 1 은 앞 15가지(listen … listen-color).
 * 실제 목록은 시험이 번들 데이터에서 읽어 이 표와 맞춘다.
 */
const STEPS: Partial<Record<Kind, readonly PipDemoStep[]>> = {
  // 섬 1
  listen: listenThenChoose('.kids-choices'),
  trace: [sweep('.kids-trace-pad')],
  initial: listenThenChoose('.kids-choices'),
  repeat: [tap('.kids-picture'), tap('.kids-record')],
  book: [tap('.kids-book-hotspot')],
  'picture-card': [tap('.play-exposure-cards .kids-answer')],
  'listen-find': listenThenChoose('.play-search-world'),
  chant: [tap('.play-exposure-cards .kids-answer')],
  'sound-compare': [tap('.play-sound-pair .kids-button'), sweep('.kids-choices')],
  'listen-move': listenThenChoose('.play-delivery-scene'),
  'listen-order': [tap('.play-sound-sequence .kids-button'), sweep('.kids-choices')],
  'picture-match': listenThenChoose('.kids-choices'),
  'word-find': listenThenChoose('.kids-choices'),
  'word-bingo': listenThenChoose('.play-bingo-grid'),
  'listen-color': listenThenChoose('.play-paint-tray'),
  // 섬 2 에 더해지는 종류
  'case-match': listenThenChoose('.kids-choices'),
  final: listenThenChoose('.kids-choices'),
  'missing-letter': listenThenChoose('.kids-choices'),
  'letter-tiles': listenThenChoose('.kids-tiles'),
  'read-pick': [sweep('.kids-choices')],
  'rhyme-match': [sweep('.kids-choices')],
  'read-match': [sweep('.kids-choices')],
  'odd-one-out': [sweep('.kids-choices')],
}

/** 이 활동 종류의 시범(없으면 null). */
export function pipDemoOf(kind: Kind): PipDemo | null {
  const steps = STEPS[kind]
  if (!steps?.length) return null
  return { kind, steps, durationMs: steps.length > 1 ? PIP_DEMO_TWO_STEP_MS : PIP_DEMO_ONE_STEP_MS }
}

/** 시범을 정의한 활동 종류 목록. */
export function pipDemoKinds(): Kind[] {
  return Object.keys(STEPS) as Kind[]
}

/**
 * 시범을 보일지. seenCount 는 이 기기에서 그 종류의 시범을 본 횟수, null 은 기기 보관을 읽을 수 없음 — 그때는 보여 준다.
 * 0·1·2 → 보임, 3 이상 → 안 보임. 숫자가 아니면(NaN) 보여 준다.
 */
export function shouldShowDemo(kind: Kind, seenCount: number | null): boolean {
  if (!pipDemoOf(kind)) return false
  if (seenCount === null) return true
  return !(seenCount >= PIP_DEMO_TIMES)
}

/**
 * 활동을 열 때 아이가 받는 첫 도움: 영어 소리(startCueSrc 결과)와 시범. 둘 다 없으면 「소리 0 · 시범 0」이다.
 * cueSrc 는 KidsApp 이 시작 때 트는 소리(영어 한마디 녹음 또는 목표 영어 소리).
 */
export function startSupport(kind: Kind, seenCount: number | null, cueSrc: string | null): { sound: boolean; demo: boolean } {
  return { sound: !!cueSrc, demo: shouldShowDemo(kind, seenCount) }
}

export interface PipDemoRect { left: number; top: number; width: number; height: number }
export interface PipDemoPoint { x: number; y: number }
/** 손의 한 순간: at(ms)에 (x,y)로 옮겨 가고, pressed 면 눌러 보이며, shown 이 거짓이면 사라진다. */
export interface PipDemoFrame { at: number; x: number; y: number; pressed: boolean; shown: boolean }

/**
 * 손의 움직임 표(순수). 출발점(핍 자리)에서 나와 단계마다 자리로 가서 누르고(쓸기면 누른 채 옮기고) 떼며,
 * durationMs 에 출발점으로 물러나 사라진다. 마지막 프레임 at = durationMs.
 */
export function pipDemoFrames(steps: readonly { rect: PipDemoRect; action: PipDemoAction }[], durationMs: number, origin: PipDemoPoint): PipDemoFrame[] {
  const frames: PipDemoFrame[] = [{ at: 0, x: origin.x, y: origin.y, pressed: false, shown: false }]
  if (!steps.length) return [...frames, { at: durationMs, x: origin.x, y: origin.y, pressed: false, shown: false }]
  const slot = durationMs / (steps.length + 0.25)
  steps.forEach(({ rect, action }, index) => {
    const start = Math.round(index * slot) + (index === 0 ? 1 : 0)
    const cy = rect.top + rect.height / 2
    const from = action === 'sweep' ? { x: rect.left + rect.width * 0.25, y: cy } : { x: rect.left + rect.width / 2, y: cy }
    const to = action === 'sweep' ? { x: rect.left + rect.width * 0.75, y: cy } : from
    frames.push({ at: start, ...from, pressed: false, shown: true })
    frames.push({ at: start + Math.round(slot * 0.45), ...from, pressed: true, shown: true })
    if (action === 'sweep') frames.push({ at: start + Math.round(slot * 0.6), ...to, pressed: true, shown: true })
    frames.push({ at: start + Math.round(slot * 0.85), ...to, pressed: false, shown: true })
  })
  frames.push({ at: durationMs, x: origin.x, y: origin.y, pressed: false, shown: false })
  return frames
}
