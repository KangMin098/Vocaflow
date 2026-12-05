// apps/web/src/lib/explainer-video/storyboards/adult.ts
// ⑦ 일반 — 목적 트랙 입구(3막 K)를 그대로 찍는다(43초). 숫자는 슬롯(정의값)만.

import type { Storyboard } from '../types'

export const ADULT_STORYBOARD: Storyboard = {
  key: 'adult',
  order: 7,
  title: '일반 — 목적에 맞는 칸까지',
  summary: '목적 하나를 고르면 그 서가와 단어장 묶음으로 이어져요',
  posterScene: 2,
  requires: ['rungs'],
  scenes: [
    {
      id: 'ladder',
      seconds: 8,
      caption: '일반은 정해진 칸이 없어요 — {rungs}칸 어디서든 시작해요',
      fallback: '일반은 정해진 칸이 없어요 — 어느 칸에서든 시작해요',
    },
    { id: 'purposes', seconds: 9, caption: '목적 {purposes}가지 중 하나를 골라요', fallback: '먼저 목적 하나를 골라요' },
    { id: 'pick', seconds: 9, caption: '목적을 고르면 그 서가와 단어장 묶음이 펼쳐져요' },
    { id: 'shelf', seconds: 9, caption: '원서 읽기는 내 칸에서 읽히는 책부터 열려요' },
    { id: 'climb', seconds: 8, caption: '목적에 맞는 칸까지 원문으로 한 칸씩 올라가요' },
  ],
}
