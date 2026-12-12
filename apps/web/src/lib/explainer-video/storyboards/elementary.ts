// apps/web/src/lib/explainer-video/storyboards/elementary.ts
// ④ 초등 — 파닉스 동작판(3막 I)을 그대로 찍는다(49초). 숫자는 슬롯(정의값)만.

import type { Storyboard } from '../types'

export const ELEMENTARY_STORYBOARD: Storyboard = {
  key: 'elementary',
  order: 4,
  title: '초등 — 소리 규칙으로 읽기',
  summary: '글자 조각으로 낱말을 만들고, 한 줄을 읽고, 이야기책 한 권을 끝까지',
  posterScene: 1,
  requires: ['rungs'],
  scenes: [
    { id: 'tiles', seconds: 8, caption: '글자 조각이 흩어져 있어요' },
    { id: 'build', seconds: 9, caption: '조각을 소리 순서대로 놓으면 낱말이 돼요' },
    {
      id: 'rules',
      seconds: 9,
      caption: '짧은 모음에서 이중 글자까지 — 소리 규칙 {phonicsUnits}단원',
      fallback: '짧은 모음에서 이중 글자까지 소리 규칙을 차례로 익혀요',
    },
    { id: 'sentence', seconds: 8, caption: '만든 낱말이 든 한 줄을 읽어요' },
    { id: 'book', seconds: 8, caption: '짧은 이야기책 한 권을 끝까지 읽어요' },
    {
      id: 'rung',
      seconds: 7,
      caption: '초등은 보통 V{elementaryFrom}~V{elementaryTo} 칸에 서요',
      fallback: '초등은 사다리의 아래쪽 칸에 서요',
    },
  ],
}
