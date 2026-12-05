'use client'

// apps/web/src/components/csat/bundle/BundleList.tsx
//
// **묶음 목록(지시문 8 §3).** 한 화면에서 「지금 이어서 할 묶음 하나」가 가장 크고, 나머지는 유형 줄 목록이다(카드 나열 아님).
//   · 줄마다 유형 이름 · 문항 셋의 회차 · 진행 상태 · 시험지 준비 여부만. 가져갈 한 줄은 배우기 전에 보이지 않는다.
//   · 시험지 준비는 이 기기에 이미 놓인 문제지만 센다(내려받지 않는다).

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { paperOnDevice } from '@/components/csat/theater/ItemPaper'
import { continueBundle, readBundleProgress, stateOf, type BundleEntry, type BundleProgress, type BundleState, type StandaloneEntry } from '@/lib/csat/bundles/progress'

import styles from './bundle.module.css'

const STATE_LABEL: Record<BundleState, string> = { none: '아직', started: '하는 중', done: '끝남' }

export function BundleList({ entries, standalone = [] }: { entries: BundleEntry[]; standalone?: StandaloneEntry[] }) {
  const [progress, setProgress] = useState<BundleProgress>({})
  const [papers, setPapers] = useState<Record<string, boolean | null>>({})
  useEffect(() => {
    setProgress(readBundleProgress())
    let alive = true
    for (const e of entries) {
      void Promise.all(e.papers.map((p) => paperOnDevice(p.examId, p.nos).catch(() => false))).then((ok) => {
        if (alive) setPapers((s) => ({ ...s, [e.id]: ok.every(Boolean) }))
      })
    }
    return () => {
      alive = false
    }
  }, [entries])

  const lead = continueBundle(entries, progress)
  const rest = entries.filter((e) => e.id !== lead?.id)
  const paperText = (id: string) => (papers[id] == null ? '시험지 확인 중' : papers[id] ? '시험지 준비됨' : '시험지 필요')

  return (
    <div className={styles.list} data-testid="bundle-list">
      <h1 className={`${styles.listTitle} break-keep`}>묶음으로 배우기</h1>
      <p className={`${styles.listLead} break-keep`}>같은 설계의 두 문항을 판단하고, 둘을 겹쳐 본 뒤, 새 문항에 혼자 써 봐요.</p>
      {lead ? (
        <section className={styles.listNow} aria-label="지금 이어서 할 묶음" data-testid="bundle-list-now" data-state={stateOf(progress, lead.id)}>
          <p className={styles.listNowTag}>{stateOf(progress, lead.id) === 'started' ? '이어서' : '다음 묶음'}</p>
          <h2 className="break-keep">{lead.typeLabel}</h2>
          <p className="break-keep">{lead.exams.join(' · ')}</p>
          <p className={styles.listMeta}>{paperText(lead.id)}</p>
          <Link href={`/csat/bundle/${lead.id}`} className={styles.primary} data-testid="bundle-list-go">
            {stateOf(progress, lead.id) === 'started' ? '이어서 하기' : '시작하기'}
          </Link>
        </section>
      ) : (
        <p className={`${styles.listLead} break-keep`} data-testid="bundle-list-all-done">
          모든 묶음을 마쳤어요. 아래에서 다시 열 수 있어요.
        </p>
      )}
      <ul className={styles.listRows} aria-label="유형별 묶음">
        {rest.map((e) => (
          <li key={e.id} data-state={stateOf(progress, e.id)}>
            <Link href={`/csat/bundle/${e.id}`} className={styles.listRow} data-testid={`bundle-list-${e.id}`}>
              <b className="break-keep">{e.typeLabel}</b>
              <span className="break-keep">{e.exams.join(' · ')}</span>
              <span>{STATE_LABEL[stateOf(progress, e.id)]}</span>
              <span>{paperText(e.id)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {standalone.length ? (
        <section aria-label="묶음 없이 단독 문항으로 배우기" data-testid="bundle-list-standalone">
          <h2 className={`${styles.listLead} break-keep`}>묶음이 아직 없는 유형 — 문항 하나로 배워요</h2>
          <ul className={styles.listRows}>
            {standalone.map((s) => (
              <li key={s.id}>
                <Link href={s.href} className={styles.listRow} data-testid={`bundle-list-item-${s.typeId}`}>
                  <b className="break-keep">{s.typeLabel}</b>
                  <span className="break-keep">{s.exam}</span>
                  <span>단독 문항</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
