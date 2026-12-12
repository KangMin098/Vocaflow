// apps/web/src/lib/play-content/sfx.ts

/**
 * everyEn Play 효과음: 파일 없이 Web Audio 로 짧은 음을 만든다(외부 음원·저작물 없음).
 * 낭독·안내 음성보다 작게, 0.6초 안에 끝난다. 보호자가 이 기기에서 끌 수 있다.
 */
export const PLAY_SFX_KEY = 'everyen-play-sfx'

export type SfxName =
  | 'tap' | 'correct' | 'retry' | 'hint' | 'combo' | 'combo-hot' | 'start' | 'half' | 'last'
  | 'burst' | 'best' | 'star' | 'finish' | 'again' | 'open' | 'stamp' | 'mail' | 'gift' | 'flip'
  | 'water' | 'sun' | 'feed' | 'rustle' | 'grow' | 'chirp' | 'hatch' | 'roar' | 'chime' | 'page' | 'swish' | 'evolve'
  | 'wear-1' | 'wear-2' | 'wear-3' | 'wear-4' | 'unwear'

type Note = { f: number; at: number; d: number; wave?: OscillatorType; g?: number; slide?: number }

// 음 높이(Hz): C5 523 · D5 587 · E5 659 · G5 784 · A5 880 · C6 1047 · E6 1319 · G6 1568
export const SFX: Record<SfxName, Note[]> = {
  tap: [{ f: 880, at: 0, d: 0.05, wave: 'triangle', g: 0.05 }],
  correct: [{ f: 784, at: 0, d: 0.1 }, { f: 1047, at: 0.09, d: 0.12 }, { f: 1319, at: 0.19, d: 0.2 }],
  retry: [{ f: 392, at: 0, d: 0.12, wave: 'triangle', g: 0.06, slide: 330 }],
  hint: [{ f: 1568, at: 0, d: 0.08, g: 0.05 }, { f: 1319, at: 0.07, d: 0.08, g: 0.05 }, { f: 1568, at: 0.14, d: 0.1, g: 0.05 }],
  combo: [{ f: 659, at: 0, d: 0.08 }, { f: 880, at: 0.07, d: 0.08 }, { f: 1319, at: 0.14, d: 0.14 }],
  'combo-hot': [{ f: 784, at: 0, d: 0.07 }, { f: 1047, at: 0.06, d: 0.07 }, { f: 1319, at: 0.12, d: 0.07 }, { f: 1568, at: 0.18, d: 0.2 }],
  start: [{ f: 523, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.18 }],
  half: [{ f: 659, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.1 }, { f: 1047, at: 0.2, d: 0.16 }],
  last: [{ f: 784, at: 0, d: 0.08 }, { f: 784, at: 0.1, d: 0.08 }, { f: 1047, at: 0.2, d: 0.2 }],
  burst: [{ f: 1200, at: 0, d: 0.12, wave: 'square', g: 0.025, slide: 2400 }, { f: 1568, at: 0.1, d: 0.1, g: 0.04 }],
  best: [{ f: 523, at: 0, d: 0.12 }, { f: 659, at: 0.12, d: 0.12 }, { f: 784, at: 0.24, d: 0.12 }, { f: 1047, at: 0.36, d: 0.3 }],
  star: [{ f: 1319, at: 0, d: 0.12, g: 0.05 }],
  finish: [{ f: 523, at: 0, d: 0.1 }, { f: 784, at: 0.1, d: 0.1 }, { f: 1047, at: 0.2, d: 0.1 }, { f: 1319, at: 0.3, d: 0.1 }, { f: 1568, at: 0.4, d: 0.24 }],
  again: [{ f: 523, at: 0, d: 0.14, wave: 'triangle', slide: 1047 }],
  open: [{ f: 659, at: 0, d: 0.08, wave: 'triangle', g: 0.05 }, { f: 988, at: 0.06, d: 0.1, wave: 'triangle', g: 0.05 }],
  // 도장: 낮은 쿵 + 종이 바스락 + 짧은 확인음
  stamp: [{ f: 220, at: 0, d: 0.1, wave: 'triangle', g: 0.09, slide: 140 }, { f: 2600, at: 0.02, d: 0.05, wave: 'square', g: 0.01, slide: 1500 }, { f: 1047, at: 0.14, d: 0.1, g: 0.04 }],
  mail: [{ f: 1047, at: 0, d: 0.08, g: 0.05 }, { f: 1319, at: 0.08, d: 0.14, g: 0.05 }],
  gift: [{ f: 784, at: 0, d: 0.08 }, { f: 988, at: 0.08, d: 0.08 }, { f: 1175, at: 0.16, d: 0.08 }, { f: 1568, at: 0.24, d: 0.26 }],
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
  page: [{ f: 3000, at: 0, d: 0.06, wave: 'square', g: 0.01, slide: 1200 }, { f: 880, at: 0.1, d: 0.14 }],
  // 진화 징글: 아르페지오(C·E·G·C)를 화음으로 쌓아 올린 뒤 높은 C 장3화음으로 맺는다(0.7초 안)
  evolve: [{ f: 523, at: 0, d: 0.12 }, { f: 659, at: 0.08, d: 0.12 }, { f: 784, at: 0.16, d: 0.12 }, { f: 1047, at: 0.24, d: 0.14 }, { f: 1319, at: 0.32, d: 0.14 }, { f: 1047, at: 0.44, d: 0.26, g: 0.05 }, { f: 1319, at: 0.44, d: 0.26, g: 0.04 }, { f: 1568, at: 0.44, d: 0.26, g: 0.04 }],
  swish: [{ f: 600, at: 0, d: 0.16, wave: 'triangle', slide: 1800 }, { f: 1320, at: 0.16, d: 0.12 }],
  // 착용: 등급이 오를수록 음이 늘고 높아진다(보통 톡 → 레어 반짝 → 빛나는 아르페지오 → 전설 화음)
  'wear-1': [{ f: 659, at: 0, d: 0.06, wave: 'triangle', g: 0.05, slide: 988 }],
  'wear-2': [{ f: 784, at: 0, d: 0.06, g: 0.05 }, { f: 1319, at: 0.06, d: 0.14, g: 0.05 }],
  'wear-3': [{ f: 784, at: 0, d: 0.07 }, { f: 988, at: 0.07, d: 0.07 }, { f: 1319, at: 0.14, d: 0.07 }, { f: 1568, at: 0.21, d: 0.2 }],
  'wear-4': [{ f: 1047, at: 0, d: 0.07 }, { f: 1319, at: 0.06, d: 0.07 }, { f: 1568, at: 0.12, d: 0.07 }, { f: 2093, at: 0.18, d: 0.08 }, { f: 1319, at: 0.3, d: 0.36, g: 0.04 }, { f: 1568, at: 0.3, d: 0.36, g: 0.04 }, { f: 2093, at: 0.3, d: 0.36, g: 0.035 }],
  unwear: [{ f: 880, at: 0, d: 0.08, wave: 'triangle', g: 0.04, slide: 523 }],
}

export function sfxEnabled(): boolean {
  try { return localStorage.getItem(PLAY_SFX_KEY) !== 'off' } catch { return true }
}

export function setSfxEnabled(on: boolean): boolean {
  try { localStorage.setItem(PLAY_SFX_KEY, on ? 'on' : 'off'); return true } catch { return false }
}

let context: AudioContext | null = null
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try { context ??= new Ctor() } catch { return null }
  if (context.state === 'suspended') void context.resume().catch(() => {})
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
function bus(ctx: AudioContext): AudioNode {
  if (master && master.context === ctx) return master
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'; tone.frequency.value = 5200; tone.Q.value = 0.4
  const echo = ctx.createDelay(0.5), feedback = ctx.createGain(), wet = ctx.createGain()
  echo.delayTime.value = 0.11; feedback.gain.value = 0.28; wet.gain.value = 0.22
  tone.connect(comp)
  tone.connect(echo); echo.connect(feedback).connect(echo); echo.connect(wet).connect(comp)
  comp.connect(ctx.destination)
  master = tone
  return tone
}

/** 한 음: 부드러운 시작(8ms)·짧은 유지·지수 감쇠, 사인·삼각파에는 한 옥타브 위 배음을 얇게 겹쳐 반짝임을 더한다. */
function voice(ctx: AudioContext, out: AudioNode, note: Note, now: number, f: number, peak: number, wave: OscillatorType): void {
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  const start = now + note.at, end = start + note.d
  osc.type = wave
  osc.frequency.setValueAtTime(f, start)
  if (note.slide) osc.frequency.exponentialRampToValueAtTime(note.slide * (f / note.f), end)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.008)
  gain.gain.setValueAtTime(peak, start + Math.min(0.03, note.d * 0.3))
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  osc.connect(gain).connect(out)
  osc.start(start); osc.stop(end + 0.02)
}

/** 효과음 하나를 낸다. 꺼져 있거나 소리를 낼 수 없는 기기면 조용히 넘어간다(오류를 아이에게 보이지 않는다). */
export function sfx(name: SfxName): void {
  play(SFX[name])
}

/**
 * 동료 목소리: 동료마다 고유 모티프(SFX[voice])에 단계가 오를수록 화음을 한 겹씩 더한다.
 * 1~2단계 홑음 · 3~4단계 + 장3도 · 5단계 + 장3도 + 완전5도. 높은 단계일수록 소리도 「자란다」.
 */
export function voiceNotes(name: SfxName, stage: number): Note[] {
  const base = SFX[name]
  const layers = stage >= 5 ? [1.26, 1.5] : stage >= 3 ? [1.26] : []
  return [...base, ...layers.flatMap(ratio => base.map(note => ({ ...note, f: note.f * ratio, slide: note.slide ? note.slide * ratio : undefined, g: (note.g ?? 0.07) * 0.5 })))]
}

export function sfxVoice(name: SfxName, stage: number): void {
  play(voiceNotes(name, stage))
}

function play(notes: readonly Note[]): void {
  if (!sfxEnabled()) return
  const ctx = audio()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const out = bus(ctx)
    for (const note of notes) {
      const wave = note.wave ?? 'sine'
      const peak = note.g ?? 0.07
      voice(ctx, out, note, now, note.f, peak, wave)
      if ((wave === 'sine' || wave === 'triangle') && note.f * 2 < 4200) voice(ctx, out, note, now, note.f * 2, peak * 0.22, 'sine')
    }
  } catch { /* 소리 실패는 놀이를 막지 않는다 */ }
}
