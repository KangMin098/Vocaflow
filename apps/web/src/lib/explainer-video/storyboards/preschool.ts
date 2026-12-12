// apps/web/src/lib/explainer-video/storyboards/preschool.ts
// ③ 미취학 — 소리 놀이(3막 H) 세 동작판을 그대로 찍는다(50초). 숫자는 슬롯(정의값)만.

import type { Storyboard } from '../types'

export const PRESCHOOL_STORYBOARD: Storyboard = {
  key: 'preschool',
  order: 3,
  title: '미취학 — 소리와 그림',
  summary: '듣고 짚기 · 그림–낱말 짝 · 한 줄 따라 읽기로 첫 낱말을 만나요',
  posterScene: 3,
  requires: ['rungs'],
  scenes: [
    { id: 'hear', seconds: 8, caption: '소리를 먼저 들어요 — 낱말은 그림과 함께 와요' },
    { id: 'point', seconds: 9, caption: '들은 소리에 맞는 그림을 짚어요' },
    { id: 'pair', seconds: 9, caption: '그림을 보고 맞는 낱말을 골라요' },
    { id: 'line', seconds: 9, caption: '한 줄을 들으며 낱말을 하나씩 따라가요' },
    { id: 'along', seconds: 8, caption: '그림책은 보호자와 함께 읽어요 — 혼자 읽기는 그다음이에요' },
    {
      id: 'rung',
      seconds: 7,
      caption: '미취학 아이는 보통 V{preschoolFrom}~V{preschoolTo} 칸에 서요',
      fallback: '미취학 아이는 사다리의 가장 아래 칸에 서요',
    },
  ],
}
