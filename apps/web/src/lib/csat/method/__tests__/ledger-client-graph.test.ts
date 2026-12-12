// apps/web/src/lib/csat/method/__tests__/ledger-client-graph.test.ts
//
// 래칫(#16 A) — 'use client' 조각에서 원장 원본(criteria.json · lure-names.json)에 닿는 파일 목록은 늘지 않는다.
//   · item 진입점(`/csat/item/[slug]`) 목록은 0 이다(2026-12-13 — 극장 갈래 AnalysisTheater · CohesionPanel 을
//     `components/csat/theater/lazy` 의 next/dynamic 으로 떼어 정적 그래프에서 뺐다). 다시 생기면 실패한다.
//     동적 import 는 극장 갈래가 실제로 그려질 때만 받는 조각이라 이 그래프에 세지 않는다.
//   · 전체 목록(browse · admin 포함)은 기록만 — 줄면 baseline 을 갱신한다(`UPDATE_LEDGER_GRAPH=1`).
//   · 늘었으면: 새 클라이언트 코드가 `@/lib/csat/method/ledger` · `lure-names` · `takeaway` 를 값으로 import 했다.
//     클라이언트는 `ledger-core` · `lure-names-core`(타입 · 순수 함수)와 서버가 넘긴 조각(criteriaSliceOf) · 공개 뒤 reveal.ledger 를 쓴다.
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { allClientOffenders, clientOffendersFrom } from './ledger-client-graph'

const BASELINE = path.join(__dirname, 'ledger-client-graph.baseline.json')
const ITEM_ENTRY = 'app/(app)/csat/item/[slug]/page.tsx'

describe('원장 원본이 클라이언트 조각에 실리는 경로 — 래칫', () => {
  const now = { item: clientOffendersFrom(ITEM_ENTRY), all: allClientOffenders() }
  if (process.env.UPDATE_LEDGER_GRAPH === '1') fs.writeFileSync(BASELINE, `${JSON.stringify(now, null, 2)}\n`)
  const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as { item: string[]; all: string[] }

  it('item 진입점 — 원장 원본에 닿는 정적 경로 0', () => {
    expect(base.item).toEqual([])
    expect(now.item).toEqual([])
  }, 60_000)
  it('전체 클라이언트 — 새로 닿는 파일 없음(browse · admin 은 목록만)', () => {
    expect(now.all.filter((f) => !base.all.includes(f))).toEqual([])
  }, 60_000)
})
