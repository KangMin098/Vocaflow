// apps/web/src/lib/explainer-video/storyboards/readable.ts
// ② 읽히는 칸이란 — 95% 자를 실제 발행 글 토막 위에서(46초). 토막이 없으면 편을 그리지 않는다.

import type { Storyboard } from '../types'

export const READABLE_STORYBOARD: Storyboard = {
  key: 'readable',
  order: 2,
  title: '읽히는 칸이란',
  summary: '실제 글 한 토막 위에서 재는 「낱말의 몇 %를 아는가」',
  posterScene: 3,
  requires: ['excerpt'],
  scenes: [
    { id: 'text', seconds: 7, caption: 'V{exLevel} 칸에 놓인 실제 글 한 토막이에요' },
    { id: 'mark', seconds: 8, caption: '사전이 낱말마다 칸을 붙여요 — 내 칸 이하면 아는 낱말' },
    { id: 'count', seconds: 8, caption: 'V{exLevel}에 서면 이 토막 낱말 {exCounted}개 중 {exKnownPct}%를 알아요' },
    { id: 'new', seconds: 8, caption: '모르는 낱말은 {exNewCount}개 — 밑줄 친 낱말이에요' },
    { id: 'rule', seconds: 8, caption: '글 전체에서 {coverage}%를 넘는 가장 낮은 칸이 그 글의 「읽히는 칸」' },
    { id: 'place', seconds: 7, caption: '그래서 이 글은 사다리의 V{exLevel}에 놓였어요' },
  ],
}
