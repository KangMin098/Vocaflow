// apps/web/src/lib/play-content/sfx.ts

/**
 * everyEn Play 효과음: 파일 없이 Web Audio 로 짧은 음을 만든다(외부 음원·저작물 없음).
 * 낭독·안내 음성보다 작게, 0.6초 안에 끝난다. 보호자가 이 기기에서 끌 수 있다.
 */
export const PLAY_SFX_KEY = 'everyen-play-sfx'

export type SfxName =
  | 'tap' | 'correct' | 'retry' | 'hint' | 'combo' | 'combo-hot' | 'start' | 'half' | 'last'
  | 'burst' | 'best' | 'star' | 'finish' | 'again' | 'open' | 'stamp' | 'mail' | 'gift' | 'flip'
  | 'water' | 'sun' | 'feed' | 'rustle' | 'grow' | 'chirp' | 'hatch' | 'roar' | 'chime' | 'page' | 'swish'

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
  stamp: [{ f: 220, at: 0, d: 0.1, wave: 'triangle', g: 0.09, slide: 140 }],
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
  swish: [{ f: 600, at: 0, d: 0.16, wave: 'triangle', slide: 1800 }, { f: 1320, at: 0.16, d: 0.12 }],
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

/** 효과음 하나를 낸다. 꺼져 있거나 소리를 낼 수 없는 기기면 조용히 넘어간다(오류를 아이에게 보이지 않는다). */
export function sfx(name: SfxName): void {
  if (!sfxEnabled()) return
  const ctx = audio()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    for (const note of SFX[name]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = note.wave ?? 'sine'
      osc.frequency.setValueAtTime(note.f, now + note.at)
      if (note.slide) osc.frequency.exponentialRampToValueAtTime(note.slide, now + note.at + note.d)
      const peak = note.g ?? 0.07
      gain.gain.setValueAtTime(0.0001, now + note.at)
      gain.gain.exponentialRampToValueAtTime(peak, now + note.at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + note.d)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + note.at); osc.stop(now + note.at + note.d + 0.02)
    }
  } catch { /* 소리 실패는 놀이를 막지 않는다 */ }
}
