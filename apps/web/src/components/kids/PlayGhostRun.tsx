// apps/web/src/components/kids/PlayGhostRun.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Star, TrendingUp } from 'lucide-react'
import { readGhost, writeGhost, type GhostRun } from '@/lib/play-content/ghost-run'

/** 놀이 끝: 이번 줄(진한 별)과 지난번 줄(흐린 별)을 나란히. 순위·점수·시간이 아니라 나와의 비교만. */
export function PlayGhostRun({ mode, run, done }: { mode: string; run: GhostRun; done: string }) {
  // 지난번 값은 처음 그릴 때 한 번만 읽고, 이번 값은 한 번만 쓴다(다시 그려도 자기 결과를 지난번으로 읽지 않게).
  const [last] = useState<GhostRun | null>(() => readGhost(mode))
  const written = useRef(false)
  useEffect(() => { if (written.current) return; written.current = true; writeGhost(mode, run) }, [mode, run])
  const row = (value: GhostRun, kind: 'now' | 'last') => <div className="play-ghost-line" data-line={kind}>
    <span className="play-ghost-tag break-keep">{kind === 'now' ? '이번' : '지난번'}</span>
    <span className="play-ghost-row" data-row={kind}>{Array.from({ length: value.total }, (_, index) => <Star key={index} size={kind === 'now' ? 40 : 28} data-on={index < value.got || undefined} style={{ animationDelay: `${index * 90}ms` }} />)}</span>
    <span className="play-ghost-num">{value.got}/{value.total}</span>
  </div>
  const better = !!last && run.got > last.got
  return <div className="play-ghost" role="status">
    <div className="play-ghost-card">
      <img className="play-ghost-pip" src="/kids/pip-happy-v2.webp" alt="" width={132} height={132} />
      <p className="play-ghost-title break-keep">{done}</p>
      <div className="play-ghost-board" aria-hidden="true">
        {row(run, 'now')}
        {last && row(last, 'last')}
      </div>
      {better && <p className="play-ghost-better break-keep" aria-hidden="true"><TrendingUp size={22} />지난번보다 늘었어요!</p>}
    </div>
    <span className="kids-sr">{done} 한 번에 맞힌 것 {run.got}개{last ? `, 지난번 ${last.got}개${better ? ' — 지난번보다 늘었어요!' : ''}` : ''}. 화살표로 놀이터로 돌아가요.</span>
  </div>
}
