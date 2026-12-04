'use client'

// apps/web/src/components/csat/bundle/PaperPrep.tsx
//
// **묶음의 첫 걸음 — 시험지 준비(샘플 3차 §1).** 이 묶음 세 문항에 필요한 회차 시험지를 한 번에 보여 주고,
// 「평가원에서 받기」 · 「여기 놓기」를 주 행동으로 둔다. 기기에 이미 있는 회차는 「준비됨」.
//   · 원문은 서버에서 오지 않는다(D15) — 학습자가 놓은 공개 문제지를 이 브라우저가 읽어 기기에 둔다(PaperDrop 과 같은 길).
//   · 준비된 회차의 문항은 판단 화면에서 원문 문장을 직접 눌러 고르는 것이 주 경로다. 준비 안 된 회차는 「시험지 없이」 —
//     그 사실을 알리고 막대의 문장 번호로 종이 시험지와 맞춘다.
//   · 여는 동안(「확인 중」)에는 시작 단추가 기다린다 — 판단 화면에서 「문제지를 여는 중…」 을 만나지 않게 미리 연다.

import { useEffect, useMemo, useState } from 'react'

import { PaperDrop } from '@/components/csat/session/PaperDrop'
import { warmExamPaper } from '@/components/csat/theater/ItemPaper'
import type { PublicBundleItem } from '@/lib/csat/bundles/model'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'

import styles from './bundle.module.css'

export type PaperPrepState = 'checking' | 'ready' | 'need'

/** 묶음 문항들 → 회차별 문항 번호(처음 나온 순서) */
export function examsOf(items: readonly Pick<PublicBundleItem, 'id'>[]): { examId: string; nos: number[] }[] {
  const out: { examId: string; nos: number[] }[] = []
  for (const it of items) {
    const [examId, no] = it.id.split('#')
    const hit = out.find((x) => x.examId === examId)
    if (hit) hit.nos.push(Number(no))
    else out.push({ examId, nos: [Number(no)] })
  }
  return out
}

export function PaperPrep({ catalog, items, onChange }: {
  catalog: LearnerCatalog
  items: readonly PublicBundleItem[]
  /** 회차별 상태가 바뀔 때 */
  onChange: (state: Record<string, PaperPrepState>) => void
}) {
  const exams = useMemo(() => examsOf(items), [items])
  const [state, setState] = useState<Record<string, PaperPrepState>>(() => Object.fromEntries(exams.map((e) => [e.examId, 'checking' as const])))
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    for (const e of exams) {
      void warmExamPaper(catalog, e.examId, e.nos)
        .catch(() => false)
        .then((ok) => {
          if (alive) setState((s) => ({ ...s, [e.examId]: ok ? 'ready' : 'need' }))
        })
    }
    return () => {
      alive = false
    }
  }, [catalog, exams, tick])
  useEffect(() => {
    onChange(state)
  }, [state, onChange])

  const label = (id: string) => catalog.exams?.[id]?.label ?? id
  const need = exams.filter((e) => state[e.examId] === 'need').map((e) => e.examId)
  const checking = exams.some((e) => state[e.examId] === 'checking')

  return (
    <section className={styles.paperPrep} aria-labelledby="bundle-paper-prep-title" data-testid="bundle-paper-prep" data-busy={checking}>
      <h3 id="bundle-paper-prep-title" className={`${styles.panelTitle} break-keep`}>먼저 시험지 준비</h3>
      <p className={`${styles.hint} break-keep`}>시험지가 있으면 판단할 때 원문에서 문장을 직접 눌러 골라요. 한 번 놓으면 이 기기에 남아요.</p>
      <ul className={styles.paperList}>
        {exams.map((e) => {
          const s = state[e.examId]
          const src = catalog.papers?.[e.examId]
          return (
            <li key={e.examId} data-state={s} data-testid={`bundle-paper-${e.examId}`}>
              <b className="break-keep">{label(e.examId)}</b>
              <span className="break-keep">{e.nos.map((n) => `${n}번`).join(' · ')}</span>
              <span className={styles.paperState} role="status" aria-busy={s === 'checking'}>
                {s === 'ready' ? '준비됨' : s === 'checking' ? '확인 중…' : '필요'}
              </span>
              {s === 'need' && src ? (
                <a className={styles.quiet} href={src.url} target="_blank" rel="noreferrer" data-testid={`bundle-paper-get-${e.examId}`}>
                  평가원에서 받기
                </a>
              ) : null}
            </li>
          )
        })}
      </ul>
      {need.length ? (
        <PaperDrop
          catalog={catalog}
          needed={need}
          onLoaded={() => setTick((t) => t + 1)}
        />
      ) : null}
    </section>
  )
}
