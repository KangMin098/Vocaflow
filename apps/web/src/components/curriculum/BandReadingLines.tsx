// apps/web/src/components/curriculum/BandReadingLines.tsx
// 「혼자 읽는 글·책 n」·「함께 읽는 그림책 n · 새 낱말 m개」 두 줄(서버 컴포넌트) —
// /for/preschool · /for/elementary 와 학습자 서가(/library/books · /library/scripts, 미취학·초등 학습자)가 같이 쓴다.
// 숫자는 DB 실측만, 못 읽으면 「집계 준비 중」. 정의는 lib/curriculum/reading-lines.ts 머리 주석.
// `lines` 를 넘기면 DB 를 읽지 않고 그 값을 그린다 — 도서 서재는 진열된 책을 센 값을 넘긴다(6막 2차 N2).

import { bandById, shelfRange } from '@/lib/curriculum/bands'
import { loadBandOpenCounts, loadBandReadAlongStats } from '@/lib/curriculum/load'
import { UNKNOWN, readingLines, wantsReadingLines, type ReadingLine } from '@/lib/curriculum/reading-lines'
import type { AudienceBand } from '@/lib/learner/audience'
import { createAdminClient } from '@/lib/supabase/admin'

export async function BandReadingLines({
  band,
  className = '',
  lines: given,
}: {
  band: AudienceBand | null
  className?: string
  lines?: readonly [ReadingLine, ReadingLine]
}) {
  if (!wantsReadingLines(band)) return null
  const def = bandById(band)
  if (!def) return null
  let lines: readonly ReadingLine[]
  if (given) {
    lines = given
  } else {
    const range = shelfRange(def)
    let db: ReturnType<typeof createAdminClient> | null = null
    try {
      db = createAdminClient()
    } catch {
      db = null
    }
    const [alone, along] = db
      ? await Promise.all([
          loadBandOpenCounts(db, def.band, range.min, range.max),
          loadBandReadAlongStats(db, def.band, range.min, range.max),
        ])
      : [null, null]
    lines = readingLines(alone, along)
  }
  return (
    <ul aria-label="두 가지 읽기" data-testid="band-reading-lines" className={`space-y-1 break-keep font-body text-[14px] text-[var(--t1)] ${className}`}>
      {lines.map((l) => (
        <li key={l.label}>
          {l.label}{' '}
          {l.value !== null ? <b className="font-mono">{l.value}</b> : <span className="text-[var(--t2)]">{UNKNOWN}</span>}
        </li>
      ))}
    </ul>
  )
}
