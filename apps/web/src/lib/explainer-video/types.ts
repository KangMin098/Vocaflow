// apps/web/src/lib/explainer-video/types.ts
// 설명 영상 7편(구간 설계 5막)의 공통 계약 — 순수 타입. 영상은 파일이 아니라 코드로 그리는 장면이다
// (「길」 첫 순간 장면 GuideSceneV2 와 같은 방식: 장면은 진행도 p 하나로 그려지고, 재생기는 p 만 옮긴다).
//
// 스토리보드(lib/explainer-video/storyboards/*.ts)는 데이터다 — 장면 순서·길이·자막 틀만 갖는다.
// 자막의 숫자는 전부 슬롯(`{name}`)이고, 슬롯 값은 서버 로더의 DB 실측(`buildExplainerInput`)에서만 온다(I5).

import type { BandSlug } from '@/lib/curriculum/bands'
import type { RungExcerpt } from '@/lib/curriculum/excerpt'

/** 편 열쇠 — ① 사다리 ② 읽히는 칸 ③~⑦ 구간 슬러그 */
export type ExplainerKey = 'ladder' | 'readable' | BandSlug

/** 자막 슬롯 값 — 못 읽은 값은 null(0 으로 접지 않는다) */
export type ExplainerSlots = Record<string, number | null>

export interface ExplainerRung {
  level: number
  capability: string | null
  /** 그 칸의 발행 책+글 수 — 공급을 못 읽었으면 null */
  published: number | null
}

/** 서버가 만들어 클라이언트 재생기로 넘기는 직렬화 가능한 입력 하나 */
export interface ExplainerInput {
  slots: ExplainerSlots
  rungs: ExplainerRung[]
  /** ② 에서 쓰는 실제 글 토막 — 없으면 null */
  excerpt: RungExcerpt | null
}

export interface StoryboardScene {
  /** 장면 부품이 고르는 열쇠 — 편 안에서 유일 */
  id: string
  seconds: number
  /** 자막 틀 — 숫자는 `{slot}` 으로만 쓴다(숫자 글자 금지 · 테스트가 막는다) */
  caption: string
  /** 틀의 슬롯 중 하나라도 null 이면 대신 쓰는 자막(슬롯 없음) */
  fallback?: string
}

export interface Storyboard {
  key: ExplainerKey
  /** 편 번호(①~⑦) */
  order: number
  title: string
  /** 재생 전 포스터 아래 한 줄 */
  summary: string
  /** 포스터로 보여 줄 장면(끝 상태로 그린다) */
  posterScene: number
  scenes: readonly StoryboardScene[]
  /** 이 입력이 없으면 편 전체를 그리지 않는다(지키지 못할 자리를 두지 않는다) */
  requires?: readonly ('excerpt' | 'rungs')[]
}
