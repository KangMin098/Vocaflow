// apps/web/src/lib/csat/imprint/samples.ts
//
// **각인 층 예문 — 지은 영어 문장**(seq 12 §1 원칙 6). 기출 원문은 싣지 않는다.
//   · HANDS: 대문 아래 「손으로 해 보는 네 동작」 — 뿌리마다 한 벌(시안 `samples/imprint-prototype.html` §2 그대로).
//   · GATE: 유형 관문 장면 — 뿌리마다 두세 벌. 유형별 차이는 원장 essence 자막이 내고, 예문은 유형 순번으로 고른다.
//   · 여기 있는 한국어는 장면 안 조작 안내(「…눌러 보세요」)와 선지 모양 꼬리표뿐이다. 방법 문장은 원장에서 읽는다.
import type { RootId } from './roots'

/** R1 뜻을 옮긴다 — 지문 조각을 눌러 선지 빈 칸으로 옮긴다 */
export interface HandR1 { root: 'R1'; ask: string; before: string; frag: string; after: string; optLabel: string; optPre: string; filled: string }
/** R2 방향부터 — 뒤집는 말을 누르면 화살표가 뒤집히고 반대쪽 선지가 지워진다 */
export interface HandR2 { root: 'R2'; ask: string; before: string; turn: string; after: string; out: string; keep: string }
/** R3 이음 — 받는 말을 누르면 받을 말까지 선이 그려진다 */
export interface HandR3 { root: 'R3'; ask: string; givenPre: string; target: string; givenPost: string; nextLabel: string; anchor: string; nextPost: string }
/** R4 맞댄다 — 선지 값 하나를 누르면 같은 항목 줄에 겹쳐 어긋남이 주황으로 */
export interface HandR4 { root: 'R4'; ask: string; rows: [string, string][]; row: number; optLabel: string; optPre: string; value: string; optPost: string }
export type HandSample = HandR1 | HandR2 | HandR3 | HandR4

export const HANDS: Readonly<Record<RootId, HandSample>> = {
  R1: {
    root: 'R1',
    ask: '지문에서 선지와 같은 뜻인 조각을 눌러 보세요.',
    before: 'People who eat together talk longer. Over shared meals, even strangers ',
    frag: 'begin to trust each other',
    after: '.',
    optLabel: '선지 ③',
    optPre: '함께 먹는 자리는',
    filled: '믿음을 만든다',
  },
  R2: {
    root: 'R2',
    ask: '뒤집는 말을 눌러 방향을 먼저 정해 보세요.',
    before: 'The plan looked cheap.',
    turn: 'But',
    after: 'its hidden costs ______ .',
    out: 'soon disappeared',
    keep: 'kept growing',
  },
  R3: {
    root: 'R3',
    ask: '단락 첫머리의 받는 말을 눌러 받을 말까지 이어 보세요.',
    givenPre: '주어진 글 … farmers invented ',
    target: 'iron plows and wheels',
    givenPost: '.',
    nextLabel: '(B)',
    anchor: 'These tools',
    nextPost: ' changed how much land one family could work.',
  },
  R4: {
    root: 'R4',
    ask: '선지에서 값 하나를 눌러 안내문 같은 항목에 대 보세요.',
    rows: [['대상', '초등학생'], ['시간', '토요일 오전 10시'], ['참가비', '무료']],
    row: 1,
    optLabel: '선지 ④',
    optPre: '토요일',
    value: '오후',
    optPost: '에 열린다',
  },
}

/** 유형 관문 — R1 「합쳐서 비운다」: 흩어진 조각이 한 말로 모이고 그 자리가 비워진다 */
export interface GateR1 { root: 'R1'; lines: { pre: string; frag: string; post: string }[]; lead: string; merged: string }
/** R2 「방향이 뒤집힌다」: 앞 문장 → 뒤집는 말 → 뒤 문장의 빈 자리, 두 선지 중 반대쪽이 지워진다 */
export interface GateR2 { root: 'R2'; before: string; turn: string; after: string; out: string; keep: string }
/** R3 「고리를 숨긴다」: 받을 말 · 받는 말 사이의 선이 끊기고 단락이 섞인다 */
export interface GateR3 { root: 'R3'; given: string; target: string; anchor: string; next: string }
/** R4 「값 하나를 바꾼다」: 원문 항목 줄에서 값 하나만 바뀐 선지가 만들어진다 */
export interface GateR4 { root: 'R4'; rows: [string, string][]; row: number; from: string; to: string; optPre: string; optPost: string }
export type GateSample = GateR1 | GateR2 | GateR3 | GateR4

export const GATE: Readonly<Record<RootId, readonly GateSample[]>> = {
  R1: [
    {
      root: 'R1',
      lines: [
        { pre: 'Strangers who share a meal ', frag: 'talk longer', post: '.' },
        { pre: 'Teams that eat together ', frag: 'report fewer conflicts', post: '.' },
        { pre: 'Even rivals ', frag: 'soften over food', post: '.' },
      ],
      lead: 'In short,',
      merged: 'eating together builds trust',
    },
    {
      root: 'R1',
      lines: [
        { pre: 'Walkers in parks ', frag: 'sleep better', post: '.' },
        { pre: 'Office plants ', frag: 'lower stress', post: '.' },
        { pre: 'A window view ', frag: 'speeds recovery', post: '.' },
      ],
      lead: 'Put simply,',
      merged: 'nature restores the body',
    },
    {
      root: 'R1',
      lines: [
        { pre: 'Children who explain a rule ', frag: 'remember it longer', post: '.' },
        { pre: 'Students who teach a friend ', frag: 'find their own gaps', post: '.' },
        { pre: 'Writers who summarize ', frag: 'see the main point', post: '.' },
      ],
      lead: 'That is,',
      merged: 'teaching is a way of learning',
    },
  ],
  R2: [
    { root: 'R2', before: 'The plan looked cheap.', turn: 'But', after: 'its hidden costs ______ .', out: 'soon disappeared', keep: 'kept growing' },
    { root: 'R2', before: 'Many think rest wastes time.', turn: 'In fact,', after: 'short breaks ______ focus.', out: 'weaken', keep: 'sharpen' },
  ],
  R3: [
    { root: 'R3', given: 'Early farmers invented iron plows and wheels.', target: 'iron plows and wheels', anchor: 'These tools', next: 'These tools changed how much land one family could work.' },
    { root: 'R3', given: 'A small town built its first public library.', target: 'its first public library', anchor: 'The building', next: 'The building soon became the busiest place in town.' },
  ],
  R4: [
    { root: 'R4', rows: [['대상', '초등학생'], ['시간', '토요일 오전 10시'], ['참가비', '무료']], row: 1, from: '오전', to: '오후', optPre: '토요일 ', optPost: '에 열린다' },
    { root: 'R4', rows: [['장소', '시립 도서관 2층'], ['인원', '선착순 20명'], ['준비물', '필기구']], row: 1, from: '20명', to: '30명', optPre: '선착순 ', optPost: '까지 받는다' },
  ],
}

/** 유형의 관문 예문 — 같은 뿌리 안에서 유형 순번으로 돌려 고른다(결정적) */
export function gateSampleFor(root: RootId, typeIndexInRoot: number): GateSample {
  const list = GATE[root]
  return list[((typeIndexInRoot % list.length) + list.length) % list.length]
}
