// apps/web/src/app/admin/play/stem/StemUnitEditor.tsx
// 탐험 유닛 편집 — 걸음 영어 다섯·보호자 칸. 저장하면 개정이 +1 되어 앞 검수·유사도는 다시 필요하다.
// 저장 키(play_stem_unit)가 아직 없으면(승인 전) 서버가 드라이런으로 바뀔 칸만 돌려준다.
'use client'

import { useState } from 'react'

import { EXPLORATION_STEPS, EXPLORATION_STEP_KO, type ExplorationStepKey, type ExplorationUnit } from '@/lib/play-factory/stem'

const BTN = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const FIELD = 'w-full rounded-lg border border-[var(--bd)] p-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
type ParentKey = 'learnKo' | 'homeTryKo' | 'materialsKo' | 'findAtHomeKo' | 'misconceptionKo'
const PARENT: readonly { key: ParentKey; label: string }[] = [
  { key: 'learnKo', label: '만나는 것' },
  { key: 'homeTryKo', label: '집에서 해 보기' },
  { key: 'materialsKo', label: '준비물' },
  { key: 'findAtHomeKo', label: '우리 집에서 찾아보기' },
  { key: 'misconceptionKo', label: '헷갈리는 생각' },
]

interface SaveResponse { status?: string; changed?: string[]; unit?: ExplorationUnit; currentRevision?: number; error?: string }

export function StemUnitEditor({ unit, stored }: { unit: ExplorationUnit; stored: boolean }) {
  const [steps, setSteps] = useState<Record<ExplorationStepKey, string>>(() => Object.fromEntries(EXPLORATION_STEPS.map((k) => [k, unit.steps[k]?.en ?? ''])) as Record<ExplorationStepKey, string>)
  const [parent, setParent] = useState<Record<ParentKey, string>>(() => Object.fromEntries(PARENT.map((p) => [p.key, unit.parent[p.key] ?? ''])) as Record<ParentKey, string>)
  const [questions, setQuestions] = useState<string[]>(() => [unit.parent.questionsKo?.[0] ?? '', unit.parent.questionsKo?.[1] ?? ''])
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/admin/play/stem-unit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: unit.id, baseRevision: unit.contentRevision, steps, parent: { ...parent, questionsKo: questions } }) })
      const json = (await res.json()) as SaveResponse
      if (json.error) throw new Error(json.error)
      if (json.status === 'conflict') setStatus(`다른 편집이 먼저 저장됐습니다(현재 개정 ${json.currentRevision}). 새로 읽은 뒤 다시 고치세요.`)
      else if (json.status === 'dry_run') setStatus(`드라이런 — 저장 키가 아직 없어 쓰지 않았습니다(승인 대기). 바뀔 칸: ${json.changed?.join(', ')} · 개정 ${unit.contentRevision}→${json.unit?.contentRevision}`)
      else if (json.status === 'unchanged') setStatus('바뀐 칸이 없습니다.')
      else if (json.status === 'saved') setStatus(`저장했습니다 — 개정 ${json.unit?.contentRevision}. 검수·유사도를 다시 받아야 합니다. 화면을 새로 읽으세요.`)
      else setStatus('유닛을 찾지 못했습니다.')
    } catch (e) {
      setStatus(e instanceof Error ? e.message : '저장 실패')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3 rounded-lg border border-[var(--bd)] p-4 text-sm" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h3 className="font-semibold">편집 — 개정 {unit.contentRevision} · {stored ? 'DB 저장본' : '정적 초안(저장 키 승인 전 · 드라이런)'}</h3>
      {EXPLORATION_STEPS.map((k) => (
        <label key={k} className="block">
          <span className="block">{EXPLORATION_STEP_KO[k]} (영어)</span>
          <textarea lang="en" className={FIELD} rows={2} value={steps[k]} onChange={(e) => setSteps((s) => ({ ...s, [k]: e.target.value }))} />
        </label>
      ))}
      {PARENT.map((p) => (
        <label key={p.key} className="block">
          <span className="block">{p.label}</span>
          <textarea className={FIELD} rows={2} value={parent[p.key]} onChange={(e) => setParent((s) => ({ ...s, [p.key]: e.target.value }))} />
        </label>
      ))}
      {[0, 1].map((n) => (
        <label key={n} className="block">
          <span className="block">같이 이야기할 질문 {n + 1}</span>
          <input className={FIELD} value={questions[n]} onChange={(e) => setQuestions((q) => q.map((x, i) => (i === n ? e.target.value : x)))} />
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={BTN} disabled={busy}>{busy ? '저장 중…' : stored ? '저장(개정 +1)' : '드라이런 저장'}</button>
        {status && <span role="status">{status}</span>}
      </div>
    </form>
  )
}
