// apps/web/src/components/kids/PlayWeeklyReport.tsx
'use client'
import { useRef } from 'react'
import { Printer } from 'lucide-react'
import type { KidsGuardianReport } from '@/app/kids/_data/rewards'
import type { PlayReviewWeekItem } from '@/app/kids/_data/word-memory-server'
import { track } from '@/lib/analytics/client'
import './play-weekly-report.css'

/** 지난주 리포트 한 장: 영수증에서 계산한 수치만 쓰고, 기록이 없는 항목은 「기록 없음」으로 둔다(추정하지 않음). */
export function weeklyReportRows(report: KidsGuardianReport, reviews: readonly PlayReviewWeekItem[]) {
  const week = report.lastWeek
  const minutes = Math.round(week.activeSeconds / 60)
  return {
    period: `${week.from} – ${week.to}`,
    stats: [
      { label: '학습 시간', value: week.activeSeconds > 0 ? `${minutes}분` : '기록 없음' },
      { label: '끝낸 코스', value: `${week.completedCourses}개` },
      { label: '끝까지 읽은 책', value: `${week.finishedBooks}권` },
      { label: '통과한 유닛 퀴즈', value: `${week.unitPasses}개` },
    ],
    independent: week.independentCorrectWords,
    exposed: week.exposedWords.filter(word => !week.independentCorrectWords.includes(word)),
    reviewed: reviews.length,
    reviewedCorrect: reviews.filter(item => item.correct).length,
    next: report.nextWords,
  }
}

export function PlayWeeklyReport({ name, report, reviews = [] }: { name: string; report: KidsGuardianReport; reviews?: readonly PlayReviewWeekItem[] }) {
  const rows = weeklyReportRows(report, reviews)
  const section = useRef<HTMLElement>(null)
  function print() {
    track({ name: 'kids_action', props: { action: 'guardian_report', activity: 'none' } })
    // 모달 대화상자 안의 내용은 공용 인쇄 규칙에서 빠진다 → 본문 바로 아래에 복사본을 두고 그것만 인쇄한다.
    const copy = document.createElement('div')
    copy.id = 'play-print-root'
    copy.className = 'vf-sheet' // 앱 공용 인쇄 규칙(globals.css): 인쇄 때 본문의 .vf-sheet 만 남는다
    if (section.current) copy.append(section.current.cloneNode(true))
    document.body.append(copy)
    document.documentElement.dataset.playPrint = 'weekly'
    const done = () => { delete document.documentElement.dataset.playPrint; copy.remove(); window.removeEventListener('afterprint', done) }
    window.addEventListener('afterprint', done)
    window.print()
  }
  return <section ref={section} className="play-weekly-report" aria-label="지난주 리포트">
    <header><h3>{name}의 지난주 리포트</h3><p>{rows.period} · 한국 시간</p>
      <button type="button" className="play-weekly-print" onClick={print}><Printer aria-hidden size={22} /><span>인쇄 · PDF 저장</span></button></header>
    <dl className="play-weekly-stats">{rows.stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>
    <h4>첫 퀴즈에서 스스로 고른 낱말 {rows.independent.length}개</h4>
    {rows.independent.length ? <p lang="en">{rows.independent.join(' · ')}</p> : <p>지난주 기록이 없어요.</p>}
    <h4>그림과 소리로 만난 낱말 {rows.exposed.length}개</h4>
    {rows.exposed.length ? <p lang="en">{rows.exposed.join(' · ')}</p> : <p>지난주 기록이 없어요.</p>}
    <h4>다시 만나기</h4>
    <p>{rows.reviewed ? `${rows.reviewed}번 중 첫 선택으로 ${rows.reviewedCorrect}번 맞혔어요.` : '지난 7일 동안 다시 만난 낱말이 없어요.'}</p>
    <h4>다음에 만날 낱말</h4>
    {rows.next.length ? <p lang="en">{rows.next.join(' · ')}</p> : <p>다음 코스 낱말을 아직 정하지 않았어요.</p>}
    <p className="play-weekly-note">스스로 고른 낱말은 도움 없이 첫 응답으로 맞힌 것만 셉니다. 보거나 재생한 기록은 「만난 낱말」로만 표시하며 숙달로 보지 않습니다.</p>
  </section>
}
