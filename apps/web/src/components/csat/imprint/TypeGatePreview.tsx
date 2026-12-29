'use client'

// apps/web/src/components/csat/imprint/TypeGatePreview.tsx
// 개발 전용 — 유형 관문을 유형별로 돌려 본다(`/dev/csat-gate?t=R-ORDER`). 이미 본 유형은 한 줄 띠로 뜬다(「다시 보기」).
import { useRouter } from 'next/navigation'

import type { CriteriaSlice } from '@/lib/csat/method/ledger-core'
import type { GateLecture } from '@/lib/csat/method/gate-lectures'
import { TYPE_ORDER, typeName } from '@/lib/csat/imprint/roots'

import { TypeGate } from './TypeGate'

export function TypeGatePreview({ typeId, criteria, lecture }: { typeId: string; criteria: CriteriaSlice | null; lecture: GateLecture | null }) {
  const router = useRouter()
  return (
    <main style={{ boxSizing: 'border-box', width: '100%', maxWidth: 760, margin: '32px auto', padding: '0 16px', display: 'grid', gap: 16 }}>
      <label>
        유형{' '}
        <select value={typeId} onChange={(e) => router.replace(`/dev/csat-gate?t=${e.target.value}`)} data-testid="gate-preview-type">
          {TYPE_ORDER.map((id) => <option key={id} value={id}>{typeName(id)} ({id})</option>)}
        </select>
      </label>
      <TypeGate key={typeId} typeId={typeId} criteria={criteria} lecture={lecture} />
    </main>
  )
}
