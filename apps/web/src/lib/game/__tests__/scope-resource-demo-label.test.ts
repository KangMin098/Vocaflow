// apps/web/src/lib/game/__tests__/scope-resource-demo-label.test.ts
// T-0416 — 맛보기 브레드크럼 위치 문구는 훅이 준 scope.subtitle 을 따른다(조회 실패를 「빈 단어장」으로 말하지 않게).
//   label · href 는 그대로, explicit · mine · library 분기도 그대로.
import { describe, expect, it } from 'vitest'

import { gameResourceContext } from '@/lib/game/scope-resource'
import type { WordScope } from '@/lib/game/use-word-scope'

const ORDINARY = '내 단어장이 채워지면 내 단어로 바뀌어요'
const FAILURE = '내 단어를 불러오지 못해 맛보기 단어로 놀아요 — 기록되지 않아요'

const scope = (over: Partial<WordScope>): WordScope => ({
  loading: false, kind: 'mine', insufficient: false, demo: false, words: undefined, title: '내 단어', subtitle: '', chapter: null, ...over,
} as WordScope)

describe('demo 분기 — position = scope.subtitle', () => {
  it('일반 맛보기 subtitle: 지금과 같은 문구 · label · href', () => {
    expect(gameResourceContext(scope({ demo: true, subtitle: ORDINARY }))).toEqual({ type: 'custom', label: '맛보기 단어', position: ORDINARY, href: '/wordvault' })
  })
  it('조회 실패 subtitle: 그 문구를 그대로, 빈 단어장 문구가 아니다', () => {
    const r = gameResourceContext(scope({ demo: true, subtitle: FAILURE }))
    expect(r.position).toBe(FAILURE)
    expect(r.position).not.toBe(ORDINARY)
    expect([r.type, r.label, r.href]).toEqual(['custom', '맛보기 단어', '/wordvault'])
  })
})

describe('다른 분기는 그대로', () => {
  it('explicit · mine · bank', () => {
    expect(gameResourceContext(scope({ kind: 'explicit', title: 'T', subtitle: 'S' }))).toEqual({ type: 'vocab', label: 'T', position: 'S', href: '/text' })
    expect(gameResourceContext(scope({ kind: 'mine', title: 'M', subtitle: '3개 · 복습 임박순' }))).toEqual({ type: 'vocab', label: 'M', position: '3개 · 복습 임박순', href: '/wordvault' })
    expect(gameResourceContext(scope({ kind: 'bank', title: 'L', subtitle: '큐레이션 세계' }))).toEqual({ type: 'library', label: 'L', position: '큐레이션 세계', href: '/arcade' })
  })
})
