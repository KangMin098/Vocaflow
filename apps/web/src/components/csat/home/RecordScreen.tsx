// apps/web/src/components/csat/home/RecordScreen.tsx
'use client'

//
// **내 기록** — `/csat/record` (ia-design §2-6). 진척을 **넓이**로 보인다.
// 정답률 · 랭킹 · 뱃지는 없다(brief A2 · A7). 학습한 날은 칸만 칠하고 「연속 끊김」을 쓰지 않는다.
// 이 화면의 모든 수는 이 학습자의 기록에서 즉석으로 센 값이다(I5).

import Link from 'next/link'
import { ArrowUpRight, BookMarked, CloudOff } from 'lucide-react'

import { activeSet, coverage, dueNow, studyDays, upcoming } from '@/lib/csat/continuity'
import { ATLAS_TYPES } from '@/lib/csat/trap-atlas'
import { toItemSlug } from '@/lib/csat/item-slug'
import type { RailExam } from '@/lib/csat/rail-data'

import { ContinueCard } from './ContinueCard'
import { CsatRail } from './CsatRail'
import { useCsatRecord } from './useCsatRecord'
import home from './home.module.css'
import styles from '../space/space.module.css'
import { JourneyHeader } from './JourneyHeader'
import system from './system-workspace.module.css'
import { CsatTabs } from '../nav/CsatNav'

const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : 0)

export function RecordScreen({ exams, itemTypes }: { exams: RailExam[]; itemTypes: Record<string, string> }) {
  const rec = useCsatRecord()
  const cov = rec ? coverage(rec.record, (id) => itemTypes[id]) : null
  const days = rec ? studyDays(rec.record, rec.now) : []
  const plan = rec ? upcoming(rec.record, rec.now) : null
  const totalTypes = ATLAS_TYPES.length

  return (
    <div className={`${styles.root} ${system.system}`} data-testid="csat-record">
      <CsatRail place="record" exams={exams} dueCount={rec ? dueNow(rec.record, rec.now).length + (activeSet(rec.record) ? 1 : 0) : null} />
      <div className="min-w-0">
        <CsatTabs />
        <header className={styles.topbar}>
          <span className={styles.topPill}>
            <BookMarked size={13} aria-hidden="true" />내 기록
          </span>
          {rec && !rec.synced ? (
            <span className={styles.topLink} role="status" data-testid="record-sync-status" data-reason={rec.reason ?? 'unknown'}>
              {/* T-0456 — 서버를 못 읽은 것과 이 기기 전용(로그인 안 함)은 다른 말이다 */}
              <CloudOff size={14} aria-hidden="true" />
              {rec.reason === 'server_unavailable' ? '저장된 기록을 지금 불러오지 못했어요 · 이 기기 기록만 보여요' : '이 기기에만 저장 중'}
            </span>
          ) : null}
        </header>

        <div className={styles.canvas}>
          <JourneyHeader kind="record" title="내 기록" description="열어 본 문항, 담은 기준, 학습한 날을 모아 봐요. 열람의 넓이는 숙달 판정과 구분해요." />
          <div className={`${styles.band} ${system.continueBand}`}>
            <ContinueCard state={rec} from="record" />
          </div>
          <div className={`${styles.panel} ${system.panel}`}>
            <section className={home.section}>
              <h2 className={home.sectionHead}>덮은 넓이</h2>
              {cov ? (
                <dl className={home.meters}>
                  <div className={home.meter}>
                    <dt>본 유형</dt>
                    <dd data-testid="record-types">
                      {cov.types} <small>/ {totalTypes}</small>
                    </dd>
                    <span className={home.bar} aria-hidden="true">
                      <span style={{ width: `${pct(cov.types, totalTypes)}%` }} />
                    </span>
                  </div>
                  <div className={home.meter}>
                    <dt>연 문항</dt>
                    <dd data-testid="record-items">{cov.items}</dd>
                  </div>
                  <div className={home.meter}>
                    <dt>예측에서 만난 오답 계열</dt>
                    <dd>{cov.families}</dd>
                  </div>
                  <div className={home.meter}>
                    <dt>내 기준</dt>
                    <dd>{cov.formulas}</dd>
                  </div>
                </dl>
              ) : (
                <p className={home.empty} aria-busy="true">기록을 확인하고 있어요…</p>
              )}
            </section>

            <section className={home.section}>
              <h2 className={home.sectionHead}>
                학습한 날 <small>최근 14일</small>
              </h2>
              <div className={home.days} aria-busy={!rec} role="img" aria-label={rec ? `최근 14일 중 ${days.filter(Boolean).length}일 학습` : '학습 기록 확인 중'}>
                {days.map((on, i) => (
                  <span key={i} data-on={on} />
                ))}
              </div>
              <p className={home.daysLegend}>오른쪽 끝이 오늘이에요.</p>
            </section>

            <section className={home.section}>
              <h2 className={home.sectionHead}>다음 복습</h2>
              {plan ? (
                <p className={home.empty}>
                  오늘 <b>{plan.today}</b> · 내일 <b>{plan.tomorrow}</b> · 이번 주 <b>{plan.week}</b> —{' '}
                  <Link href="/csat?view=continue" className="underline underline-offset-4">
                    이어서 · 복습에서 보기
                  </Link>
                </p>
              ) : null}
            </section>

            <section className={home.section}>
              <h2 className={home.sectionHead}>
                내 기준 <small>{rec ? rec.record.formulas.length : '확인 중'}</small>
              </h2>
              {rec && rec.record.formulas.length ? (
                <ul className={home.list}>
                  {rec.record.formulas.slice(0, 10).map((f) => (
                    <li key={f.tag}>
                      <Link href={f.from==='theater' ? (f.sources[0] ? `/csat/item/${toItemSlug(f.sources[0])}` : '/csat/criteria') : `/csat/dissect?formula=${encodeURIComponent(f.tag)}`}>
                        <span className={home.grow}>{f.mine || f.text}</span>
                        <small>문항 {f.sources.length}</small>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={home.empty}>{!rec ? '기록을 확인하고 있어요…' : rec.reason==='server_unavailable' ? '이 기기에 담은 기준이 없어요. 저장된 기준은 지금 확인하지 못했어요.' : '해부 끝이나 문항 대조에서 「내 기준에 담기」를 고르면 여기에 쌓여요.'}</p>
              )}
              <p className={home.daysLegend}>
                <Link href="/csat/formulas" className="underline underline-offset-4">
                  내 기준 전체 보기
                </Link>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
