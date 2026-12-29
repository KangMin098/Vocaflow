// films.ts — 섬 1 이야기 아홉 편의 장면표. 글과 길이는 narration-plan.json 을 따르고, 여기에는 무엇이 어디서 어떻게 움직이는지만 적는다.
// 장면 종류 넷: sky(하늘에 떠오른다) · set(떨어져 놓인다) · count(낱말마다 하나씩) · cast(인물). stay = 앞 장면과 같은 자리(카메라가 옮겨 가지 않고 이어진다)
import type { PuppetAct } from '../../../apps/web/src/components/kids/papercut/motion/thing/puppet-scene'
import type { Face } from '../../../apps/web/src/components/kids/papercut/motion/grow/cast'
export type Bg = 'day' | 'night' | 'room' | 'sea' | 'isle4' | 'isle5' | 'isle6' | 'night6' | 'room2' | 'room3'
export type Pose = 'stand' | 'wave' | 'arm' | 'hand' | 'up' | 'show' | 'happy' | 'leg' | 'foot' | 'run' | 'sit' | 'wonder' | 'host' | 'look' | 'drag'
export type Item = {
  art: string; kind: 'sky' | 'set' | 'cast'; x?: number; y?: number; h?: number
  /** 나오는 때(문장 안의 낱말 차례, 0 부터). 없으면 문장 앞에서 */ word?: number
  /** 그 문장에서 하는 짓 */ act?: PuppetAct; actAt?: number
  /** 나오는 길 */ from?: 'below' | 'left' | 'right' | 'pop' | 'none'
  /** 몇 장면 뒤까지 남는가(같은 자리에서) */ keep?: number
  glow?: boolean; over?: true; front?: boolean; /** 딱딱해서 눌림이 적다 */ hard?: boolean
}
export type Shot = { bg: Bg; stay?: true; items: Item[]; pip?: Pose; pipX?: number; pipH?: number; cam?: { x?: number; y?: number; z?: number }; rain?: true; snow?: true; /** 바람 줄기가 지나간다 */ gust?: true; /** 주인공의 얼굴(그 무리에 없는 표정이면 가까운 것으로) */ mood?: Face; swap?: true; focus?: 'eyes' | 'ear' | 'mouth' }
const three = (a: string, b: string, c: string, w: number[], h = 330): Item[] => [a, b, c].map((art, i) => ({ art, kind: 'set', x: 300 + i * 468, h, word: w[i], from: 'pop', act: 'leap' }))
export const FILMS: Record<string, Shot[]> = {
  'sky-things': [
    { bg: 'day', items: [{ art: 'sun', kind: 'sky', y: 400, h: 560, glow: true }] }, { bg: 'night', items: [{ art: 'moon', kind: 'sky', y: 390, h: 520, glow: true }] }, { bg: 'night', items: [{ art: 'star', kind: 'sky', y: 410, h: 560, glow: true }] },
    { bg: 'day', rain: true, items: [] }, { bg: 'day', items: [{ art: 'cup', kind: 'set', h: 600, act: 'sway' }] }, { bg: 'day', items: [{ art: 'book', kind: 'set', h: 540, act: 'knock' }] },
    { bg: 'night', items: [{ art: 'egg', kind: 'set', h: 440, glow: true, act: 'float', keep: 1 }], cam: { z: 1.05 } }, { bg: 'day', stay: true, items: [{ art: 'egg', kind: 'set', h: 440, from: 'none', act: 'leap', actAt: 3 }], cam: { z: 1.2, y: -20 } },
  ],
  colors: [
    { bg: 'room', items: three('red', 'blue', 'yellow', [2, 3, 5]) }, { bg: 'room', items: three('green', 'orange', 'pink', [2, 3, 5]) }, { bg: 'room', items: three('brown', 'black', 'white', [2, 3, 5]) },
    { bg: 'day', items: [{ art: 'sun', kind: 'sky', y: 400, h: 560, glow: true }] }, { bg: 'room', items: [{ art: 'hat', kind: 'set', h: 540, act: 'sway' }] }, { bg: 'room', items: [{ art: 'egg', kind: 'set', h: 620, act: 'sway' }] }, { bg: 'day', items: [], pip: 'wave' },
  ],
  numbers: [
    { bg: 'day', items: [{ art: 'sun', kind: 'sky', y: 400, h: 560, glow: true }] }, { bg: 'night', items: [{ art: 'star', kind: 'sky', x: 450, y: 390, h: 420, word: 2, glow: true }, { art: 'star', kind: 'sky', x: 1086, y: 390, h: 420, word: 3, glow: true }] },
    { bg: 'room', items: [0, 1, 2].map((i): Item => ({ art: 'cup', kind: 'set', x: 300 + i * 468, h: 330, word: 1 + i, from: 'pop', act: 'leap' })) }, { bg: 'room', items: [0, 1].map((i): Item => ({ art: 'hat', kind: 'set', x: 420 + i * 700, h: 400, word: 2 + i, from: 'pop', act: 'leap' })) },
    { bg: 'room', items: [{ art: 'egg', kind: 'set', x: 560, h: 480, act: 'sway', keep: 1 }] }, { bg: 'room', stay: true, items: [{ art: 'egg', kind: 'set', x: 560, h: 480, from: 'none', act: 'leap', actAt: 3 }, { art: 'egg', kind: 'set', x: 980, h: 480, from: 'right', word: 2, act: 'leap', actAt: 3 }] },
  ],
  animals: [
    { bg: 'day', items: [{ art: 'cat', kind: 'cast', h: 660, act: 'sway' }] }, { bg: 'day', items: [{ art: 'dog', kind: 'cast', h: 660, act: 'shake' }] }, { bg: 'day', items: [{ art: 'bird', kind: 'cast', h: 640, act: 'leap' }] }, { bg: 'day', items: [{ art: 'cow', kind: 'cast', h: 600, act: 'lean' }] },
    { bg: 'sea', items: [{ art: 'fishbird', kind: 'sky', y: 520, h: 600, from: 'left', act: 'float', keep: 1 }] }, { bg: 'sea', stay: true, swap: true, items: [{ art: 'fish', kind: 'sky', y: 520, h: 560, from: 'none', act: 'churn' }] }, { bg: 'room', items: [{ art: 'bear', kind: 'cast', h: 720, act: 'sway' }] },
  ],
  'my-room': [
    { bg: 'room', items: [{ art: 'door', kind: 'set', h: 720, from: 'below', act: 'knock' }] }, { bg: 'room', items: [{ art: 'bed', kind: 'set', h: 660, act: 'leap' }] }, { bg: 'room', items: [{ art: 'bag', kind: 'set', h: 650, act: 'sway' }] },
    { bg: 'room', items: [{ art: 'box', kind: 'set', h: 600, act: 'knock', keep: 2 }] }, { bg: 'room', stay: true, items: [{ art: 'cat', kind: 'cast', x: 1240, h: 560, word: 6, from: 'pop', act: 'sway', keep: 1 }], cam: { x: 210, z: .92 } }, { bg: 'room', stay: true, items: [{ art: 'cat', kind: 'cast', x: 1240, h: 560, from: 'none', act: 'leap', actAt: 4 }], cam: { x: 470, y: -20, z: 1.32 } },
  ],
  'body-friends': [
    { bg: 'room', items: [{ art: 'monkey-head', kind: 'cast', h: 700, y: 800, front: true, from: 'below', act: 'sway', keep: 3 }] }, { bg: 'room', stay: true, focus: 'eyes', items: [{ art: 'monkey-head', kind: 'cast', from: 'none' }], cam: { y: 6, z: 1.7 } },
    { bg: 'room', stay: true, focus: 'ear', items: [{ art: 'monkey-head', kind: 'cast', from: 'none' }], cam: { x: 390, y: -44, z: 1.95 } }, { bg: 'room', stay: true, focus: 'mouth', items: [{ art: 'monkey-head', kind: 'cast', from: 'none' }], cam: { y: 70, z: 2.15 } },
    { bg: 'room', items: [{ art: 'monkey-sit', kind: 'cast', h: 820, act: 'sway', keep: 0 }], cam: { x: -250, y: -150, z: 1.6 } }, { bg: 'room', items: [{ art: 'foot', kind: 'set', h: 1010, act: 'knock', hard: true }] }, { bg: 'room', items: [{ art: 'monkey-sit', kind: 'cast', h: 780, act: 'sway' }] },
  ],
  breakfast: [
    { bg: 'room', items: [{ art: 'bread', kind: 'set', h: 620, act: 'sway' }] }, { bg: 'room', items: [{ art: 'rice', kind: 'set', h: 600, act: 'sway' }] }, { bg: 'room', items: [{ art: 'milk', kind: 'set', h: 660, act: 'sway' }] }, { bg: 'room', items: [{ art: 'egg', kind: 'set', h: 520, act: 'leap' }] }, { bg: 'room', items: [{ art: 'water', kind: 'set', h: 660, act: 'sway' }] },
    { bg: 'room', pip: 'wonder', pipX: 330, items: [{ art: 'cake', kind: 'set', x: 900, h: 440, act: 'sway', keep: 1 }], cam: { x: -110 } }, { bg: 'room', stay: true, pip: 'host', pipX: 330, items: [{ art: 'cake', kind: 'set', x: 900, h: 440, from: 'none', act: 'leap', actAt: 3 }, { art: 'mom', kind: 'cast', x: 1500, h: 860, y: 1140, from: 'right', act: 'sway' }], cam: { x: 150, z: .84 } },
  ],
  'hands-help': [
    { bg: 'room', pip: 'arm', items: [] }, { bg: 'room', stay: true, pip: 'hand', items: [], cam: { x: 150, y: -40, z: 1.35 } }, { bg: 'day', pip: 'up', items: [] },
    { bg: 'room', pip: 'show', pipX: 480, items: [{ art: 'cup', kind: 'set', x: 1110, h: 430, word: 6, from: 'pop', act: 'leap', keep: 0 }] }, { bg: 'room', stay: true, pip: 'show', pipX: 480, items: [{ art: 'cake', kind: 'set', x: 1110, h: 470, word: 6, from: 'pop', act: 'leap' }] }, { bg: 'day', pip: 'happy', items: [] },
  ],
  'feet-go': [
    { bg: 'day', pip: 'leg', items: [] }, { bg: 'day', stay: true, pip: 'foot', items: [], cam: { x: -60, y: 170, z: 1.7 } }, { bg: 'room', items: [{ art: 'shoe', kind: 'set', h: 560, act: 'leap' }] }, { bg: 'day', pip: 'run', items: [] },
    { bg: 'day', items: [{ art: 'horse', kind: 'cast', h: 720, from: 'left', act: 'lean' }] }, { bg: 'day', pip: 'sit', items: [] },
  ],
}
