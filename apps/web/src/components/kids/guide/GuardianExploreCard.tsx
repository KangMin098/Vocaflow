// apps/web/src/components/kids/guide/GuardianExploreCard.tsx
'use client'
// STEM L7 — 보호자 화면의 탐험 칸(PLAY_STORYWEAVER_STEM §5.1). 수업안 글은 쓰지 않고 어드민이 한국어로 새로 쓴 값만 받는다.
// 여섯: 만나는 것 · 같이 이야기할 질문 2 · 집에서 해 보기(준비물) · 우리 집에서 찾아보기 · 자주 헷갈리는 생각 · 이번 주에 한 생각(길러지는 능력).
// 값이 없는 칸은 그리지 않는다. 탐험 유닛이 없으면(어드민 L5 발행 전) 아무것도 그리지 않는다.
import { Compass, Hammer, HelpCircle, Home, Lightbulb, MessageCircle } from 'lucide-react'
import './guide-moments.css'

export type ExploreSkill = 'observe' | 'classify' | 'reason' | 'measure' | 'compare' | 'predict' | 'count' | 'sequence'
export const EXPLORE_SKILL_KO: Record<ExploreSkill, string> = { observe: '관찰', classify: '분류', reason: '추론', measure: '재기', compare: '비교', predict: '예상', count: '세기', sequence: '순서 짓기' }

export interface ExploreGuardianView {
  title: string
  meets: string
  questions: string[]
  homeTry: { text: string; materials: string[] } | null
  findAtHome: string | null
  misconception: string | null
  /** 이번 주에 아이가 한 생각(걸음 1·3에서 고른 것) — 맞고 틀림 없이 */
  thoughts: { question: string; picked: string }[]
  skills: ExploreSkill[]
}

export function GuardianExploreCard({ unit }: { unit: ExploreGuardianView | null }) {
  if (!unit) return null
  const questions = unit.questions.slice(0, 2)
  return <section className="guide-guardian-explore" aria-label={`탐험: ${unit.title}`}>
    <h4 className="break-keep"><Compass size={18} aria-hidden /> 이번 탐험에서 만나는 것</h4>
    <p className="break-keep">{unit.meets}</p>
    {questions.length > 0 && <><h4 className="break-keep"><MessageCircle size={18} aria-hidden /> 같이 이야기해 볼 질문</h4><ul>{questions.map(q => <li key={q} className="break-keep">{q}</li>)}</ul></>}
    {unit.homeTry && <><h4 className="break-keep"><Hammer size={18} aria-hidden /> 집에서 해 보기</h4><p className="break-keep">{unit.homeTry.text}</p>{unit.homeTry.materials.length > 0 && <p className="break-keep">준비물: {unit.homeTry.materials.join(', ')}</p>}</>}
    {unit.findAtHome && <><h4 className="break-keep"><Home size={18} aria-hidden /> 우리 집에서 찾아보기</h4><p className="break-keep">{unit.findAtHome}</p></>}
    {unit.misconception && <><h4 className="break-keep"><HelpCircle size={18} aria-hidden /> 아이들이 자주 헷갈리는 생각</h4><p className="break-keep">{unit.misconception}</p></>}
    {(unit.thoughts.length > 0 || unit.skills.length > 0) && <><h4 className="break-keep"><Lightbulb size={18} aria-hidden /> 이번 주에 한 생각</h4>
      {unit.thoughts.length > 0 && <ul>{unit.thoughts.map(t => <li key={t.question}><span lang="en">{t.question}</span> → <b lang="en">{t.picked}</b></li>)}</ul>}
      {unit.skills.length > 0 && <p className="break-keep">연습한 활동은 {unit.skills.map(s => EXPLORE_SKILL_KO[s]).join(' · ')}입니다.</p>}</>}
  </section>
}
