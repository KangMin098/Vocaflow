// apps/web/src/components/kids/papercut/motion/castle/sequence.ts
// 연출 시간표(JSON) → 부품 동작. 시계와 큐는 이미 있는 TimelinePlayer 를 그대로 쓰고, 여기서는 「어느 부품이 무엇을」만 잇는다.
// 정본: docs/vocaflow-2.0/PLAY_MOTION_FACTORY_DESIGN.md §9
import { TimelinePlayer } from '../core'

export type Step = {
  /** ms */
  at: number
  /** 부품 이름(parts.ts 목록) 또는 pip */
  part: string
  move: string
  /** 같은 부품이 여럿일 때 몇 번째 */
  n?: number
  to?: string
  sound?: string
  /** 말하는 칸: 「heard」= 이번 판에서 들은 n 번째 말 */
  say?: 'heard'
}
export type Sequence = { seq: string; ms: number; skippable: boolean; steps: Step[] }

export type PartSpec = { moves: readonly string[]; uses: readonly string[] }
export const PART_USES = ['learn', 'story', 'transition', 'growth', 'event'] as const
/** 큰 순간의 길이 한도(ms) — 설계 §2 · §5 */
export const SEQ_LIMIT_MS = 6000

/** 시간표가 쓸 수 있는 부품·동작만 쓰는지. 비었으면 통과. */
export function validateSequence(seq: Sequence, catalog: Record<string, PartSpec>): string[] {
  const bad: string[] = []
  if (seq.ms > SEQ_LIMIT_MS) bad.push(`${seq.seq}: ${seq.ms}ms > ${SEQ_LIMIT_MS}ms`)
  for (const s of seq.steps) {
    if (s.at < 0 || s.at > seq.ms) bad.push(`${seq.seq}: ${s.part}.${s.move} at ${s.at}`)
    if (!catalog[s.part]) bad.push(`${seq.seq}: unknown part ${s.part}`)
    else if (!catalog[s.part].moves.includes(s.move)) bad.push(`${seq.seq}: ${s.part} has no move ${s.move}`)
  }
  return bad
}

export class SequencePlayer {
  private player: TimelinePlayer
  private fired = 0
  private readonly steps: Step[]
  constructor(readonly sequence: Sequence, private act: (step: Step, instant: boolean) => void, onEnd: (skipped: boolean) => void) {
    this.steps = [...sequence.steps].sort((a, b) => a.at - b.at)
    this.player = new TimelinePlayer(
      { id: sequence.seq, length: sequence.ms / 1000, skippable: sequence.skippable, cues: this.steps.map((s, i) => ({ at: s.at / 1000, id: String(i) })) },
      e => { if (e.type === 'cue') { this.fired++; this.act(this.steps[Number(e.cue.id)], false) } else onEnd(e.skipped) },
    )
  }
  get finished(): boolean { return this.player.finished }
  advance(dt: number): void { this.player.advance(dt) }
  /** 남은 동작을 끝 모습으로 바로 놓고 끝낸다 */
  skip(): boolean {
    if (this.player.finished || !this.sequence.skippable) return false
    for (const s of this.steps.slice(this.fired)) this.act(s, true)
    this.player.skip()
    return true
  }
}
