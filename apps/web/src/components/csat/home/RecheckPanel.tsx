// apps/web/src/components/csat/home/RecheckPanel.tsx
//
// 「오늘 다시 볼 것 N」(B4) — 기출분석 첫 화면 맨 위. 목록 · 순서는 서버가 계산한다(lib/csat/recheck/due.ts).
// 링크는 같은 유형의 다른 문항(?phase=delayed&src=원 문항) — 없으면 링크 없이 안내만.
// 맞음/틀림 흐름은 점 줄 — 색만으로 말하지 않게 점 안에 ○ · ✕ 와 읽기용 낱말을 둔다.
import Link from 'next/link'

import type { RecheckDue, RecheckMark } from '@/lib/csat/recheck/due'

import styles from './criteria.module.css'
import t from './today.module.css'

const REASON: Record<RecheckDue['reason'], string> = {
  wrong: '처음에 틀린 문항',
  evidence: '맞혔지만 근거가 달랐던 문항',
  kept: '맞히고 근거도 맞은 문항',
}

export function RecheckPanel({ due, trail, typeNames }: { due: RecheckDue[]; trail: RecheckMark[]; typeNames: Record<string, string> }) {
  if (!due.length && !trail.length) return null
  const right = trail.filter((m) => m.correct).length
  return (
    <section className={t.panel} aria-labelledby="recheck-head" data-testid="recheck-panel" data-count={due.length}>
      <h2 id="recheck-head" className={t.heading}>오늘 다시 볼 것 {due.length}</h2>
      {due.length ? (
        <ol className={t.list}>
          {due.map((d, i) => (
            <li key={d.itemRef} className={t.row} data-first={i === 0}>
              {d.href ? (
                <Link className={t.link} href={d.href} data-testid="recheck-item">
                  <span className={t.kind}>{typeNames[d.typeId] ?? '기출'}</span>
                  <span className={`${t.title} break-keep`}>
                    {d.itemRef.replace('#', ' ')}번 <span className={t.sub}>· {REASON[d.reason]}</span>
                  </span>
                  <span className={t.arrow} aria-hidden="true">→</span>
                </Link>
              ) : (
                // 같은 유형의 다른 문항이 없으면 원 문항 재풀이로 보내지 않는다 — 링크 없이 까닭만
                <p className={t.link} data-testid="recheck-item-none">
                  <span className={t.kind}>{typeNames[d.typeId] ?? '기출'}</span>
                  <span className={`${t.title} break-keep`}>
                    {d.itemRef.replace('#', ' ')}번 <span className={t.sub}>· 같은 유형 문항이 아직 없어요</span>
                  </span>
                </p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className={`${t.note} break-keep`}>오늘 예정된 재확인은 모두 마쳤어요.</p>
      )}
      {trail.length ? (
        <div data-testid="recheck-trail">
          <ol className={styles.trail} aria-label={`지난 재확인 ${trail.length}번 중 맞음 ${right}번`}>
            {trail.map((m, i) => (
              <li key={`${m.itemRef}-${m.at}-${i}`} className={styles.dot} data-correct={m.correct} title={`${m.itemRef.replace('#', ' ')}번 ${m.correct ? '맞음' : '틀림'}`}>
                <span aria-hidden="true">{m.correct ? '○' : '✕'}</span>
                <span className="sr-only">{m.correct ? '맞음' : '틀림'}</span>
              </li>
            ))}
          </ol>
          <p className={`${styles.trailNote} break-keep`}>지난 재확인 {trail.length}번 · 맞음 {right} · 틀림 {trail.length - right}</p>
        </div>
      ) : null}
    </section>
  )
}
