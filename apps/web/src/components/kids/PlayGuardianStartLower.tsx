// apps/web/src/components/kids/PlayGuardianStartLower.tsx
'use client'
// 보호자 「시작 섬 낮추기」(M7 17) — 보호자 화면. 지금 시작 섬보다 낮은 섬만 고를 수 있다(이 칸으로는 올리지 않는다).
// 서버(lowerPlayStart)가 다시 확인한다. 응답·완료 기록은 지우지 않는다.
import { useRef, useState } from 'react'
import { usePlayNav } from '@/lib/play-port/nav'
import { lowerPlayStart } from '@/app/kids/_data/start-finder-actions'
import { lowerStartIslands } from '@/app/kids/_data/start-finder'
import { islandOfLevel } from '@/app/kids/_data/unit-check'
import type { PlayLevelAssignment } from '@/app/kids/_data/expansion'
import './play-start-finder.css'

export function PlayGuardianStartLower({ childId, islands, adjustments, onLower = lowerPlayStart }: { childId: string; islands: readonly { id: string; title: string; levels: readonly { id: string }[] }[]; adjustments: readonly Pick<PlayLevelAssignment, 'levelId'>[]; onLower?: (childId: string, island: number, requestId: string) => Promise<unknown> }) {
  const router = usePlayNav()
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [ask, setAsk] = useState<number | null>(null)
  const request = useRef<{ island: number; id: string } | null>(null)
  const latest = adjustments.at(-1)
  const current = latest ? islandOfLevel(latest.levelId, islands) ?? 1 : 1
  const lower = lowerStartIslands(current).filter(island => islands[island - 1])
  async function confirm(island: number) {
    setBusy(true); setMessage('')
    request.current = request.current?.island === island ? request.current : { island, id: crypto.randomUUID() }
    try { await onLower(childId, island, request.current.id); request.current = null; setAsk(null); setMessage('시작 섬을 낮췄어요.'); router.refresh() }
    catch { setMessage('저장하지 못했어요. 같은 단추로 다시 시도해 주세요.') }
    finally { setBusy(false) }
  }
  return <section aria-label="시작 섬 낮추기">
    <h3>시작 섬 낮추기</h3>
    <p className="break-keep">지금 시작 섬: 섬 {current}{islands[current - 1]?.title ? ` · ${islands[current - 1].title}` : ''}. 아이가 어려워하면 언제든 더 낮은 섬의 첫 묶음으로 옮길 수 있어요. 이 칸으로는 올리지 않아요.</p>
    {lower.length
      ? ask === null
        ? <div className="play-start-lower" role="group" aria-label="낮출 섬 고르기">{lower.map(island => <button key={island} type="button" disabled={busy} onClick={() => setAsk(island)}>섬 {island}</button>)}</div>
        : <div role="group" aria-label="시작 섬 낮추기 확인"><p className="break-keep">섬 {ask} 첫 묶음으로 옮길까요? 지금까지의 응답과 완료 기록은 그대로 남아요.</p><button type="button" disabled={busy} onClick={() => void confirm(ask)}>네, 섬 {ask}로</button><button type="button" disabled={busy} onClick={() => setAsk(null)}>그대로 둘게요</button></div>
      : <p className="break-keep">이미 가장 낮은 섬에서 시작해요.</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
