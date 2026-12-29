// apps/web/src/components/kids/papercut/motion/story/encounters.ts
import type { BoardScene, Cue } from './cues'

// 명단의 호기심·도움·수집·소리·민첩함에 맞춘 첫 만남. 마지막 컷으로 원 콘티의 총 길이를 맞춘다.
const rhythm = {
  peek: [4, 6, 5], descend: [5, 5, 5], trip: [4, 7, 4],
  drop: [6, 5, 4], call: [5, 6, 4], return: [4, 6, 6],
} as const
export type Encounter = keyof typeof rhythm
export const encounter: Readonly<Record<string, Encounter>> = {
  pip: 'peek', tug: 'descend', mip: 'trip', tav: 'drop', dov: 'call',
  fen: 'peek', gub: 'trip', mub: 'drop', rup: 'call', nok: 'return',
  zig: 'return', fub: 'trip', bim: 'descend', teb: 'peek', vun: 'call',
  bix: 'peek', rok: 'descend', hev: 'drop', lod: 'trip', mox: 'return',
  kol: 'peek', jot: 'descend', zun: 'return', tob: 'drop', wem: 'call',
  ren: 'descend', lum: 'peek', vox: 'call', wim: 'return', gav: 'trip',
}

export function pace(scene: BoardScene): BoardScene {
  if (scene.kind !== 'meet' || !scene.friend) return scene
  const total = scene.cuts.reduce((n, c) => n + c.s, 0)
  const [a,b,c] = rhythm[encounter[scene.friend]]
  const times = scene.friend === 'vox' ? [4, 5, 7, total - 16] : scene.friend === 'wim' ? [3, 7, 7, total - 17] : [a,b,c,total-a-b-c]
  return { ...scene, cuts: scene.cuts.map((cut,i) => ({ ...cut, s: times[i] })) }
}

export function entrance(scene: BoardScene, cues: readonly Cue[]): readonly Cue[] {
  if (scene.kind !== 'meet' || !scene.friend) return cues
  const style = encounter[scene.friend]
  const first = cues.findIndex(c => c.friend)
  return cues.map((c, i): Cue => {
    const colour = c.colour && [c.colour[0], Math.min(c.colour[1], scene.cuts[i].s - .2), c.colour[2], c.colour[3]] as const
    if (i !== first || !c.friend) return { ...c, colour }
    const [x,y] = c.friend.at
    const camX = ((c.hero?.[0][1] ?? 710) + x) / 2
    const zoom = { peek: 1.32, descend: 1.12, trip: 1.37, drop: 1.26, call: 1.18, return: 1.09 }[style]
    return { ...c, colour, encounter: style, cam: [[camX, style === 'descend' ? 670 : 810, zoom], [camX + 46, 804, 1.23]],
      friend: { ...c.friend, t: style === 'call' ? 1.05 : .18, in: 'door', from: [x + 170, y - 240] } }
  })
}

// 얼굴이 가려질 수 있는 등장·등대지기의 이동·Hum의 기상까지 기다린다.
export function faceReady(scene: BoardScene, cue: Cue, who: string): number {
  if (who === 'hero') return cue.boat === 'moor' ? 1.35 : 0
  if (who === 'hum') return cue.hum ? 1.6 : Infinity
  if (who === scene.friend && cue.friend) return cue.encounter ? cue.friend.t + 1.55 : cue.friend.in === 'here' ? 0 : cue.friend.t + 1.6
  if (cue.keeper?.n === who) return cue.keeper.from ? 1.6 : 0
  const pal = cue.pals?.find(p => p.n === who)
  return pal ? pal.from ? 2.2 : 0 : Infinity
}
export function lineAt(scene: BoardScene, cue: Cue, cut: number, elapsed: number) {
  const c = scene.cuts[cut], line = c.lines?.[0]
  if (!line) return null
  const start = faceReady(scene, cue, line[0]) + .4
  return elapsed < start || elapsed >= c.s ? null : { who: line[0], text: line[1], start }
}
