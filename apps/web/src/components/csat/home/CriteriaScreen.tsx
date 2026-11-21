// apps/web/src/components/csat/home/CriteriaScreen.tsx
'use client'
//
// 「내 기준」 모아 보기(B3) — 해설 극장에서 담은 기준을 유형별로 묶고, 각 기준에서 출처 문항으로 되돌아간다.
// 기록은 기기 + 서버 사본(`loadSyncedDissectionRecord` · /csat/formulas 와 같은 저장소). 묶음 규칙은 lib/csat/criteria.
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { groupCriteria } from '@/lib/csat/criteria/my-criteria'
import type { Formula } from '@/lib/csat/dissect'
import { loadSyncedDissectionRecord } from '@/lib/csat/session/store'

import styles from './criteria.module.css'

export type CriteriaState = { status: 'loading' } | { status: 'ok'; formulas: Formula[] } | { status: 'error' }

export function CriteriaScreen({ typeNames }: { typeNames: Record<string, string> }) {
  const [state, setState] = useState<CriteriaState>({ status: 'loading' })
  useEffect(() => {
    let live = true
    loadSyncedDissectionRecord().then(
      ({ record }) => { if (live) setState({ status: 'ok', formulas: record.formulas }) },
      () => { if (live) setState({ status: 'error' }) },
    )
    return () => { live = false }
  }, [])
  return <CriteriaBody state={state} typeNames={typeNames} />
}

export function CriteriaBody({ state, typeNames }: { state: CriteriaState; typeNames: Record<string, string> }) {
  const groups = state.status === 'ok' ? groupCriteria(state.formulas, typeNames) : []
  return (
    <div className={styles.wrap} data-testid="criteria-screen" data-state={state.status}>
      <h1 className={styles.heading}>내 기준</h1>
      <p className={`${styles.lead} break-keep`}>문항을 대조하고 담은 기준이에요. 같은 유형이 다시 나오면 여기 적은 말로 먼저 판단해 보세요.</p>
      {state.status === 'loading' ? <p className={styles.lead} role="status">기록을 읽는 중이에요.</p> : null}
      {state.status === 'error' ? <p className={`${styles.empty} break-keep`} role="alert">기록을 읽지 못했어요. 잠시 뒤 다시 열어 주세요.</p> : null}
      {state.status === 'ok' && !groups.length ? (
        <div className={`${styles.empty} break-keep`} data-testid="criteria-empty">
          <p>아직 담은 기준이 없어요. 문항에서 처음 판단과 대조를 마치면 기준 카드가 나와요. 내 말로 고쳐 담으면 여기에 유형별로 모여요.</p>
          <Link className={styles.link} href="/csat/browse">풀 문항 고르러 가기</Link>
        </div>
      ) : null}
      {groups.map((g) => {
        const hid = `crit-${g.typeId || 'other'}`
        return (
          <section key={hid} className={styles.group} aria-labelledby={hid} data-testid="criteria-group">
            <h2 id={hid} className={styles.groupHead}>{g.typeName} · {g.criteria.length}</h2>
            <ul className={styles.list}>
              {g.criteria.map((c) => (
                <li key={c.tag} className={styles.item} data-testid="criteria-item">
                  <p className={`${styles.text} break-keep`}>{c.text}</p>
                  {c.original ? <p className={`${styles.orig} break-keep`}>원문: {c.original}</p> : null}
                  {c.conditions ? <p className={`${styles.cond} break-keep`}>통하는 조건: {c.conditions}</p> : null}
                  {c.limit ? <p className={`${styles.cond} break-keep`}>안 통하는 조건: {c.limit}</p> : null}
                  {c.sources.length ? (
                    <ul className={styles.sources} aria-label="이 기준을 얻은 문항">
                      {c.sources.map((s) => (
                        <li key={s.itemId}>
                          <Link className={styles.link} href={s.href} data-testid="criteria-source">{s.itemId.replace('#', ' ')}번으로 돌아가기</Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
