// apps/web/src/components/csat/home/ContinuePanel.tsx
'use client'

//
// **이어서 · 복습 판** — `/csat?view=continue`. 표 자리에 선다(ia-design §1-2).
// 세 무리: 멈춘 세트 · 복습 일정 · 최근 연 문항. 모두 **한 번 누르면** 그 자리가 열린다.

import Link from 'next/link'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import { activeSet, dueNow, upcoming } from '@/lib/csat/continuity'
import { reviewsDue, unfinishedSessions } from '@/lib/csat/learning-session'
import { toItemSlug } from '@/lib/csat/item-slug'
import { ATLAS_TYPES } from '@/lib/csat/trap-atlas'

import type { CsatRecordState } from './useCsatRecord'
import styles from './home.module.css'
import system from './system-workspace.module.css'

const itemLabel = (id: string) => id.replace('#', ' · ') + '번'
const dayLabel = (t: number, now: number) => {
  const d = Math.round((t - now) / 86_400_000)
  return d <= 0 ? '오늘' : d === 1 ? '내일' : `${d}일 뒤`
}

export function ContinuePanel({ state, itemTypes }: { state: CsatRecordState | null; itemTypes: Record<string, string> }) {
  const [view, setView] = useState<'resume' | 'review' | 'recent'>('resume')
  if (!state) return <p className={`${styles.section} ${styles.empty}`} aria-busy="true">기록을 확인하고 있어요…</p>
  const { record, now } = state
  const set = activeSet(record)
  const due = dueNow(record, now)
  const later = record.queue.filter((q) => q.due > now).sort((a, b) => a.due - b.due)
  const plan = upcoming(record, now)
  const views = [...(record.views ?? [])].sort((a, b) => b.at - a.at).slice(0, 8)
  const typeName = (id: string) => ATLAS_TYPES.find((t) => t.id === itemTypes[id])?.name ?? '기출'
  // 해설 극장 세션(G0 계약) — 하다 만 문항 · 다시 볼 때가 된 문항
  const halfway = unfinishedSessions(record).slice(0, 6)
  const again = reviewsDue(record, now).slice(0, 6)

  return (
    <div data-testid="continue-panel">
      <div className={system.viewTabs} aria-label="이어보기 목록">
        {([['resume','이어서'],['review','다시 볼 것'],['recent','최근 문항']] as const).map(([key,label]) => <button key={key} type="button" aria-pressed={view===key} onClick={() => setView(key)}>{label}</button>)}
      </div>
      {state.reason === 'server_unavailable' ? <p className={`${styles.section} ${styles.empty}`} role="status">저장된 기록을 불러오지 못해 이 기기의 기록만 보여요. <a className="underline inline-flex min-h-11 items-center" href="/csat?view=continue">다시 불러오기</a></p> : null}
      <div hidden={view==='recent'}>
      <section className={styles.section} data-testid="continue-items">
        <h2 className={styles.sectionHead}>
          {view==='review' ? '다시 볼 문항' : '하다 만 문항'}
        </h2>
        {(view==='review' ? again.length : halfway.length) ? (
          <ul className={styles.list}>
            {(view==='review' ? again : []).map((s) => (
              <li key={`r-${s.id}`}>
                <Link href={`/csat/item/${toItemSlug(s.item)}`} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'review', from: 'home' } })}>
                  <span className={styles.grow}>
                    {typeName(s.item)} · {itemLabel(s.item)} — 다시 볼 때예요
                  </span>
                  <small>{dayLabel(s.reviewAt ?? now, now)}</small>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
            {(view==='resume' ? halfway : []).map((s) => (
              <li key={`h-${s.id}`}>
                <Link href={`/csat/item/${toItemSlug(s.item)}`} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'set', from: 'home' } })}>
                  <span className={styles.grow}>
                    {typeName(s.item)} · {itemLabel(s.item)}
                  </span>
                  <small>{s.stage === 'revealed' ? `${s.step + 1}/${Math.max(1, s.steps)}단계` : '예측 전'}</small>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{view==='review' ? '다시 볼 때가 된 문항이 없어요.' : '하다 만 문항이 없어요. 문항 해설을 끝까지 보면 「이 문항 마치기」가 나와요.'}</p>
        )}
      </section>
      </div>
      <div hidden={view!=='resume'}>
      <section className={styles.section}>
        <h2 className={styles.sectionHead}>멈춘 세트</h2>
        {set ? (
          <ul className={styles.list}>
            <li>
              <Link href="/csat/dissect?resume=1" onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'set', from: 'home' } })}>
                <span className={styles.grow}>
                  {typeName(set.first)} · {itemLabel(set.first)}부터
                </span>
                <small>
                  {set.index + 1}/{set.total} · 약 {set.minutes}분
                </small>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </li>
          </ul>
        ) : (
          <p className={styles.empty}>멈춘 세트가 없어요. 홈의 카드에서 새 3문항을 시작할 수 있어요.</p>
        )}
      </section>
      </div>
      <div hidden={view!=='review'}>
      <section className={styles.section}>
        <h2 className={styles.sectionHead}>
          복습 <small>오늘 {plan.today} · 내일 {plan.tomorrow} · 이번 주 {plan.week}</small>
        </h2>
        {due.length || later.length ? (
          <ul className={styles.list}>
            {[...due, ...later].slice(0, 8).map((q) => (
              <li key={q.tag}>
                {q.due <= now ? (
                  <Link href="/csat/dissect" onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'review', from: 'home' } })}>
                    <span className={styles.grow}>{itemLabel(q.source)}에서 만난 설계 — 다른 문항으로 다시</span>
                    <small>{dayLabel(q.due, now)}</small>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                ) : (
                  <span className={styles.static}>
                    <span className={styles.grow}>{itemLabel(q.source)}에서 만난 설계</span>
                    <small>{dayLabel(q.due, now)}</small>
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>잡힌 복습이 없어요. 해부 끝에서 「헷갈려요」를 고르면 3일 뒤 다른 문항으로 다시 물어요.</p>
        )}
      </section>
      </div>
      <div hidden={view!=='recent'}>
      <section className={styles.section}>
        <h2 className={styles.sectionHead}>최근 연 문항</h2>
        {views.length ? (
          <ul className={styles.list}>
            {views.map((v) => (
              <li key={v.id}>
                <Link href={`/csat/item/${toItemSlug(v.id)}`}>
                  <span className={styles.grow}>
                    {typeName(v.id)} · {itemLabel(v.id)}
                  </span>
                  <small>{new Date(v.at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</small>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>아직 연 문항이 없어요.</p>
        )}
      </section>
      </div>
    </div>
  )
}
