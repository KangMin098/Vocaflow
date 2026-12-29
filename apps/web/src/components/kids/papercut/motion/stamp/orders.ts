// apps/web/src/components/kids/papercut/motion/stamp/orders.ts
// 섬 2 첫소리 산책 1·3·4유닛 첫날의 낱말. 칸 번호는 코스 원본과 시험에서 대조한다.
const shelves = [
  { letter: 'S', words: ['sand', 'sea', 'sky'], start: 0 },
  { letter: 'T', words: ['toy', 'taxi', 'tire'], start: 13 },
  { letter: 'P', words: ['page', 'park', 'paper'], start: 21 },
] as const
export const prints = shelves.map(({ letter, words, start }) =>
  words.map((word, i) => ({ letter, word, cell: start + i, audio: '/kids/media/letter-island/words/' + word + '.wav' })))
export type Print = { letter: string; word: string; cell: number; audio: string; sheet?: string }
export type StampLesson = { edge: 'first' | 'last'; pairs: [Print, Print][] }
export type StampAttempt = {
  ask: { say: string; clip: string; goal: string; contrast: string; tests: [string] }
  picked: string; firstTry: boolean; hinted: boolean; heardFull: true
}
export const limit = 12
export class StampRound {
  moves = 0
  misses = 0
  heard = false
  pair: Print[] = []
  target!: Print
  private solved = 0
  constructor(private readonly random = Math.random, private readonly lesson?: StampLesson) { this.draw() }
  get done() { return this.moves >= limit || (!!this.lesson && this.solved >= Math.min(4, this.lesson.pairs.length)) }
  private draw() {
    // 먼저 자리를 정하고, 어느 쪽 소리를 들려줄지는 이전 판과 무관하게 고른다.
    if (this.lesson) {
      const choices = this.lesson.pairs[this.solved]
      this.pair = this.random() < .5 ? [...choices] : [choices[1], choices[0]]
      this.target = this.pair[this.random() < .5 ? 0 : 1]
      return
    }
    const a = Math.floor(this.random() * prints.length)
    const b = (a + 1 + Math.floor(this.random() * (prints.length - 1))) % prints.length
    this.pair = [a, b].map(i => prints[i][Math.floor(this.random() * prints[i].length)])
    this.target = this.pair[this.random() < .5 ? 0 : 1]
  }
  enabled(i: number) {
    return !this.done && !!this.pair[i] && (this.misses < 3 || this.pair[i] === this.target)
  }
  choose(i: number): StampAttempt | null {
    if (!this.heard || !this.enabled(i)) return null
    const { target, pair, misses } = this
    const picked = pair[i]
    this.heard = false
    this.moves++
    const contrast = pair.find(p => p !== target)!
    const result: StampAttempt = {
      ask: { say: target.word, clip: target.audio, goal: target.letter, contrast: contrast.letter, tests: [target.letter] },
      picked: picked.letter, firstTry: misses === 0, hinted: misses >= 2, heardFull: true,
    }
    if (picked === target) {
      this.solved++
      this.misses = 0
      if (!this.done) this.draw()
    } else {
      this.misses++
      if (this.random() < .5) this.pair = [pair[1], pair[0]]
    }
    return result
  }
}
