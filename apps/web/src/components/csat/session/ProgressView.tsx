// apps/web/src/components/csat/session/ProgressView.tsx
//
// 내 기준(옛 이름 「내 공식」 · S39) — 기출분석공간(3B) 판면: 수치 줄(공식 수 · 예측 적중률 · 함정 계열) → 유형별 공식 목록 → 출처 문항.
// 2026-10-10 1440 통합: 일반 앱 셸의 Tines 히어로 · 파스텔 수치 카드 · 삽화를 걷고 「내 기록」과 같은 3B 부품(meters · list)으로.
// 기록은 다른 화면과 같이 서버 사본과 합쳐 읽는다(G1). 다음 행동은 하나 — 공식이 있으면 그 공식으로 해부, 없으면 첫 해부.
// T-0456 과 같은 규칙 — 서버 사본을 못 읽은 것(reason=server_unavailable)은 「공식 0 · 아직 남긴 공식이 없어요」 가 아니다.
//   읽기 예외는 「공식을 펼치는 중…」 에 머물지 않고 다시 열기를 보인다. 자동 재시도 없음(문서 이동 <a>).
'use client'

import { ArrowUpRight, CloudOff } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { predictionStats, type DissectionCatalog, type DissectionRecord } from '@/lib/csat/dissect'
import { loadSyncedDissectionRecord, type DissectionSyncReason } from '@/lib/csat/session/store'
import { toItemSlug } from '@/lib/csat/item-slug'
import home from '../home/home.module.css'
import { CriteriaTabs, JourneyHeader } from '../home/JourneyHeader'

export type ProgressViewState =
  | { status: 'loading' }
  /** 기록 읽기 자체가 던졌다 — 기기 · 서버 어느 쪽도 믿을 수 없다 */
  | { status: 'failed' }
  | { status: 'ok'; record: DissectionRecord; reason: DissectionSyncReason }

const SELF_HREF = '/csat/formulas'

export function ProgressView({ catalog }: { catalog: DissectionCatalog }) {
  const [state, setState] = useState<ProgressViewState>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    loadSyncedDissectionRecord().then(
      (r) => { if (alive) setState({ status: 'ok', record: r.record, reason: r.reason }) },
      () => { if (alive) setState({ status: 'failed' }) },
    )
    return () => { alive = false }
  }, [])
  return <><JourneyHeader kind="criteria" title="유형과 기준의 연결" description="담은 기준을 유형과 출처로 살펴보고, 그 기준을 얻은 문항이나 새 해부로 돌아가요."/><CriteriaTabs current="connections"/><ProgressViewBody catalog={catalog} state={state} /></>
}

/** 순수 판면 — 상태를 받아 그린다(테스트는 이것을 SSR 로 확인한다) */
export function ProgressViewBody({ catalog, state }: { catalog: DissectionCatalog; state: ProgressViewState }) {
  if (state.status === 'loading') return <p className={home.empty} aria-busy="true">기준을 펼치는 중…</p>
  if (state.status === 'failed') {
    return (
      <section className={home.section} role="alert" data-testid="formulas-read-failed">
        <p className={`${home.empty} break-keep`}>기준을 지금 불러오지 못했어요 — 담은 기준이 사라진 게 아니에요.</p>
        <p className={home.daysLegend}><a href={SELF_HREF} className="inline-flex min-h-11 items-center underline underline-offset-4" data-testid="formulas-reload">다시 열기</a></p>
      </section>
    )
  }
  const { record } = state
  const unavailable = state.reason === 'server_unavailable'
  const stats = predictionStats(record, catalog.families)
  const types = [...new Set(record.formulas.map(x => x.type))]
  const source = (id: string) => { const [exam, no] = id.split('#'); return `${catalog.exams[exam]?.label ?? exam} ${no}번` }
  const pct = stats.total ? Math.round((100 * stats.seen) / stats.total) : 0
  return <div data-csat-formulas data-sync={unavailable ? 'server_unavailable' : 'ok'}>
    <section className={home.section}>
      <h2 className={home.sectionHead}>내 기준 <small>직접 대조해 담은 기준 — 유형 → 기준 → 출처</small></h2>
      {unavailable ? (
        <p className={`${home.empty} break-keep`} role="status" data-testid="formulas-server-unavailable">
          <CloudOff size={13} aria-hidden="true" className="mr-1 inline align-[-2px]" />
          저장된 기준을 지금 불러오지 못했어요 — 이 기기의 기록만 보여요. 기준이 사라진 게 아니에요.{' '}
          <a href={SELF_HREF} className="underline underline-offset-4" data-testid="formulas-reload">다시 불러오기</a>
        </p>
      ) : null}
      <dl className={home.meters} data-testid="formula-metrics">
        <div className={home.meter}><dt>기준 수</dt><dd>{stats.formulas}</dd></div>
        <div className={home.meter}><dt>예측 적중률 <small>최근 30수</small></dt><dd>{stats.hit === null ? '—' : `${stats.hit}%`}</dd></div>
        <div className={home.meter}>
          <dt>만난 함정 계열</dt>
          <dd>{stats.seen} <small>/ {stats.total}</small></dd>
          <span className={home.bar} aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
        </div>
      </dl>
    </section>

    {!types.length ? (
      unavailable ? (
        // 서버 사본을 못 읽은 채 기기 기록이 비었다 — 「아직 없음 · 첫 해부」 가 아니라 「못 읽음」 이다
        <section className={home.section} data-testid="formulas-unknown">
          <p className={`${home.empty} break-keep`}>이 기기에는 담은 기준이 없고, 저장된 기준은 지금 확인하지 못했어요. 잠시 뒤 다시 불러와 주세요.</p>
        </section>
      ) : (
        <section className={home.section} data-testid="formulas-empty">
          <p className={home.empty}>아직 담은 기준이 없어요. 해부에서 예측하고 대조한 뒤 「내 기준에 담기」를 고르면 여기에 쌓여요.</p>
          <p className={home.daysLegend}><Link href="/csat/dissect" className="underline underline-offset-4">첫 해부 시작하기</Link></p>
        </section>
      )
    ) : types.map(type => {
      const list = record.formulas.filter(x => x.type === type)
      return <section className={home.section} key={type}>
        <h2 className={home.sectionHead}>{catalog.types.find(t => t.id === type)?.name ?? type} <small>공식 {list.length}</small></h2>
        <ul className={home.list}>{list.map(x => <li key={x.tag}>
          {x.from === 'theater' ? (
            // 해설 극장에서 저장한 원리(M4) — 해부 카탈로그 공식이 아니라 해부 링크가 없다. 적용 조건 · 한계를 함께 보인다
            <div>
              <span className={`${home.grow} break-keep`}>{x.text}</span>
              {x.conditions ? <small className="block break-keep">적용 조건 · {x.conditions}</small> : null}
              {x.limit ? <small className="block break-keep">주의 · {x.limit}</small> : null}
            </div>
          ) : (
            <Link href={`/csat/dissect?formula=${encodeURIComponent(x.tag)}`}>
              <span className={home.grow}>{x.text}</span>
              <small>이 공식으로 해부</small>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          )}
        </li>)}</ul>
        <p className={home.daysLegend}>출처 {list.flatMap(x => x.sources).filter((v, i, a) => a.indexOf(v) === i).map((id, i) => <span key={id}>{i ? ' · ' : ''}<Link href={`/csat/item/${toItemSlug(id)}`} className="underline underline-offset-4">{source(id)}</Link></span>)}</p>
      </section>
    })}
  </div>
}
