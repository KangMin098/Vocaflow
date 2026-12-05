// apps/web/src/lib/explainer-video/storyboards/middle.ts
// ⑤ 중등 — 구문독해 동작판(3막 J)을 그대로 찍는다(51초). 숫자는 슬롯(정의값)만.

import type { Storyboard } from '../types'

export const MIDDLE_STORYBOARD: Storyboard = {
  key: 'middle',
  order: 5,
  title: '중등 — 끊어 읽기',
  summary: '긴 문장을 덩어리로 끊고, 덩어리마다 하는 일을 보며 앞에서부터 읽어요',
  posterScene: 3,
  requires: ['rungs'],
  scenes: [
    { id: 'sentence', seconds: 8, caption: '교과서 밖 글에서 만난 긴 문장 하나' },
    { id: 'slash', seconds: 10, caption: '낱말 사이에 「/」를 세워 덩어리로 끊어요' },
    { id: 'compare', seconds: 9, caption: '보기와 대 보면 같은 자리와 다른 자리가 보여요' },
    { id: 'roles', seconds: 9, caption: '덩어리마다 하는 일이 있어요 — 누가 · 어디 · 무엇을' },
    { id: 'flow', seconds: 8, caption: '덩어리 순서대로 읽으면 앞에서부터 뜻이 잡혀요' },
    {
      id: 'rung',
      seconds: 7,
      caption: '중등은 보통 V{middleFrom}~V{middleTo} 칸에 서요',
      fallback: '중등은 사다리의 가운데 칸에 서요',
    },
  ],
}
