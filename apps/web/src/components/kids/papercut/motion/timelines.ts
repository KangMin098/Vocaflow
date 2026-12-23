// apps/web/src/components/kids/papercut/motion/timelines.ts
// 연출 시간표 자료(정본 §8.2 시퀀서) — 재생기(TimelinePlayer)가 밖에서 넘긴 시계로 돌린다. CSS 지연값과 같은 수치를 쓴다(paper-reward.css).
import { ISLAND_OPEN_LIMIT_S, REWARD_LIMIT_S, type Timeline } from './core'

/** 하루 마침: 책 덮임 → 도장 쿵 → 별 셋 */
export const REWARD_COMPLETE: Timeline = {
  id: 'reward-complete', length: 2.5, skippable: true,
  cues: [
    { at: 0.3, id: 'book-open-out', dur: 0.6 },
    { at: 0.65, id: 'book-close', dur: 0.55, sound: 'paper-flap' },
    { at: 1.3, id: 'stamp', dur: 0.36 },
    { at: 1.5, id: 'thud', dur: 0.14, sound: 'stamp' },
    { at: 1.5, id: 'star-0', dur: 0.8, sound: 'star' },
    { at: 1.6, id: 'star-1', dur: 0.8 },
    { at: 1.7, id: 'star-2', dur: 0.8 },
    { at: 2.5, id: 'final:rest' },
  ],
}

/** 섬 열림: 구름 걷힘 → 햇빛 → 섬 친구 손 흔듦 */
export const ISLAND_OPEN: Timeline = {
  id: 'island-open', length: 5, skippable: true,
  cues: [
    { at: 0, id: 'clouds-part', dur: 1.6, sound: 'paper-swish' },
    { at: 1.4, id: 'sunlight', dur: 1.2 },
    { at: 2.4, id: 'friend-wave', dur: 1.6, sound: 'open' },
    { at: 4.6, id: 'final:open' },
  ],
}

/** 듣고 고르기 맞음(1.5초): 낱말 꼬리표 움직임 → 오린 글자 → 발자국 */
export const CHOOSE_CORRECT: Timeline = {
  id: 'choose-correct', length: 1.5, skippable: true,
  cues: [
    { at: 0, id: 'word-motion', dur: 0.9 },
    { at: 0.6, id: 'letters', dur: 0.8 },
    { at: 1.4, id: 'final:footprint' },
  ],
}

/** 듣고 고르기 틀림(0.6초): 접힘 → 갸웃 → 다시 들림 */
export const CHOOSE_WRONG: Timeline = {
  id: 'choose-wrong', length: 0.6, skippable: false,
  cues: [{ at: 0, id: 'fold', dur: 0.3, sound: 'paper-swish' }, { at: 0.1, id: 'pip-tilt', dur: 0.5 }, { at: 0.5, id: 'replay' }],
}

export const TIMELINES = [REWARD_COMPLETE, ISLAND_OPEN, CHOOSE_CORRECT, CHOOSE_WRONG]
export const LIMITS = { reward: REWARD_LIMIT_S, islandOpen: ISLAND_OPEN_LIMIT_S }
