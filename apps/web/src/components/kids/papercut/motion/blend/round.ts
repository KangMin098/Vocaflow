// apps/web/src/components/kids/papercut/motion/blend/round.ts
// 섬 2의 25유닛에서 이미 들은 말. 그림 번호는 09·10번 시트의 첫 칸부터 센다.
const cells = { man: 14, map: 15, cap: 16 }
function piece(word: keyof typeof cells, at: 0 | 2) {
  return { word, at, letter: word[at], cell: cells[word], audio: '/kids/media/letter-island/words/' + word + '.wav' }
}
export type Piece = {
  word: string; at: 0 | 1 | 2; letter: string; cell: number; audio: string
  sheet?: string; single?: boolean; chunks?: [string, string, string]
}
export type MillLesson = [Piece, Piece][]
export const pairs = [[piece('map', 0), piece('cap', 0)], [piece('map', 2), piece('man', 2)]]
export type BlendAttempt = {
  ask: { say: string; clip: string; goal: string; contrast: string; tests: [string] }
  picked: string; firstTry: boolean; hinted: boolean; heardFull: true
}
export const limit = 12
export class BlendRound {
  moves = 0
  misses = 0
  heard = false
  pair: Piece[] = []
  target!: Piece
  private nextPair = 0
  private solved = 0
  constructor(private readonly random = Math.random, private readonly lesson?: MillLesson) {
    this.nextPair = random() < .5 ? 0 : 1
    this.draw()
  }
  get done() { return this.moves >= limit || (!!this.lesson && this.solved >= Math.min(4, this.lesson.length)) }
  private shuffle(choices: Piece[]) {
    this.pair = this.random() < .5 ? [...choices] : [choices[1], choices[0]]
  }
  private draw() {
    // 바꿀 자리는 번갈아 보여 주되 목표와 보기 순서는 매번 따로 뽑는다.
    const choices = this.lesson ? this.lesson[this.solved] : pairs[this.nextPair]
    this.nextPair = 1 - this.nextPair
    this.shuffle(choices)
    this.target = choices[this.random() < .5 ? 0 : 1]
  }
  enabled(i: number) {
    return !this.done && !!this.pair[i] && (this.misses < 3 || this.pair[i] === this.target)
  }
  choose(i: number): BlendAttempt | null {
    if (!this.heard || !this.enabled(i)) return null
    const { target, pair, misses } = this
    this.heard = false
    this.moves++
    const contrast = pair.find(p => p !== target)!
    const result: BlendAttempt = {
      ask: { say: target.word, clip: target.audio, goal: target.letter, contrast: contrast.letter, tests: [target.letter] },
      picked: pair[i].letter, firstTry: misses === 0, hinted: misses >= 2, heardFull: true,
    }
    if (pair[i] === target) {
      this.solved++
      this.misses = 0
      if (!this.done) this.draw()
    } else {
      this.misses++
      this.shuffle(pair)
    }
    return result
  }
}
