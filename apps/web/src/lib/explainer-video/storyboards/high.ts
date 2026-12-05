// apps/web/src/lib/explainer-video/storyboards/high.ts
// ⑥ 고등 — 시험 지문을 끝까지 읽고 근거 문장으로 답을 고르는 흐름(50초). 숫자는 슬롯(정의값)만.

import type { Storyboard } from '../types'

export const HIGH_STORYBOARD: Storyboard = {
  key: 'high',
  order: 6,
  title: '고등 — 근거로 답하기',
  summary: '지문을 끝까지 읽고, 근거가 되는 문장으로 선택지를 가려요',
  posterScene: 2,
  requires: ['rungs'],
  scenes: [
    { id: 'passage', seconds: 8, caption: '시험 지문 한 편을 처음부터 끝까지 읽어요' },
    { id: 'question', seconds: 8, caption: '문제가 묻는 것을 먼저 붙들어요' },
    { id: 'evidence', seconds: 10, caption: '답의 근거가 되는 문장을 지문에서 찾아요' },
    { id: 'choose', seconds: 9, caption: '근거와 맞는 선택지만 남겨요' },
    { id: 'trace', seconds: 8, caption: '지운 선택지가 지문의 어디서 어긋났는지 대 봐요' },
    {
      id: 'rung',
      seconds: 7,
      caption: '고등은 보통 V{highFrom}~V{highTo} 칸에 서요',
      fallback: '고등은 사다리의 위쪽 칸에 서요',
    },
  ],
}
