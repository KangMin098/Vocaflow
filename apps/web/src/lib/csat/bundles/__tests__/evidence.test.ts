// apps/web/src/lib/csat/bundles/__tests__/evidence.test.ts
//
// 묶음 메모의 결정 근거 ⊆ 서버 허용 근거(문항 분석본 골격의 정답 앵커 — /answer 의 evidenceMatch 가 쓰는 값).
// 메모가 더 넓으면 학습자가 화면이 「근거」라고 칠한 문장을 골라도 서버는 「근거 다름」이라고 답한다.
// 분석본이 좁은 유형(삽입의 앞 고리)은 묶음 JSON 의 acceptEvidence 로 묶음 경로에서만 넓힌다(지시문 5 §3) — 허용 근거 = 분석본 ∪ acceptEvidence.
// acceptEvidence 는 실제로 분석본 밖인 문장만 담는다(분석본이 고쳐지면 이 검사가 알린다).

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadItemSkeleton } from '../../skeleton'

const DIR = path.resolve(__dirname, '..')
const bundles = fs
  .readdirSync(DIR)
  .filter((f) => /^[a-z]+-\d{2}\.json$/.test(f))
  .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as { id: string; itemNotes: Record<string, { evidence: number[]; support?: number[] }>; acceptEvidence?: Record<string, number[]> })

describe('묶음 메모 근거 ⊆ 서버 허용 근거', () => {
  for (const b of bundles) {
    for (const [id, note] of Object.entries(b.itemNotes)) {
      it(`${b.id} ${id}`, () => {
        const server = loadItemSkeleton(id)?.anchors.find((a) => a.id === 'answer')?.sentences ?? []
        expect(server.length, '서버 허용 근거 없음').toBeGreaterThan(0)
        const extra = b.acceptEvidence?.[id] ?? []
        expect(extra.filter((s) => server.includes(s)), '분석본이 이미 받는 문장 — acceptEvidence 에서 지운다').toEqual([])
        expect(note.evidence.filter((s) => !server.includes(s) && !extra.includes(s))).toEqual([])
        // 뒷받침은 결정 근거와 겹치지 않는다
        expect((note.support ?? []).filter((s) => note.evidence.includes(s))).toEqual([])
      })
    }
  }
})
