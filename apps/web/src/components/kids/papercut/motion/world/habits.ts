// apps/web/src/components/kids/papercut/motion/world/habits.ts
import type { BuddyAct } from '../rig/buddy-rig'
import type { BuddyMove } from '../rig/sheet-buddy'
import type { FxName } from '../rig/fx'
import roster from '@/lib/play-world/friends/roster.json'
import data from './habits.json'

export const habits = data as Record<string, { picture: string; word: string; act: BuddyAct; pose: BuddyMove | null; fx: FxName; lift: number; tilt: number; count: number; source: string }>
const bundles = new Map(roster.friends.map(f=>[f.name.toLowerCase(), f.words]))
export function knownHabit(friend: string, knows: (word: string) => boolean) {
  const word = habits[friend]?.word
  return word && bundles.get(friend)?.includes(word) && knows(word) ? word : null
}
export function habitLabelAt(elapsed: number, reduced: boolean) {
  const start = reduced ? 0 : 2.45
  return elapsed >= start && elapsed < (reduced ? 1.6 : 4.05)
}
const acts = ['look-back', 'stretch', 'read', 'yawn', 'wave', 'sea', 'bag', 'nap'] as const
export function deckAct(t: number) {
  const s = t % 27
  const local = s < 14.2 ? s : s - 14.2
  const slot = Math.floor(local / 2.6)
  const k = local / 2.6 - slot
  return { name: acts[((s < 14.2 ? 0 : 4) + slot) % acts.length], k, active: slot < 4 && k > .08 && k < .88 }
}
export function habitBeat(friend: string, time: number) {
  const a = habits[friend]
  const k = Math.max(0, Math.min(1, time / 2.45)), u = Math.sin(k * Math.PI)
  const phase = k * a.count * Math.PI
  return { k, word: a.word, act: a.act, pose: k > .22 && k < .78 ? a.pose : null,
    lift: a.lift * Math.abs(Math.sin(phase)) * u, tilt: a.tilt * Math.sin(phase) * u,
    fx: a.fx, frame: time > .34 && time < 1.34 ? time - .34 : -1 }
}
