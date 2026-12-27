// films-isl4-6.ts — 섬 4~6 이야기 여섯 편의 장면표. 글은 plan-isl4-6.json(콘텐츠의 유닛 맞춤 이야기 그대로). 주인공은 섬 4 · 5 Bix, 섬 6 Ren.
// 글이 1인칭인 쪽에만 주인공이 선다. 글에 없는 사람 · 동물 · 물건을 더하지 않는다. word = 그 쪽 글의 몇째 낱말(0 부터)에 나오는가.
import type { Item, Shot } from './films'
import type { PuppetAct } from '../../../apps/web/src/components/kids/papercut/motion/thing/puppet-scene'
const L = 400, H = 780
const put = (art: string, word: number, act: PuppetAct, actAt: number, o: Partial<Item> = {}): Item => ({ art, kind: 'set', x: 1060, h: 540, word, act, actAt, from: 'pop', ...o })
const me = (pip: Shot['pip'], mood?: Shot['mood']): Partial<Shot> => ({ pip, pipX: L, pipH: H, mood })
export const LEADS: Readonly<Record<string, 'bix' | 'ren'>> = { 'i4-l16-u1': 'bix', 'i4-l18-u2': 'bix', 'i5-l22-u3': 'bix', 'i5-l24-u3': 'bix', 'i6-l29-u2': 'ren', 'i6-l28-u2': 'ren' }
export const FILMS46: Record<string, Shot[]> = {
  // Help Me Find a Crayon
  'i4-l16-u1': [
    { bg: 'isle4', ...me('show', 'surprised'), items: [put('cat', 3, 'sway', 9, { kind: 'cast', h: 600 })] },
    { bg: 'isle4', ...me('look', 'think'), items: [put('bag', 3, 'knock', 10)] },
    { bg: 'isle4', ...me('wonder', 'think'), items: [put('deer', 7, 'leap', 8, { kind: 'cast', x: 1240, h: 700, from: 'below' }), put('book', 3, 'knock', 10, { x: 930, h: 480 })] },
    { bg: 'isle4', ...me('up', 'happy'), items: [put('bird', 3, 'leap', 4, { kind: 'cast', x: 850, h: 460 }), { art: 'alien', kind: 'sky', x: 1220, y: 330, h: 400, word: 9, from: 'right', act: 'float' }] },
    { bg: 'room2', ...me('wonder', 'sad'), items: [put('cup', 3, 'sway', 7, { h: 480 })] },
    { bg: 'room2', stay: true, ...me('look', 'surprised'), items: [put('box', 3, 'knock', 8, { h: 560 })] },
    { bg: 'room2', stay: true, ...me('happy', 'laugh'), items: [put('hat', 3, 'leap', 6, { x: 820, h: 360 }), put('crayon', 7, 'sway', 7, { x: 1200, h: 430 })] },
  ],
  // A Present for Bear
  'i4-l18-u2': [
    { bg: 'isle4', ...me('wonder', 'think'), items: [put('bear', 3, 'sway', 7, { kind: 'cast', h: 680 })] },
    { bg: 'isle4', ...me('happy', 'happy'), items: [put('box', 3, 'knock', 9)] },
    { bg: 'room2', ...me('wonder', 'happy'), items: [put('apple', 3, 'leap', 8, { h: 420 })] },
    { bg: 'room2', stay: true, ...me('show', 'laugh'), items: [put('cake', 3, 'sway', 9, { h: 520 })] },
    { bg: 'room2', stay: true, ...me('look', 'think'), items: [put('cup', 3, 'sway', 3, { x: 850, h: 400 }), put('jar', 7, 'leap', 7, { x: 1260, h: 500, hard: true })] },
    { bg: 'isle4', ...me('arm', 'happy'), items: [put('cat', 3, 'sway', 4, { kind: 'cast', x: 830, h: 500 }), put('squirrel', 7, 'leap', 10, { kind: 'cast', x: 1235, h: 490 })] },
    { bg: 'isle4', ...me('happy', 'laugh'), items: [put('bag', 3, 'knock', 6, { x: 870 }), put('gift', 7, 'leap', 11, { x: 1260, h: 400 })] },
  ],
  // There Is a Rainbow
  'i5-l22-u3': [
    { bg: 'isle5', items: [{ art: 'rainbow', kind: 'sky', x: 768, y: 440, h: 620, word: 3, from: 'below', glow: true, act: 'float', actAt: 7 }] },
    { bg: 'isle5', ...me('wonder', 'surprised'), items: [put('snake', 4, 'sway', 10, { kind: 'cast', x: 1080, h: 420, from: 'right' })] },
    { bg: 'isle5', ...me('up', 'happy'), items: [put('building', 4, 'leap', 10, { x: 1130, h: 800, from: 'below', hard: true })] },
    { bg: 'room2', ...me('look', 'think'), items: [put('sock', 4, 'sway', 10, { h: 520 })] },
    { bg: 'room2', stay: true, ...me('show', 'happy'), items: [put('apple', 4, 'leap', 7, { h: 440 })] },
    { bg: 'room2', stay: true, ...me('happy', 'laugh'), items: [put('milk', 2, 'shake', 5, { h: 560 })] },
    { bg: 'room2', stay: true, ...me('host', 'happy'), items: [put('rice', 2, 'sway', 8, { h: 480 })] },
  ],
  // A Juicy Mix
  'i5-l24-u3': [
    { bg: 'room2', ...me('host', 'happy'), items: [put('fruit', 3, 'sway', 7, { h: 580 })] },
    { bg: 'room2', items: [put('strawberry', 2, 'leap', 8, { x: 768, h: 560, from: undefined })] },
    { bg: 'room2', stay: true, items: [put('lemon', 2, 'sway', 8, { x: 768, h: 520 })] },
    { bg: 'room2', stay: true, items: [put('melon', 2, 'sway', 8, { x: 768, h: 560 })] },
    { bg: 'room2', stay: true, items: [put('tomato', 2, 'leap', 8, { x: 768, h: 520 })] },
    { bg: 'room2', ...me('up', 'surprised'), items: [...['strawberry', 'lemon', 'melon', 'tomato'].map((a, i) => put(a, i, 'churn', i + 1, { x: 700 + i * 220, h: 230 })), put('juice', 5, 'leap', 8, { x: 1030, h: 620, keep: 1 })] },
    { bg: 'room2', stay: true, ...me('happy', 'laugh'), items: [{ art: 'juice', kind: 'set', x: 1030, h: 620, from: 'none', act: 'sway', actAt: 6 }] },
    { bg: 'room2', ...me('arm', 'surprised'), items: [put('gift', 5, 'leap', 9, { h: 520, from: 'right', keep: 1 })] },
    { bg: 'room2', stay: true, ...me('look', 'think'), items: [{ art: 'gift', kind: 'set', x: 1060, h: 520, from: 'none', act: 'knock', actAt: 10 }] },
    { bg: 'room2', ...me('stand', 'sleepy'), items: [{ art: 'bed', kind: 'set', x: 1060, h: 600, act: 'sway', actAt: 4 }] },
  ],
  // Hop, Frog, Hop!
  'i6-l29-u2': [
    { bg: 'isle6', items: [put('frog', 3, 'leap', 4, { kind: 'cast', x: 520, h: 540 }), put('log', 12, 'sway', 12, { x: 1080, h: 420, from: undefined, hard: true })] },
    { bg: 'isle6', items: [put('dog', 3, 'lean', 10, { kind: 'cast', x: 500, h: 600 }), put('log', 11, 'knock', 13, { x: 1090, h: 420, from: undefined, hard: true })] },
    { bg: 'isle6', ...me('wonder', 'happy'), items: [put('stream', 3, 'sway', 9, { x: 1090, h: 700, from: 'below' })] },
    { bg: 'isle6', ...me('drag', 'brave'), items: [put('bag', 3, 'shake', 9, { x: 1130, h: 620 })] },
    { bg: 'isle6', pip: 'hand', mood: 'laugh', pipX: 700, pipH: 860, items: [], cam: { x: 40, y: -60, z: 1.18 } },
    { bg: 'room3', ...me('look', 'think'), items: [put('shoe', 3, 'leap', 5, { x: 850, h: 330 }), put('fruit', 16, 'shake', 16, { x: 1235, h: 400 })] },
    { bg: 'room3', stay: true, ...me('up', 'proud'), items: [put('shirt', 3, 'sway', 13, { x: 830, h: 440 }), put('iron', 7, 'knock', 8, { x: 1235, h: 370 })] },
    { bg: 'isle6', ...me('show', 'surprised'), items: [put('aquarium', 0, 'sway', 11, { x: 1100, h: 520, hard: true }), { art: 'fish', kind: 'sky', over: true, x: 1090, y: 590, h: 220, word: 3, from: 'left', act: 'float' }] },
    { bg: 'night6', ...me('wave', 'calm'), items: [put('log', 13, 'sway', 13, { x: 1080, h: 330, from: 'below', hard: true }), put('frog', 2, 'sway', 2, { kind: 'cast', x: 800, h: 400 }), put('dog', 5, 'sway', 6, { kind: 'cast', x: 1310, h: 430 })] },
  ],
  // What Can the Wind Lift?
  'i6-l28-u2': [
    { bg: 'isle6', items: [{ art: 'sun', kind: 'sky', y: 400, h: 540, glow: true, act: 'float', actAt: 6 }] },
    { bg: 'isle6', gust: true, items: [{ art: 'leaf', kind: 'sky', x: 860, y: 380, h: 360, word: 6, from: 'left', act: 'float' }] },
    { bg: 'isle6', gust: true, ...me('look', 'think'), items: [put('leaf', 4, 'float', 10, { h: 460 })] },
    { bg: 'isle6', rain: true, items: [{ art: 'rain', kind: 'sky', y: 330, h: 520 }] },
    { bg: 'isle6', items: [put('seed', 3, 'leap', 7, { x: 768, h: 560, from: 'below' })] },
    { bg: 'isle6', gust: true, ...me('up', 'surprised'), items: [put('tree', 3, 'sway', 8, { x: 1080, h: 820, from: 'below', hard: true })] },
    { bg: 'isle6', snow: true, ...me('happy', 'laugh'), items: [put('snowball', 14, 'leap', 14, { x: 1060, h: 400 })] },
    { bg: 'isle6', ...me('happy', 'laugh'), items: [{ art: 'rainbow', kind: 'sky', x: 960, y: 400, h: 560, word: 6, from: 'below', glow: true, act: 'float', actAt: 9 }] },
  ],
}
// 셋째 무리는 키가 크다: 머리가 화면 위에 걸리지 않게 조금 물러선다
for (const id of ['i6-l29-u2', 'i6-l28-u2']) FILMS46[id] = FILMS46[id].map(s => (s.pipH ? { ...s, pipH: Math.round(s.pipH * 0.87) } : s))
