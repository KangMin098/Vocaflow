// apps/web/src/lib/explainer-video/storyboards/ladder.ts
// ① 열두 칸의 사다리 — 전체 지도를 47초에. 숫자는 슬롯(실측)만.

import type { Storyboard } from '../types'

export const LADDER_STORYBOARD: Storyboard = {
  key: 'ladder',
  order: 1,
  title: '열두 칸의 사다리',
  summary: '영어 읽기를 칸으로 나눈 지도 — 칸마다 지금 놓인 책과 글',
  posterScene: 3,
  requires: ['rungs'],
  scenes: [
    { id: 'rise', seconds: 7, caption: '영어 읽기를 {rungs}칸으로 나눴어요', fallback: '영어 읽기를 칸으로 나눴어요' },
    { id: 'rule', seconds: 8, caption: '한 칸은 「글의 낱말 {coverage}%를 아는 자리」예요', fallback: '한 칸은 글의 낱말을 거의 다 아는 자리예요' },
    { id: 'bands', seconds: 9, caption: '나이 구간은 칸의 겹치는 범위예요 — 상한이 아니에요' },
    { id: 'supply', seconds: 9, caption: '지금 칸마다 놓인 책 {books}권 · 글 {articles}편', fallback: '칸마다 놓인 책과 글은 집계 준비 중이에요' },
    { id: 'peak', seconds: 7, caption: '가장 많이 놓인 칸은 V{peakLevel}', fallback: '칸마다 놓인 양이 달라요' },
    { id: 'you', seconds: 7, caption: '내 칸을 찾으면, 그 칸에서 읽히는 글부터 시작해요' },
  ],
}
