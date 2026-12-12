// apps/web/src/components/csat/goal/v2/PastRoads.tsx
'use client'
// 지나온 길 — 길 탭 머리의 회차 단추(가장 옛 회차 … 지금). 누르면 그 회차까지의 길을 같은 길 그림으로 넘겨 본다.
// 과거의 길은 서버가 지금과 같은 계산을 그 응답지의 시각으로 다시 부른 결과(GET ?asOf=)를 그대로 그린다 — 화면에서 계산하지 않는다.
// 회차 = 판정 창 밖의 옛 응답지(서버가 읽기 전용으로 준 본 시각 · past-rounds.ts) + 지금 판정에 든 응답지(sheets) — 부르는 쪽이 이어 붙여 넘긴다.
import { useCallback, useState } from 'react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'

export interface PastRoad { at: string; view: GoalReachView; sheets: EvidenceSheet[] }

/** 회차 단추 목록 — 마지막(지금)은 지금 화면 그대로. 두 장 이상일 때만 */
export function roundsOf(sheets: readonly EvidenceSheet[]): { at: string; label: string; now: boolean }[] {
  if (sheets.length < 2) return []
  return sheets.map((s, i) => ({ at: s.at, label: i === sheets.length - 1 ? '지금' : `${i + 1}회 · ${s.date.slice(5).replace('-', '.')}`, now: i === sheets.length - 1 }))
}

export function usePastRoad() {
  const [past, setPast] = useState<PastRoad | null>(null)
  const [loading, setLoading] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const pick = useCallback(async (at: string | null, index: number) => {
    setFailed(false)
    void index
    if (at === null) { setPast(null); return }
    setLoading(at)
    try {
      const res = await fetch(`/api/csat/goal-reach?asOf=${encodeURIComponent(at)}`, { cache: 'no-store' })
      const json = (await res.json().catch(() => ({}))) as { view?: GoalReachView; sheets?: EvidenceSheet[] }
      if (!res.ok || !json.view) throw new Error('past')
      setPast({ at, view: json.view, sheets: Array.isArray(json.sheets) ? json.sheets : [] })
    } catch { setFailed(true) } finally { setLoading(null) }
  }, [])
  return { past, loading, failed, pick }
}

export function PastRoundButtons({ sheets, past, loading, failed, onPick }: { sheets: readonly EvidenceSheet[]; past: PastRoad | null; loading: string | null; failed: boolean; onPick: (at: string | null, index: number) => void }) {
  const rounds = roundsOf(sheets)
  if (rounds.length === 0) return null
  const on = past?.at ?? null
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="지나온 길 — 회차" data-testid="past-rounds">
      {rounds.map((r, i) => {
        const pressed = r.now ? on === null : on === r.at
        return (
          <button key={r.at} type="button" aria-pressed={pressed} disabled={loading !== null} onClick={() => onPick(r.now ? null : r.at, i)} data-testid={`past-round-${i + 1}`}
            className={`min-h-[44px] rounded-md border px-3 text-[13px] tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${pressed ? 'border-[var(--t1)] font-semibold text-[var(--t1)]' : 'border-[var(--bd)] text-[var(--t2)]'}`}>
            {r.label}{loading === r.at ? <span className="sr-only"> · 불러오는 중</span> : null}
          </button>
        )
      })}
      {failed && <span role="alert" className="text-[13px] text-[var(--t2)]">그 회차의 길을 불러오지 못했어요.</span>}
    </div>
  )
}

/** 지나온 길을 볼 때 길 위 한 줄 — 몇 회 응답지까지의 길인지(수는 길 그림이 그때의 판정값으로 보인다) */
export function pastSays(p: PastRoad, rounds: readonly EvidenceSheet[]): string {
  const i = rounds.findIndex((s) => s.at === p.at)
  return `${i + 1}회 응답지까지의 길이에요 · ${p.at.slice(0, 10)}`
}
