// apps/web/src/lib/play-content/sfx.ts

/**
 * everyEn Play 효과음 — 녹음과 합성을 섞은 AAC를 우선하고 준비 전에는 Web Audio로 보완한다.
 */
export const PLAY_SFX_KEY = 'everyen-play-sfx'

export type SfxName =
  | 'tap' | 'correct' | 'retry' | 'hint' | 'combo' | 'combo-hot' | 'start' | 'half' | 'last'
  | 'burst' | 'best' | 'star' | 'finish' | 'again' | 'open' | 'stamp' | 'mail' | 'gift' | 'flip'
  | 'water' | 'sun' | 'feed' | 'rustle' | 'grow' | 'chirp' | 'hatch' | 'roar' | 'chime' | 'page' | 'swish' | 'evolve'
  | 'wear-1' | 'wear-2' | 'wear-3' | 'wear-4' | 'unwear'
  | 'voice-sera' | 'voice-jun' | 'voice-mina' | 'voice-doha' | 'voice-ara' | 'voice-rio' | 'coin'
  | 'lift' | 'drop' | 'back' | 'ink'
  | 'paper-swish' | 'paper-tick' | 'paper-flap'

/** noise: 음 대신 대역 통과 잡음(f = 중심 주파수) — 종이·바람·쿵 같은 질감 층 */
/**
 * detune: 센트 단위 고정 어긋남 · vib: 주파수 LFO(rate Hz, depth 센트) · harm: 겹칠 배음 비(2 = 옥타브, 1.5 = 완전5도)와 상대 음량
 * env: ADSR(a·dcy 초, 유지 레벨 s 는 peak 대비 비율) — 해제는 음 끝까지의 남은 구간이라 at+d 를 넘지 않는다.
 */
export type Note = {
  f: number; at: number; d: number; wave?: OscillatorType; g?: number; slide?: number; noise?: boolean
  detune?: number; vib?: { rate: number; depth: number }; harm?: { ratio: number; g: number }
  env?: { a: number; dcy: number; s: number }
}

/** 축하음에 겹치는 화음 반짝임: 장3화음(근음·장3도·완전5도)을 고음에서 살짝 떨며 엇갈려 울린다 */
function shimmer(root: number, at: number, d: number, g = 0.025): Note[] {
  return [1, 1.26, 1.5].map((ratio, i) => ({ f: root * ratio, at: at + i * 0.02, d: d - i * 0.02, g, vib: { rate: 7 + i, depth: 12 }, env: { a: 0.01, dcy: 0.06, s: 0.6 } }))
}

// 음 높이(Hz): C5 523 · D5 587 · E5 659 · G5 784 · A5 880 · C6 1047 · E6 1319 · G6 1568
export const SFX: Record<SfxName, Note[]> = {
  tap: [{ f: 520, at: 0, d: 0.075, slide: 330, g: 0.065, harm: { ratio: 2.57, g: 0.22 } }, { f: 1450, at: 0, d: 0.026, noise: true, g: 0.04 }],
  correct: [{ f: 392, at: 0, d: 0.15, harm: { ratio: 3.93, g: 0.16 } }, { f: 523, at: 0.094, d: 0.24 }, { f: 1047, at: 0.108, d: 0.16, g: 0.018 }],
  // 다시 해 보기: 벌주는 버저 대신 낮고 부드러운 나무 두 번 두드림(같은 음 반복 = 「한 번 더」), 하강·불협 없음
  retry: [{ f: 392, at: 0, d: 0.07, wave: 'triangle', g: 0.05, env: { a: 0.003, dcy: 0.03, s: 0.3 } }, { f: 392, at: 0.11, d: 0.09, wave: 'triangle', g: 0.04, env: { a: 0.003, dcy: 0.04, s: 0.3 } }, { f: 900, at: 0, d: 0.03, noise: true, g: 0.02 }],
  hint: [{ f: 1568, at: 0, d: 0.08, g: 0.05 }, { f: 1319, at: 0.07, d: 0.08, g: 0.05 }, { f: 1568, at: 0.14, d: 0.1, g: 0.05 }],
  combo: [{ f: 659, at: 0, d: 0.08 }, { f: 880, at: 0.07, d: 0.08 }, { f: 1319, at: 0.14, d: 0.14 }],
  'combo-hot': [{ f: 784, at: 0, d: 0.07 }, { f: 1047, at: 0.06, d: 0.07 }, { f: 1319, at: 0.12, d: 0.07 }, { f: 1568, at: 0.18, d: 0.2 }],
  start: [{ f: 523, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.18 }],
  half: [{ f: 659, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.1 }, { f: 1047, at: 0.2, d: 0.16 }],
  last: [{ f: 784, at: 0, d: 0.08 }, { f: 784, at: 0.1, d: 0.08 }, { f: 1047, at: 0.2, d: 0.2 }],
  burst: [{ f: 1200, at: 0, d: 0.12, wave: 'square', g: 0.025, slide: 2400 }, { f: 1568, at: 0.1, d: 0.1, g: 0.04 }, { f: 6000, at: 0, d: 0.18, noise: true, g: 0.035 }],
  best: [{ f: 523, at: 0, d: 0.12 }, { f: 659, at: 0.12, d: 0.12 }, { f: 784, at: 0.24, d: 0.12 }, { f: 1047, at: 0.36, d: 0.3 }],
  star: [{ f: 1319, at: 0, d: 0.12, g: 0.05 }],
  finish: [{ f: 523, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.1 }, { f: 1047, at: 0.2, d: 0.1 }, { f: 1319, at: 0.3, d: 0.1 }, { f: 1568, at: 0.4, d: 0.24 }],
  again: [{ f: 523, at: 0, d: 0.14, wave: 'triangle', slide: 1047 }],
  open: [{ f: 659, at: 0, d: 0.08, wave: 'triangle', g: 0.05 }, { f: 988, at: 0.06, d: 0.1, wave: 'triangle', g: 0.05 }],
  // 도장: 낮은 쿵 + 종이 바스락 + 짧은 확인음
  stamp: [{ f: 220, at: 0, d: 0.1, wave: 'triangle', g: 0.09, slide: 140 }, { f: 2600, at: 0.02, d: 0.05, wave: 'square', g: 0.01, slide: 1500 }, { f: 1047, at: 0.14, d: 0.1, g: 0.04 }, { f: 300, at: 0, d: 0.09, noise: true, g: 0.08 }],
  mail: [{ f: 1047, at: 0, d: 0.08, g: 0.05 }, { f: 1319, at: 0.08, d: 0.14, g: 0.05 }],
  gift: [{ f: 784, at: 0, d: 0.08 }, { f: 988, at: 0.08, d: 0.08 }, { f: 1175, at: 0.16, d: 0.08 }, { f: 1568, at: 0.24, d: 0.26 }, { f: 2500, at: 0, d: 0.1, noise: true, g: 0.04 }, ...shimmer(1568, 0.3, 0.3)],
  flip: [{ f: 600, at: 0, d: 0.06, wave: 'triangle', g: 0.04, slide: 900 }],
  // 나무 돌보기: 물(졸졸 내려가는 방울) · 햇빛(올라가는 반짝임) · 영양제(보글보글) · 흔들기(사각) · 성장(상승 팡파르)
  water: [{ f: 1319, at: 0, d: 0.07, g: 0.04, slide: 988 }, { f: 1175, at: 0.09, d: 0.07, g: 0.04, slide: 880 }, { f: 1047, at: 0.18, d: 0.07, g: 0.04, slide: 784 }, { f: 1319, at: 0.3, d: 0.07, g: 0.04, slide: 988 }, { f: 988, at: 0.4, d: 0.12, g: 0.04, slide: 659 }],
  sun: [{ f: 784, at: 0, d: 0.3, wave: 'triangle', g: 0.04, slide: 1568 }, { f: 1568, at: 0.25, d: 0.12, g: 0.03 }, { f: 2093, at: 0.36, d: 0.2, g: 0.03 }],
  feed: [{ f: 523, at: 0, d: 0.05, g: 0.05, slide: 784 }, { f: 659, at: 0.08, d: 0.05, g: 0.05, slide: 988 }, { f: 784, at: 0.16, d: 0.05, g: 0.05, slide: 1175 }, { f: 1047, at: 0.26, d: 0.18, g: 0.05 }],
  rustle: [{ f: 2400, at: 0, d: 0.05, wave: 'square', g: 0.012, slide: 1800 }, { f: 2200, at: 0.06, d: 0.05, wave: 'square', g: 0.012, slide: 1600 }],
  grow: [{ f: 392, at: 0, d: 0.12 }, { f: 523, at: 0.12, d: 0.12 }, { f: 659, at: 0.24, d: 0.12 }, { f: 784, at: 0.36, d: 0.12 }, { f: 1047, at: 0.48, d: 0.22 }],
  chirp: [{ f: 1320, at: 0, d: 0.08, slide: 1760 }, { f: 1560, at: 0.1, d: 0.1, slide: 2100 }],
  hatch: [{ f: 900, at: 0, d: 0.04, wave: 'square', g: 0.02 }, { f: 700, at: 0.08, d: 0.04, wave: 'square', g: 0.02 }, { f: 523, at: 0.2, d: 0.12 }, { f: 784, at: 0.32, d: 0.14 }, { f: 1047, at: 0.46, d: 0.2 }],
  roar: [{ f: 220, at: 0, d: 0.3, wave: 'sawtooth', g: 0.05, slide: 330 }, { f: 440, at: 0.25, d: 0.3, wave: 'triangle', slide: 660 }],
  chime: [{ f: 1568, at: 0, d: 0.18, wave: 'sine' }, { f: 2093, at: 0.12, d: 0.24, wave: 'sine' }],
  page: [{ f: 3000, at: 0, d: 0.06, wave: 'square', g: 0.01, slide: 1200 }, { f: 880, at: 0.1, d: 0.14 }, { f: 3500, at: 0, d: 0.12, noise: true, g: 0.04 }],
  // 진화 징글: 아르페지오(C·E·G·C)를 화음으로 쌓아 올린 뒤 높은 C 장3화음으로 맺는다(0.7초 안)
  evolve: [{ f: 523, at: 0, d: 0.12 }, { f: 659, at: 0.08, d: 0.12 }, { f: 784, at: 0.16, d: 0.12 }, { f: 1047, at: 0.24, d: 0.14 }, { f: 1319, at: 0.32, d: 0.14 }, { f: 1047, at: 0.44, d: 0.26, g: 0.05 }, { f: 1319, at: 0.44, d: 0.26, g: 0.04 }, { f: 1568, at: 0.44, d: 0.26, g: 0.04 }, ...shimmer(2093, 0.46, 0.22)],
  swish: [{ f: 600, at: 0, d: 0.16, wave: 'triangle', slide: 1800 }, { f: 1320, at: 0.16, d: 0.12 }],
  // 착용: 등급이 오를수록 음이 늘고 높아진다(보통 톡 → 레어 반짝 → 빛나는 아르페지오 → 전설 화음)
  'wear-1': [{ f: 659, at: 0, d: 0.06, wave: 'triangle', g: 0.05, slide: 988 }],
  'wear-2': [{ f: 784, at: 0, d: 0.06, g: 0.05 }, { f: 1319, at: 0.06, d: 0.14, g: 0.05 }],
  'wear-3': [{ f: 784, at: 0, d: 0.07 }, { f: 988, at: 0.07, d: 0.07 }, { f: 1319, at: 0.14, d: 0.07 }, { f: 1568, at: 0.21, d: 0.2 }],
  'wear-4': [{ f: 1047, at: 0, d: 0.07 }, { f: 1319, at: 0.06, d: 0.07 }, { f: 1568, at: 0.12, d: 0.07 }, { f: 2093, at: 0.18, d: 0.08 }, { f: 1319, at: 0.3, d: 0.36, g: 0.04 }, { f: 1568, at: 0.3, d: 0.36, g: 0.04 }, { f: 2093, at: 0.3, d: 0.36, g: 0.035 }],
  unwear: [{ f: 880, at: 0, d: 0.08, wave: 'triangle', g: 0.04, slide: 523 }],
  // 파트너 목소리: 사람마다 고유 리듬·음역(세라 밝은 상행 · 준 힘찬 도약 · 미나 통통 튀는 고음 · 도하 장난스러운 미끄럼 · 아라 따뜻한 중음 · 리오 기계음 섞인 또박또박)
  // 세라(고학년 여): 사인 · 중고음 · 느린 비브라토, 매끄럽게 오르는 선율
  'voice-sera': [{ f: 659, at: 0, d: 0.1, vib: { rate: 4.5, depth: 14 }, harm: { ratio: 2, g: 0.2 }, env: { a: 0.02, dcy: 0.05, s: 0.7 } }, { f: 784, at: 0.1, d: 0.1, vib: { rate: 4.5, depth: 14 }, harm: { ratio: 2, g: 0.2 }, env: { a: 0.02, dcy: 0.05, s: 0.7 } }, { f: 988, at: 0.2, d: 0.2, vib: { rate: 4.5, depth: 18 }, harm: { ratio: 2, g: 0.2 }, env: { a: 0.02, dcy: 0.08, s: 0.7 } }],
  // 준(고학년 남): 삼각파 · 가장 낮은 음역 · 비브라토 거의 없음, 힘찬 옥타브 도약
  'voice-jun': [{ f: 196, at: 0, d: 0.1, wave: 'triangle', g: 0.09, vib: { rate: 3, depth: 4 }, harm: { ratio: 1.5, g: 0.3 }, env: { a: 0.01, dcy: 0.04, s: 0.8 } }, { f: 392, at: 0.11, d: 0.18, wave: 'triangle', g: 0.08, vib: { rate: 3, depth: 4 }, harm: { ratio: 1.5, g: 0.3 }, env: { a: 0.01, dcy: 0.06, s: 0.8 } }],
  // 미나(저학년 여): 사인 · 가장 높은 음역 · 빠른 비브라토, 통통 튀는 오르내림
  'voice-mina': [{ f: 1319, at: 0, d: 0.06, g: 0.05, vib: { rate: 9, depth: 30 }, env: { a: 0.005, dcy: 0.02, s: 0.5 } }, { f: 1760, at: 0.07, d: 0.06, g: 0.05, vib: { rate: 9, depth: 30 }, env: { a: 0.005, dcy: 0.02, s: 0.5 } }, { f: 1319, at: 0.14, d: 0.06, g: 0.05, vib: { rate: 9, depth: 30 }, env: { a: 0.005, dcy: 0.02, s: 0.5 } }, { f: 2093, at: 0.21, d: 0.12, g: 0.05, vib: { rate: 10, depth: 35 }, env: { a: 0.005, dcy: 0.03, s: 0.5 } }],
  // 도하(저학년 남): 톱니파(얇게) · 중음 · 빠른 비브라토, 장난스러운 미끄럼 위아래
  'voice-doha': [{ f: 440, at: 0, d: 0.12, wave: 'sawtooth', g: 0.03, slide: 740, vib: { rate: 8, depth: 25 }, env: { a: 0.008, dcy: 0.03, s: 0.6 } }, { f: 880, at: 0.14, d: 0.12, wave: 'sawtooth', g: 0.03, slide: 587, vib: { rate: 8, depth: 25 }, env: { a: 0.008, dcy: 0.03, s: 0.6 } }],
  // 아라(고학년 여): 삼각파 · 중저음 · 느리고 깊은 비브라토, 따뜻하게 내려앉는 선율
  'voice-ara': [{ f: 523, at: 0, d: 0.14, wave: 'triangle', vib: { rate: 5, depth: 10 }, harm: { ratio: 1.5, g: 0.25 }, env: { a: 0.03, dcy: 0.05, s: 0.75 } }, { f: 659, at: 0.12, d: 0.12, wave: 'triangle', vib: { rate: 5, depth: 10 }, harm: { ratio: 1.5, g: 0.25 }, env: { a: 0.03, dcy: 0.05, s: 0.75 } }, { f: 587, at: 0.24, d: 0.22, wave: 'triangle', vib: { rate: 5, depth: 14 }, harm: { ratio: 1.5, g: 0.25 }, env: { a: 0.03, dcy: 0.08, s: 0.75 } }],
  // 리오(저학년 남): 사각파 · 중고음 · 비브라토 없이 살짝 어긋난 또박또박 기계음
  'voice-rio': [{ f: 988, at: 0, d: 0.05, wave: 'square', g: 0.02, detune: 8, env: { a: 0.003, dcy: 0.01, s: 0.9 } }, { f: 1175, at: 0.07, d: 0.05, wave: 'square', g: 0.02, detune: 8, env: { a: 0.003, dcy: 0.01, s: 0.9 } }, { f: 1319, at: 0.14, d: 0.05, wave: 'square', g: 0.02, detune: 8, env: { a: 0.003, dcy: 0.01, s: 0.9 } }, { f: 1568, at: 0.22, d: 0.12, wave: 'square', g: 0.018, detune: -8, env: { a: 0.003, dcy: 0.02, s: 0.8 } }, { f: 4000, at: 0.2, d: 0.05, noise: true, g: 0.02 }],
  // 금화: 짤랑 — 높은 두 음 + 금속성 잡음
  // 조작물(토도수학식 손맛): 집으면 톡 들리고, 목적지에 놓으면 폭 내려앉고, 빗나가면 사르르 제자리로 — 셋 다 판정음이 아니다
  lift: [{ f: 784, at: 0, d: 0.06, wave: 'triangle', g: 0.04, slide: 1047 }, { f: 1600, at: 0, d: 0.02, noise: true, g: 0.02 }],
  drop: [{ f: 523, at: 0, d: 0.08, wave: 'triangle', g: 0.05 }, { f: 400, at: 0, d: 0.05, noise: true, g: 0.04 }],
  back: [{ f: 659, at: 0, d: 0.1, wave: 'triangle', g: 0.035 }, { f: 1200, at: 0, d: 0.1, noise: true, g: 0.015 }],
  // 따라 쓰기: 길이 밝혀질수록 같은 칼림바 한 음이 도·레·미·솔로 오른다(sfxStep)
  ink: [{ f: 1047, at: 0, d: 0.12, g: 0.045, env: { a: 0.004, dcy: 0.04, s: 0.5 } }],
  // 「펼치는 책 세상」 종이 소리 셋(PLAY_ART_DIRECTION_DESIGN §4.8) — 파일 없이 기기에서 합성한다. 음 높이는 5음 사다리(sfxStep)로 올린다.
  'paper-swish': [{ f: 2600, at: 0, d: 0.16, noise: true, g: 0.05 }, { f: 523, at: 0.05, d: 0.09, wave: 'triangle', g: 0.035, env: { a: 0.004, dcy: 0.03, s: 0.5 } }],
  'paper-tick': [{ f: 1800, at: 0, d: 0.03, noise: true, g: 0.05 }, { f: 784, at: 0, d: 0.08, wave: 'triangle', g: 0.045, env: { a: 0.002, dcy: 0.02, s: 0.4 } }],
  'paper-flap': [{ f: 900, at: 0, d: 0.05, noise: true, g: 0.06 }, { f: 1400, at: 0.07, d: 0.05, noise: true, g: 0.045 }, { f: 659, at: 0.1, d: 0.12, wave: 'triangle', g: 0.035 }],
  coin: [{ f: 1976, at: 0, d: 0.07, g: 0.05 }, { f: 2637, at: 0.06, d: 0.18, g: 0.05 }, { f: 7000, at: 0, d: 0.06, noise: true, g: 0.02 }, { f: 2637, at: 0.2, d: 0.14, g: 0.03 }, ...shimmer(1976, 0.12, 0.2, 0.02)],
}

/** 보호자 음량 단계: 켜기 · 작게(절반) · 끄기 */
export type SfxLevel = 'on' | 'soft' | 'off'

export function sfxLevel(): SfxLevel {
  try { const v = localStorage.getItem(PLAY_SFX_KEY); return v === 'off' || v === 'soft' ? v : 'on' } catch { return 'on' }
}

export function setSfxLevel(level: SfxLevel): boolean {
  try { localStorage.setItem(PLAY_SFX_KEY, level); return true } catch { return false }
}

export function sfxEnabled(): boolean {
  return sfxLevel() !== 'off'
}

export function setSfxEnabled(on: boolean): boolean {
  return setSfxLevel(on ? 'on' : 'off')
}

/**
 * 학습 효과를 위한 소리 규칙(PLAY_SOUND_DESIGN §2-1) — 순수 함수로 두어 시험한다.
 *
 * ① 연속 정답 사다리: 틀리지 않고 맞힐 때마다 정답음이 C장조 5음 한 칸씩 올라간다(최대 4칸).
 *    아이는 화면을 보지 않아도 「잘 이어 가고 있다」를 귀로 안다. 다시 해 보기·새 시작이면 처음으로.
 * ② 익숙해짐 방지: 같은 소리를 연달아 낼 때 ±30센트를 돌려 가며 살짝 바꾼다(무작위가 아닌 순환).
 * ③ 소리 홍수 방지: 같은 소리 60ms 안 중복은 한 번만, 1초에 4개를 넘기지 않는다 — 단 판정음(정답·다시)은 늘 낸다.
 */
const LADDER = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3] as const // 도·레·미·솔·라
const FEEDBACK: ReadonlySet<SfxName> = new Set(['correct', 'retry'])
const RESET: ReadonlySet<SfxName> = new Set(['retry', 'start', 'again', 'finish'])
const JITTER = [0, 30, -30] as const

export type SfxShapeState = { streak: number; last: Partial<Record<SfxName, number>>; turns: Partial<Record<SfxName, number>>; recent: number[] }
export function createSfxState(): SfxShapeState { return { streak: 0, last: {}, turns: {}, recent: [] } }

/** 이번 소리를 낼지·어떤 음으로 낼지 정한다. 시각 t(초)는 소리 장치 시계로 주입한다. 내지 않으면 null. */
export function shapeSfx(name: SfxName, notes: readonly Note[], t: number, state: SfxShapeState): Note[] | null {
  const prev = state.last[name]
  if (prev !== undefined && t - prev < 0.06) return null
  state.recent = state.recent.filter(at => t - at < 1)
  if (!FEEDBACK.has(name) && state.recent.length >= 4) return null
  state.last[name] = t
  state.recent.push(t)
  const turn = state.turns[name] ?? 0
  state.turns[name] = turn + 1
  const cents = JITTER[turn % JITTER.length]!
  let ratio = 1
  if (name === 'correct') { ratio = LADDER[Math.min(state.streak, LADDER.length - 1)]!; state.streak += 1 }
  else if (RESET.has(name)) state.streak = 0
  return notes.map(n => n.noise ? n : { ...n, f: n.f * ratio, slide: n.slide ? n.slide * ratio : undefined, detune: (n.detune ?? 0) + cents })
}

/** 낱말 소리·안내 음성이 나오는 동안 효과음을 낮춘다(영어 소리를 가리지 않는다) */
export function speechPlaying(): boolean {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) return true
    if (typeof document === 'undefined') return false
    for (const el of Array.from(document.querySelectorAll('audio'))) if (!el.paused && !el.ended && !el.muted) return true
  } catch { /* 판정 실패면 낮추지 않는다 */ }
  return false
}

/** 최종 음량: 보호자 단계(작게 = 절반) × 말소리 중 낮추기(약 −9dB) */
export function sfxGain(level: SfxLevel, speaking: boolean): number {
  if (level === 'off') return 0
  return (level === 'soft' ? 0.5 : 1) * (speaking ? 0.35 : 1)
}

const shapeState = createSfxState()

let context: AudioContext | null = null
/** 효과음과 같은 소리 장치(환경음이 함께 쓴다). 깨우지 않고 돌려준다 — 첫 입력 전에는 멈춰 있을 수 있다. */
export function sfxContext(): AudioContext | null { return audio(false) }
function audio(wake = true): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try { context ??= new Ctor() } catch { return null }
  if (wake && context.state === 'suspended') void context.resume().catch(() => {})
  return context
}

/** 앱이 뒤로 갈 때 소리 장치를 재운다. 다음 sfx() 가 다시 깨운다. */
export function suspendSfx(): void {
  if (context && context.state === 'running') void context.suspend().catch(() => {})
}

/**
 * 출력 체인: 음마다 → 저역 통과(거친 고음 깎기) → 마스터 압축기 → 스피커,
 * 그리고 짧은 메아리(0.11초·되먹임 0.28)를 살짝 섞어 「방 안에서 울리는」 질감을 준다.
 */
let master: AudioNode | null = null
let volume: GainNode | null = null
function bus(ctx: AudioContext): AudioNode {
  if (master && master.context === ctx && volume) {
    volume.gain.setValueAtTime(sfxGain(sfxLevel(), speechPlaying()), ctx.currentTime)
    return volume
  }
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'; tone.frequency.value = 5200; tone.Q.value = 0.4
  const echo = ctx.createDelay(0.5), feedback = ctx.createGain(), wet = ctx.createGain()
  echo.delayTime.value = 0.11; feedback.gain.value = 0.28; wet.gain.value = 0.045
  tone.connect(comp)
  tone.connect(echo); echo.connect(feedback).connect(echo); echo.connect(wet).connect(comp)
  comp.connect(ctx.destination)
  master = tone
  volume = ctx.createGain()
  volume.gain.value = sfxGain(sfxLevel(), speechPlaying())
  volume.connect(tone)
  return volume
}

/** 움직임 줄이기 설정이면 떨림·겹배음을 빼 차분하게 낸다(소리 자체는 낸다) */
function calm(): boolean {
  try { return typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'on' } catch { return false }
}

/**
 * 한 음: ADSR(기본 a 8ms · dcy 22ms · s 1.0) 뒤 음 끝까지 지수 해제, 선택적 detune·비브라토 LFO.
 * 끝 시각은 언제나 start + d 라서 at+d 한도를 지킨다.
 */
function voice(ctx: AudioContext, out: AudioNode, note: Note, now: number, f: number, peak: number, wave: OscillatorType, still: boolean): void {
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  const start = now + note.at, end = start + note.d
  const env = note.env ?? { a: 0.008, dcy: Math.min(0.022, note.d * 0.3), s: 1 }
  const attackEnd = start + Math.min(env.a, note.d * 0.4)
  const decayEnd = Math.min(attackEnd + env.dcy, start + note.d * 0.7)
  osc.type = wave
  osc.frequency.setValueAtTime(f, start)
  if (note.slide) osc.frequency.exponentialRampToValueAtTime(note.slide * (f / note.f), end)
  if (note.detune) osc.detune.setValueAtTime(note.detune, start)
  if (note.vib && !still) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain()
    lfo.frequency.value = note.vib.rate
    depth.gain.value = note.vib.depth
    lfo.connect(depth).connect(osc.detune)
    lfo.start(start); lfo.stop(end + 0.02)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, attackEnd)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * env.s), decayEnd)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  osc.connect(gain).connect(out)
  osc.start(start); osc.stop(end + 0.02)
}

/** 잡음 버퍼(0.5초) 하나를 만들어 재사용한다 */
let noiseBuffer: AudioBuffer | null = null
function noise(ctx: AudioContext, out: AudioNode, note: Note, now: number): void {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    let seed = 7
    for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = seed / 1073741823.5 - 1 }
  }
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
  const start = now + note.at, end = start + note.d, peak = note.g ?? 0.05
  src.buffer = noiseBuffer
  filter.type = 'bandpass'; filter.frequency.value = note.f; filter.Q.value = 1.2
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  src.connect(filter).connect(gain).connect(out)
  src.start(start); src.stop(end + 0.02)
}

/** 효과음 하나를 낸다. 꺼져 있거나 소리를 낼 수 없는 기기면 조용히 넘어간다(오류를 아이에게 보이지 않는다). */
export function sfx(name: SfxName): void {
  sfxStep(name, 0)
}

/**
 * 진행 사다리 위의 한 칸(0 = 도 · 1 = 레 · 2 = 미 · 3 = 솔 · 4 = 라)으로 소리를 낸다.
 * 따라 쓰기처럼 「얼마나 왔는지」를 귀로 들려줄 때 쓴다. 정답 연속 사다리(shapeSfx)와는 따로 논다.
 */
export function sfxStep(name: SfxName, step: number): void {
  if (!sfxEnabled()) return
  const ctx = audio()
  if (!ctx) return
  const shaped = shapeSfx(name, SFX[name], ctx.currentTime, shapeState)
  if (!shaped) return
  const notes = stepNotes(shaped, step)
  if (!playFile(ctx, name, notes)) play(notes)
}

/** 음표를 사다리 칸 높이로 올린다(잡음 층은 그대로). 칸은 0~4로 자른다. */
export function stepNotes(notes: readonly Note[], step: number): Note[] {
  const ratio = LADDER[Math.max(0, Math.min(LADDER.length - 1, Math.floor(step) || 0))]!
  if (ratio === 1) return [...notes]
  return notes.map(n => n.noise ? n : { ...n, f: n.f * ratio, slide: n.slide ? n.slide * ratio : undefined })
}

/**
 * 렌더한 음원(PLAY_SOUND_DESIGN §4 · scripts/play-sfx/render.mjs): 이름마다 3변주(0 · +30 · −30센트).
 * 파일이 있고 다 읽혔으면 파일로, 아직 못 읽었거나 실패하면 합성음으로 낸다(폴백 — 놀이는 멈추지 않는다).
 */
export const SFX_FILES: Partial<Record<SfxName, number>> = {
  tap: 3, open: 3, flip: 3, page: 3, correct: 3, retry: 3, hint: 3, combo: 3, finish: 3, coin: 3, star: 3, stamp: 3,
  'combo-hot': 3, best: 3, burst: 3, start: 3, half: 3, last: 3, again: 3, gift: 3, mail: 3, water: 3, sun: 3, feed: 3,
  rustle: 3, grow: 3, evolve: 3, hatch: 3, chirp: 3, chime: 3, swish: 3, 'wear-1': 3, 'wear-2': 3, 'wear-3': 3, 'wear-4': 3, unwear: 3,
  lift: 3, drop: 3, back: 3, ink: 3,
  'voice-sera': 3, 'voice-jun': 3, 'voice-mina': 3, 'voice-doha': 3, 'voice-ara': 3, 'voice-rio': 3, roar: 3,
}
export const sfxFileUrl = (name: SfxName, variant: number) => `/audio/play-sfx/${name}-${variant}.m4a`

/** 합성음에 적용된 변주 센트 → 같은 변주의 파일 번호(렌더 순서와 같다) */
const VARIANT_BY_CENTS: Record<number, number> = { 0: 1, 30: 2, [-30]: 3 }

/** 모양을 잡은 음표에서 파일 재생값을 되읽는다: 사다리 배율(재생 속도)과 변주 번호 */
export function fileCue(name: SfxName, shaped: readonly Note[]): { variant: number; rate: number } {
  const base = SFX[name].find(n => !n.noise), now = shaped.find(n => !n.noise)
  if (!base || !now) return { variant: 1, rate: 1 }
  const cents = Math.round((now.detune ?? 0) - (base.detune ?? 0))
  return { variant: VARIANT_BY_CENTS[cents] ?? 1, rate: now.f / base.f }
}

const buffers = new Map<string, AudioBuffer | 'loading'>()

function requestClip(ctx: AudioContext, name: SfxName, variant: number): void {
  if (!SFX_FILES[name] || typeof fetch !== 'function') return
  const url = sfxFileUrl(name, variant)
  if (buffers.has(url)) return
  buffers.set(url, 'loading')
  fetch(url)
    .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status))))
    .then(data => ctx.decodeAudioData(data))
    .then(buffer => buffers.set(url, buffer))
    .catch(() => buffers.delete(url))
}

/** 화면 진입 때 첫 소리만 준비한다. 사용자 입력 전에는 장치를 깨우지 않는다. */
export function warmPlaySounds(): (() => void) | undefined {
  if (!sfxEnabled()) return
  const ctx = audio(false)
  if (!ctx) return
  const queue = Array.from(new Set<SfxName>([
    'tap', 'correct', 'retry', 'open', 'flip', 'start', ...Object.keys(SFX_FILES) as SfxName[],
  ]))
  const next = () => {
    if (!sfxEnabled() || document.hidden) return
    for (const name of queue.splice(0, 3)) requestClip(ctx, name, 1)
    if (queue.length) timer = window.setTimeout(next, 160)
  }
  let timer = 0
  next()
  return () => window.clearTimeout(timer)
}

function playFile(ctx: AudioContext, name: SfxName, shaped: readonly Note[], gain = 1): boolean {
  const count = SFX_FILES[name]
  if (!count) return false
  const { variant, rate } = fileCue(name, shaped)
  requestClip(ctx, name, variant)
  requestClip(ctx, name, variant % count + 1)
  for (let offset = 0; offset < count; offset++) {
    const index = (variant - 1 + offset) % count + 1
    const buffer = buffers.get(sfxFileUrl(name, index))
    if (!buffer || buffer === 'loading') continue
    try {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = rate * 2 ** ((JITTER[variant - 1]! - JITTER[index - 1]!) / 1200)
      if (gain === 1) src.connect(bus(ctx))
      else { const layer = ctx.createGain(); layer.gain.value = gain; src.connect(layer).connect(bus(ctx)) }
      src.start()
      return true
    } catch { return false }
  }
  return false
}

/**
 * 동료 목소리: 동료마다 고유 모티프(SFX[voice])에 단계가 오를수록 화음을 한 겹씩 더한다.
 * 1~2단계 홑음 · 3~4단계 + 장3도 · 5단계 + 장3도 + 완전5도. 높은 단계일수록 소리도 「자란다」.
 */
export function voiceNotes(name: SfxName, stage: number): Note[] {
  const base = SFX[name]
  const layers = voiceLayers(stage)
  return [...base, ...layers.flatMap(ratio => base.map(note => ({ ...note, f: note.f * ratio, slide: note.slide ? note.slide * ratio : undefined, g: (note.g ?? 0.07) * 0.5, harm: undefined })))]
}

/** 단계별로 겹칠 화음 배율: 1~2단계 없음 · 3~4단계 장3도 · 5단계 장3도 + 완전5도 */
export function voiceLayers(stage: number): number[] {
  return stage >= 5 ? [1.26, 1.5] : stage >= 3 ? [1.26] : []
}

/** 녹음 악기 목소리가 준비됐으면 파일로(화음 층은 같은 파일을 높여 절반 음량으로 겹친다), 아니면 합성으로. */
export function sfxVoice(name: SfxName, stage: number): void {
  if (!sfxEnabled()) return
  const ctx = audio()
  if (!ctx) return
  const base = SFX[name]
  if (playFile(ctx, name, base)) {
    for (const ratio of voiceLayers(stage)) playFile(ctx, name, base.map(n => n.noise ? n : { ...n, f: n.f * ratio }), 0.5)
    return
  }
  play(voiceNotes(name, stage))
}

/**
 * 원하는 높이의 한 음(악기 건반 등): 삼각파로 짧게 울리고 0.55초에 걸쳐 잦아든다.
 * 효과음을 끈 기기·소리를 낼 수 없는 기기는 조용히 넘어간다. 시각은 소리 장치의 시계(currentTime)만 쓴다 — delay 는 그 시계 기준 초.
 * 다른 효과음과 같은 소리 장치를 쓰지만 효과음 출력 체인(압축·메아리)은 거치지 않는다(기존 효과음 소리를 바꾸지 않는다).
 */
export function sfxTone(f: number, delay = 0): void {
  if (!sfxEnabled() || !(f > 0)) return
  const ctx = audio()
  if (!ctx) return
  try {
    const start = ctx.currentTime + Math.max(0, delay)
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.09 * sfxGain(sfxLevel(), false)), start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start); osc.stop(start + 0.6)
  } catch { /* 소리 실패는 놀이를 막지 않는다 */ }
}

function play(notes: readonly Note[]): void {
  if (!sfxEnabled()) return
  const ctx = audio()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const out = bus(ctx)
    const still = calm()
    for (const note of notes) {
      if (note.noise) { noise(ctx, out, note, now); continue }
      const wave = note.wave ?? 'sine'
      const peak = note.g ?? 0.07
      voice(ctx, out, note, now, note.f, peak, wave, still)
      if (still) continue
      if (note.harm) { if (note.f * note.harm.ratio < 4200) voice(ctx, out, note, now, note.f * note.harm.ratio, peak * note.harm.g, 'sine', still) }
      else if ((wave === 'sine' || wave === 'triangle') && note.f * 2 < 4200) voice(ctx, out, note, now, note.f * 2, peak * 0.22, 'sine', still)
    }
  } catch { /* 소리 실패는 놀이를 막지 않는다 */ }
}

/**
 * 섬의 새벽 새(종이 섬 홈 전용 환경음) — 파일 없이 짧은 고음 미끄럼 두세 개로 지저귄다.
 * 효과음과 같은 길을 탄다: 보호자 단계(끄기·작게)·말소리 중 양보·1초 4개 한도(shapeSfx)·움직임 줄이기(떨림 빼기).
 * 아주 작게(일반 효과음의 약 1/4) 내고, 영어 소리가 나오는 중이면 아예 건너뛴다. 낸 경우 true.
 */
export const DAWN_CHIRPS: readonly (readonly Note[])[] = [
  [{ f: 2650, at: 0, d: 0.07, slide: 3500, g: 0.016 }, { f: 2900, at: 0.11, d: 0.06, slide: 3800, g: 0.014 }],
  [{ f: 3300, at: 0, d: 0.09, slide: 2500, g: 0.015 }, { f: 2800, at: 0.13, d: 0.05, slide: 3400, g: 0.012 }, { f: 3000, at: 0.21, d: 0.05, slide: 3600, g: 0.011 }],
]
export function sfxDawnBird(variant = 0): boolean {
  if (!sfxEnabled() || speechPlaying()) return false
  const ctx = audio()
  if (!ctx || ctx.state !== 'running') return false
  const notes = DAWN_CHIRPS[Math.abs(Math.floor(variant)) % DAWN_CHIRPS.length]!
  const shaped = shapeSfx('chirp', notes, ctx.currentTime, shapeState)
  if (!shaped) return false
  play(shaped)
  return true
}
