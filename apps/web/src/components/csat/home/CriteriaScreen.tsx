// apps/web/src/components/csat/home/CriteriaScreen.tsx
'use client'
//
// 「내 기준」 모아 보기(B3 · ⑥) — 맨 위 담은 수 + 유형별 작은 막대 한 줄씩, 기준은 한 줄 + 출처 문항으로 돌아가기(나머지는 「자세히」).
// 기록은 기기 + 서버 사본(`loadSyncedDissectionRecord` · /csat/formulas 와 같은 저장소). 묶음 규칙은 lib/csat/criteria.
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { groupCriteria } from '@/lib/csat/criteria/my-criteria'
import type { Formula } from '@/lib/csat/dissect'
import { loadSyncedDissectionRecord } from '@/lib/csat/session/store'

import styles from './criteria.module.css'
import { CriteriaTabs, JourneyHeader } from './JourneyHeader'

export type CriteriaState = { status: 'loading' } | { status: 'ok'; formulas: Formula[]; unavailable?: boolean } | { status: 'error' }

export function CriteriaScreen({ typeNames }: { typeNames: Record<string, string> }) {
  const [state, setState] = useState<CriteriaState>({ status: 'loading' })
  useEffect(() => {
    let live = true
    loadSyncedDissectionRecord().then(
      ({ record, reason }) => { if (live) setState({ status: 'ok', formulas: record.formulas, unavailable: reason === 'server_unavailable' }) },
      () => { if (live) setState({ status: 'error' }) },
    )
    return () => { live = false }
  }, [])
  return <CriteriaBody state={state} typeNames={typeNames} />
}

export function CriteriaBody({ state, typeNames }: { state: CriteriaState; typeNames: Record<string, string> }) {
  const groups = state.status === 'ok' ? groupCriteria(state.formulas, typeNames) : []
  const total = groups.reduce((n, g) => n + g.criteria.length, 0)
  const max = groups.reduce((n, g) => Math.max(n, g.criteria.length), 0)
  return (
    <div className={styles.wrap} data-testid="criteria-screen" data-state={state.status}>
      <JourneyHeader kind="criteria" title="담은 기준" description="내가 남긴 말과 원래 기준을 비교하고, 통하는 조건과 한계를 출처 문항에서 다시 확인해요."/>
      <CriteriaTabs current="saved"/>
      {total ? <p className={styles.count} data-testid="criteria-total">담은 기준 {total}개</p> : null}
      {state.status === 'loading' ? <p className={styles.lead} role="status">기록을 읽는 중이에요.</p> : null}
      {state.status === 'error' ? <p className={`${styles.empty} break-keep`} role="alert">기록을 읽지 못했어요. <a className={styles.link} href="/csat/criteria">다시 불러오기</a></p> : null}
      {state.status === 'ok' && state.unavailable ? <p className={`${styles.empty} break-keep`} role="status">저장된 기준을 불러오지 못해 이 기기의 기록만 보여요. <a className={styles.link} href="/csat/criteria">다시 불러오기</a></p> : null}
      {state.status === 'ok' && !state.unavailable && !groups.length ? (
        <div className={`${styles.empty} break-keep`} data-testid="criteria-empty">
          <p>한 바퀴의 기준 단계에서 담으면 여기 쌓여요.</p>
          <Link className={styles.link} href="/csat#csat-today">첫 문항 풀러 가기</Link>
        </div>
      ) : null}
      {groups.length ? (
        <ul className={styles.dist} aria-label="유형별 기준 수" data-testid="criteria-dist">
          {groups.map((g) => (
            <li key={g.typeId || 'other'} className={styles.distRow}>
              <a className={`${styles.distLabel} break-keep`} href={`#crit-${g.typeId || 'other'}`}>{g.typeName}</a>
              <span className={styles.distTrack} aria-hidden="true">
                <span className={styles.distFill} style={{ width: `${Math.max(6, Math.round((g.criteria.length / max) * 100))}%` }} />
              </span>
              <span className={styles.distNum}>{g.criteria.length}개</span>
            </li>
          ))}
        </ul>
      ) : null}
      {groups.map((g) => {
        const hid = `crit-${g.typeId || 'other'}`
        return (
          <section key={hid} className={styles.group} aria-labelledby={hid} data-testid="criteria-group">
            <h2 id={hid} className={styles.groupHead}>{g.typeName} · {g.criteria.length}</h2>
            <ul className={styles.list}>
              {g.criteria.map((c) => {
                const back = c.sources[0]
                const cased = c.sources.some((s) => s.case)
                const more = c.original || c.conditions || c.limit || c.sources.length > 1 || cased
                return (
                  <li key={c.tag} className={styles.item} data-testid="criteria-item">
                    <div className={styles.row}>
                      <p className={`${styles.text} break-keep`}>{c.text}</p>
                      {back ? <Link className={styles.back} href={back.href} data-testid="criteria-source">{back.itemId.replace('#', ' ')}번으로</Link> : null}
                    </div>
                    {more ? (
                      <details className={styles.more}>
                        <summary className={styles.moreSum}>자세히</summary>
                        {c.original ? <p className={`${styles.orig} break-keep`}>원문: {c.original}</p> : null}
                        {c.conditions ? <p className={`${styles.cond} break-keep`}>통하는 조건: {c.conditions}</p> : null}
                        {c.limit ? <p className={`${styles.cond} break-keep`}>안 통하는 조건: {c.limit}</p> : null}
                        {cased ? (
                          <ul className={styles.sources} aria-label="이 한 줄을 만난 문항" data-testid="criteria-cases">
                            {c.sources.map((s) => (
                              <li key={s.itemId} className="break-keep">
                                <Link className={styles.link} href={s.href} data-testid="criteria-source">{s.itemId.replace('#', ' ')}번</Link>
                                {s.case ? <span> — {s.case}</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : c.sources.length > 1 ? (
                          <ul className={styles.sources} aria-label="이 기준을 얻은 다른 문항">
                            {c.sources.slice(1).map((s) => (
                              <li key={s.itemId}>
                                <Link className={styles.link} href={s.href} data-testid="criteria-source">{s.itemId.replace('#', ' ')}번으로 돌아가기</Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </details>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
