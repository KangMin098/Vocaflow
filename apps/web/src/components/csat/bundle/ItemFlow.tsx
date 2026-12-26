'use client'

// apps/web/src/components/csat/bundle/ItemFlow.tsx
//
// **단독 문항 새 과정(지시 10 P5)** — `/csat/item/[slug]` 에서 item-v1 자료가 있는 문항을 「먼저 판단 → 장면 → 가져갈 한 줄」로 연다.
// 묶음 화면의 공부 문항 부품(StudyItem)을 그대로 쓰고, 흐름 id(item-<slug>)로 묶음 라우트에서 공개 뒤 자료 · 강의 조각을 받는다.
// 받는 것은 PublicBundle(정답 없음)뿐이다. 그 문항이 든 묶음이 있으면 마침 화면에서 묶음으로 가는 길을 보인다.
// 이벤트: 진입은 문항 화면의 screen_viewed 가 세고, 장면 · 행동은 묶음과 같은 csat_bundle_step(item 0)으로 센다(새 이벤트 이름 없음 — DB 허용 목록 그대로).

import Link from 'next/link'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

import type { PublicBundle } from '@/lib/csat/bundles/model'
import type { GateLecture } from '@/lib/csat/method/gate-lectures'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'

import { focusFirst, TypeGate } from '@/components/csat/imprint/TypeGate'

import { PaperReadyContext, StudyItem, trackStep } from './BundleSteps'
import type { AdapterFactory } from './FragmentPlayer'
import styles from './bundle.module.css'

export function ItemFlow({ flow, bundleLink = null, fullHref, recheck = null, makeAdapter, paperCatalog = null, after = null, gateLecture = null }: { /** 유형 관문 강의(26유형 대본) — 서버가 이 유형 것 하나만 넘긴다(재확인 진입에는 관문이 서지 않는다) */ gateLecture?: GateLecture | null; flow: PublicBundle; bundleLink?: { id: string; typeLabel: string } | null; fullHref: string; /** 재확인 진입(?phase=delayed&src=) — 한 줄을 가린 채 판단부터 */ recheck?: { src: string } | null; makeAdapter?: AdapterFactory; paperCatalog?: LearnerCatalog | null; /** 공개 뒤 「한 줄」이 나온 다음에만 보이는 칸(전이 연결) — 제출 전에는 그리지 않는다 */ after?: ReactNode }) {
  const [done, setDone] = useState(false)
  const [taken, setTaken] = useState(false)
  // 한 줄 장면에 들어서면 그 뒤로는 계속 연다(다음 · 마침으로 가도 닫지 않는다)
  const onPhase = useCallback((p: string) => { if (p === 'take') setTaken(true) }, [])
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const item = flow.items[0] ?? null

  useEffect(() => {
    trackStep('start', { item: 0 })
  }, [flow.id])
  useEffect(() => {
    if (!done) return
    heading.current?.focus()
    heading.current?.scrollIntoView?.({ block: 'start' })
  }, [done])

  if (!item) return null
  const showAfter = after != null && (taken || done)
  return (
    <div className={styles.flow} data-testid="item-flow" data-stage={done ? 'finish' : 'item0'} data-recheck={recheck ? 'true' : undefined}>
      <header>
        <p className={`${styles.eyebrow} break-keep`}>{recheck ? '다시 확인 · 한 줄은 가려 두었어요. 답과 근거부터 고르세요' : `${flow.relationLabel} · 먼저 판단하고, 근거가 정답이 되는 장면을 봅니다`}</p>
        <h2 ref={heading} tabIndex={-1} className={`${styles.title} break-keep`} data-testid="item-flow-title">
          {done ? '마침' : item.label}
        </h2>
      </header>
      {!item.judgeable ? (
        <div className={styles.panel} data-testid="item-flow-blocked">
          <p className={`${styles.hint} break-keep`}>이 문항은 지금 새 과정으로 판단을 받지 못해요. 전체 분석으로 봅니다.</p>
          <Link className={styles.primary} href={fullHref} data-testid="item-flow-full">
            전체 분석 보기
          </Link>
        </div>
      ) : done ? (
        <div className={styles.panel} data-testid="item-flow-finish">
          {bundleLink ? (
            <p className={`${styles.hint} break-keep`} data-testid="item-flow-bundle">
              같은 설계의 문항과 겹쳐 보면 기준이 더 또렷해져요.{' '}
              <Link href={`/csat/bundle/${bundleLink.id}`} data-testid="item-flow-bundle-link">
                {bundleLink.typeLabel} 묶음으로
              </Link>
            </p>
          ) : null}
          <div className={styles.actions}>
            <Link className={styles.primary} href="/csat/criteria" data-testid="item-flow-criteria">
              내 기준 노트
            </Link>
            <Link className={styles.quiet} href={fullHref} data-testid="item-flow-full">
              전체 분석 보기
            </Link>
          </div>
        </div>
      ) : (
        <PaperReadyContext.Provider value={null}>
          {/* 유형 관문(seq 12 A2) — 재확인 진입은 판단부터라 열지 않는다 */}
          {!recheck ? <TypeGate typeId={flow.typeId} criteria={flow.criteria} lecture={gateLecture} onAct={() => focusFirst(body.current)} /> : null}
          <div ref={body}>
          <StudyItem
            bundleId={flow.id}
            typeId={flow.typeId}
            item={item}
            index={0}
            criteria={flow.criteria}
            firstOfType={!recheck}
            recheck={recheck}
            makeAdapter={makeAdapter}
            paperCatalog={paperCatalog}
            onPhase={onPhase}
            onDone={() => {
              trackStep('finish', { item: 0 })
              setDone(true)
            }}
          />
          </div>
          <div className={styles.actions}>
            <Link className={styles.quiet} href={fullHref} data-testid="item-flow-full-link">
              전체 분석 보기
            </Link>
          </div>
        </PaperReadyContext.Provider>
      )}
      {showAfter ? <div data-testid="item-flow-after">{after}</div> : null}
    </div>
  )
}
