// apps/web/src/components/kids/guide/GuideWeekReport.tsx
'use client'
// 리포트의 이끎 칸(단계 F) — 「이번 주의 순간」(달랐던 것 먼저, 최대 셋)과 「이번 주에 한 생각」(책 열기 전 아이가 고른 것, 맞고 틀림 없음).
// 이끎 책을 안 읽은 주에는 그리지 않는다. 문구는 부모 참여와 무관하게 같다.
import { useEffect, useState } from 'react'
import { Lightbulb, Sparkles } from 'lucide-react'
import './guide-moments.css'

export interface GuideWeekData {
  week: { bookId: string; readAt: string; line: string }[]
  thoughts: { bookId: string; readAt: string; questionEn: string; estimate: string }[]
}

export function GuideWeekReport({ load }: { load: () => Promise<GuideWeekData> }) {
  const [data, setData] = useState<GuideWeekData | null>(null)
  useEffect(() => {
    let live = true
    void load().then(found => { if (live) setData(found) }).catch(() => undefined)
    return () => { live = false }
  }, [load])
  if (!data || (!data.week.length && !data.thoughts.length)) return null
  return <section className="guide-week-report" aria-label="이번 주 이끎 책">
    {data.week.length > 0 && <>
      <h4 className="break-keep"><Sparkles size={18} aria-hidden /> 이번 주의 순간</h4>
      <ul>{data.week.map(item => <li key={`m-${item.bookId}-${item.readAt}`} className="break-keep">{item.line}</li>)}</ul>
    </>}
    {data.thoughts.length > 0 && <>
      <h4 className="break-keep"><Lightbulb size={18} aria-hidden /> 이번 주에 한 생각</h4>
      <ul>{data.thoughts.map(item => <li key={`t-${item.bookId}-${item.readAt}`}><span lang="en">{item.questionEn}</span> → <b lang="en">{item.estimate}</b></li>)}</ul>
    </>}
  </section>
}
