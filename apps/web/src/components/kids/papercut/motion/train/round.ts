// apps/web/src/components/kids/papercut/motion/train/round.ts
// 문장 기차의 셈 — 문장을 듣고 칸을 앞에서부터 잇는다. 답은 낱말의 차례다. 화면을 모른다.
import { validSentenceBuild, type KidsActivity, type KidsCourse } from '@/components/kids/contracts'

/** pieces = 차례대로의 낱말 · shown = 아래에 놓이는 차례(수업이 정한 것) · audio = 수업이 쓰는 그 문장의 녹음 */
export type TrainLine = { text: string; audio: string; pieces: string[]; shown: number[] }
export type TrainLesson = TrainLine[]
export type TrainAttempt = { ask: { say: string; goal: string; contrast: string[]; tests: string[] }; picked: string; firstTry: boolean; hinted: boolean; heardFull: true }
export const LINES = 3
const plain = (s: string) => s.replace(/[^A-Za-z']/g, '').toLowerCase()

/** 그 수업이 다룬 문장만. 문장 잇기 활동을 먼저, 모자라면 빈칸 활동의 문장(낱말 셋~여섯 · 같은 낱말 없음) */
export function trainLesson(course: Pick<KidsCourse, 'activities'>): TrainLesson {
  const lines = course.activities.flatMap((a: KidsActivity): TrainLine[] => {
    if (a.kind === 'sentence-build') return validSentenceBuild(a) ? [{ text: a.text, audio: a.audio, pieces: a.pieces, shown: a.shown }] : []
    if (a.kind !== 'sentence-blank') return []
    const pieces = a.text.trim().split(/\s+/), n = pieces.length, step = n > 3 ? 2 : 1
    // 자리 섞기는 문장 길이로만 정한다: 늘 같고, 처음부터 맞아 있지 않다
    const shown = [...pieces.keys()].map(i => (i + step) % n).reverse(), made = { ...a, kind: 'sentence-build' as const, pieces, shown }
    return validSentenceBuild(made) ? [{ text: a.text, audio: a.audio, pieces, shown }] : []
  })
  return lines.filter((l, i) => new Set(l.pieces.map(plain)).size === l.pieces.length && lines.findIndex(o => o.text === l.text) === i).slice(0, LINES)
}

export class TrainRound {
  heard = false
  /** 이은 칸 수 */
  linked = 0
  misses = 0
  constructor(readonly line: TrainLine) {}
  get done() { return this.linked >= this.line.pieces.length }
  get next() { return this.line.pieces[this.linked] }
  /** i = 낱말의 제자리 번호. 세 번 헷갈리면 맞는 칸만 누를 수 있다 */
  enabled(i: number) { return this.heard && !this.done && i >= this.linked && i < this.line.pieces.length && (this.misses < 3 || i === this.linked) }
  get hint(): number | null { return !this.done && this.misses >= 2 ? this.linked : null }
  pick(i: number): TrainAttempt | null {
    if (!this.enabled(i)) return null
    const goal = this.next, made: TrainAttempt = {
      ask: { say: this.line.text, goal, contrast: this.line.pieces.slice(this.linked + 1), tests: ['word-order'] },
      picked: this.line.pieces[i], firstTry: this.misses === 0, hinted: this.misses >= 2, heardFull: true,
    }
    if (i === this.linked) { this.linked++; this.misses = 0 } else this.misses++
    return made
  }
}
