'use client'

// apps/web/src/components/csat/bundle/BundlePaper.tsx
//
// 묶음의 원문 곁판 — 문항 화면(AnalysisTheater)과 같은 기기 문제지(`ItemPaper`)를 옆에 띄운다. 시험지와 막대를 오가며 번호를 세지 않게.
//   · 원문 글자는 서버에서 오지 않는다(D15) — 학습자 기기에 읽힌 문제지만. 없으면 ItemPaper 안의 PaperDrop 안내가 뜨고, 문장 막대가 그대로 주 경로다.
//   · 짚기(onPick)가 있으면 문제지 위 문장을 눌러 고른다 — 누른 범위를 골격 문장 번호로(`skeletonSentenceForRange`).
//   · 공개 뒤에는 근거(실선) · 비튼 자리(점선)를 문제지 위에도 그린다(ItemPaper tones).
// 곁판일 뿐 두 번째 과제가 아니다 — 단추 · 주 행동이 없다.

import { useCallback, useEffect, useState } from 'react'

import { paperSentenceRanges } from '@/lib/csat/attempts/paper-ranges'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import { ItemPaper, type PaperPassage, type PaperTones } from '@/components/csat/theater/ItemPaper'
import { skeletonSentenceForRange } from '@/components/csat/theater/judge-paper-pick'

import styles from './bundle.module.css'

export function BundlePaper({ catalog, itemId, label, sentences, onPick, onStatus, onLines, evidence = [], lure = [], mine = null }: {
  catalog: LearnerCatalog
  itemId: string
  label: string
  /** 골격 문장 길이 — 문제지 범위 ↔ 문장 번호 */
  sentences: number[]
  onPick?: (sentence: number) => void
  /** 문제지 상태(여는 중 · 없음 · 못 읽음 · 열림) — 판단 칸이 「문제지에서 고르기」 와 막대 중 무엇을 보일지 정한다 */
  onStatus?: (status: NonNullable<PaperPassage['status']>) => void
  /** 골격 문장 번호별 원문(기기 문제지에서 잘라 낸 글자 · 못 맞추면 null) — 판단 전 걸음이 막대 대신 원문을 그린다(seq 12 A3) */
  onLines?: (lines: (string | null)[] | null) => void
  evidence?: readonly number[]
  lure?: readonly number[]
  mine?: number | null
}) {
  const [passage, setPassageState] = useState<PaperPassage | null>(null)
  const setPassage = useCallback((p: PaperPassage) => {
    setPassageState(p)
    if (p.itemId === itemId) onStatus?.(p.status ?? 'ready')
  }, [itemId, onStatus])
  const [examId, noRaw] = itemId.split('#')
  const text = passage?.itemId === itemId ? passage.passage : null
  const ranges = (xs: readonly number[]) => paperSentenceRanges(text, sentences, xs)
  useEffect(() => {
    if (!onLines) return
    onLines(text ? sentenceLines(text, sentences) : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 글자 · 문장 길이가 바뀔 때만(부르는 쪽 콜백은 setState)
  }, [text, sentences.join(',')])
  const tones: PaperTones | null = evidence.length || lure.length || mine != null ? { answer: ranges(evidence), lure: ranges(lure), mine: mine != null ? ranges([mine]) : [], flash: [], flashKey: 0 } : null
  return (
    <aside className={styles.paper} aria-label={`기출문제 원본 · ${label}`} data-testid="bundle-paper" data-status={passage?.itemId === itemId ? passage.status ?? 'ready' : 'loading'}>
      <p className={`${styles.hint} break-keep`}>
        <b>원문</b> · {label}
        {onPick && text ? ' — 문장을 눌러 고를 수 있어요' : ''}
      </p>
      <ItemPaper
        key={itemId}
        catalog={catalog}
        examId={examId}
        no={Number(noRaw)}
        onPassageChange={setPassage}
        tones={tones}
        onSentenceSelect={
          onPick && text
            ? (r) => {
                const k = skeletonSentenceForRange(text, sentences, r)
                if (k != null) onPick(k)
              }
            : undefined
        }
      />
    </aside>
  )
}

/** 문장 번호마다 기기 문제지 원문 — 대응을 못 찾은 문장은 null(그 줄은 막대로 남는다) */
export function sentenceLines(text: string, sentences: readonly number[]): (string | null)[] {
  return sentences.map((_, i) => {
    const r = paperSentenceRanges(text, sentences, [i])
    const t = r.map((x) => text.slice(x.start, x.end)).join(' ').replace(/\s+/g, ' ').trim()
    return t || null
  })
}
