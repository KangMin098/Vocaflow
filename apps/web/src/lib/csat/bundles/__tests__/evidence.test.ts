// apps/web/src/lib/csat/bundles/__tests__/evidence.test.ts
//
// 묶음 메모의 결정 근거 ⊆ 서버 허용 근거(문항 분석본 골격의 정답 앵커 — /answer 의 evidenceMatch 가 쓰는 값).
// 메모가 더 넓으면 학습자가 화면이 「근거」라고 칠한 문장을 골라도 서버는 「근거 다름」이라고 답한다.
// 분석본이 좁아서 생긴 차이는 고칠 때까지 EVIDENCE_PENDING 에 이유와 함께 적어 두고, 고쳐지면 이 목록이 실패로 알린다.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadItemSkeleton } from '../../skeleton'

const DIR = path.resolve(__dirname, '..')
const bundles = fs
  .readdirSync(DIR)
  .filter((f) => /^[a-z]+-\d{2}\.json$/.test(f))
  .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as { id: string; itemNotes: Record<string, { evidence: number[]; support?: number[] }> })

/**
 * 분석본 교정 대상 — 메모가 맞고 서버 허용 근거가 좁은 경우(문항 · 문장 · 이유).
 * 문장 삽입은 앞 고리 · 뒤 고리가 둘 다 결정 근거인데, 골격의 정답 앵커는 삽입 자리 뒤 문장 하나만 받는다.
 */
export const EVIDENCE_PENDING: Record<string, { sentence: number; why: string }> = {
  '2026#38': { sentence: 6, why: '삽입 — 앞 고리 문장(자리 앞)을 서버가 받지 않음' },
  'M2706#39': { sentence: 4, why: '삽입 — 앞 고리 문장(자리 앞)을 서버가 받지 않음' },
  'M2706#38': { sentence: 5, why: '삽입 — 앞 고리 문장(자리 앞)을 서버가 받지 않음' },
}

describe('묶음 메모 근거 ⊆ 서버 허용 근거', () => {
  for (const b of bundles) {
    for (const [id, note] of Object.entries(b.itemNotes)) {
      it(`${b.id} ${id}`, () => {
        const server = loadItemSkeleton(id)?.anchors.find((a) => a.id === 'answer')?.sentences ?? []
        expect(server.length, '서버 허용 근거 없음').toBeGreaterThan(0)
        const pending = EVIDENCE_PENDING[id]
        const outside = note.evidence.filter((s) => !server.includes(s))
        expect(outside).toEqual(pending ? [pending.sentence] : [])
        // 뒷받침은 결정 근거와 겹치지 않는다
        expect((note.support ?? []).filter((s) => note.evidence.includes(s))).toEqual([])
      })
    }
  }
})
