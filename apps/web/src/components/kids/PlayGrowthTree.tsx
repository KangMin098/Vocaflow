// apps/web/src/components/kids/PlayGrowthTree.tsx
'use client'
// 「나의 영어 나무」: 듣기·말하기·읽기·쓰기 네 가지가 실제 기록으로 자라는 모습.
// 매일 보이는 것은 「오늘 한 만큼」(학습량), 능력 변화(듣기 첫 시도·기억 낱말)는 주 단위로만 보여 준다.
// 다른 아이와 비교하지 않고, 기록이 모자라면 재지 않는다(없는 성장을 그리지 않는다). 설계: docs/vocaflow-2.0/PLAY_GROWTH_DESIGN.md
import { BookOpen, Ear, Mic, PenLine, Sprout } from 'lucide-react'
import type { ReactNode } from 'react'
import { SKILLS, type PlayGrowth, type Skill } from '@/lib/play-content/growth'

const SKILL_VIEW: Record<Skill, { label: string; verb: string; icon: ReactNode }> = {
  listen: { label: '듣기', verb: '들었어요', icon: <Ear size={28} aria-hidden /> },
  speak: { label: '말하기', verb: '말했어요', icon: <Mic size={28} aria-hidden /> },
  read: { label: '읽기', verb: '읽었어요', icon: <BookOpen size={28} aria-hidden /> },
  write: { label: '쓰기', verb: '썼어요', icon: <PenLine size={28} aria-hidden /> },
}

/** 실제 수치에서만 만든 「할 수 있어요」 문장. 수준 등급(CEFR 등)을 붙이지 않는다. */
export function canDoLines(growth: PlayGrowth): string[] {
  const lines: string[] = []
  if (growth.words.known > 0) lines.push(`영어 낱말 ${growth.words.known}개를 기억하고 있어요`)
  const { week, lastWeek } = growth.listening
  if (week !== null && lastWeek !== null && week > lastWeek) lines.push(`이번 주에는 처음 듣고 바로 맞힌 게 지난주보다 많아요`)
  if (growth.skills.read.total >= 10) lines.push(`영어 그림책과 문장을 ${growth.skills.read.total}번 읽었어요`)
  if (growth.skills.write.total >= 10) lines.push(`영어 글자와 낱말을 ${growth.skills.write.total}번 써 봤어요`)
  return lines.slice(0, 3)
}

export function PlayGrowthTree({ growth }: { growth: PlayGrowth }) {
  const { known, next, previous } = growth.words
  const span = Math.max(1, next - previous)
  const ladder = Math.min(100, Math.round(((known - previous) / span) * 100))
  const lines = canDoLines(growth)
  const { week, lastWeek } = growth.listening
  return <section className="play-growth" aria-labelledby="play-growth-title">
    <h2 id="play-growth-title" className="play-growth-title"><Sprout size={30} aria-hidden /> 나의 영어 나무</h2>
    <ul className="play-growth-branches">
      {SKILLS.map(skill => {
        const view = SKILL_VIEW[skill]
        const growthOf = growth.skills[skill]
        return <li key={skill} className="play-growth-branch" data-skill={skill} data-grew={growthOf.today > 0 || undefined}
          aria-label={`${view.label}: 모두 ${growthOf.total}번${growthOf.today > 0 ? `, 오늘 ${growthOf.today}번 ${view.verb}` : ''}`}>
          {view.icon}<span className="play-growth-label">{view.label}</span><b>{growthOf.total}</b>
          {growthOf.today > 0 && <span className="play-growth-today" aria-hidden>오늘 +{growthOf.today}</span>}
        </li>
      })}
    </ul>
    <div className="play-growth-ladder">
      <p className="play-growth-words"><b>{known}</b>개 낱말 기억 · 다음 목표 {next}개</p>
      <div className="play-growth-bar" role="progressbar" aria-label="다음 낱말 목표까지" aria-valuemin={previous} aria-valuemax={next} aria-valuenow={known}><span style={{ width: `${ladder}%` }} /></div>
      <p className="play-growth-note">초등 교육과정 권장 낱말: 3~4학년 300개 · 6학년까지 600개</p>
    </div>
    {week !== null && <p className="play-growth-listen">듣고 한 번에 맞힘: 이번 주 <b>{week}%</b>{lastWeek !== null && <> · 지난주 {lastWeek}%</>}</p>}
    <p className="play-growth-days" aria-label={`이번 주 ${growth.daysThisWeek}일 공부했어요`}>
      {Array.from({ length: 7 }, (_, index) => <span key={index} data-on={index < growth.daysThisWeek || undefined} aria-hidden />)}
      <span className="play-growth-days-text" aria-hidden>이번 주 {growth.daysThisWeek}일</span>
    </p>
    {lines.length > 0 && <ul className="play-growth-cando" aria-label="할 수 있게 된 것">{lines.map(line => <li key={line}>{line}</li>)}</ul>}
  </section>
}
